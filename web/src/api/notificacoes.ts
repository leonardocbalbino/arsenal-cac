import { apiClient } from './client';

export interface Notificacao {
  id: string;
  tipo: 'VENCIMENTO' | 'AVISO' | 'MARKETING';
  titulo: string;
  corpo: string;
  link: string | null;
  lidaEm: string | null;
  criadoEm: string;
}

export async function listarNotificacoes() {
  const { data } = await apiClient.get<{ itens: Notificacao[]; naoLidas: number }>('/notificacoes');
  return data;
}

export async function contarNaoLidas() {
  const { data } = await apiClient.get<{ naoLidas: number }>('/notificacoes/nao-lidas');
  return data.naoLidas;
}

export async function marcarTodasLidas() {
  await apiClient.post('/notificacoes/lidas');
}

export async function marcarLida(id: string) {
  await apiClient.post(`/notificacoes/${id}/lida`);
}
