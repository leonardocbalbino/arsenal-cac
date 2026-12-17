import { useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Svg, { Path } from 'react-native-svg';
import { Chip, EmptyState, GhostFAB, ScreenTitle, ls } from '@/components/ui';
import { listarDocumentos } from '@/api/documentos';
import { Documento, TipoDocumento } from '@/api/types';
import { colors, fonts } from '@/constants/theme';
import { diasRestantes, formatDataMono, rotuloTipo } from '@/lib/format';

const FILTROS: { chave: string; label: string; tipos: TipoDocumento[] | null }[] = [
  { chave: 'todos', label: 'TODOS', tipos: null },
  { chave: 'cr', label: 'CR · CRAF', tipos: ['CR', 'CRAF'] },
  { chave: 'guias', label: 'GUIAS', tipos: ['GUIA_TRAFEGO'] },
  { chave: 'clube', label: 'CLUBE', tipos: ['TITULO_FILIACAO'] },
  { chave: 'psico', label: 'LAUDOS', tipos: ['EXAME_PSICOLOGICO', 'ATESTADO_SANIDADE'] },
  { chave: 'outros', label: 'OUTROS', tipos: ['COMPROVANTE_RESIDENCIA', 'OUTRO'] },
];

const SIGLA: Record<TipoDocumento, string> = {
  CR: 'CR',
  CRAF: 'CRAF',
  GUIA_TRAFEGO: 'GT',
  ATESTADO_SANIDADE: 'AS',
  EXAME_PSICOLOGICO: 'PSI',
  COMPROVANTE_RESIDENCIA: 'RES',
  TITULO_FILIACAO: 'CLB',
  OUTRO: 'DOC',
};

type Situacao = 'vencido' | 'vencendo' | 'ok' | 'sem';

function situacaoDe(dias: number | null): Situacao {
  if (dias === null) return 'sem';
  if (dias < 0) return 'vencido';
  if (dias <= 30) return 'vencendo';
  return 'ok';
}

const ESTILO: Record<Situacao, { cor: string; fundo: string; borda: string }> = {
  vencido: { cor: colors.danger, fundo: 'rgba(217,127,98,0.12)', borda: 'rgba(217,127,98,0.35)' },
  vencendo: { cor: colors.warn, fundo: 'rgba(201,162,39,0.12)', borda: 'rgba(201,162,39,0.35)' },
  ok: { cor: colors.accentText, fundo: colors.accentWashBg, borda: colors.accentWashBorder },
  sem: { cor: colors.textMuted, fundo: colors.surfaceRaised, borda: colors.borderSoft },
};

function textoValidade(dias: number | null) {
  if (dias === null) return 'SEM VALIDADE';
  if (dias < -1) return `VENCIDO HÁ ${-dias}D`;
  if (dias === -1) return 'VENCEU ONTEM';
  if (dias === 0) return 'VENCE HOJE';
  if (dias === 1) return 'VENCE AMANHÃ';
  if (dias <= 30) return `VENCE EM ${dias}D`;
  return 'VÁLIDO';
}

function vinculo(d: Documento) {
  if (d.arma) return `${d.arma.marca} ${d.arma.modelo}`;
  if (d.clube) return d.clube.nome;
  return d.entidadeAlvo === 'CLUBE' ? 'Clube' : 'Pessoal';
}

function LinhaDocumento({ d, onPress }: { d: Documento; onPress: () => void }) {
  const dias = diasRestantes(d.dataValidade);
  const s = situacaoDe(dias);
  const e = ESTILO[s];
  const extensao = d.arquivoUrl?.split('.').pop()?.toUpperCase();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={`${rotuloTipo[d.tipo]}, ${vinculo(d)}, ${textoValidade(dias).toLowerCase()}`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
        borderWidth: 1,
        borderColor: colors.borderSoft,
        borderLeftWidth: 3,
        borderLeftColor: s === 'sem' ? colors.borderSoft : e.cor,
        borderRadius: 13,
        paddingHorizontal: 12,
        paddingVertical: 12,
      })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: e.fundo, borderWidth: 1, borderColor: e.borda, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.monoSemiBold, fontSize: SIGLA[d.tipo].length > 3 ? 10.5 : 12.5, color: e.cor }}>{SIGLA[d.tipo]}</Text>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontSize: 14.5, fontFamily: fonts.sansSemiBold, color: colors.text }} numberOfLines={1}>
          {rotuloTipo[d.tipo]}
        </Text>
        <Text style={{ fontSize: 12.5, fontFamily: fonts.sans, color: colors.textMuted }} numberOfLines={1}>
          {vinculo(d)}
          {d.numero ? ` · nº ${d.numero}` : ''}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {extensao && (
            <Svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke={colors.textMuted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M21.4 11.1 12.2 20.3a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 1 1 5.7 5.7l-9.2 9.2a2 2 0 1 1-2.8-2.8l8.5-8.5" />
            </Svg>
          )}
          <Text style={{ fontSize: 11.5, fontFamily: fonts.sans, color: extensao ? colors.textMuted : colors.textFaint }}>{extensao ? `${extensao} anexado` : 'Sem anexo'}</Text>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 5 }}>
        <View style={{ backgroundColor: e.fundo, borderWidth: 1, borderColor: e.borda, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
          <Text style={{ fontFamily: fonts.monoSemiBold, fontSize: 9.5, letterSpacing: ls(9.5, 0.06), color: e.cor }}>{textoValidade(dias)}</Text>
        </View>
        {!!d.dataValidade && <Text style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.textMuted }}>{formatDataMono(d.dataValidade)}</Text>}
      </View>
    </Pressable>
  );
}

