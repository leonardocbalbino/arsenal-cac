import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { HabitualidadeService } from '../sessoes-treino/habitualidade.service';
import { LogsService } from '../logs/logs.service';
import { CORTESIA_SEM_PRAZO } from '../admin/admin.service';
import { Canal, Destinatario, DisparoService, SELECT_DESTINATARIO } from './disparo.service';
import { EmailService } from './email.service';

export const GATILHOS = ['BOAS_VINDAS', 'SEM_ARMA', 'SEM_TREINO', 'HABITUALIDADE_ATRASADA', 'INATIVO', 'CORTESIA_VENCENDO'] as const;
export type Gatilho = (typeof GATILHOS)[number];

type Vars = Record<string, string | number>;
interface Candidato {
  usuario: Destinatario;
  /** Identifica a situação: a mesma chave nunca recebe a mesma automática duas vezes. */
  chave: string;
  vars: Vars;
}

interface Definicao {
  nome: string;
  quando: string;
  usaDias: boolean;
  rotuloDias?: string;
  variaveis: string[];
  exemplo: Vars;
  padrao: { dias: number; canais: Canal[]; tipo: 'AVISO' | 'MARKETING'; titulo: string; corpo: string; link: string | null };
}

export const DEFINICOES: Record<Gatilho, Definicao> = {
  BOAS_VINDAS: {
    nome: 'Boas-vindas',
    quando: 'Logo depois do cadastro (verificado a cada hora, das 9h às 21h).',
    usaDias: false,
    variaveis: ['nome'],
    exemplo: {},
    padrao: {
      dias: 0,
      canais: ['APP', 'EMAIL'],
      tipo: 'AVISO',
      titulo: 'Bem-vindo ao Arsenal Ativo, {nome}!',
      corpo:
        'Que bom ter você aqui. Para começar, cadastre seu CR e suas armas: o app avisa antes de cada vencimento.\n\nDepois, registre seus treinos para acompanhar a habitualidade e gerar o comprovante em PDF.',
      link: '/app',
    },
  },
  SEM_ARMA: {
    nome: 'Cadastro sem arma',
    quando: 'Quando o usuário completa {dias} dias de cadastro sem nenhuma arma cadastrada (uma vez).',
    usaDias: true,
    rotuloDias: 'Dias após o cadastro',
    variaveis: ['nome', 'dias'],
    exemplo: { dias: 3 },
    padrao: {
      dias: 3,
      canais: ['APP', 'PUSH'],
      tipo: 'AVISO',
      titulo: '{nome}, falta cadastrar seu acervo',
      corpo: 'Cadastre sua primeira arma com a validade do CRAF e o Arsenal Ativo avisa antes de vencer. Leva menos de um minuto.',
      link: '/app/arsenal',
    },
  },
  SEM_TREINO: {
    nome: 'Sem registrar treino',
    quando: 'Quando o usuário fica {dias} dias sem registrar treino (sem nenhum, conta desde o cadastro). Uma vez a cada intervalo sem treino.',
    usaDias: true,
    rotuloDias: 'Dias sem treino',
    variaveis: ['nome', 'dias', 'sessoes', 'minimo', 'faltam', 'fimPeriodo'],
    exemplo: { dias: 30, sessoes: 3, minimo: 8, faltam: 5, fimPeriodo: '31/12/2026' },
    padrao: {
      dias: 30,
      canais: ['APP', 'PUSH'],
      tipo: 'AVISO',
      titulo: '{dias} dias sem registrar treino',
      corpo: '{nome}, você tem {sessoes} de {minimo} sessões no período, que fecha em {fimPeriodo}. Registrou algum treino? Lance no app para manter a habitualidade em dia.',
      link: '/app/habitualidade',
    },
  },
  HABITUALIDADE_ATRASADA: {
    nome: 'Habitualidade em risco',
    quando: 'Quando faltam {dias} dias para fechar o período e o usuário ainda não atingiu o mínimo (uma vez por período).',
    usaDias: true,
    rotuloDias: 'Dias antes do fim do período',
    variaveis: ['nome', 'dias', 'sessoes', 'minimo', 'faltam', 'fimPeriodo'],
    exemplo: { dias: 60, sessoes: 5, minimo: 8, faltam: 3, fimPeriodo: '31/12/2026' },
    padrao: {
      dias: 60,
      canais: ['APP', 'PUSH', 'EMAIL'],
      tipo: 'AVISO',
      titulo: 'Faltam {faltam} treinos para a habitualidade',
      corpo: '{nome}, seu período de habitualidade fecha em {fimPeriodo} e você tem {sessoes} de {minimo} sessões. Programe os próximos treinos para não ficar irregular.',
      link: '/app/habitualidade',
    },
  },
  INATIVO: {
    nome: 'Usuário sumido',
    quando: 'Quando o usuário fica {dias} dias sem abrir o app ou a web (uma vez por ausência).',
    usaDias: true,
    rotuloDias: 'Dias sem acesso',
    variaveis: ['nome', 'dias'],
    exemplo: { dias: 45 },
    padrao: {
      dias: 45,
      canais: ['EMAIL', 'PUSH'],
      tipo: 'MARKETING',
      titulo: '{nome}, seus documentos estão em dia?',
      corpo: 'Faz {dias} dias que você não passa no Arsenal Ativo. Dê uma olhada nos vencimentos do CR, CRAF e guias para não ser pego de surpresa.',
      link: '/app/vencimentos',
    },
  },
  CORTESIA_VENCENDO: {
    nome: 'Cortesia Pro acabando',
    quando: 'Quando faltam {dias} dias para terminar a cortesia Pro (uma vez por cortesia).',
    usaDias: true,
    rotuloDias: 'Dias antes do fim',
    variaveis: ['nome', 'dias', 'dataFim'],
    exemplo: { dias: 7, dataFim: '31/12/2026' },
    padrao: {
      dias: 7,
      canais: ['APP', 'EMAIL'],
      tipo: 'AVISO',
      titulo: 'Seu Pro de cortesia termina em {dias} dias',
      corpo: '{nome}, seu acesso Pro de cortesia vai até {dataFim}. Para continuar com acervo ilimitado e sem anúncios, assine o Pro.',
      link: '/app/plano',
    },
  },
};

