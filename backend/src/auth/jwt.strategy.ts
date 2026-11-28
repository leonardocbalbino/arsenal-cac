import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: 'USER' | 'ADMIN';
}

const PLATAFORMAS_VALIDAS = new Set(['ios', 'android', 'web']);
// Grava "último acesso" no máximo uma vez a cada 10 min por usuário, pra não
// virar um UPDATE por requisição.
const INTERVALO_REGISTRO_MS = 10 * 60 * 1000;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly ultimoRegistro = new Map<string, number>();

  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') ?? 'dev-secret',
      passReqToCallback: true,
    });
  }

  validate(req: Request, payload: JwtPayload) {
    this.registrarAcesso(payload.sub, req.header('x-client-platform'));
    return { userId: payload.sub, email: payload.email, role: payload.role };
  }

  private registrarAcesso(usuarioId: string, plataformaHeader: string | undefined) {
    const agora = Date.now();
    const anterior = this.ultimoRegistro.get(usuarioId) ?? 0;
    if (agora - anterior < INTERVALO_REGISTRO_MS) return;
    this.ultimoRegistro.set(usuarioId, agora);

    const plataforma = plataformaHeader?.toLowerCase();
    this.prisma.usuario
      .update({
        where: { id: usuarioId },
        data: {
          ultimoAcessoEm: new Date(agora),
          ...(plataforma && PLATAFORMAS_VALIDAS.has(plataforma) ? { ultimaPlataforma: plataforma } : {}),
        },
      })
      // usuário pode ter sido excluído com token ainda válido — não derruba a requisição
      .catch(() => undefined);
  }
}
