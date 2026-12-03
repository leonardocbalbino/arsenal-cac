import { Body, Controller, Get, Headers, HttpCode, Post, UseGuards } from '@nestjs/common';
import { IsIn, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AssinaturaService, Ciclo } from './assinatura.service';

class CheckoutDto {
  @IsIn(['MENSAL', 'ANUAL'])
  ciclo: Ciclo;

  @IsString()
  cpfCnpj: string;
}

@Controller()
export class PlanosController {
  constructor(private readonly assinatura: AssinaturaService) {}

  @UseGuards(JwtAuthGuard)
  @Get('assinatura')
  status(@CurrentUser() user: { userId: string }) {
    return this.assinatura.status(user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('assinatura/checkout')
  checkout(@CurrentUser() user: { userId: string }, @Body() dto: CheckoutDto) {
    return this.assinatura.checkout(user.userId, dto.ciclo, dto.cpfCnpj);
  }

  @UseGuards(JwtAuthGuard)
  @Post('assinatura/cancelar')
  cancelar(@CurrentUser() user: { userId: string }) {
    return this.assinatura.cancelar(user.userId);
  }

  /** Configurar no painel do Asaas: Integrações → Webhooks → URL https://arsenalativo.com.br/api/webhooks/asaas */
  @Post('webhooks/asaas')
  @HttpCode(200)
  webhook(@Headers('asaas-access-token') token: string | undefined, @Body() corpo: Record<string, unknown>) {
    return this.assinatura.webhook(token, corpo as never);
  }
}
