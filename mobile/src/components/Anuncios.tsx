import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import mobileAds, { AdEventType, BannerAd, BannerAdSize, InterstitialAd, TestIds } from 'react-native-google-mobile-ads';
import { apiClient } from '@/api/client';
import { usePlano } from '@/lib/plano';
import { colors } from '@/constants/theme';

/**
 * IDs de bloco do AdMob vêm do painel admin (GET /config/app), então dá para
 * trocar sem novo build. Em desenvolvimento usamos sempre os IDs de teste do Google.
 */
interface ConfigApp {
  anuncios: { ativo: boolean; ios: { banner: string; intersticial: string }; android: { banner: string; intersticial: string } };
}

async function getConfigApp() {
  const { data } = await apiClient.get<ConfigApp>('/config/app');
  return data;
}

function useUnidades() {
  const { pro, carregado } = usePlano();
  const config = useQuery({ queryKey: ['config-app'], queryFn: getConfigApp, enabled: carregado && !pro, staleTime: 30 * 60 * 1000 });
  const plataforma = Platform.OS === 'ios' ? 'ios' : 'android';
  const anuncios = config.data?.anuncios;
  const ligado = carregado && !pro && !!anuncios?.ativo;
  return {
    pro,
    banner: ligado ? (__DEV__ ? TestIds.BANNER : anuncios![plataforma].banner) : '',
    intersticial: ligado ? (__DEV__ ? TestIds.INTERSTITIAL : anuncios![plataforma].intersticial) : '',
  };
}

// Só anúncios não personalizados: sem rastreamento entre apps, sem prompt de ATT.
const REQUEST = { requestNonPersonalizedAdsOnly: true };

export const ALTURA_BANNER = 50;

let iniciado: Promise<unknown> | null = null;
function iniciarAds() {
  if (!iniciado) iniciado = mobileAds().initialize().catch(() => null);
  return iniciado;
}

/** Banner fixo acima da tab bar — só para o plano grátis. */
export function BannerAnuncio({ bottom }: { bottom: number }) {
  const { banner } = useUnidades();
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    if (banner) iniciarAds().then(() => setPronto(true));
  }, [banner]);

  if (!banner || !pronto) return null;
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom,
        height: ALTURA_BANNER,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.bg,
        borderTopWidth: 1,
        borderTopColor: colors.borderSoft,
      }}
    >
      <BannerAd unitId={banner} size={BannerAdSize.BANNER} requestOptions={REQUEST} />
    </View>
  );
}

/** Se o banner deve reservar espaço nas telas. */
export function useMostraBanner() {
  return !!useUnidades().banner;
}

// Intersticial: no máximo um a cada 10 minutos, só depois de uma ação concluída.
const INTERVALO_MS = 10 * 60 * 1000;
// Conta a partir da abertura do app: ninguém vê tela cheia nos primeiros minutos.
let ultimoIntersticial = Date.now();
let intersticial: InterstitialAd | null = null;
let intersticialUnidade = '';
let carregado = false;

function prepararIntersticial(unidade: string) {
  if (!unidade || intersticialUnidade === unidade) return;
  intersticialUnidade = unidade;
  carregado = false;
  const ad = InterstitialAd.createForAdRequest(unidade, REQUEST);
  intersticial = ad;
  ad.addAdEventListener(AdEventType.LOADED, () => {
    carregado = true;
  });
  ad.addAdEventListener(AdEventType.CLOSED, () => {
    carregado = false;
    ad.load();
  });
  ad.addAdEventListener(AdEventType.ERROR, () => {
    carregado = false;
  });
  ad.load();
}

/** Pré-carrega o intersticial para usuários do plano grátis. */
export function usePrepararIntersticial() {
  const { intersticial: unidade } = useUnidades();
  useEffect(() => {
    if (unidade) iniciarAds().then(() => prepararIntersticial(unidade));
    else intersticial = null;
  }, [unidade]);
}

/** Mostra o intersticial se houver um carregado e já passou o intervalo mínimo. */
export function talvezMostrarIntersticial(pro: boolean) {
  if (pro || !intersticial || !carregado) return;
  if (Date.now() - ultimoIntersticial < INTERVALO_MS) return;
  ultimoIntersticial = Date.now();
  intersticial.show().catch(() => null);
}
