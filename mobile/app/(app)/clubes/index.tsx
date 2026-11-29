import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BackLink, Button, Card, DateField, Field, MonoLabel, ls } from '@/components/ui';
import { criarClube, filiar, listarClubes, listarFiliacoes, removerFiliacao } from '@/api/clubes';
import { Clube } from '@/api/types';
import { colors, fonts } from '@/constants/theme';
import { formatDataBr } from '@/lib/format';
import { useToastStore } from '@/store/uiStore';

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export default function ClubesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.showToast);

  const filiacoes = useQuery({ queryKey: ['filiacoes'], queryFn: listarFiliacoes });
  const clubes = useQuery({ queryKey: ['clubes'], queryFn: listarClubes });

  const [formAberto, setFormAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [selecionado, setSelecionado] = useState<Clube | null>(null);
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const [numeroSocio, setNumeroSocio] = useState('');
  const [dataFiliacao, setDataFiliacao] = useState('');
  const [dataValidade, setDataValidade] = useState('');

  const jaFiliado = useMemo(() => new Set((filiacoes.data ?? []).map((f) => f.clubeId)), [filiacoes.data]);

  const sugestoes = useMemo(() => {
    const busca = normalizar(nome);
    if (selecionado || busca.length < 2) return [];
    return (clubes.data ?? []).filter((c) => !jaFiliado.has(c.id) && normalizar(c.nome).includes(busca)).slice(0, 5);
  }, [nome, selecionado, clubes.data, jaFiliado]);

  function limpar() {
    setNome('');
    setSelecionado(null);
    setCidade('');
    setUf('');
    setNumeroSocio('');
    setDataFiliacao('');
    setDataValidade('');
  }

  function invalidar() {
    queryClient.invalidateQueries({ queryKey: ['filiacoes'] });
    queryClient.invalidateQueries({ queryKey: ['clubes'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const salvar = useMutation({
    mutationFn: async () => {
      const clube =
        selecionado ??
        (await criarClube({ nome: nome.trim(), cidade: cidade.trim() || undefined, uf: uf.trim().toUpperCase() || undefined }));
      return filiar({
        clubeId: clube.id,
        numeroSocio: numeroSocio.trim() || undefined,
        dataFiliacao: dataFiliacao || undefined,
        dataValidade: dataValidade || undefined,
      });
    },
    onSuccess: () => {
      invalidar();
      limpar();
      setFormAberto(false);
      showToast('Clube cadastrado');
    },
    onError: (error: any) => Alert.alert('Erro ao salvar', error?.response?.data?.message ?? 'Tente novamente'),
  });

  const remover = useMutation({
    mutationFn: removerFiliacao,
    onSuccess: invalidar,
  });

  function handleSalvar() {
    if (!selecionado && nome.trim().length < 2) {
      Alert.alert('Informe o nome do clube');
      return;
    }
    salvar.mutate();
  }

  function handleRemover(id: string, nomeClube: string) {
    Alert.alert('Remover clube', `Remover a filiação a ${nomeClube}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => remover.mutate(id) },
    ]);
  }

  const lista = filiacoes.data ?? [];

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 18, paddingHorizontal: 20, paddingTop: 76, paddingBottom: 40 }}>
        <BackLink label="Voltar" onPress={() => router.back()} />
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 26, fontFamily: fonts.sansSemiBold, color: colors.text, letterSpacing: ls(26, -0.025) }}>Clubes de tiro</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, fontFamily: fonts.sans, lineHeight: 19 }}>
            Os clubes em que você é filiado aparecem nas Carteiras e no registro de treinos.
          </Text>
        </View>

        {lista.map((f) => (
          <Card key={f.id} style={{ gap: 10 }}>
            <View style={{ gap: 3 }}>
              <Text style={{ fontSize: 16, fontFamily: fonts.sansSemiBold, color: colors.text }}>{f.clube.nome}</Text>
              {(f.clube.cidade || f.clube.uf) && (
                <Text style={{ fontSize: 12.5, color: colors.textMuted, fontFamily: fonts.sans }}>
                  {[f.clube.cidade, f.clube.uf].filter(Boolean).join(' / ')}
                </Text>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 24 }}>
              <View style={{ gap: 3 }}>
                <MonoLabel style={{ fontSize: 9.5, textTransform: 'uppercase' }}>Nº de sócio</MonoLabel>
                <Text style={{ fontFamily: fonts.mono, fontSize: 13, color: colors.text }}>{f.numeroSocio ?? '-'}</Text>
              </View>
              <View style={{ gap: 3 }}>
                <MonoLabel style={{ fontSize: 9.5, textTransform: 'uppercase' }}>Validade</MonoLabel>
                <Text style={{ fontFamily: fonts.mono, fontSize: 13, color: colors.text }}>{f.dataValidade ? formatDataBr(f.dataValidade) : '-'}</Text>
              </View>
            </View>
            <Pressable onPress={() => handleRemover(f.id, f.clube.nome)} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
              <Text style={{ fontSize: 12.5, color: colors.danger, fontFamily: fonts.sansMedium }}>Remover</Text>
            </Pressable>
          </Card>
        ))}

        {!lista.length && !formAberto && !filiacoes.isLoading && (
          <Card>
            <Text style={{ color: colors.textMuted, fontFamily: fonts.sans }}>Nenhum clube cadastrado ainda.</Text>
          </Card>
        )}

        {formAberto ? (
          <Card style={{ gap: 4 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.sansSemiBold, fontSize: 15, marginBottom: 12 }}>Adicionar clube</Text>

            <Field
              label="Nome do clube"
              value={selecionado ? selecionado.nome : nome}
              onChangeText={(t) => {
                setSelecionado(null);
                setNome(t);
              }}
              placeholder="Ex.: Clube de Tiro Esportivo..."
              autoFocus
            />
            {sugestoes.length > 0 && (
              <View style={{ marginTop: -8, marginBottom: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 11, overflow: 'hidden' }}>
                {sugestoes.map((c, i) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelecionado(c)}
                    style={{ padding: 12, backgroundColor: colors.surfaceRaised, borderTopWidth: i ? 1 : 0, borderTopColor: colors.divider }}
                  >
                    <Text style={{ color: colors.text, fontFamily: fonts.sansMedium, fontSize: 14 }}>{c.nome}</Text>
                    {(c.cidade || c.uf) && (
                      <Text style={{ color: colors.textMuted, fontFamily: fonts.sans, fontSize: 12 }}>{[c.cidade, c.uf].filter(Boolean).join(' / ')}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            )}

            {!selecionado && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Field label="Cidade" value={cidade} onChangeText={setCidade} placeholder="Opcional" />
                </View>
                <View style={{ width: 76 }}>
                  <Field label="UF" value={uf} onChangeText={(t) => setUf(t.slice(0, 2))} placeholder="SP" autoCapitalize="characters" />
                </View>
              </View>
            )}

            <Field label="Nº de sócio / matrícula" value={numeroSocio} onChangeText={setNumeroSocio} placeholder="Opcional" />
            <DateField label="Data de filiação" value={dataFiliacao} onChange={setDataFiliacao} placeholder="Opcional" />
            <DateField label="Validade da filiação" value={dataValidade} onChange={setDataValidade} placeholder="Opcional" />

            <View style={{ gap: 10, marginTop: 4 }}>
              <Button title="Salvar clube" onPress={handleSalvar} loading={salvar.isPending} />
              <Button
                title="Cancelar"
                variant="secondary"
                onPress={() => {
                  limpar();
                  setFormAberto(false);
                }}
              />
            </View>
          </Card>
        ) : (
          <Button title={lista.length ? 'Adicionar outro clube' : 'Adicionar clube'} onPress={() => setFormAberto(true)} />
        )}
      </View>
    </ScrollView>
  );
}
