import { Body, Controller, Get, Post, Put, Query, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { ConfiguracoesService } from '../planos/configuracoes.service';
import { AsaasService } from '../planos/asaas.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminService } from './admin.service';

const ID_BLOCO = /^(ca-app-pub-\d+\/\d+)?$/;

class ConfiguracoesDto {
  @IsOptional() @IsString() asaasApiKey?: string;
  @IsOptional() @IsIn(['sandbox', 'producao']) asaasAmbiente?: string;
  @IsOptional() @IsString() asaasWebhookToken?: string;
  @IsOptional() @IsBoolean() admobAtivo?: boolean;
  @IsOptional() @Matches(ID_BLOCO, { message: 'ID de bloco inválido (ca-app-pub-…/…)' }) admobBannerIos?: string;
  @IsOptional() @Matches(ID_BLOCO, { message: 'ID de bloco inválido (ca-app-pub-…/…)' }) admobBannerAndroid?: string;
  @IsOptional() @Matches(ID_BLOCO, { message: 'ID de bloco inválido (ca-app-pub-…/…)' }) admobIntersticialIos?: string;
  @IsOptional() @Matches(ID_BLOCO, { message: 'ID de bloco inválido (ca-app-pub-…/…)' }) admobIntersticialAndroid?: string;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly config: ConfiguracoesService,
    private readonly asaas: AsaasService,
  ) {}

  @Get('configuracoes')
  getConfiguracoes() {
    return this.config.paraAdmin();
  }

  /** Campos secretos vazios/ausentes mantêm o valor atual. */
  @Put('configuracoes')
  async salvarConfiguracoes(@Body() dto: ConfiguracoesDto) {
    const secreto = (v?: string) => (v && v.trim() ? v : undefined);
    await this.config.salvar({
      'asaas.apiKey': secreto(dto.asaasApiKey),
      'asaas.ambiente': dto.asaasAmbiente,
      'asaas.webhookToken': secreto(dto.asaasWebhookToken),
      'admob.ativo': dto.admobAtivo === undefined ? undefined : String(dto.admobAtivo),
      'admob.bannerIos': dto.admobBannerIos,
      'admob.bannerAndroid': dto.admobBannerAndroid,
      'admob.intersticialIos': dto.admobIntersticialIos,
      'admob.intersticialAndroid': dto.admobIntersticialAndroid,
    });
    return this.config.paraAdmin();
  }

  @Post('configuracoes/testar-asaas')
  testarAsaas() {
    return this.asaas.testar();
  }

  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  @Get('usuarios')
  listarUsuarios(
    @Query('busca') busca?: string,
    @Query('pagina') pagina?: string,
    @Query('porPagina') porPagina?: string,
  ) {
    return this.adminService.listarUsuarios({
      busca,
      pagina: pagina ? Number(pagina) || 1 : undefined,
      porPagina: porPagina ? Number(porPagina) || 20 : undefined,
    });
  }
}
