import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as LocalAuthentication from 'expo-local-authentication';
import { BackLink, Button, Card, DateField, Field, ls } from '@/components/ui';
import { excluirConta, getPerfil, updatePerfil } from '@/api/auth';
import { useAuthStore } from '@/store/authStore';
import { useLockStore } from '@/store/lockStore';
import { baixarDossie } from '@/api/relatorios';
import { colors, fonts } from '@/constants/theme';
import { META_HABITUALIDADE_PADRAO } from '@/constants/habitualidade';
import { obterStatusHabitualidade } from '@/api/sessoesTreino';
import { avisarRecursoPro } from '@/lib/plano';
import { formatDataBr } from '@/lib/format';
import { desregistrarPush } from '@/notifications/push';

export default function ConfiguracoesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const signOut = useAuthStore((state) => state.signOut);
  const { biometricEnabled, setBiometricEnabled, unlock } = useLockStore();

  const perfil = useQuery({ queryKey: ['perfil'], queryFn: getPerfil });
  const pro = perfil.data?.plano === 'PRO';
  const [crNumero, setCrNumero] = useState('');
  const [metaHabitualidade, setMetaHabitualidade] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const habitualidade = useQuery({ queryKey: ['habitualidade'], queryFn: obterStatusHabitualidade });
  const minimoPadrao = habitualidade.data?.minimoPadrao ?? META_HABITUALIDADE_PADRAO;
  const porPeriodo = habitualidade.data && habitualidade.data.periodoMeses !== 12 ? `a cada ${habitualidade.data.periodoMeses} meses` : 'por ano';

  useEffect(() => {
    if (!perfil.data) return;
    setCrNumero(perfil.data.crNumero ?? '');
    setMetaHabitualidade(perfil.data.metaHabitualidade != null ? String(perfil.data.metaHabitualidade) : '');
    setDataNascimento(perfil.data.dataNascimento ? perfil.data.dataNascimento.slice(0, 10) : '');
  }, [perfil.data]);

  const salvarPerfil = useMutation({
    mutationFn: updatePerfil,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      queryClient.invalidateQueries({ queryKey: ['habitualidade'] });
    },
  });

  function handleSalvarPerfil() {
    const metaTrimmed = metaHabitualidade.trim();
    salvarPerfil.mutate({
      crNumero,
      metaHabitualidade: metaTrimmed ? Number(metaTrimmed) : null,
      dataNascimento: dataNascimento || null,
    });
  }

  const excluir = useMutation({
    mutationFn: excluirConta,
    onSuccess: () => {
      queryClient.clear();
      signOut();
      router.replace('/(auth)/login');
    },
    onError: () => Alert.alert('Erro', 'Não foi possível excluir a conta agora. Tente novamente.'),
  });

  async function alternarBiometria(valor: boolean) {
    if (valor) {
      const suportado = await LocalAuthentication.hasHardwareAsync();
      const cadastrado = await LocalAuthentication.isEnrolledAsync();
      if (!suportado || !cadastrado) {
        Alert.alert('Biometria indisponível', 'Configure a biometria do aparelho nas configurações do sistema primeiro.');
        return;
      }
      const resultado = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirme para ativar o bloqueio' });
      if (!resultado.success) return;
    }
    await setBiometricEnabled(valor);
    if (valor) unlock();
  }

  function handleLogout() {
    Alert.alert('Sair', 'Deseja realmente sair da conta?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          await desregistrarPush();
          signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  }

  function handleExcluirConta() {
    Alert.alert(
      'Excluir conta',
      'Todos os seus dados serão apagados permanentemente. Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => excluir.mutate() },
      ],
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }}>
      <View style={{ gap: 18, paddingHorizontal: 20, paddingTop: 76, paddingBottom: 30 }}>
        <BackLink label="Início" onPress={() => router.back()} />
        <Text style={{ fontSize: 26, fontFamily: fonts.sansSemiBold, color: colors.text, letterSpacing: ls(26, -0.025) }}>Configurações</Text>

        <Card style={{ gap: 12 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.sansSemiBold, fontSize: 15 }}>Perfil</Text>
          <View style={{ gap: 2 }}>
            <Text style={{ color: colors.textMuted, fontFamily: fonts.sans }}>{perfil.data?.nome}</Text>
            <Text style={{ color: colors.textMuted, fontFamily: fonts.sans }}>{perfil.data?.email}</Text>
          </View>
          <View style={{ gap: 12 }}>
            <Field label="Número do CR" value={crNumero} onChangeText={setCrNumero} placeholder="Atualizar número do CR" />
            <View>
              <Field
                label={`Meta de habitualidade (sessões ${porPeriodo})`}
                value={metaHabitualidade}
                onChangeText={setMetaHabitualidade}
                placeholder={`Padrão: mínimo legal (${minimoPadrao})`}
                keyboardType="number-pad"
              />
              <Text style={{ color: colors.textFaint, fontFamily: fonts.sans, fontSize: 12 }}>
                Deixe em branco para usar o mínimo legal vigente ({minimoPadrao} sessões {porPeriodo}). Cadastre sua própria
                meta se a exigência aplicável a você for diferente.
              </Text>
            </View>
            <View>
              <DateField label="Data de nascimento (opcional)" value={dataNascimento} onChange={setDataNascimento} />
              <Text style={{ color: colors.textFaint, fontFamily: fonts.sans, fontSize: 12, marginTop: -8 }}>
                Usada só para contar a habitualidade quando a norma conta o período a partir do aniversário.
              </Text>
            </View>
            <Button title="Salvar perfil" variant="secondary" onPress={handleSalvarPerfil} loading={salvarPerfil.isPending} />
          </View>
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.sansSemiBold, fontSize: 15 }}>Notificações</Text>
          {([
            ['alertasEmail', 'Alertas de vencimento por e-mail', 'Aviso 90, 30, 15 e 7 dias antes de cada documento vencer.'],
            ['receberMarketing', 'Novidades e ofertas', 'Dicas, novos recursos e promoções. Avisos da sua conta chegam sempre.'],
          ] as const).map(([chave, titulo, descricao]) => (
            <View key={chave} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.text, fontFamily: fonts.sans, fontSize: 14 }}>{titulo}</Text>
                <Text style={{ color: colors.textMuted, fontFamily: fonts.sans, fontSize: 12.5 }}>{descricao}</Text>
              </View>
              <Switch
                value={perfil.data?.[chave] ?? true}
                disabled={salvarPerfil.isPending}
                onValueChange={(v) => salvarPerfil.mutate({ [chave]: v })}
                trackColor={{ true: colors.accent }}
                accessibilityLabel={titulo}
              />
            </View>
          ))}
        </Card>

        <Card style={{ gap: 6 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.sansSemiBold, fontSize: 15 }}>Seu plano: {pro ? 'Pro' : 'Grátis'}</Text>
          <Text style={{ color: colors.textMuted, fontFamily: fonts.sans, fontSize: 13, lineHeight: 19 }}>
            {pro
              ? perfil.data?.proAte
                ? `Acervo ilimitado e sem anúncios até ${formatDataBr(perfil.data.proAte)}.`
                : 'Acervo ilimitado e sem anúncios.'
              : 'Até 2 armas ativas, com anúncios. Documentos, vencimentos, habitualidade e carteiras estão incluídos.'}
          </Text>
        </Card>

        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.sansSemiBold, fontSize: 15 }}>Bloqueio por biometria</Text>
            <Text style={{ color: colors.textMuted, fontFamily: fonts.sans, fontSize: 13 }}>Exige Face ID/digital para abrir o app</Text>
          </View>
          <Switch value={biometricEnabled} onValueChange={alternarBiometria} trackColor={{ true: colors.accent, false: colors.surfaceRaised }} thumbColor={colors.onAccent} />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.sansSemiBold, fontSize: 15 }}>Exportações</Text>
          <Button
            title={pro ? 'Baixar dossiê completo (PDF)' : 'Dossiê completo (PDF) · Pro'}
            variant="secondary"
            onPress={() => (pro ? baixarDossie() : avisarRecursoPro('O dossiê completo em PDF faz parte do plano Pro.'))}
          />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.sansSemiBold, fontSize: 15 }}>Ajuda</Text>
          <Button title="Suporte" variant="secondary" onPress={() => Linking.openURL('https://arsenalativo.com.br/suporte')} />
          <Button title="Política de Privacidade" variant="secondary" onPress={() => Linking.openURL('https://arsenalativo.com.br/privacidade')} />
        </Card>

        <Button title="Sair da conta" variant="danger" onPress={handleLogout} />

        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.sansSemiBold, fontSize: 15 }}>Excluir conta</Text>
          <Text style={{ color: colors.textMuted, fontFamily: fonts.sans, fontSize: 13 }}>
            Apaga permanentemente sua conta e todos os dados: armas, documentos, munição, treinos e alertas. Não dá para desfazer.
          </Text>
          <Button title="Excluir minha conta" variant="danger" onPress={handleExcluirConta} loading={excluir.isPending} />
        </Card>
      </View>
    </ScrollView>
  );
}
