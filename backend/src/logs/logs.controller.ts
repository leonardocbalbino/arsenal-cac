import { Body, Controller, Headers, HttpCode, Ip, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { LogsService } from './logs.service';

class LogClienteDto {
  @IsIn(['ERRO', 'AVISO', 'INFO']) nivel!: 'ERRO' | 'AVISO' | 'INFO';
  @IsString() @MaxLength(1000) mensagem!: string;
  @IsOptional() @IsString() @MaxLength(8000) stack?: string;
  @IsOptional() @IsString() @MaxLength(300) rota?: string;
  @IsOptional() @IsString() @MaxLength(40) versaoApp?: string;
  @IsOptional() @IsObject() detalhes?: Record<string, unknown>;
}

const LIMITE_POR_MINUTO = 30;

/** Erros que acontecem no app/web (sem resposta da API, tela quebrada...). Login é opcional. */
@Controller('logs')
export class LogsController {
  private janela = new Map<string, { inicio: number; total: number }>();

  constructor(
    private readonly logs: LogsService,
    private readonly jwt: JwtService,
  ) {}

  @Post('cliente')
  @HttpCode(204)
  async registrar(@Body() dto: LogClienteDto, @Headers('authorization') auth?: string, @Headers('x-client-platform') plataforma?: string, @Ip() ip?: string) {
    const chave = ip ?? 'desconhecido';
    const agora = Date.now();
    const j = this.janela.get(chave);
    if (!j || agora - j.inicio > 60_000) this.janela.set(chave, { inicio: agora, total: 1 });
    else if (++j.total > LIMITE_POR_MINUTO) return;
    if (this.janela.size > 5000) this.janela.clear();

    let usuarioId: string | null = null;
    if (auth?.startsWith('Bearer ')) {
      try {
        usuarioId = this.jwt.verify<{ sub: string }>(auth.slice(7)).sub ?? null;
      } catch {
        usuarioId = null;
      }
    }
    const web = plataforma === 'web' || !plataforma;
    await this.logs.registrar({
      nivel: dto.nivel,
      origem: web ? 'WEB' : 'APP',
      mensagem: dto.mensagem,
      stack: dto.stack,
      rota: dto.rota,
      versaoApp: dto.versaoApp,
      plataforma: plataforma ?? null,
      usuarioId,
      detalhes: dto.detalhes,
    });
  }
}
