import { apiClient } from './client';
import { AssinaturaStatus } from './types';

export async function getAssinatura() {
  const { data } = await apiClient.get<AssinaturaStatus>('/assinatura');
  return data;
}

export async function iniciarCheckout(input: { ciclo: 'MENSAL' | 'ANUAL'; cpfCnpj: string }) {
  const { data } = await apiClient.post<{ invoiceUrl: string | null }>('/assinatura/checkout', input);
  return data;
}

export async function cancelarAssinatura() {
  const { data } = await apiClient.post<{ ok: boolean; proAte: string | null }>('/assinatura/cancelar');
  return data;
}

/** true quando a API recusou por ser recurso do plano Pro. */
export function ehBloqueioPro(error: unknown) {
  return !!error && typeof error === 'object' && 'response' in error && (error as { response?: { data?: { code?: string } } }).response?.data?.code === 'PLANO_PRO';
}
