import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { PushService } from './push.service';

export const CANAIS = ['EMAIL', 'PUSH', 'APP'] as const;
export type Canal = (typeof CANAIS)[number];
export type TipoMensagem = 'AVISO' | 'MARKETING' | 'VENCIMENTO';

export interface Destinatario {
  id: string;
  nome: string;
  email: string;
  receberMarketing: boolean;
}

export interface Modelo {
  titulo: string;
  corpo: string;
  link?: string | null;
}

export interface ResultadoDisparo {
  destinatarios: number;
  enviadosEmail: number;
  enviadosPush: number;
  enviadosApp: number;
  falhas: number;
  erros: string[];
}

export const SELECT_DESTINATARIO = { id: true, nome: true, email: true, receberMarketing: true } as const;

/** Troca {nome}, {primeiroNome} e as variáveis extras ({dias}, {faltam}...) no texto. */
export function preencher(texto: string, vars: Record<string, string | number | null | undefined>) {
  return texto.replace(/\{(\w+)\}/g, (inteiro, chave: string) => {
    const v = vars[chave];
    return v === undefined || v === null ? inteiro : String(v);
  });
}

export function varsDoUsuario(u: { nome: string; email: string }) {
  const primeiro = u.nome.trim().split(/\s+/)[0] ?? u.nome;
  return { nome: primeiro, nomeCompleto: u.nome, primeiroNome: primeiro, email: u.email };
}

/** Envia a mesma mensagem (personalizada por usuário) pelos canais escolhidos. */
@Injectable()
export class DisparoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly push: PushService,
  ) {}

  async disparar(
    destinatarios: Destinatario[],
    modelo: Modelo,
    canais: Canal[],
    opcoes: { tipo: TipoMensagem; campanhaId?: string; varsExtras?: (u: Destinatario) => Record<string, string | number | null | undefined> },
  ): Promise<ResultadoDisparo> {
    // Marketing respeita o "não quero receber novidades" em todos os canais.
    const lista = opcoes.tipo === 'MARKETING' ? destinatarios.filter((d) => d.receberMarketing) : destinatarios;
    const msgs = lista.map((u) => {
      const vars = { ...varsDoUsuario(u), ...(opcoes.varsExtras?.(u) ?? {}) };
      return { u, titulo: preencher(modelo.titulo, vars), corpo: preencher(modelo.corpo, vars), link: modelo.link ?? null };
    });
    const r: ResultadoDisparo = { destinatarios: lista.length, enviadosEmail: 0, enviadosPush: 0, enviadosApp: 0, falhas: 0, erros: [] };

    if (canais.includes('APP') && msgs.length) {
      const criadas = await this.prisma.notificacao.createMany({
        data: msgs.map((m) => ({ usuarioId: m.u.id, tipo: opcoes.tipo, titulo: m.titulo, corpo: m.corpo, link: m.link, campanhaId: opcoes.campanhaId })),
      });
      r.enviadosApp = criadas.count;
    }

    if (canais.includes('PUSH') && msgs.length) {
      const p = await this.push.enviar(msgs.map((m) => ({ usuarioId: m.u.id, titulo: m.titulo, corpo: m.corpo, link: m.link })));
      r.enviadosPush = p.usuarios;
      r.falhas += p.falhas;
      r.erros.push(...p.erros);
    }

    if (canais.includes('EMAIL') && msgs.length) {
      // Poucos por vez para não estourar o limite do provedor SMTP.
      for (let i = 0; i < msgs.length; i += 3) {
        await Promise.all(
          msgs.slice(i, i + 3).map(async (m) => {
            try {
              await this.email.enviar({
                para: m.u.email,
                titulo: m.titulo,
                corpo: m.corpo,
                link: m.link,
                descadastroUsuarioId: opcoes.tipo === 'MARKETING' ? m.u.id : undefined,
              });
              r.enviadosEmail++;
            } catch (e) {
              r.falhas++;
              r.erros.push((e as Error).message);
            }
          }),
        );
      }
    }
    r.erros = [...new Set(r.erros)].slice(0, 5);
    return r;
  }
}
