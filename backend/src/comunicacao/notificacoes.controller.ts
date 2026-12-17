import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';

class PushTokenDto {
  @Matches(/^(ExponentPushToken|ExpoPushToken)\[.+\]$/, { message: 'Token de push inválido' })
  token!: string;

  @IsOptional() @IsIn(['ios', 'android']) plataforma?: string;
}

class RemoverTokenDto {
  @IsString() token!: string;
}

/** Caixa de avisos (app e web) e aparelhos para push. */
@UseGuards(JwtAuthGuard)
@Controller('notificacoes')
export class NotificacoesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async listar(@CurrentUser() user: { userId: string }) {
    const [itens, naoLidas] = await Promise.all([
      this.prisma.notificacao.findMany({
        where: { usuarioId: user.userId },
        orderBy: { criadoEm: 'desc' },
        take: 60,
        select: { id: true, tipo: true, titulo: true, corpo: true, link: true, lidaEm: true, criadoEm: true },
      }),
      this.prisma.notificacao.count({ where: { usuarioId: user.userId, lidaEm: null } }),
    ]);
    return { itens, naoLidas };
  }

  @Get('nao-lidas')
  async naoLidas(@CurrentUser() user: { userId: string }) {
    return { naoLidas: await this.prisma.notificacao.count({ where: { usuarioId: user.userId, lidaEm: null } }) };
  }

  @Post('lidas')
  @HttpCode(204)
  async marcarTodas(@CurrentUser() user: { userId: string }) {
    await this.prisma.notificacao.updateMany({ where: { usuarioId: user.userId, lidaEm: null }, data: { lidaEm: new Date() } });
  }

  @Post(':id/lida')
  @HttpCode(204)
  async marcar(@CurrentUser() user: { userId: string }, @Param('id', ParseUUIDPipe) id: string) {
    await this.prisma.notificacao.updateMany({ where: { id, usuarioId: user.userId, lidaEm: null }, data: { lidaEm: new Date() } });
  }

  /** O mesmo aparelho pode trocar de conta: o token passa para o usuário atual. */
  @Post('push-token')
  @HttpCode(204)
  async registrarToken(@CurrentUser() user: { userId: string }, @Body() dto: PushTokenDto) {
    await this.prisma.pushToken.upsert({
      where: { token: dto.token },
      create: { token: dto.token, usuarioId: user.userId, plataforma: dto.plataforma },
      update: { usuarioId: user.userId, plataforma: dto.plataforma },
    });
  }

  @Delete('push-token')
  @HttpCode(204)
  async removerToken(@CurrentUser() user: { userId: string }, @Body() dto: RemoverTokenDto) {
    await this.prisma.pushToken.deleteMany({ where: { token: dto.token, usuarioId: user.userId } });
  }
}
