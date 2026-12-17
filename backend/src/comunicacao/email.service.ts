import { BadRequestException, Injectable } from '@nestjs/common';
import { createHmac } from 'crypto';
import nodemailer from 'nodemailer';
import { ConfiguracoesService } from '../planos/configuracoes.service';

export const URL_PUBLICA = (process.env.PUBLIC_URL ?? 'https://arsenalativo.com.br').replace(/\/$/, '');

export function linkAbsoluto(link?: string | null) {
  if (!link) return null;
  return /^https?:\/\//.test(link) ? link : `${URL_PUBLICA}${link.startsWith('/') ? '' : '/'}${link}`;
}

function escapar(texto: string) {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Token do link "não quero mais receber" (não expira; muda se o JWT_SECRET mudar). */
export function tokenDescadastro(usuarioId: string) {
  return createHmac('sha256', process.env.JWT_SECRET ?? 'dev-secret').update(`descadastro:${usuarioId}`).digest('base64url').slice(0, 32);
}

export interface EmailMensagem {
  para: string;
  titulo: string;
  corpo: string;
  link?: string | null;
  textoBotao?: string;
  /** Marketing leva o link de descadastro. */
  descadastroUsuarioId?: string;
}

@Injectable()
export class EmailService {
  constructor(private readonly config: ConfiguracoesService) {}

  async configurado() {
    return !!((await this.config.get('email.host')) && (await this.config.get('email.remetente')));
  }

  private async transporte() {
    const host = await this.config.get('email.host');
    const remetente = await this.config.get('email.remetente');
    if (!host || !remetente) throw new BadRequestException('E-mail não configurado: preencha o SMTP em Configurações.');
    const porta = Number((await this.config.get('email.porta')) ?? 587) || 587;
    const usuario = await this.config.get('email.usuario');
    const senha = await this.config.get('email.senha');
    const transporter = nodemailer.createTransport({
      host,
      port: porta,
      secure: porta === 465,
      auth: usuario ? { user: usuario, pass: senha ?? '' } : undefined,
      connectionTimeout: 15_000,
    });
    return { transporter, remetente };
  }

  html(m: EmailMensagem) {
    const url = linkAbsoluto(m.link);
    const paragrafos = escapar(m.corpo)
      .split(/\n{2,}/)
      .map((p) => `<p style="margin:0 0 14px;line-height:1.55">${p.replace(/\n/g, '<br>')}</p>`)
      .join('');
    const botao = url
      ? `<p style="margin:22px 0 6px"><a href="${escapar(url)}" style="background:#1F5C4A;color:#EAF3EF;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;display:inline-block">${escapar(m.textoBotao ?? 'Abrir no Arsenal Ativo')}</a></p>`
      : '';
    const descadastro = m.descadastroUsuarioId
      ? `<br><a href="${URL_PUBLICA}/api/comunicacao/descadastrar?u=${m.descadastroUsuarioId}&t=${tokenDescadastro(m.descadastroUsuarioId)}" style="color:#7d8a84">Não quero mais receber novidades por e-mail</a>`
      : '';
    return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#0D0F0E;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#EAF3EF">
<div style="max-width:560px;margin:0 auto;padding:28px 20px">
  <div style="font-weight:700;letter-spacing:.02em;font-size:15px;color:#4E9C82;margin-bottom:22px">ARSENAL ATIVO</div>
  <div style="background:#151917;border:1px solid #232a26;border-radius:14px;padding:24px">
    <h1 style="font-size:20px;margin:0 0 16px;color:#EAF3EF">${escapar(m.titulo)}</h1>
    <div style="font-size:15px;color:#cfd8d3">${paragrafos}</div>${botao}
  </div>
  <p style="font-size:12px;color:#7d8a84;line-height:1.5;margin-top:18px">Você recebe este e-mail porque tem uma conta no Arsenal Ativo (${URL_PUBLICA.replace('https://', '')}).${descadastro}</p>
</div></body></html>`;
  }

  async enviar(m: EmailMensagem) {
    const { transporter, remetente } = await this.transporte();
    const url = linkAbsoluto(m.link);
    const descadastro = m.descadastroUsuarioId
      ? `${URL_PUBLICA}/api/comunicacao/descadastrar?u=${m.descadastroUsuarioId}&t=${tokenDescadastro(m.descadastroUsuarioId)}`
      : null;
    await transporter.sendMail({
      from: remetente,
      to: m.para,
      subject: m.titulo,
      html: this.html(m),
      text: `${m.titulo}\n\n${m.corpo}${url ? `\n\n${url}` : ''}${descadastro ? `\n\nPara não receber mais: ${descadastro}` : ''}`,
      headers: descadastro ? { 'List-Unsubscribe': `<${descadastro}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined,
    });
  }

  async testar(para: string) {
    const { transporter } = await this.transporte();
    await transporter.verify();
    await this.enviar({ para, titulo: 'Teste de e-mail do Arsenal Ativo', corpo: 'Se você recebeu esta mensagem, o envio de e-mails está funcionando.' });
    return { ok: true };
  }
}
