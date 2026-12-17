import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { CurrentUser } from '../auth/current-user.decorator';
import { EmailService } from '../comunicacao/email.service';
import { CampanhasService, PUBLICOS, Publico } from '../comunicacao/campanhas.service';
import { AutomacoesService, GATILHOS, Gatilho } from '../comunicacao/automacoes.service';
import { CANAIS, Canal } from '../comunicacao/disparo.service';
import { LogsService } from '../logs/logs.service';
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
  @IsOptional() @IsString() @MaxLength(200) emailHost?: string;
  @IsOptional() @Matches(/^\d{0,5}$/, { message: 'Porta inválida' }) emailPorta?: string;
  @IsOptional() @IsString() @MaxLength(200) emailUsuario?: string;
  @IsOptional() @IsString() @MaxLength(500) emailSenha?: string;
  @IsOptional() @IsString() @MaxLength(200) emailRemetente?: string;
  @IsOptional() @IsString() @MaxLength(500) expoAccessToken?: string;
}

class TestarEmailDto {
  @IsEmail({}, { message: 'E-mail inválido' }) para!: string;
}

class CampanhaDto {
  @IsIn(['AVISO', 'MARKETING']) tipo!: 'AVISO' | 'MARKETING';
  @IsString() @MaxLength(120) titulo!: string;
  @IsString() @MaxLength(4000) corpo!: string;
  @IsOptional() @IsString() @MaxLength(500) link?: string;
  @IsArray() @IsIn([...CANAIS], { each: true }) canais!: Canal[];
  @IsIn([...PUBLICOS]) publico!: Publico;
  @IsOptional() @IsArray() @ArrayMaxSize(500) @IsEmail({}, { each: true, message: 'Há e-mail inválido na lista' }) emails?: string[];
}

class PreviaDto {
  @IsIn([...PUBLICOS]) publico!: Publico;
  @IsOptional() @IsIn(['AVISO', 'MARKETING']) tipo?: 'AVISO' | 'MARKETING';
  @IsOptional() @IsArray() @IsString({ each: true }) emails?: string[];
}

class AutomacaoDto {
  @IsOptional() @IsBoolean() ativo?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(3650) dias?: number;
  @IsOptional() @IsArray() @IsIn([...CANAIS], { each: true }) canais?: Canal[];
  @IsOptional() @IsIn(['AVISO', 'MARKETING']) tipo?: 'AVISO' | 'MARKETING';
  @IsOptional() @IsString() @MaxLength(120) titulo?: string;
  @IsOptional() @IsString() @MaxLength(4000) corpo?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(500) link?: string | null;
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
    private readonly email: EmailService,
    private readonly campanhas: CampanhasService,
    private readonly automacoes: AutomacoesService,
    private readonly logs: LogsService,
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
      'email.host': dto.emailHost,
      'email.porta': dto.emailPorta,
      'email.usuario': dto.emailUsuario,
      'email.senha': secreto(dto.emailSenha),
      'email.remetente': dto.emailRemetente,
      'expo.accessToken': secreto(dto.expoAccessToken),
    });
    return this.config.paraAdmin();
  }

  @Post('configuracoes/testar-email')
  async testarEmail(@Body() dto: TestarEmailDto) {
    try {
      return await this.email.testar(dto.para);
    } catch (e) {
      if (e instanceof BadRequestException) throw e;
      throw new BadRequestException(`O servidor de e-mail recusou: ${(e as Error).message}`);
    }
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

  // ── Mensagens ─────────────────────────────────────────────
  @Get('campanhas')
  listarCampanhas() {
    return this.campanhas.listar();
  }

  @Post('campanhas/previa')
  previa(@Body() dto: PreviaDto) {
    return this.campanhas.previa(dto.publico, dto.emails, dto.tipo);
  }

  @Post('campanhas/teste')
  testarCampanha(@Body() dto: CampanhaDto, @CurrentUser() admin: { userId: string }) {
    return this.campanhas.teste(dto, admin.userId);
  }

  @Post('campanhas')
  criarCampanha(@Body() dto: CampanhaDto, @CurrentUser() admin: { email: string }) {
    return this.campanhas.criar(dto, admin.email);
  }

  @Get('automacoes')
  listarAutomacoes() {
    return this.automacoes.listar();
  }

  @Put('automacoes/:gatilho')
  salvarAutomacao(@Param('gatilho') gatilho: string, @Body() dto: AutomacaoDto) {
    if (!GATILHOS.includes(gatilho as Gatilho)) throw new NotFoundException();
    return this.automacoes.salvar(gatilho as Gatilho, dto);
  }

  @Post('automacoes/:gatilho/teste')
  testarAutomacao(@Param('gatilho') gatilho: string, @CurrentUser() admin: { userId: string }) {
    if (!GATILHOS.includes(gatilho as Gatilho)) throw new NotFoundException();
    return this.automacoes.testar(gatilho as Gatilho, admin.userId);
  }

  @Post('automacoes/executar')
  executarAutomacoes() {
    return this.automacoes.executar();
  }

  // ── Logs ──────────────────────────────────────────────────
  @Get('logs/resumo')
  resumoLogs() {
    return this.logs.resumo();
  }

  @Get('logs')
  listarLogs(
    @Query('nivel') nivel?: string,
    @Query('origem') origem?: string,
    @Query('busca') busca?: string,
    @Query('status') status?: string,
    @Query('usuarioId') usuarioId?: string,
    @Query('periodo') periodo?: string,
    @Query('pagina') pagina?: string,
  ) {
    const horas = { '1h': 1, '24h': 24, '7d': 168, '30d': 720 }[periodo ?? ''] ?? null;
    return this.logs.listar({
      nivel: ['ERRO', 'AVISO', 'INFO'].includes(nivel ?? '') ? nivel : undefined,
      origem: ['API', 'APP', 'WEB', 'TAREFA'].includes(origem ?? '') ? origem : undefined,
      busca,
      status: status ? Number(status) || undefined : undefined,
      usuarioId: usuarioId || undefined,
      desde: horas ? new Date(Date.now() - horas * 3600_000) : undefined,
      pagina: pagina ? Number(pagina) || 1 : 1,
    });
  }

  @Get('logs/:id')
  async detalheLog(@Param('id', ParseUUIDPipe) id: string) {
    const log = await this.logs.detalhe(id);
    if (!log) throw new NotFoundException('Log não encontrado');
    return log;
  }
}
