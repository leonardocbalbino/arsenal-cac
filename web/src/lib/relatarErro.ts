import { API_URL } from '@/api/client';
import { useAuthStore } from '@/store/authStore';

let enviadosNaSessao = 0;
const vistos = new Set<string>();

/** Manda um erro do navegador para o painel de logs (no máximo 20 por sessão, sem repetir). */
export function relatarErro(mensagem: string, extra?: { stack?: string; detalhes?: Record<string, unknown>; nivel?: 'ERRO' | 'AVISO' }) {
  if (typeof window === 'undefined' || enviadosNaSessao >= 20) return;
  const chave = `${mensagem}|${window.location.pathname}`;
  if (vistos.has(chave)) return;
  vistos.add(chave);
  enviadosNaSessao++;
  const token = useAuthStore.getState().accessToken;
  fetch(`${API_URL}/logs/cliente`, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', 'X-Client-Platform': 'web', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      nivel: extra?.nivel ?? 'ERRO',
      mensagem: mensagem.slice(0, 1000),
      stack: extra?.stack?.slice(0, 8000),
      rota: window.location.pathname,
      detalhes: { ...extra?.detalhes, navegador: navigator.userAgent },
    }),
  }).catch(() => undefined);
}

/** Erros de JavaScript não tratados na página. */
export function instalarRelatorioDeErros() {
  if (typeof window === 'undefined') return () => undefined;
  const aoErro = (e: ErrorEvent) => {
    // Extensões do navegador e scripts de terceiros não interessam.
    if (!e.filename || !e.filename.startsWith(window.location.origin)) return;
    relatarErro(e.message || 'Erro de script', { stack: e.error?.stack });
  };
  const aoRejeitar = (e: PromiseRejectionEvent) => {
    const r = e.reason as { message?: string; stack?: string; isAxiosError?: boolean } | undefined;
    if (r?.isAxiosError) return; // falhas de API já ficam registradas no servidor
    relatarErro(r?.message ?? String(e.reason), { stack: r?.stack });
  };
  window.addEventListener('error', aoErro);
  window.addEventListener('unhandledrejection', aoRejeitar);
  return () => {
    window.removeEventListener('error', aoErro);
    window.removeEventListener('unhandledrejection', aoRejeitar);
  };
}
