import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';
import { BASES, BasePeriodo, validarRegra } from '../sessoes-treino/habitualidade.config';
import { ConfiguracoesService } from '../planos/configuracoes.service';
import { AsaasService } from '../planos/asaas.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminService, FiltroPlano } from './admin.service';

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
  @IsOptional() @Type(() => Number) @IsInt() habitualidadeMinimo?: number;
  @IsOptional() @Type(() => Number) @IsInt() habitualidadePeriodoMeses?: number;
  @IsOptional() @IsIn([...BASES]) habitualidadeBase?: BasePeriodo;
  @IsOptional() @IsString() habitualidadeDataFixa?: string;
}

class CortesiaDto {
  /** AAAA-MM-DD; null = sem prazo. */
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data inválida (AAAA-MM-DD)' })
  ate!: string | null;

  @IsOptional() @IsString() @MaxLength(200) motivo?: string;
}

const FILTROS_PLANO: FiltroPlano[] = ['ASSINATURA', 'CORTESIA', 'GRATIS', 'ADMIN'];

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
    const mexeuNaRegra = [dto.habitualidadeMinimo, dto.habitualidadePeriodoMeses, dto.habitualidadeBase, dto.habitualidadeDataFixa].some((v) => v !== undefined);
    if (mexeuNaRegra) {
      const atual = await this.config.regraHabitualidade();
      const nova = {
        minimo: dto.habitualidadeMinimo ?? atual.minimo,
        periodoMeses: dto.habitualidadePeriodoMeses ?? atual.periodoMeses,
        base: dto.habitualidadeBase ?? atual.base,
        dataFixa: dto.habitualidadeDataFixa !== undefined ? dto.habitualidadeDataFixa || null : atual.dataFixa,
      };
      const erro = validarRegra(nova);
      if (erro) throw new BadRequestException(erro);
    }
    await this.config.salvar({
      'asaas.apiKey': secreto(dto.asaasApiKey),
      'asaas.ambiente': dto.asaasAmbiente,
      'asaas.webhookToken': secreto(dto.asaasWebhookToken),
      'admob.ativo': dto.admobAtivo === undefined ? undefined : String(dto.admobAtivo),
      'admob.bannerIos': dto.admobBannerIos,
      'admob.bannerAndroid': dto.admobBannerAndroid,
      'admob.intersticialIos': dto.admobIntersticialIos,
      'admob.intersticialAndroid': dto.admobIntersticialAndroid,
      'habitualidade.minimo': dto.habitualidadeMinimo?.toString(),
      'habitualidade.periodoMeses': dto.habitualidadePeriodoMeses?.toString(),
      'habitualidade.base': dto.habitualidadeBase,
      'habitualidade.dataFixa': dto.habitualidadeDataFixa,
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
    @Query('plano') plano?: string,
  ) {
    return this.adminService.listarUsuarios({
      busca,
      plano: FILTROS_PLANO.includes(plano as FiltroPlano) ? (plano as FiltroPlano) : undefined,
      pagina: pagina ? Number(pagina) || 1 : undefined,
      porPagina: porPagina ? Number(porPagina) || 20 : undefined,
    });
  }

  @Get('usuarios/:id')
  detalheUsuario(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.detalheUsuario(id);
  }

  @Put('usuarios/:id/cortesia')
  concederCortesia(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CortesiaDto) {
    return this.adminService.concederCortesia(id, dto.ate, dto.motivo);
  }

  @Delete('usuarios/:id/cortesia')
  revogarCortesia(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.revogarCortesia(id);
  }
}
