import { BadRequestException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AsaasService } from './asaas.service';
import { ConfiguracoesService } from './configuracoes.service';
import { origemPro, planoDe, proValidoAte } from './planos.service';

export const PRECOS = { MENSAL: 9.9, ANUAL: 79.9 } as const;
export type Ciclo = keyof typeof PRECOS;

const DIAS_CARENCIA = 3;

function apenasDigitos(v: string) {
  return v.replace(/\D/g, '');
}

function adicionarCiclo(base: Date, ciclo: Ciclo) {
  const d = new Date(base);
  if (ciclo === 'ANUAL') d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(d.getUTCDate() + DIAS_CARENCIA);
  return d;
}

@Injectable()
export class AssinaturaService {
  private readonly logger = new Logger(AssinaturaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly asaas: AsaasService,
    private readonly config: ConfiguracoesService,
  ) {}

  async status(usuarioId: string) {
    const u = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!u) throw new NotFoundException();
    let assinatura: { status: string; ciclo: string | null; proximoVencimento: string | null; cobrancaPendenteUrl: string | null } | null = null;
    const pagamentosDisponiveis = await this.asaas.configurado();
    if (u.asaasSubscriptionId && pagamentosDisponiveis) {
      try {
        const sub = await this.asaas.buscarAssinatura(u.asaasSubscriptionId);
        const pendente = (await this.asaas.cobrancasDaAssinatura(u.asaasSubscriptionId)).data.find((c) => ['PENDING', 'OVERDUE'].includes(c.status));
        assinatura = {
          status: sub.deleted ? 'CANCELADA' : sub.status,
          ciclo: u.assinaturaCiclo,
          proximoVencimento: sub.deleted ? null : sub.nextDueDate,
          cobrancaPendenteUrl: pendente?.invoiceUrl ?? null,
        };
      } catch {
        assinatura = null;
      }
    }
    return {
      plano: planoDe(u),
      origem: origemPro(u),
      proAte: proValidoAte(u),
      cortesiaAte: u.cortesiaAte,
      precos: PRECOS,
      pagamentosDisponiveis,
      assinatura,
    };
  }

  async checkout(usuarioId: string, ciclo: Ciclo, cpfCnpj: string) {
    const u = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!u) throw new NotFoundException();
    const doc = apenasDigitos(cpfCnpj ?? '');
    if (doc.length !== 11 && doc.length !== 14) throw new BadRequestException('Informe um CPF ou CNPJ válido.');

    // Assinatura existente ainda ativa: devolve a cobrança em aberto em vez de criar outra.
    if (u.asaasSubscriptionId) {
      const sub = await this.asaas.buscarAssinatura(u.asaasSubscriptionId).catch(() => null);
      if (sub && !sub.deleted && sub.status === 'ACTIVE') {
        if (u.assinaturaCiclo === ciclo) {
          const pendente = (await this.asaas.cobrancasDaAssinatura(sub.id)).data.find((c) => ['PENDING', 'OVERDUE'].includes(c.status));
          if (pendente) return { invoiceUrl: pendente.invoiceUrl };
          throw new BadRequestException('Sua assinatura já está ativa e sem cobranças em aberto.');
        }
        await this.asaas.cancelarAssinatura(sub.id); // troca de plano: cancela a anterior
      }
    }

    const customerId =
      u.asaasCustomerId ?? (await this.asaas.criarCliente({ name: u.nome, email: u.email, cpfCnpj: doc, externalReference: u.id })).id;

    const sub = await this.asaas.criarAssinatura({
      customer: customerId,
      value: PRECOS[ciclo],
      cycle: ciclo === 'ANUAL' ? 'YEARLY' : 'MONTHLY',
      description: `Arsenal Ativo Pro · ${ciclo === 'ANUAL' ? 'anual' : 'mensal'}`,
      externalReference: u.id,
    });
    await this.prisma.usuario.update({
      where: { id: u.id },
      data: { asaasCustomerId: customerId, asaasSubscriptionId: sub.id, assinaturaCiclo: ciclo },
    });
    const primeira = (await this.asaas.cobrancasDaAssinatura(sub.id)).data[0];
    return { invoiceUrl: primeira?.invoiceUrl ?? null };
  }

  async cancelar(usuarioId: string) {
    const u = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!u?.asaasSubscriptionId) throw new BadRequestException('Nenhuma assinatura ativa.');
    await this.asaas.cancelarAssinatura(u.asaasSubscriptionId);
    // O Pro continua até o fim do período já pago (proAte).
    return { ok: true, proAte: u.proAte };
  }

  /** Webhook do Asaas: renova/encerra o Pro conforme os eventos de cobrança. */
  async webhook(token: string | undefined, corpo: { event?: string; payment?: { subscription?: string; customer?: string; dueDate?: string; externalReference?: string } }) {
    const esperado = (await this.config.get('asaas.webhookToken')) ?? process.env.ASAAS_WEBHOOK_TOKEN ?? '';
    const recebido = token ?? '';
    if (!esperado || esperado.length !== recebido.length || !timingSafeEqual(Buffer.from(esperado), Buffer.from(recebido))) {
      throw new UnauthorizedException();
    }
    const p = corpo.payment;
    if (!p?.subscription) return { ok: true, ignorado: true };

    const u = await this.prisma.usuario.findFirst({ where: { asaasSubscriptionId: p.subscription } });
    if (!u) {
      this.logger.warn(`Webhook ${corpo.event}: assinatura ${p.subscription} sem usuário`);
      return { ok: true, ignorado: true };
    }

    if (corpo.event === 'PAYMENT_CONFIRMED' || corpo.event === 'PAYMENT_RECEIVED') {
      const ciclo = (u.assinaturaCiclo as Ciclo) ?? 'MENSAL';
      const base = p.dueDate ? new Date(`${p.dueDate}T00:00:00Z`) : new Date();
      const novoFim = adicionarCiclo(base.getTime() > Date.now() ? base : new Date(), ciclo);
      const proAte = u.proAte && u.proAte > novoFim ? u.proAte : novoFim;
      await this.prisma.usuario.update({ where: { id: u.id }, data: { proAte } });
      this.logger.log(`Pro renovado até ${proAte.toISOString()} (${u.id})`);
    } else if (['PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_DELETED'].includes(corpo.event ?? '')) {
      if (corpo.event !== 'PAYMENT_DELETED') {
        await this.prisma.usuario.update({ where: { id: u.id }, data: { proAte: new Date() } });
      }
    }
    return { ok: true };
  }
}