const DIA = 86_400_000;
const LIMITE_POR_EXECUCAO = 500;
const dataBr = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
const diaIso = (d: Date) => d.toISOString().slice(0, 10);

@Injectable()
export class AutomacoesService implements OnModuleInit {
  private readonly logger = new Logger(AutomacoesService.name);
  private rodando = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly disparo: DisparoService,
    private readonly email: EmailService,
    private readonly habitualidade: HabitualidadeService,
    private readonly logs: LogsService,
  ) {}

  /** Cria as regras que ainda não existem, desligadas, com o texto padrão. */
  async onModuleInit() {
    try {
      for (const g of GATILHOS) {
        const p = DEFINICOES[g].padrao;
        await this.prisma.regraAutomatica.upsert({
          where: { gatilho: g },
          create: { gatilho: g, ativo: false, dias: p.dias, canais: p.canais, tipo: p.tipo, titulo: p.titulo, corpo: p.corpo, link: p.link },
          update: {},
        });
      }
    } catch (e) {
      this.logger.warn(`Regras automáticas não criadas: ${(e as Error).message}`);
    }
  }

  async listar() {
    const [regras, envios] = await Promise.all([
      this.prisma.regraAutomatica.findMany(),
      this.prisma.envioAutomatico.groupBy({ by: ['gatilho'], where: { enviadoEm: { gte: new Date(Date.now() - 30 * DIA) } }, _count: { _all: true } }),
    ]);
    return GATILHOS.map((g) => {
      const r = regras.find((x) => x.gatilho === g);
      const d = DEFINICOES[g];
      return {
        gatilho: g,
        nome: d.nome,
        quando: d.quando,
        usaDias: d.usaDias,
        rotuloDias: d.rotuloDias ?? null,
        variaveis: d.variaveis,
        ativo: r?.ativo ?? false,
        dias: r?.dias ?? d.padrao.dias,
        canais: r?.canais ?? d.padrao.canais,
        tipo: r?.tipo ?? d.padrao.tipo,
        titulo: r?.titulo ?? d.padrao.titulo,
        corpo: r?.corpo ?? d.padrao.corpo,
        link: r?.link ?? d.padrao.link,
        atualizadoEm: r?.atualizadoEm ?? null,
        envios30Dias: envios.find((e) => e.gatilho === g)?._count._all ?? 0,
      };
    });
  }

  async salvar(
    gatilho: Gatilho,
    dados: { ativo?: boolean; dias?: number; canais?: Canal[]; tipo?: 'AVISO' | 'MARKETING'; titulo?: string; corpo?: string; link?: string | null },
  ) {
    if (!GATILHOS.includes(gatilho)) throw new NotFoundException();
    if (dados.titulo !== undefined && !dados.titulo.trim()) throw new BadRequestException('O título não pode ficar vazio.');
    if (dados.corpo !== undefined && !dados.corpo.trim()) throw new BadRequestException('A mensagem não pode ficar vazia.');
    if (dados.canais !== undefined && !dados.canais.length) throw new BadRequestException('Escolha pelo menos um canal.');
    if (dados.dias !== undefined && (dados.dias < 0 || dados.dias > 3650)) throw new BadRequestException('Dias entre 0 e 3650.');
    if (dados.ativo && (dados.canais ?? (await this.prisma.regraAutomatica.findUnique({ where: { gatilho } }))?.canais ?? []).includes('EMAIL')) {
      if (!(await this.email.configurado())) throw new BadRequestException('Configure o e-mail (SMTP) antes de ligar uma automática com e-mail.');
    }
    await this.prisma.regraAutomatica.update({
      where: { gatilho },
      data: { ...dados, titulo: dados.titulo?.trim(), corpo: dados.corpo?.trim(), link: dados.link === undefined ? undefined : dados.link?.trim() || null },
    });
    return (await this.listar()).find((r) => r.gatilho === gatilho);
  }

  /** Manda o modelo para o próprio admin, com valores de exemplo. */
  async testar(gatilho: Gatilho, adminId: string) {
    const regra = await this.prisma.regraAutomatica.findUnique({ where: { gatilho } });
    const admin = await this.prisma.usuario.findUnique({ where: { id: adminId }, select: SELECT_DESTINATARIO });
    if (!regra || !admin) throw new NotFoundException();
    const exemplo = { ...DEFINICOES[gatilho].exemplo, dias: regra.dias };
    return this.disparo.disparar([{ ...admin, receberMarketing: true }], { ...regra, titulo: `[Teste] ${regra.titulo}` }, regra.canais as Canal[], {
      tipo: regra.tipo as 'AVISO' | 'MARKETING',
      varsExtras: () => exemplo,
    });
  }

  @Cron('20 9-21 * * *', { timeZone: 'America/Sao_Paulo' })
  async executarAgendado() {
    await this.executar();
  }

  /** Roda todas as automáticas ligadas. Retorna quantos envios saíram por gatilho. */
  async executar() {
    if (this.rodando) return { emAndamento: true };
    this.rodando = true;
    const resultado: Record<string, number> = {};
    try {
      const regras = await this.prisma.regraAutomatica.findMany({ where: { ativo: true } });
      for (const regra of regras) {
        try {
          const gatilho = regra.gatilho as Gatilho;
          const candidatos = await this.candidatos(gatilho, regra.dias);
          const ja = await this.prisma.envioAutomatico.findMany({
            where: { gatilho, usuarioId: { in: candidatos.map((c) => c.usuario.id) } },
            select: { usuarioId: true, chave: true },
          });
          const enviados = new Set(ja.map((e) => `${e.usuarioId}|${e.chave}`));
          const novos = candidatos.filter((c) => !enviados.has(`${c.usuario.id}|${c.chave}`)).slice(0, LIMITE_POR_EXECUCAO);
          if (!novos.length) continue;
          // Marca antes de enviar: se algo falhar no meio, ninguém recebe repetido.
          await this.prisma.envioAutomatico.createMany({
            data: novos.map((c) => ({ gatilho, usuarioId: c.usuario.id, chave: c.chave })),
            skipDuplicates: true,
          });
          const varsPorUsuario = new Map(novos.map((c) => [c.usuario.id, { ...c.vars, dias: regra.dias }]));
          const r = await this.disparo.disparar(novos.map((c) => c.usuario), regra, regra.canais as Canal[], {
            tipo: regra.tipo as 'AVISO' | 'MARKETING',
            varsExtras: (u) => varsPorUsuario.get(u.id) ?? {},
          });
          resultado[gatilho] = r.destinatarios;
          if (r.falhas) {
            await this.logs.registrar({
              nivel: 'AVISO',
              origem: 'TAREFA',
              mensagem: `Automática "${DEFINICOES[gatilho].nome}": ${r.falhas} falha(s) de envio`,
              detalhes: { erros: r.erros, destinatarios: r.destinatarios },
            });
          }
        } catch (e) {
          await this.logs.registrar({ nivel: 'ERRO', origem: 'TAREFA', mensagem: `Automática ${regra.gatilho}: ${(e as Error).message}`, stack: (e as Error).stack });
        }
      }
    } finally {
      this.rodando = false;
    }
    return resultado;
  }

  private async candidatos(gatilho: Gatilho, dias: number): Promise<Candidato[]> {
    const agora = Date.now();
    const limite = new Date(agora - dias * DIA);
    const sel = { select: SELECT_DESTINATARIO };

    switch (gatilho) {
      case 'BOAS_VINDAS': {
        // Só quem se cadastrou há pouco: ligar a regra não dispara para a base antiga.
        const us = await this.prisma.usuario.findMany({ where: { criadoEm: { gte: new Date(agora - 2 * DIA) } }, ...sel });
        return us.map((u) => ({ usuario: u, chave: 'unica', vars: {} }));
      }
      case 'SEM_ARMA': {
        const us = await this.prisma.usuario.findMany({ where: { criadoEm: { lte: limite }, armas: { none: {} } }, ...sel });
        return us.map((u) => ({ usuario: u, chave: 'unica', vars: {} }));
      }
      case 'INATIVO': {
        const us = await this.prisma.usuario.findMany({ where: { ultimoAcessoEm: { lte: limite } }, select: { ...SELECT_DESTINATARIO, ultimoAcessoEm: true } });
        return us.map(({ ultimoAcessoEm, ...u }) => ({ usuario: u, chave: diaIso(ultimoAcessoEm!), vars: {} }));
      }
      case 'CORTESIA_VENCENDO': {
        const us = await this.prisma.usuario.findMany({
          where: { role: 'USER', cortesiaAte: { gt: new Date(agora), lte: new Date(agora + dias * DIA), lt: CORTESIA_SEM_PRAZO } },
          select: { ...SELECT_DESTINATARIO, cortesiaAte: true },
        });
        return us.map(({ cortesiaAte, ...u }) => ({ usuario: u, chave: diaIso(cortesiaAte!), vars: { dataFim: dataBr(cortesiaAte!) } }));
      }
      case 'SEM_TREINO':
      case 'HABITUALIDADE_ATRASADA': {
        // Só quem tem arma ativa: sem acervo, habitualidade não se aplica.
        const comArma = await this.prisma.arma.groupBy({ by: ['usuarioId'], where: { ativa: true } });
        const ids = comArma.map((g) => g.usuarioId);
        if (!ids.length) return [];
        const [usuarios, ultimas, { mapa }] = await Promise.all([
          this.prisma.usuario.findMany({ where: { id: { in: ids } }, select: { ...SELECT_DESTINATARIO, criadoEm: true } }),
          this.prisma.sessaoTreino.groupBy({ by: ['usuarioId'], where: { usuarioId: { in: ids } }, _max: { data: true } }),
          this.habitualidade.statusEmLote(ids),
        ]);
        const ultimaPor = new Map(ultimas.map((u) => [u.usuarioId, u._max.data]));
        const lista: Candidato[] = [];
        for (const { criadoEm, ...u } of usuarios) {
          const h = mapa.get(u.id);
          if (!h) continue;
          const vars = {
            sessoes: h.sessoes,
            minimo: h.minimo,
            faltam: Math.max(0, h.minimo - h.sessoes),
            fimPeriodo: dataBr(new Date(h.periodo.fim.getTime() - DIA)),
          };
          if (gatilho === 'SEM_TREINO') {
            const referencia = ultimaPor.get(u.id) ?? criadoEm;
            if (referencia <= limite) lista.push({ usuario: u, chave: diaIso(referencia), vars });
          } else {
            const faltamDias = (h.periodo.fim.getTime() - agora) / DIA;
            if (h.sessoes < h.minimo && faltamDias > 0 && faltamDias <= dias) lista.push({ usuario: u, chave: diaIso(h.periodo.inicio), vars });
          }
        }
        return lista;
      }
    }
  }
}
