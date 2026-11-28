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
