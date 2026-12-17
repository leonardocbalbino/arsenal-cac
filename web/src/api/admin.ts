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
