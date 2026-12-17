import { Controller, Get, Header, HttpCode, Post, Query } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { tokenDescadastro, URL_PUBLICA } from './email.service';

const pagina = (titulo: string, texto: string) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head>
<body style="margin:0;background:#0D0F0E;color:#EAF3EF;font-family:Segoe UI,Helvetica,Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center">
<div style="max-width:420px;padding:28px;text-align:center"><div style="color:#4E9C82;font-weight:700;letter-spacing:.02em;margin-bottom:18px">ARSENAL ATIVO</div>
<h1 style="font-size:20px">${titulo}</h1><p style="color:#a9b5af;line-height:1.55">${texto}</p>
<a href="${URL_PUBLICA}/app/configuracoes" style="color:#4E9C82">Ajustar preferências</a></div></body></html>`;

/** Link "não quero mais receber novidades" dos e-mails de marketing (sem login). */
@Controller('comunicacao')
export class DescadastroController {
  constructor(private readonly prisma: PrismaService) {}

  private async descadastrar(u?: string, t?: string) {
    if (!u || !t) return false;
    const esperado = Buffer.from(tokenDescadastro(u));
    const recebido = Buffer.from(t);
    if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return false;
    const r = await this.prisma.usuario.updateMany({ where: { id: u }, data: { receberMarketing: false } });
    return r.count > 0;
  }

  @Get('descadastrar')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async pagina(@Query('u') u?: string, @Query('t') t?: string) {
    return (await this.descadastrar(u, t))
      ? pagina('Pronto, você saiu da lista', 'Você não vai mais receber novidades e ofertas. Avisos importantes da sua conta, como vencimentos, continuam chegando.')
      : pagina('Link inválido', 'Não foi possível confirmar o descadastro por este link. Você pode desligar as novidades em Configurações.');
  }

  /** Um clique pelo próprio cliente de e-mail (List-Unsubscribe-Post). */
  @Post('descadastrar')
  @HttpCode(200)
  async umClique(@Query('u') u?: string, @Query('t') t?: string) {
    return { ok: await this.descadastrar(u, t) };
  }
}
