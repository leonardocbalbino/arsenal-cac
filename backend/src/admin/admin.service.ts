import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { HabitualidadeService } from '../sessoes-treino/habitualidade.service';
import { AssinaturaService, PRECOS } from '../planos/assinatura.service';
import { LIMITE_ARMAS_GRATIS, origemPro } from '../planos/planos.service';

/** Cortesia "sem prazo" é gravada como esta data. */
export const CORTESIA_SEM_PRAZO = new Date(Date.UTC(2099, 11, 31));

export type FiltroPlano = 'ASSINATURA' | 'CORTESIA' | 'GRATIS' | 'ADMIN';

export function wherePlano(plano: FiltroPlano | undefined, agora: Date): Prisma.UsuarioWhereInput {
  switch (plano) {
    case 'ASSINATURA':
      return { role: 'USER', proAte: { gt: agora } };
    case 'CORTESIA':
      return { role: 'USER', cortesiaAte: { gt: agora } };
    case 'ADMIN':
      return { role: 'ADMIN' };
    case 'GRATIS':
      return {
        role: 'USER',
        AND: [
          { OR: [{ proAte: null }, { proAte: { lte: agora } }] },
          { OR: [{ cortesiaAte: null }, { cortesiaAte: { lte: agora } }] },
        ],
      };
    default:
      return {};
  }
}

const DIA_MS = 24 * 60 * 60 * 1000;
const SEMANAS_SERIE = 12;

/** Segunda-feira 00:00 (UTC) da semana de `data`. */
function inicioDaSemana(data: Date): Date {
  const d = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));
  const diaSemana = (d.getUTCDay() + 6) % 7; // 0 = segunda
  return new Date(d.getTime() - diaSemana * DIA_MS);
}

