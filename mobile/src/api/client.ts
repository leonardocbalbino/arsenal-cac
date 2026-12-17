import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { useAuthStore } from '@/store/authStore';

// Ajuste EXPO_PUBLIC_API_URL no .env: use 10.0.2.2 no emulador Android,
// o IP da sua máquina na rede local para dispositivo físico, ou localhost no simulador iOS/web.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api';

export const apiClient = axios.create({
  baseURL: API_URL,
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // usado pelo painel admin pra métrica de plataforma (ios/android/web)
  config.headers['X-Client-Platform'] = Platform.OS;
  config.headers['X-App-Version'] = Constants.expoConfig?.version ?? '';
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().signOut();
    } else if (!error.response && error.code !== 'ERR_CANCELED') {
      // Sem resposta (sem internet, timeout, upload interrompido): o servidor nunca fica sabendo.
      import('@/lib/relatarErro').then(({ relatarErro }) =>
        relatarErro(`Falha de rede: ${error.config?.method?.toUpperCase()} ${error.config?.url}`, {
          nivel: 'AVISO',
          detalhes: { codigo: error.code, mensagem: error.message },
        }),
      );
    }
    return Promise.reject(error);
  },
);

/** Resolve um caminho relativo do backend (ex: "/uploads/foto.png") em uma
 * URL absoluta. Arquivos enviados (fotos, anexos) sempre chegam da API como
 * caminho relativo — sem isso, `<Image>`/`<img>` tentam carregar em relação
 * à origem errada e a imagem nunca aparece. */
export function resolveUploadUrl(caminho: string | null | undefined): string | null {
  if (!caminho) return null;
  if (/^https?:\/\//.test(caminho)) return caminho;
  return `${API_URL.replace('/api', '')}${caminho}`;
}
