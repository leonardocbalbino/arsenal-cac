import { apiClient } from './client';
import { AdminStats, AdminUsuariosPage } from './types';

export async function getAdminStats() {
  const { data } = await apiClient.get<AdminStats>('/admin/stats');
  return data;
}

export async function getAdminUsuarios(params: { busca?: string; pagina?: number }) {
  const { data } = await apiClient.get<AdminUsuariosPage>('/admin/usuarios', { params });
  return data;
}

export interface ConfiguracoesAdmin {
  asaas: { apiKey: string | null; ambiente: 'sandbox' | 'producao'; webhookToken: string | null; webhookUrl: string };
  admob: { ativo: boolean; bannerIos: string; bannerAndroid: string; intersticialIos: string; intersticialAndroid: string };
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
