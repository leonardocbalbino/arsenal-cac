import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { API_URL } from '@/api/client';
import { useAuthStore } from '@/store/authStore';

const VERSAO = `${Constants.expoConfig?.version ?? '?'}`;
let enviados = 0;
const vistos = new Set<string>();

/** Manda um erro do app para o painel de logs (até 20 por sessão, sem repetir). */
export function relatarErro(mensagem: string, extra?: { stack?: string; detalhes?: Record<string, unknown>; nivel?: 'ERRO' | 'AVISO'; rota?: string }) {
  if (enviados >= 20 || vistos.has(mensagem)) return;
  vistos.add(mensagem);
  enviados++;
  const token = useAuthStore.getState().accessToken;
  fetch(`${API_URL}/logs/cliente`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Client-Platform': Platform.OS, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      nivel: extra?.nivel ?? 'ERRO',
      mensagem: mensagem.slice(0, 1000),
      stack: extra?.stack?.slice(0, 8000),
      rota: extra?.rota,
      versaoApp: VERSAO,
      detalhes: { ...extra?.detalhes, sistema: `${Platform.OS} ${Platform.Version}` },
    }),
  }).catch(() => undefined);
}

/** Erros de JavaScript não tratados (tela quebrando, exceção em callback). */
export function instalarRelatorioDeErros() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const EU = (globalThis as any).ErrorUtils;
  if (!EU?.getGlobalHandler) return;
  const anterior = EU.getGlobalHandler();
  EU.setGlobalHandler((erro: Error, fatal?: boolean) => {
    relatarErro(`${fatal ? '[fatal] ' : ''}${erro?.message ?? String(erro)}`, { stack: erro?.stack });
    anterior?.(erro, fatal);
  });
}