export default function DocumentosListScreen() {
  const router = useRouter();
  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ['documentos'], queryFn: listarDocumentos });
  const [filtro, setFiltro] = useState('todos');

  const documentos = useMemo(() => {
    const ativo = FILTROS.find((f) => f.chave === filtro);
    if (!ativo?.tipos) return data ?? [];
    return (data ?? []).filter((d) => ativo.tipos!.includes(d.tipo));
  }, [data, filtro]);

  const secoes = useMemo(() => {
    const dias = (d: Documento) => diasRestantes(d.dataValidade);
    const porDias = (a: Documento, b: Documento) => (dias(a) ?? 0) - (dias(b) ?? 0);
    const atencao = documentos.filter((d) => ['vencido', 'vencendo'].includes(situacaoDe(dias(d)))).sort(porDias);
    const ok = documentos.filter((d) => situacaoDe(dias(d)) === 'ok').sort(porDias);
    const sem = documentos.filter((d) => d.dataValidade === null);
    const temVencido = atencao.some((d) => (dias(d) ?? 0) < 0);
    return [
      { titulo: 'PRECISA DE ATENÇÃO', cor: temVencido ? colors.danger : colors.warn, data: atencao },
      { titulo: 'EM DIA', cor: colors.accentText, data: ok },
      { titulo: 'SEM VALIDADE', cor: colors.textMuted, data: sem },
    ].filter((s) => s.data.length > 0);
  }, [documentos]);

  const contagem = (tipos: TipoDocumento[] | null) => (tipos ? (data ?? []).filter((d) => tipos.includes(d.tipo)).length : (data?.length ?? 0));

  return (
    <SectionList
      style={{ backgroundColor: colors.bg }}
      sections={secoes}
      keyExtractor={(item) => item.id}
      refreshing={isRefetching || isLoading}
      onRefresh={refetch}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 76, paddingBottom: 24 }}
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      ListHeaderComponent={
        <View style={{ gap: 16, marginBottom: 4 }}>
          <ScreenTitle action={<GhostFAB onPress={() => router.push('/(app)/documentos/novo')} />}>Documentos</ScreenTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
            {FILTROS.map((f) => {
              const n = contagem(f.tipos);
              if (f.tipos && n === 0) return null;
              return <Chip key={f.chave} label={`${f.label} · ${n}`} active={filtro === f.chave} onPress={() => setFiltro(f.chave)} />;
            })}
          </View>
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Text style={{ fontFamily: fonts.monoSemiBold, fontSize: 10.5, letterSpacing: ls(10.5, 0.16), color: section.cor, marginTop: 18, marginBottom: 8 }}>
          {section.titulo} · {section.data.length}
        </Text>
      )}
      ListEmptyComponent={isLoading ? null : <EmptyState message="Nenhum documento cadastrado ainda" />}
      renderItem={({ item }) => <LinhaDocumento d={item} onPress={() => router.push(`/(app)/documentos/${item.id}`)} />}
    />
  );
}
