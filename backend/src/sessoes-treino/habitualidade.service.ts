import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfiguracoesService } from '../planos/configuracoes.service';
import { AncorasUsuario, calcularPeriodo, descreverRegra, metaHabitualidade, RegraHabitualidade } from './habitualidade.config';

const AVISO_FALTA_DADO: Partial<Record<RegraHabitualidade['base'], string>> = {
  NASCIMENTO: 'A contagem é feita a partir do seu aniversário. Cadastre sua data de nascimento em Configurações; até lá, contamos pelo ano civil.',
  CR: 'A contagem é feita a partir da data do seu CR. Cadastre a validade do CR; até lá, contamos pelo ano civil.',
  CRAF: 'A contagem é feita a partir da data do CRAF. Cadastre a validade do CRAF das suas armas; até lá, contamos pelo ano civil.',
};

@Injectable()
export class HabitualidadeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfiguracoesService,
  ) {}

  regra() {
    return this.config.regraHabitualidade();
  }

  /**
   * Datas que podem iniciar o período, por usuário (em lote).
   * CR: validade do perfil, senão a validade mais recente entre os documentos CR.
   * CRAF: a validade que vence primeiro entre as armas ativas, senão entre os documentos CRAF.
   */
  async ancoras(usuarioIds: string[]): Promise<Map<string, AncorasUsuario>> {
    const mapa = new Map<string, AncorasUsuario>();
    if (!usuarioIds.length) return mapa;
    const [usuarios, armas, docs] = await Promise.all([
      this.prisma.usuario.findMany({ where: { id: { in: usuarioIds } }, select: { id: true, dataNascimento: true, crValidade: true } }),
      this.prisma.arma.groupBy({
        by: ['usuarioId'],
        where: { usuarioId: { in: usuarioIds }, ativa: true, crafValidade: { not: null } },
        _min: { crafValidade: true },
      }),
      this.prisma.documento.groupBy({
        by: ['usuarioId', 'tipo'],
        where: { usuarioId: { in: usuarioIds }, tipo: { in: ['CR', 'CRAF'] }, dataValidade: { not: null } },
        _min: { dataValidade: true },
        _max: { dataValidade: true },
      }),
    ]);
    for (const u of usuarios) mapa.set(u.id, { dataNascimento: u.dataNascimento, crValidade: u.crValidade });
    for (const d of docs) {
      const a = mapa.get(d.usuarioId);
      if (!a) continue;
      if (d.tipo === 'CR' && !a.crValidade) a.crValidade = d._max.dataValidade;
      if (d.tipo === 'CRAF') a.crafValidade = d._min.dataValidade;
    }
    for (const g of armas) {
      const a = mapa.get(g.usuarioId);
      if (a && g._min.crafValidade) a.crafValidade = g._min.crafValidade;
    }
    return mapa;
  }

  /** Período atual do usuário + meta aplicável (usado pela tela e pelo PDF). */
  async periodoDoUsuario(usuarioId: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    const regra = await this.regra();
    const ancoras = (await this.ancoras([usuarioId])).get(usuarioId) ?? {};
    return { usuario, regra, periodo: calcularPeriodo(regra, ancoras), minimo: metaHabitualidade(usuario, regra) };
  }

  async status(usuarioId: string) {
    const { usuario, regra, periodo, minimo } = await this.periodoDoUsuario(usuarioId);
    const [sessoesNoPeriodo, ultimaSessao] = await Promise.all([
      this.prisma.sessaoTreino.count({ where: { usuarioId, data: { gte: periodo.inicio, lt: periodo.fim } } }),
      this.prisma.sessaoTreino.findFirst({ where: { usuarioId }, orderBy: { data: 'desc' }, select: { data: true } }),
    ]);
    return {
      categoria: usuario.categoriaCac ?? 'ATIRADOR',
      periodoMeses: regra.periodoMeses,
      minimoSessoesExigido: minimo,
      minimoPadrao: regra.minimo,
      metaPropria: usuario.metaHabitualidade != null,
      sessoesNoPeriodo,
      emDia: sessoesNoPeriodo >= minimo,
      faltam: Math.max(0, minimo - sessoesNoPeriodo),
      inicioPeriodo: periodo.inicio,
      fimPeriodo: periodo.fim,
      base: regra.base,
      baseUsada: periodo.baseUsada,
      descricaoPeriodo: periodo.descricao,
      regraDescricao: descreverRegra(regra),
      aviso: periodo.faltaDado ? (AVISO_FALTA_DADO[regra.base] ?? null) : null,
      ultimaSessaoEm: ultimaSessao?.data ?? null,
    };
  }

  /** Situação de todos os usuários com arma ativa (painel admin). */
  async resumoGeral() {
    const regra = await this.regra();
    const comArma = await this.prisma.arma.groupBy({ by: ['usuarioId'], where: { ativa: true } });
    const ids = comArma.map((g) => g.usuarioId);
    if (!ids.length) return { regra, regraDescricao: descreverRegra(regra), avaliados: 0, emDia: 0, atrasados: 0, semBase: 0 };

    const [ancoras, usuarios] = await Promise.all([
      this.ancoras(ids),
      this.prisma.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, metaHabitualidade: true } }),
    ]);
    const periodos = new Map(ids.map((id) => [id, calcularPeriodo(regra, ancoras.get(id) ?? {})]));
    const maisAntigo = new Date(Math.min(...[...periodos.values()].map((p) => p.inicio.getTime())));
    const sessoes = await this.prisma.sessaoTreino.findMany({
      where: { usuarioId: { in: ids }, data: { gte: maisAntigo } },
      select: { usuarioId: true, data: true },
    });
    const contagem = new Map<string, number>();
    for (const s of sessoes) {
      const p = periodos.get(s.usuarioId);
      if (p && s.data >= p.inicio && s.data < p.fim) contagem.set(s.usuarioId, (contagem.get(s.usuarioId) ?? 0) + 1);
    }
    let emDia = 0;
    let semBase = 0;
    for (const u of usuarios) {
      if ((contagem.get(u.id) ?? 0) >= metaHabitualidade(u, regra)) emDia++;
      if (periodos.get(u.id)?.faltaDado) semBase++;
    }
    return { regra, regraDescricao: descreverRegra(regra), avaliados: usuarios.length, emDia, atrasados: usuarios.length - emDia, semBase };
  }
}
