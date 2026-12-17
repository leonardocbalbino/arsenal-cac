import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { registrarPushToken, removerPushToken } from '@/api/notificacoes';

let tokenAtual: string | null = null;

/** Registra o aparelho no servidor para receber as mensagens do Arsenal Ativo.
 * Só roda com a permissão já concedida (pedida na tela inicial). Falhas são silenciosas:
 * sem credenciais de push (FCM/APNs) configuradas, o app segue com os alertas locais. */
export async function registrarPush() {
  if (Platform.OS === 'web') return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('avisos', {
        name: 'Avisos e novidades',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    tokenAtual = data;
    await registrarPushToken(data, Platform.OS);
  } catch {
    // sem push: segue só com notificações locais
  }
}

/** Ao sair da conta, o aparelho deixa de receber as mensagens dela. */
export async function desregistrarPush() {
  if (!tokenAtual) return;
  try {
    await removerPushToken(tokenAtual);
  } catch {
    // ignora
  }
  tokenAtual = null;
}

/** Converte um link da web (/app/...) para a rota do app. */
export function rotaDoLink(link?: string | null): string {
  if (!link) return '/(app)/avisos';
  if (/^https?:\/\//.test(link)) return link;
  const doc = link.match(/^\/app\/documentos\/([\w-]+)/);
  if (doc) return `/(app)/documentos/${doc[1]}`;
  const mapa: Record<string, string> = {
    '/app': '/(app)/(tabs)',
    '/app/habitualidade': '/(app)/(tabs)/habitualidade',
    '/app/arsenal': '/(app)/(tabs)/arsenal',
    '/app/documentos': '/(app)/(tabs)/documentos',
    '/app/vencimentos': '/(app)/(tabs)/vencimentos',
    '/app/municao': '/(app)/(tabs)/municao',
    '/app/clubes': '/(app)/clubes',
    '/app/carteiras': '/(app)/carteiras',
    '/app/configuracoes': '/(app)/configuracoes',
    '/app/plano': '/(app)/configuracoes',
    '/app/avisos': '/(app)/avisos',
  };
  return mapa[link.split('?')[0]] ?? '/(app)/avisos';
}

/** Tocar numa notificação abre a tela do link (ou a caixa de avisos). */
export function useAbrirNotificacao() {
  useEffect(() => {
    const abrir = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const link = r.notification.request.content.data?.link as string | undefined;
      const destino = rotaDoLink(link);
      if (/^https?:\/\//.test(destino)) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      router.push(destino as any);
    };
    Notifications.getLastNotificationResponseAsync().then(abrir).catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(abrir);
    return () => sub.remove();
  }, []);
}
