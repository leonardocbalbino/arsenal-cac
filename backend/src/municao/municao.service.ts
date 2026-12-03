import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PlanosService } from '../planos/planos.service';
import { CreateMunicaoDto } from './dto/create-municao.dto';

@Injectable()
export class MunicaoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planos: PlanosService,
  ) {}

  findAll(usuarioId: string) {
    return this.prisma.municao.findMany({
      where: { usuarioId },
      orderBy: { data: 'desc' },
      include: { arma: true },
    });
  }

  create(usuarioId: string, dto: CreateMunicaoDto, notaFiscalUrl?: string) {
    return this.prisma.municao.create({
      data: {
        ...dto,
        usuarioId,
        data: new Date(dto.data),
        notaFiscalUrl,
      },
    });
  }

  async remove(usuarioId: string, id: string) {
    await this.prisma.municao.deleteMany({ where: { id, usuarioId } });
    return { ok: true };
  }

  /** Relatório Pro: compras, uso, custo médio e consumo mensal por calibre e por arma. */
  async relatorio(usuarioId: string) {
    await this.planos.exigirPro(usuarioId, 'RELATORIO_MUNICAO');
    const registros = await this.prisma.municao.findMany({ where: { usuarioId }, include: { arma: true }, orderBy: { data: 'asc' } });
    const porCalibre = new Map<string, { calibre: string; comprado: number; usado: number; gasto: number; unidadesComValor: number }>();
    const porArma = new Map<string, { arma: string; calibre: string; disparos: number }>();
    const agora = new Date();
    const meses = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - (11 - i), 1));
      return { mes: d.toISOString().slice(0, 7), disparos: 0, gasto: 0 };
    });
    for (const r of registros) {
      const c = porCalibre.get(r.calibre) ?? { calibre: r.calibre, comprado: 0, usado: 0, gasto: 0, unidadesComValor: 0 };
      const mes = meses.find((m) => m.mes === r.data.toISOString().slice(0, 7));
      if (r.tipoMovimento === 'COMPRA') {
        c.comprado += r.quantidade;
        if (r.valor != null) {
          c.gasto += r.valor;
          c.unidadesComValor += r.quantidade;
          if (mes) mes.gasto += r.valor;
        }
      } else {
        c.usado += r.quantidade;
        if (mes) mes.disparos += r.quantidade;
        if (r.arma) {
          const a = porArma.get(r.arma.id) ?? { arma: `${r.arma.marca} ${r.arma.modelo}`, calibre: r.arma.calibre, disparos: 0 };
          a.disparos += r.quantidade;
          porArma.set(r.arma.id, a);
        }
      }
      porCalibre.set(r.calibre, c);
    }
    return {
      calibres: [...porCalibre.values()].map((c) => ({
        calibre: c.calibre,
        comprado: c.comprado,
        usado: c.usado,
        saldo: c.comprado - c.usado,
        gasto: Math.round(c.gasto * 100) / 100,
        custoPorDisparo: c.unidadesComValor ? Math.round((c.gasto / c.unidadesComValor) * 100) / 100 : null,
      })),
      armas: [...porArma.values()].sort((a, b) => b.disparos - a.disparos),
      meses,
      totalGasto: Math.round([...porCalibre.values()].reduce((s, c) => s + c.gasto, 0) * 100) / 100,
      totalDisparos: [...porCalibre.values()].reduce((s, c) => s + c.usado, 0),
    };
  }

  // Saldo por calibre = total comprado - total usado
  async saldoPorCalibre(usuarioId: string) {
    const registros = await this.prisma.municao.findMany({ where: { usuarioId } });
    const saldos = new Map<string, number>();
    for (const registro of registros) {
      const atual = saldos.get(registro.calibre) ?? 0;
      const delta = registro.tipoMovimento === 'COMPRA' ? registro.quantidade : -registro.quantidade;
      saldos.set(registro.calibre, atual + delta);
    }
    return Array.from(saldos.entries()).map(([calibre, saldo]) => ({ calibre, saldo }));
  }
}
