import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { PrimeirosPassos as Passos } from '@/api/types';
import { MonoLabel, ls } from '@/components/ui';
import { colors, fonts } from '@/constants/theme';
import { loadCache, saveCache } from '@/lib/offlineCache';
import { useTrainingSheetStore } from '@/store/uiStore';

const CACHE_KEY = 'primeiros-passos-ocultos';

type Chave = keyof Passos;

const ETAPAS: { chave: Chave; titulo: string; descricao: string }[] = [
  { chave: 'clube', titulo: 'Clube de tiro', descricao: 'O clube em que você é filiado' },
  { chave: 'cr', titulo: 'CR', descricao: 'Certificado de Registro e validade' },
  { chave: 'arma', titulo: 'Arma e CRAF', descricao: 'Seu acervo com o registro de cada arma' },
  { chave: 'guia', titulo: 'Guia de tráfego', descricao: 'Para transportar a arma até o clube' },
  { chave: 'treino', titulo: 'Primeiro treino', descricao: 'Começa a contar a habitualidade' },
];

function Check() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24">
      <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={colors.onAccent} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Linha lógica de cadastro para quem está começando: clube → CR → arma → guia → treino. */
export function PrimeirosPassos({ passos }: { passos?: Passos }) {
  const router = useRouter();
  const openSheet = useTrainingSheetStore((s) => s.openSheet);
  const [oculto, setOculto] = useState<boolean | null>(null);

  useEffect(() => {
    loadCache<boolean>(CACHE_KEY).then((v) => setOculto(!!v));
  }, []);

  if (!passos || oculto !== false) return null;
  const concluidas = ETAPAS.filter((e) => passos[e.chave]).length;
  if (concluidas === ETAPAS.length) return null;
  const proxima = ETAPAS.find((e) => !passos[e.chave])?.chave;

  function abrir(chave: Chave) {
    if (chave === 'clube') router.push('/(app)/clubes');
    if (chave === 'cr') router.push({ pathname: '/(app)/documentos/novo', params: { tipo: 'CR' } });
    if (chave === 'arma') router.push('/(app)/arsenal/novo');
    if (chave === 'guia') router.push({ pathname: '/(app)/documentos/novo', params: { tipo: 'GUIA_TRAFEGO' } });
    if (chave === 'treino') openSheet();
  }

  function ocultar() {
    setOculto(true);
    saveCache(CACHE_KEY, true);
  }

  return (
    <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accentWashBorder, borderRadius: 18, padding: 18, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ gap: 3 }}>
          <MonoLabel style={{ fontSize: 10.5, letterSpacing: ls(10.5, 0.16), textTransform: 'uppercase' }} color={colors.accentText}>
            Primeiros passos · {concluidas}/{ETAPAS.length}
          </MonoLabel>
          <Text style={{ fontSize: 16, fontFamily: fonts.sansSemiBold, color: colors.text }}>Monte seu cadastro em ordem</Text>
        </View>
        <Pressable onPress={ocultar} hitSlop={10}>
          <Text style={{ fontSize: 12, color: colors.textFaint, fontFamily: fonts.sans }}>Ocultar</Text>
        </Pressable>
      </View>

      <View>
        {ETAPAS.map((etapa, i) => {
          const feito = passos[etapa.chave];
          const atual = etapa.chave === proxima;
          const ultima = i === ETAPAS.length - 1;
          return (
            <Pressable key={etapa.chave} onPress={() => abrir(etapa.chave)} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ alignItems: 'center', width: 24 }}>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: feito ? colors.accent : atual ? colors.accentWashBg : 'transparent',
                    borderWidth: feito ? 0 : 1.5,
                    borderColor: atual ? colors.accentText : colors.border,
                  }}
                >
                  {feito ? (
                    <Check />
                  ) : (
                    <Text style={{ fontFamily: fonts.monoSemiBold, fontSize: 11, color: atual ? colors.accentText : colors.textFaint }}>{i + 1}</Text>
                  )}
                </View>
                {!ultima && <View style={{ width: 1.5, flex: 1, minHeight: 14, backgroundColor: feito ? colors.accent : colors.divider }} />}
              </View>
              <View style={{ flex: 1, paddingBottom: ultima ? 0 : 14, paddingTop: 2, flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 14,
                      fontFamily: fonts.sansMedium,
                      color: feito ? colors.textMuted : colors.text,
                      textDecorationLine: feito ? 'line-through' : 'none',
                    }}
                  >
                    {etapa.titulo}
                  </Text>
                  {!feito && <Text style={{ fontSize: 12, color: colors.textMuted, fontFamily: fonts.sans }}>{etapa.descricao}</Text>}
                </View>
                {atual && <Text style={{ fontFamily: fonts.monoSemiBold, fontSize: 11, color: colors.accentText, paddingTop: 2 }}>COMEÇAR →</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
