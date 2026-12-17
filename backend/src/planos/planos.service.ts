import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Limites do plano gratuito. */
export const LIMITE_ARMAS_GRATIS = 2;

export type RecursoPro = 'ARMAS_ILIMITADAS' | 'DOSSIE_PDF' | 'MANUTENCAO' | 'RELATORIO_MUNICAO';

const MENSAGENS: Record<RecursoPro, string> = {
  ARMAS_ILIMITADAS: `O plano gratuito permite até ${LIMITE_ARMAS_GRATIS} armas. Com o Pro, o acervo é ilimitado.`,
  DOSSIE_PDF: 'O dossiê completo em PDF é um recurso do plano Pro.',
  MANUTENCAO: 'O histórico de manutenção é um recurso do plano Pro.',
  RELATORIO_MUNICAO: 'Os relatórios de munição são um recurso do plano Pro.',
};

type DadosPlano = { proAte?: Date | null; cortesiaAte?: Date | null; role?: string | null };

const ativo = (d?: Date | null) => !!d && d.getTime() > Date.now();

/** Pro vem de três fontes: admin, assinatura paga (proAte, renovado pelo Asaas) ou cortesia do admin. */
export function origemPro(u: DadosPlano): 'ADMIN' | 'ASSINATURA' | 'CORTESIA' | null {
  if (u.role === 'ADMIN') return 'ADMIN';
  if (ativo(u.proAte)) return 'ASSINATURA';
  if (ativo(u.cortesiaAte)) return 'CORTESIA';
  return null;
}

export function planoDe(u: DadosPlano): 'PRO' | 'GRATIS' {
  return origemPro(u) ? 'PRO' : 'GRATIS';
}

/** Fim do acesso Pro mais distante entre assinatura e cortesia (o que o app mostra como "Pro até"). */
export function proValidoAte(u: DadosPlano): Date | null {
  const datas = [u.proAte, u.cortesiaAte].filter((d): d is Date => ativo(d));
  return datas.length ? new Date(Math.max(...datas.map((d) => d.getTime()))) : (u.proAte ?? null);
}

@Injectable()
export class PlanosService {
  constructor(private readonly prisma: PrismaService) {}

  async isPro(usuarioId: string) {
    const u = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { proAte: true, cortesiaAte: true, role: true } });
    if (!u) throw new NotFoundException('Usuário não encontrado');
    return planoDe(u) === 'PRO';
  }

  /** Lança 403 com `code: 'PLANO_PRO'` — o app/web usa o código para mostrar o bloqueio do Pro. */
  async exigirPro(usuarioId: string, recurso: RecursoPro) {
    if (await this.isPro(usuarioId)) return;
    throw new ForbiddenException({ statusCode: 403, code: 'PLANO_PRO', recurso, message: MENSAGENS[recurso] });
  }

  async verificarLimiteArmas(usuarioId: string) {
    if (await this.isPro(usuarioId)) return;
    const total = await this.prisma.arma.count({ where: { usuarioId, ativa: true } });
    if (total >= LIMITE_ARMAS_GRATIS) {
      throw new ForbiddenException({ statusCode: 403, code: 'PLANO_PRO', recurso: 'ARMAS_ILIMITADAS', message: MENSAGENS.ARMAS_ILIMITADAS });
    }
  }
}
