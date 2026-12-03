import { Alert, Linking, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getPerfil } from '@/api/auth';
import { useAuthStore } from '@/store/authStore';
import { colors, fonts, ls } from '@/constants/theme';

/**
 * As lojas (Apple 3.1.1 / Google Play Payments) proíbem levar o usuário a pagar
 * conteúdo digital fora da compra no app. Enquanto não houver IAP, o app só
 * informa que o recurso é Pro — sem preço nem link. Ligue apenas se a política
 * permitir (ex.: programa de link externo aprovado na região).
 */
export const PERMITIR_LINK_PAGAMENTO = false;
const URL_PLANO = 'https://arsenalativo.com.br/app/plano';

export function usePlano() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const perfil = useQuery({ queryKey: ['perfil'], queryFn: getPerfil, enabled: !!accessToken, staleTime: 5 * 60 * 1000 });
  return {
    pro: perfil.data?.plano === 'PRO',
    // Enquanto o perfil não carregou, não mostramos anúncios nem bloqueios.
    carregado: !!perfil.data,
    proAte: perfil.data?.proAte ?? null,
  };
}

export function ehBloqueioPro(error: unknown): boolean {
  const data = (error as { response?: { status?: number; data?: { code?: string } } })?.response;
  return data?.status === 403 && data?.data?.code === 'PLANO_PRO';
}

export function avisarRecursoPro(mensagem: string) {
  const botoes: { text: string; style?: 'cancel'; onPress?: () => void }[] = [{ text: 'OK', style: 'cancel' }];
  if (PERMITIR_LINK_PAGAMENTO) botoes.push({ text: 'Conhecer o Pro', onPress: () => Linking.openURL(URL_PLANO) });
  Alert.alert('Recurso do plano Pro', mensagem, botoes);
}

/** Cartão exibido no lugar de um recurso exclusivo do Pro. */
export function ProBloqueio({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <View
      style={{
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.accentWashBorder,
        backgroundColor: colors.accentWashBg,
        borderRadius: 14,
        padding: 15,
        gap: 4,
      }}
    >
      <Text style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: ls(10, 0.16), color: colors.accentText }}>RECURSO PRO</Text>
      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 14.5, color: colors.text }}>{titulo}</Text>
      <Text style={{ fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.textMuted }}>{descricao}</Text>
      {PERMITIR_LINK_PAGAMENTO && (
        <Text onPress={() => Linking.openURL(URL_PLANO)} style={{ fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.accentText, marginTop: 4 }}>
          Conhecer o Pro →
        </Text>
      )}
    </View>
  );
}