/** Agrupa datas em buckets semanais, devolvendo todas as semanas (inclusive as zeradas). */
function serieSemanal(datas: Date[], primeiraSemana: Date): { semana: string; total: number }[] {
  const buckets = new Map<number, number>();
  for (let i = 0; i < SEMANAS_SERIE; i++) {
    buckets.set(primeiraSemana.getTime() + i * 7 * DIA_MS, 0);
  }
  for (const data of datas) {
    const chave = inicioDaSemana(data).getTime();
    if (buckets.has(chave)) buckets.set(chave, (buckets.get(chave) ?? 0) + 1);
  }
  return [...buckets.entries()].map(([ts, total]) => ({ semana: new Date(ts).toISOString().slice(0, 10), total }));
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly habitualidade: HabitualidadeService,
    private readonly assinatura: AssinaturaService,
  ) {}

  async getStats() {
    const agora = new Date();
    const ha7Dias = new Date(agora.getTime() - 7 * DIA_MS);
    const ha30Dias = new Date(agora.getTime() - 30 * DIA_MS);
    const daqui30Dias = new Date(agora.getTime() + 30 * DIA_MS);
    const primeiraSemana = new Date(inicioDaSemana(agora).getTime() - (SEMANAS_SERIE - 1) * 7 * DIA_MS);

    const [
      totalUsuarios,
      totalArmas,
      totalDocumentos,
      totalSessoesTreino,
      novosUsuarios30Dias,
      ativos7Dias,
      ativos30Dias,
      documentosVencidos,
      documentosVencendo30Dias,
      sessoes30Dias,
      municaoUsada30Dias,
      cadastrosRecentes,
      sessoesRecentes,
      usuariosPorPlataformaRaw,
      usuariosPorCategoriaRaw,
      armasPorModeloRaw,
      armasPorCalibreRaw,
      documentosPorTipoRaw,
    ] = await Promise.all([
      this.prisma.usuario.count(),
      this.prisma.arma.count({ where: { ativa: true } }),
      this.prisma.documento.count(),
      this.prisma.sessaoTreino.count(),
      this.prisma.usuario.count({ where: { criadoEm: { gte: ha30Dias } } }),
      this.prisma.usuario.count({ where: { ultimoAcessoEm: { gte: ha7Dias } } }),
      this.prisma.usuario.count({ where: { ultimoAcessoEm: { gte: ha30Dias } } }),
      this.prisma.documento.count({ where: { dataValidade: { lt: agora } } }),
      this.prisma.documento.count({ where: { dataValidade: { gte: agora, lte: daqui30Dias } } }),
      this.prisma.sessaoTreino.count({ where: { data: { gte: ha30Dias } } }),
      this.prisma.municao.aggregate({
        where: { tipoMovimento: 'USO', data: { gte: ha30Dias } },
        _sum: { quantidade: true },
      }),
      this.prisma.usuario.findMany({ where: { criadoEm: { gte: primeiraSemana } }, select: { criadoEm: true } }),
      this.prisma.sessaoTreino.findMany({ where: { data: { gte: primeiraSemana, lte: agora } }, select: { data: true } }),
      this.prisma.usuario.groupBy({ by: ['ultimaPlataforma'], _count: { _all: true } }),
      this.prisma.usuario.groupBy({ by: ['categoriaCac'], _count: { _all: true } }),
      this.prisma.arma.groupBy({
        by: ['marca', 'modelo'],
        where: { ativa: true },
        _count: { marca: true },
        orderBy: { _count: { marca: 'desc' } },
        take: 10,
      }),
      this.prisma.arma.groupBy({
        by: ['calibre'],
        where: { ativa: true },
        _count: { calibre: true },
        orderBy: { _count: { calibre: 'desc' } },
        take: 10,
      }),
      this.prisma.documento.groupBy({
        by: ['tipo'],
        _count: { tipo: true },
        orderBy: { _count: { tipo: 'desc' } },
      }),
    ]);
    const [pagantes, cortesias, cortesiasVencendo30Dias, inativos30Dias, comArma, comDocumento, comTreino, armasPorUsuario, habitualidade] =
      await Promise.all([
        this.prisma.usuario.groupBy({ by: ['assinaturaCiclo'], where: wherePlano('ASSINATURA', agora), _count: { _all: true } }),
        this.prisma.usuario.count({ where: { ...wherePlano('CORTESIA', agora), NOT: { proAte: { gt: agora } } } }),
        this.prisma.usuario.count({ where: { role: 'USER', cortesiaAte: { gt: agora, lte: daqui30Dias } } }),
        this.prisma.usuario.count({ where: { OR: [{ ultimoAcessoEm: null }, { ultimoAcessoEm: { lt: ha30Dias } }] } }),
        this.prisma.arma.groupBy({ by: ['usuarioId'], where: { ativa: true } }),
        this.prisma.documento.groupBy({ by: ['usuarioId'] }),
        this.prisma.sessaoTreino.groupBy({ by: ['usuarioId'] }),
        this.prisma.arma.groupBy({ by: ['usuarioId'], where: { ativa: true }, _count: { _all: true }, having: { usuarioId: { _count: { gte: LIMITE_ARMAS_GRATIS } } } }),
        this.habitualidade.resumoGeral(),
      ]);
    const mensal = pagantes.find((g) => g.assinaturaCiclo === 'MENSAL')?._count._all ?? 0;
    const anual = pagantes.find((g) => g.assinaturaCiclo === 'ANUAL')?._count._all ?? 0;
    const totalPagantes = pagantes.reduce((acc, g) => acc + g._count._all, 0);
    const noLimiteGratis = armasPorUsuario.length
      ? await this.prisma.usuario.count({ where: { id: { in: armasPorUsuario.map((g) => g.usuarioId) }, ...wherePlano('GRATIS', agora) } })
      : 0;
    const usuariosPro = totalPagantes + cortesias;

    return {
      geradoEm: agora.toISOString(),
      totalUsuarios,
      usuariosPro,
      planos: {
        pagantes: totalPagantes,
        mensal,
        anual,
        cortesias,
        cortesiasVencendo30Dias,
        // Receita recorrente estimada pelos preços de tabela (anual dividido por 12).
        mrr: Math.round((mensal * PRECOS.MENSAL + anual * (PRECOS.ANUAL / 12)) * 100) / 100,
        conversao: totalUsuarios ? Math.round((totalPagantes / totalUsuarios) * 1000) / 10 : 0,
        noLimiteGratis,
      },
      funil: [
        { etapa: 'Cadastrou', total: totalUsuarios },
        { etapa: 'Cadastrou arma', total: comArma.length },
        { etapa: 'Cadastrou documento', total: comDocumento.length },
        { etapa: 'Registrou treino', total: comTreino.length },
        { etapa: 'Assinou o Pro', total: totalPagantes },
      ],
      inativos30Dias,
      habitualidade,
      totalArmas,
      totalDocumentos,
      totalSessoesTreino,
      novosUsuarios30Dias,
      ativos7Dias,
      ativos30Dias,
      documentosVencidos,
      documentosVencendo30Dias,
      sessoes30Dias,
      municaoUsada30Dias: municaoUsada30Dias._sum.quantidade ?? 0,
      cadastrosPorSemana: serieSemanal(
        cadastrosRecentes.map((u) => u.criadoEm),
        primeiraSemana,
      ),
      sessoesPorSemana: serieSemanal(
        sessoesRecentes.map((s) => s.data),
        primeiraSemana,
      ),
      usuariosPorPlataforma: usuariosPorPlataformaRaw
        .map((item) => ({ plataforma: item.ultimaPlataforma ?? 'desconhecida', total: item._count._all }))
        .sort((a, b) => b.total - a.total),
      usuariosPorCategoria: usuariosPorCategoriaRaw
        .map((item) => ({ categoria: item.categoriaCac ?? 'NAO_INFORMADA', total: item._count._all }))
        .sort((a, b) => b.total - a.total),
      armasPorModelo: armasPorModeloRaw.map((item) => ({
        marca: item.marca,
        modelo: item.modelo,
        total: item._count.marca,
      })),
      armasPorCalibre: armasPorCalibreRaw.map((item) => ({
        calibre: item.calibre,
        total: item._count.calibre,
      })),
      documentosPorTipo: documentosPorTipoRaw.map((item) => ({ tipo: item.tipo, total: item._count.tipo })),
    };
  }

  async listarUsuarios(params: { busca?: string; pagina?: number; porPagina?: number; plano?: FiltroPlano }) {
    const porPagina = Math.min(Math.max(params.porPagina ?? 20, 1), 100);
    const pagina = Math.max(params.pagina ?? 1, 1);
    const busca = params.busca?.trim();

    const filtroBusca: Prisma.UsuarioWhereInput = busca
      ? {
          OR: [
            { nome: { contains: busca, mode: 'insensitive' } },
            { email: { contains: busca, mode: 'insensitive' } },
            { crNumero: { contains: busca, mode: 'insensitive' } },
          ],
        }
      : {};
    const where: Prisma.UsuarioWhereInput = { AND: [filtroBusca, wherePlano(params.plano, new Date())] };

    const [total, usuarios] = await Promise.all([
      this.prisma.usuario.count({ where }),
      this.prisma.usuario.findMany({
        where,
        orderBy: { criadoEm: 'desc' },
        skip: (pagina - 1) * porPagina,
        take: porPagina,
        select: {
          id: true,
          nome: true,
          email: true,
          categoriaCac: true,
          role: true,
          criadoEm: true,
          ultimoAcessoEm: true,
          ultimaPlataforma: true,
          proAte: true,
          cortesiaAte: true,
          assinaturaCiclo: true,
          _count: { select: { armas: true, documentos: true, sessoesTreino: true } },
        },
      }),
    ]);

    return {
      total,
      pagina,
      porPagina,
      itens: usuarios.map(({ _count, ...u }) => ({
        ...u,
        origemPro: origemPro(u),
        totalArmas: _count.armas,
        totalDocumentos: _count.documentos,
        totalSessoes: _count.sessoesTreino,
      })),
    };
  }

  async detalheUsuario(id: string) {
    const u = await this.prisma.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        nome: true,
        email: true,
        role: true,
        crNumero: true,
        crValidade: true,
        categoriaCac: true,
        dataNascimento: true,
        metaHabitualidade: true,
        criadoEm: true,
        ultimoAcessoEm: true,
        ultimaPlataforma: true,
        proAte: true,
        cortesiaAte: true,
        cortesiaMotivo: true,
        cortesiaConcedidaEm: true,
        assinaturaCiclo: true,
        asaasSubscriptionId: true,
      },
    });
    if (!u) throw new NotFoundException('Usuário não encontrado');

    const [armas, documentos, filiacoes, totalSessoes, sessoes, municao, alertasAtivos, habitualidade, assinatura] = await Promise.all([
      this.prisma.arma.findMany({
        where: { usuarioId: id },
        orderBy: [{ ativa: 'desc' }, { criadoEm: 'asc' }],
        select: { id: true, marca: true, modelo: true, calibre: true, categoria: true, crafValidade: true, ativa: true, criadoEm: true },
      }),
      this.prisma.documento.findMany({
        where: { usuarioId: id },
        orderBy: { dataValidade: 'asc' },
        select: { id: true, tipo: true, entidadeAlvo: true, dataValidade: true, arquivoUrl: true, arma: { select: { marca: true, modelo: true } } },
      }),
      this.prisma.filiacao.findMany({ where: { usuarioId: id }, select: { ativa: true, dataValidade: true, clube: { select: { nome: true } } } }),
      this.prisma.sessaoTreino.count({ where: { usuarioId: id } }),
      this.prisma.sessaoTreino.findMany({
        where: { usuarioId: id },
        orderBy: { data: 'desc' },
        take: 10,
        select: { id: true, data: true, municaoGastaQtd: true, comprovanteUrl: true, clube: { select: { nome: true } } },
      }),
      this.prisma.municao.groupBy({ by: ['calibre', 'tipoMovimento'], where: { usuarioId: id }, _sum: { quantidade: true } }),
      this.prisma.alerta.count({ where: { usuarioId: id, ativo: true } }),
      this.habitualidade.status(id),
      u.asaasSubscriptionId ? this.assinatura.status(id).then((s) => s.assinatura).catch(() => null) : Promise.resolve(null),
    ]);

    const saldo = new Map<string, number>();
    for (const m of municao) {
      const q = m._sum.quantidade ?? 0;
      saldo.set(m.calibre, (saldo.get(m.calibre) ?? 0) + (m.tipoMovimento === 'USO' ? -q : q));
    }

    const { asaasSubscriptionId, ...perfil } = u;
    return {
      ...perfil,
      origemPro: origemPro(u),
      cortesiaSemPrazo: !!u.cortesiaAte && u.cortesiaAte.getTime() >= CORTESIA_SEM_PRAZO.getTime(),
      temAssinatura: !!asaasSubscriptionId,
      assinatura,
      armas,
      documentos: documentos.map(({ arquivoUrl, ...d }) => ({ ...d, temArquivo: !!arquivoUrl })),
      filiacoes: filiacoes.map((f) => ({ clube: f.clube.nome, ativa: f.ativa, dataValidade: f.dataValidade })),
      totalSessoes,
      sessoesRecentes: sessoes.map(({ comprovanteUrl, clube, ...s }) => ({ ...s, clube: clube?.nome ?? null, temComprovante: !!comprovanteUrl })),
      municao: [...saldo.entries()].map(([calibre, total]) => ({ calibre, saldo: total })).sort((a, b) => b.saldo - a.saldo),
      alertasAtivos,
      habitualidade,
    };
  }

  /** ate: AAAA-MM-DD ou null para "sem prazo". */
  async concederCortesia(id: string, ate: string | null, motivo?: string) {
    let fim = CORTESIA_SEM_PRAZO;
    if (ate) {
      fim = new Date(`${ate.slice(0, 10)}T23:59:59Z`);
      if (Number.isNaN(fim.getTime()) || fim.getTime() <= Date.now()) throw new BadRequestException('A data da cortesia precisa ser futura.');
    }
    await this.existe(id);
    await this.prisma.usuario.update({
      where: { id },
      data: { cortesiaAte: fim, cortesiaMotivo: motivo?.trim() || null, cortesiaConcedidaEm: new Date() },
    });
    return this.detalheUsuario(id);
  }

  async revogarCortesia(id: string) {
    await this.existe(id);
    await this.prisma.usuario.update({ where: { id }, data: { cortesiaAte: null, cortesiaMotivo: null, cortesiaConcedidaEm: null } });
    return this.detalheUsuario(id);
  }

  private async existe(id: string) {
    const n = await this.prisma.usuario.count({ where: { id } });
    if (!n) throw new NotFoundException('Usuário não encontrado');
  }
}
