import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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
  constructor(private readonly prisma: PrismaService) {}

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
    const usuariosPro = await this.prisma.usuario.count({ where: { proAte: { gt: agora } } });

    return {
      geradoEm: agora.toISOString(),
      totalUsuarios,
      usuariosPro,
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

  async listarUsuarios(params: { busca?: string; pagina?: number; porPagina?: number }) {
    const porPagina = Math.min(Math.max(params.porPagina ?? 20, 1), 100);
    const pagina = Math.max(params.pagina ?? 1, 1);
    const busca = params.busca?.trim();

    const where: Prisma.UsuarioWhereInput = busca
      ? {
          OR: [
            { nome: { contains: busca, mode: 'insensitive' } },
            { email: { contains: busca, mode: 'insensitive' } },
            { crNumero: { contains: busca, mode: 'insensitive' } },
          ],
        }
      : {};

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
        totalArmas: _count.armas,
        totalDocumentos: _count.documentos,
        totalSessoes: _count.sessoesTreino,
      })),
    };
  }
}
