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

export function planoDe(proAte: Date | null | undefined): 'PRO' | 'GRATIS' {
  return proAte && proAte.getTime() > Date.now() ? 'PRO' : 'GRATIS';
}

@Injectable()
export class PlanosService {
  constructor(private readonly prisma: PrismaService) {}

  async isPro(usuarioId: string) {
    const u = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { proAte: true, role: true } });
    if (!u) throw new NotFoundException('Usuário não encontrado');
    return u.role === 'ADMIN' || planoDe(u.proAte) === 'PRO';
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
