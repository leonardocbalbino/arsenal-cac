import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type NivelLog = 'ERRO' | 'AVISO' | 'INFO';
export type OrigemLog = 'API' | 'APP' | 'WEB' | 'TAREFA';

export interface NovoLog {
  nivel: NivelLog;
  origem: OrigemLog;
  mensagem: string;
  status?: number | null;
  metodo?: string | null;
  rota?: string | null;
  usuarioId?: string | null;
  plataforma?: string | null;
  versaoApp?: string | null;
  detalhes?: Record<string, unknown> | null;
  stack?: string | null;
}

const DIAS_RETENCAO = 30;
const DIA = 86_400_000;

/** Campos que nunca vão para o log. */
const SENSIVEIS = /senha|password|token|secret|apikey|api_key|cpf|cnpj|authorization|cartao|card/i;

export function sanitizar(valor: unknown, profundidade = 0): unknown {
  if (valor === null || valor === undefined) return valor;
  if (typeof valor === 'string') return valor.length > 500 ? `${valor.slice(0, 500)}…` : valor;
  if (typeof valor !== 'object') return valor;
  if (profundidade > 3) return '[…]';
  if (Array.isArray(valor)) return valor.slice(0, 20).map((v) => sanitizar(v, profundidade + 1));
  const saida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(valor as Record<string, unknown>).slice(0, 40)) {
    saida[k] = SENSIVEIS.test(k) ? '[oculto]' : sanitizar(v, profundidade + 1);
  }
  return saida;
}

const corta = (s: string | null | undefined, n: number) => (s && s.length > n ? s.slice(0, n) : s ?? null);

@Injectable()
export class LogsService {
  private readonly logger = new Logger(LogsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Nunca lança: falha ao gravar log não pode derrubar a requisição. */
  async registrar(l: NovoLog) {
    try {
      await this.prisma.logEvento.create({
        data: {
          nivel: l.nivel,
          origem: l.origem,
          mensagem: corta(l.mensagem, 1000) ?? '',
          status: l.status ?? null,
          metodo: corta(l.metodo, 10),
          rota: corta(l.rota, 300),
          usuarioId: l.usuarioId ?? null,
          plataforma: corta(l.plataforma, 20),
          versaoApp: corta(l.versaoApp, 40),
          detalhes: l.detalhes ? (sanitizar(l.detalhes) as Prisma.InputJsonValue) : undefined,
          stack: corta(l.stack, 8000),
        },
      });
    } catch (e) {
      this.logger.warn(`Não foi possível gravar log: ${(e as Error).message}`);
    }
  }

  async listar(f: { nivel?: string; origem?: string; busca?: string; status?: number; usuarioId?: string; pagina?: number; desde?: Date }) {
    const porPagina = 50;
    const pagina = Math.max(f.pagina ?? 1, 1);
    const busca = f.busca?.trim();
    let idsPorEmail: string[] = [];
    if (busca && busca.includes('@')) {
      idsPorEmail = (await this.prisma.usuario.findMany({ where: { email: { contains: busca, mode: 'insensitive' } }, select: { id: true } })).map((u) => u.id);
    }
    const where: Prisma.LogEventoWhereInput = {
      ...(f.nivel ? { nivel: f.nivel } : {}),
      ...(f.origem ? { origem: f.origem } : {}),
      ...(f.status ? { status: f.status } : {}),
      ...(f.usuarioId ? { usuarioId: f.usuarioId } : {}),
      ...(f.desde ? { criadoEm: { gte: f.desde } } : {}),
      ...(busca
        ? {
            OR: [
              { mensagem: { contains: busca, mode: 'insensitive' } },
              { rota: { contains: busca, mode: 'insensitive' } },
              ...(idsPorEmail.length ? [{ usuarioId: { in: idsPorEmail } }] : []),
            ],
          }
        : {}),
    };
    const [total, itens] = await Promise.all([
      this.prisma.logEvento.count({ where }),
      this.prisma.logEvento.findMany({
        where,
        orderBy: { criadoEm: 'desc' },
        skip: (pagina - 1) * porPagina,
        take: porPagina,
        select: { id: true, nivel: true, origem: true, mensagem: true, status: true, metodo: true, rota: true, usuarioId: true, plataforma: true, versaoApp: true, criadoEm: true },
      }),
    ]);
    const usuarios = await this.usuarios(itens.map((i) => i.usuarioId));
    return { total, pagina, porPagina, itens: itens.map((i) => ({ ...i, usuario: i.usuarioId ? (usuarios.get(i.usuarioId) ?? null) : null })) };
  }

  async detalhe(id: string) {
    const log = await this.prisma.logEvento.findUnique({ where: { id } });
    if (!log) return null;
    const usuarios = await this.usuarios([log.usuarioId]);
    return { ...log, usuario: log.usuarioId ? (usuarios.get(log.usuarioId) ?? null) : null };
  }

  private async usuarios(ids: (string | null)[]) {
    const unicos = [...new Set(ids.filter((i): i is string => !!i))];
    const lista = unicos.length ? await this.prisma.usuario.findMany({ where: { id: { in: unicos } }, select: { id: true, nome: true, email: true } }) : [];
    return new Map(lista.map((u) => [u.id, u]));
  }

  async resumo() {
    const agora = Date.now();
    const ha24h = new Date(agora - DIA);
    const ha14d = new Date(agora - 14 * DIA);
    const [porNivel24h, recentes, topRotas] = await Promise.all([
      this.prisma.logEvento.groupBy({ by: ['nivel'], where: { criadoEm: { gte: ha24h } }, _count: { _all: true } }),
      this.prisma.logEvento.findMany({ where: { criadoEm: { gte: ha14d }, nivel: { in: ['ERRO', 'AVISO'] } }, select: { criadoEm: true, nivel: true } }),
      this.prisma.logEvento.groupBy({
        by: ['metodo', 'rota', 'mensagem'],
        where: { criadoEm: { gte: new Date(agora - 7 * DIA) }, nivel: { in: ['ERRO', 'AVISO'] } },
        _count: { _all: true },
        _max: { criadoEm: true },
        orderBy: { _count: { id: 'desc' } },
        take: 8,
      }),
    ]);
    const dias = Array.from({ length: 14 }, (_, i) => new Date(agora - (13 - i) * DIA).toISOString().slice(0, 10));
    const serie = dias.map((dia) => ({ dia, erros: 0, avisos: 0 }));
    for (const r of recentes) {
      const ponto = serie.find((s) => s.dia === r.criadoEm.toISOString().slice(0, 10));
      if (ponto) r.nivel === 'ERRO' ? ponto.erros++ : ponto.avisos++;
    }
    const n = (nivel: string) => porNivel24h.find((p) => p.nivel === nivel)?._count._all ?? 0;
    return {
      erros24h: n('ERRO'),
      avisos24h: n('AVISO'),
      info24h: n('INFO'),
      serie,
      principais: topRotas.map((t) => ({ metodo: t.metodo, rota: t.rota, mensagem: t.mensagem, total: t._count._all, ultimo: t._max.criadoEm })),
    };
  }

  @Cron('30 3 * * *', { timeZone: 'America/Sao_Paulo' })
  async limparAntigos() {
    await this.prisma.logEvento.deleteMany({ where: { criadoEm: { lt: new Date(Date.now() - DIAS_RETENCAO * DIA) } } });
  }
}
