import { apiClient } from './client';
import { AdminStats, AdminUsuarioDetalhe, AdminUsuariosPage, FiltroPlano } from './types';

export type BaseHabitualidade = 'ANO_CIVIL' | 'DATA_FIXA' | 'NASCIMENTO' | 'CR' | 'CRAF' | 'ULTIMOS_MESES';
export interface RegraHabitualidade {
  minimo: number;
  periodoMeses: number;
  base: BaseHabitualidade;
  dataFixa: string | null;
}

export async function getAdminStats() {
  const { data } = await apiClient.get<AdminStats>('/admin/stats');
  return data;
}

export async function getAdminUsuarios(params: { busca?: string; pagina?: number; plano?: FiltroPlano }) {
  const { data } = await apiClient.get<AdminUsuariosPage>('/admin/usuarios', { params });
  return data;
}

export async function getAdminUsuario(id: string) {
  const { data } = await apiClient.get<AdminUsuarioDetalhe>(`/admin/usuarios/${id}`);
  return data;
}

/** ate: AAAA-MM-DD ou null para cortesia sem prazo. */
export async function concederCortesia(id: string, ate: string | null, motivo?: string) {
  const { data } = await apiClient.put<AdminUsuarioDetalhe>(`/admin/usuarios/${id}/cortesia`, { ate, motivo });
  return data;
}

export async function revogarCortesia(id: string) {
  const { data } = await apiClient.delete<AdminUsuarioDetalhe>(`/admin/usuarios/${id}/cortesia`);
  return data;
}

export interface ConfiguracoesAdmin {
  asaas: { apiKey: string | null; ambiente: 'sandbox' | 'producao'; webhookToken: string | null; webhookUrl: string };
  admob: { ativo: boolean; bannerIos: string; bannerAndroid: string; intersticialIos: string; intersticialAndroid: string };
  habitualidade: RegraHabitualidade;
  email: { host: string; porta: string; usuario: string; senha: string | null; remetente: string; configurado: boolean };
  push: { accessToken: string | null };
}

export interface ConfiguracoesInput {
  asaasApiKey?: string;
  asaasAmbiente?: 'sandbox' | 'producao';
  asaasWebhookToken?: string;
  admobAtivo?: boolean;
  admobBannerIos?: string;
  admobBannerAndroid?: string;
  admobIntersticialIos?: string;
  admobIntersticialAndroid?: string;
  habitualidadeMinimo?: number;
  habitualidadePeriodoMeses?: number;
  habitualidadeBase?: BaseHabitualidade;
  habitualidadeDataFixa?: string;
  emailHost?: string;
  emailPorta?: string;
  emailUsuario?: string;
  emailSenha?: string;
  emailRemetente?: string;
  expoAccessToken?: string;
}

export async function getConfiguracoes() {
  const { data } = await apiClient.get<ConfiguracoesAdmin>('/admin/configuracoes');
  return data;
}

export async function salvarConfiguracoes(input: ConfiguracoesInput) {
  const { data } = await apiClient.put<ConfiguracoesAdmin>('/admin/configuracoes', input);
  return data;
}

export async function testarAsaas() {
  const { data } = await apiClient.post<{ ok: boolean; saldo: number }>('/admin/configuracoes/testar-asaas');
  return data;
}

export async function testarEmail(para: string) {
  const { data } = await apiClient.post<{ ok: boolean }>('/admin/configuracoes/testar-email', { para });
  return data;
}

// ── Mensagens ──────────────────────────────────────────────
export type Canal = 'EMAIL' | 'PUSH' | 'APP';
export type Publico = 'TODOS' | 'GRATIS' | 'PRO' | 'INATIVOS' | 'SEM_ARMA' | 'EMAILS';
export type TipoMensagem = 'AVISO' | 'MARKETING';

export interface CampanhaInput {
  tipo: TipoMensagem;
  titulo: string;
  corpo: string;
  link?: string;
  canais: Canal[];
  publico: Publico;
  emails?: string[];
}

export interface Campanha extends Omit<CampanhaInput, 'link' | 'emails'> {
  id: string;
  link: string | null;
  emails: string[];
  status: 'ENVIANDO' | 'CONCLUIDA' | 'ERRO';
  destinatarios: number;
  enviadosEmail: number;
  enviadosPush: number;
  enviadosApp: number;
  falhas: number;
  erro: string | null;
  criadoPorEmail: string | null;
  criadoEm: string;
  concluidaEm: string | null;
}

