import { useEffect } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BackLink, EmptyState, ls } from '@/components/ui';
import { listarNotificacoes, marcarTodasLidas, Notificacao } from '@/api/notificacoes';
import { rotaDoLink } from '@/notifications/push';
import { colors, fonts } from '@/constants/theme';

const ROTULO: Record<Notificacao['tipo'], { texto: string; cor: string }> = {
  VENCIMENTO: { texto: 'VENCIMENTO', cor: colors.warn },
  AVISO: { texto: 'AVISO', cor: colors.accentText },
  MARKETING: { texto: 'NOVIDADE', cor: colors.textMuted },
};

function quando(iso: string) {
  const d = new Date(iso);
  const dias = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (dias <= 0) return `hoje, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return d.toLocaleDateString('pt-BR');
}

export default function AvisosScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const avisos = useQuery({ queryKey: ['notificacoes'], queryFn: listarNotificacoes });
  const lerTodas = useMutation({
    mutationFn: marcarTodasLidas,
    onSuccess: () => queryClient.setQueryData(['notificacoes-nao-lidas'], 0),
  });

  const naoLidas = avisos.data?.naoLidas ?? 0;
  useEffect(() => {
    if (naoLidas > 0) {
      const t = setTimeout(() => lerTodas.mutate(), 1500);
      return () => clearTimeout(t);
    }
  }, [naoLidas]); // eslint-disable-line react-hooks/exhaustive-deps

  function abrir(n: Notificacao) {
    if (!n.link) return;
    const destino = rotaDoLink(n.link);
    if (/^https?:\/\//.test(destino)) Linking.openURL(destino);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    else router.push(destino as any);
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 76, paddingBottom: 30 }}
      data={avisos.data?.itens ?? []}
      keyExtractor={(n) => n.id}
      refreshControl={<RefreshControl refreshing={avisos.isRefetching} onRefresh={() => avisos.refetch()} tintColor={colors.accentText} />}
      ListHeaderComponent={
        <View style={{ gap: 18, marginBottom: 8 }}>
          <BackLink label="Início" onPress={() => router.back()} />
          <Text style={{ fontSize: 26, fontFamily: fonts.sansSemiBold, color: colors.text, letterSpacing: ls(26, -0.025) }}>Avisos</Text>
        </View>
      }
      ListEmptyComponent={avisos.data ? <EmptyState message="Nenhum aviso por enquanto. Alertas de vencimento e novidades aparecem aqui." /> : null}
      renderItem={({ item: n }) => {
        const r = ROTULO[n.tipo] ?? ROTULO.AVISO;
        const nova = !n.lidaEm;
        return (
          <Pressable
            onPress={() => abrir(n)}
            style={{
              flexDirection: 'row',
              gap: 12,
              padding: 14,
              borderRadius: 13,
              borderWidth: 1,
              borderColor: nova ? colors.accentWashBorder : colors.borderSoft,
              backgroundColor: nova ? colors.accentWashBg : colors.surface,
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: nova ? colors.accentText : 'transparent' }} />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
                <Text style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: ls(10, 0.12), color: r.cor }}>{r.texto}</Text>
                <Text style={{ fontSize: 11.5, color: colors.textFaint, fontFamily: fonts.sans }}>{quando(n.criadoEm)}</Text>
              </View>
              <Text style={{ fontSize: 14.5, fontFamily: fonts.sansSemiBold, color: colors.text }}>{n.titulo}</Text>
              <Text style={{ fontSize: 13.5, fontFamily: fonts.sans, color: colors.textMuted, lineHeight: 20 }}>{n.corpo}</Text>
            </View>
            {!!n.link && <Text style={{ fontSize: 16, color: 'rgba(236,239,236,.3)', alignSelf: 'center' }}>›</Text>}
          </Pressable>
        );
      }}
    />
  );
}
