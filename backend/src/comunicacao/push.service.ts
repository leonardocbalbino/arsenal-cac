import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfiguracoesService } from '../planos/configuracoes.service';

const EXPO_PUSH = 'https://exp.host/--/api/v2/push/send';

interface Ticket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

/** Envio pelo serviço de push do Expo (ele entrega via APNs no iPhone e FCM no Android). */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfiguracoesService,
  ) {}

  /** Envia para todos os aparelhos de cada usuário (uma mensagem por usuário). Retorna quantos usuários receberam e as falhas. */
  async enviar(mensagens: { usuarioId: string; titulo: string; corpo: string; link?: string | null }[]) {
    if (!mensagens.length) return { usuarios: 0, falhas: 0, erros: [] as string[] };
    const porUsuario = new Map(mensagens.map((m) => [m.usuarioId, m]));
    const tokens = await this.prisma.pushToken.findMany({ where: { usuarioId: { in: [...porUsuario.keys()] } }, select: { token: true, usuarioId: true } });
    const accessToken = await this.config.get('expo.accessToken');
    const entregues = new Set<string>();
    const invalidos: string[] = [];
    const erros: string[] = [];
    let falhas = 0;

    for (let i = 0; i < tokens.length; i += 100) {
      const lote = tokens.slice(i, i + 100);
      try {
        const resp = await fetch(EXPO_PUSH, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify(
            lote.map((t) => {
              const msg = porUsuario.get(t.usuarioId)!;
              return {
                to: t.token,
                title: msg.titulo,
                body: msg.corpo.length > 180 ? `${msg.corpo.slice(0, 177)}…` : msg.corpo,
                data: msg.link ? { link: msg.link } : {},
                sound: 'default',
                channelId: 'avisos',
              };
            }),
          ),
        });
        const json = (await resp.json()) as { data?: Ticket[]; errors?: { message: string }[] };
        if (!resp.ok || !json.data) {
          falhas += lote.length;
          erros.push(json.errors?.map((e) => e.message).join('; ') ?? `HTTP ${resp.status}`);
          continue;
        }
        json.data.forEach((ticket, j) => {
          if (ticket.status === 'ok') entregues.add(lote[j].usuarioId);
          else {
            falhas++;
            if (ticket.details?.error === 'DeviceNotRegistered') invalidos.push(lote[j].token);
            else if (ticket.message) erros.push(ticket.message);
          }
        });
      } catch (e) {
        falhas += lote.length;
        erros.push((e as Error).message);
      }
    }
    if (invalidos.length) await this.prisma.pushToken.deleteMany({ where: { token: { in: invalidos } } });
    if (erros.length) this.logger.warn(`Push: ${erros.slice(0, 3).join(' | ')}`);
    return { usuarios: entregues.size, falhas, erros: [...new Set(erros)].slice(0, 5) };
  }
}