export interface ResultadoDisparo {
  destinatarios: number;
  enviadosEmail: number;
  enviadosPush: number;
  enviadosApp: number;
  falhas: number;
  erros: string[];
}

export async function listarCampanhas() {
  const { data } = await apiClient.get<Campanha[]>('/admin/campanhas');
  return data;
}

export async function previaCampanha(publico: Publico, tipo: TipoMensagem, emails?: string[]) {
  const { data } = await apiClient.post<{ total: number; optOut: number; alcancaveis: number; comPush: number; emailConfigurado: boolean }>(
    '/admin/campanhas/previa',
    { publico, tipo, emails },
  );
  return data;
}

export async function testarCampanha(input: CampanhaInput) {
  const { data } = await apiClient.post<ResultadoDisparo>('/admin/campanhas/teste', input);
  return data;
}

export async function enviarCampanha(input: CampanhaInput) {
  const { data } = await apiClient.post<Campanha>('/admin/campanhas', input);
  return data;
}

export interface Automacao {
  gatilho: string;
  nome: string;
  quando: string;
  usaDias: boolean;
  rotuloDias: string | null;
  variaveis: string[];
  ativo: boolean;
  dias: number;
  canais: Canal[];
  tipo: TipoMensagem;
  titulo: string;
  corpo: string;
  link: string | null;
  atualizadoEm: string | null;
  envios30Dias: number;
}

export async function listarAutomacoes() {
  const { data } = await apiClient.get<Automacao[]>('/admin/automacoes');
  return data;
}

export async function salvarAutomacao(gatilho: string, input: Partial<Pick<Automacao, 'ativo' | 'dias' | 'canais' | 'tipo' | 'titulo' | 'corpo' | 'link'>>) {
  const { data } = await apiClient.put<Automacao>(`/admin/automacoes/${gatilho}`, input);
  return data;
}

export async function testarAutomacao(gatilho: string) {
  const { data } = await apiClient.post<ResultadoDisparo>(`/admin/automacoes/${gatilho}/teste`);
  return data;
}

export async function executarAutomacoes() {
  const { data } = await apiClient.post<Record<string, number>>('/admin/automacoes/executar');
  return data;
}

// ── Logs ───────────────────────────────────────────────────
export type NivelLog = 'ERRO' | 'AVISO' | 'INFO';
export type OrigemLog = 'API' | 'APP' | 'WEB' | 'TAREFA';

export interface LogItem {
  id: string;
  nivel: NivelLog;
  origem: OrigemLog;
  mensagem: string;
  status: number | null;
  metodo: string | null;
  rota: string | null;
  usuarioId: string | null;
  plataforma: string | null;
  versaoApp: string | null;
  criadoEm: string;
  usuario: { id: string; nome: string; email: string } | null;
}

export interface LogDetalhe extends LogItem {
  detalhes: Record<string, unknown> | null;
  stack: string | null;
}

export interface LogsFiltro {
  nivel?: NivelLog;
  origem?: OrigemLog;
  busca?: string;
  periodo?: '1h' | '24h' | '7d' | '30d';
  usuarioId?: string;
  pagina?: number;
}

export async function listarLogs(f: LogsFiltro) {
  const { data } = await apiClient.get<{ total: number; pagina: number; porPagina: number; itens: LogItem[] }>('/admin/logs', { params: f });
  return data;
}

export async function resumoLogs() {
  const { data } = await apiClient.get<{
    erros24h: number;
    avisos24h: number;
    info24h: number;
    serie: { dia: string; erros: number; avisos: number }[];
    principais: { metodo: string | null; rota: string | null; mensagem: string; total: number; ultimo: string }[];
  }>('/admin/logs/resumo');
  return data;
}

export async function detalheLog(id: string) {
  const { data } = await apiClient.get<LogDetalhe>(`/admin/logs/${id}`);
  return data;
}

/** E-mail do admin logado (sugestão de destino do teste). */
export async function getPerfilEmail() {
  const { data } = await apiClient.get<{ email: string }>('/perfil');
  return data.email;
}
