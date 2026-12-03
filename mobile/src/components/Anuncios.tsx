import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import mobileAds, { AdEventType, BannerAd, BannerAdSize, InterstitialAd, TestIds } from 'react-native-google-mobile-ads';
import { usePlano } from '@/lib/plano';
import { colors } from '@/constants/theme';

/**
 * IDs de bloco do AdMob. Em desenvolvimento usamos sempre os IDs de teste do Google.
 * Em produção, se o ID estiver vazio, o anúncio simplesmente não aparece.
 */
const UNIDADES = {
  banner: Platform.select({ ios: '', android: '' }) ?? '',
  intersticial: Platform.select({ ios: '', android: '' }) ?? '',
};

const bannerId = __DEV__ ? TestIds.BANNER : UNIDADES.banner;
const intersticialId = __DEV__ ? TestIds.INTERSTITIAL : UNIDADES.intersticial;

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
  const { pro, carregado } = usePlano();
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    if (carregado && !pro && bannerId) iniciarAds().then(() => setPronto(true));
  }, [carregado, pro]);

  if (!carregado || pro || !bannerId || !pronto) return null;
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
      <BannerAd unitId={bannerId} size={BannerAdSize.BANNER} requestOptions={REQUEST} />
    </View>
  );
}

/** Se o banner deve reservar espaço nas telas. */
export function useMostraBanner() {
  const { pro, carregado } = usePlano();
  return carregado && !pro && !!bannerId;
}

// Intersticial: no máximo um a cada 10 minutos, só depois de uma ação concluída.
const INTERVALO_MS = 10 * 60 * 1000;
// Conta a partir da abertura do app: ninguém vê tela cheia nos primeiros minutos.
let ultimoIntersticial = Date.now();
let intersticial: InterstitialAd | null = null;
let carregado = false;

function prepararIntersticial() {
  if (!intersticialId || intersticial) return;
  intersticial = InterstitialAd.createForAdRequest(intersticialId, REQUEST);
  intersticial.addAdEventListener(AdEventType.LOADED, () => {
    carregado = true;
  });
  intersticial.addAdEventListener(AdEventType.CLOSED, () => {
    carregado = false;
    intersticial?.load();
  });
  intersticial.addAdEventListener(AdEventType.ERROR, () => {
    carregado = false;
  });
  intersticial.load();
}

/** Pré-carrega o intersticial para usuários do plano grátis. */
export function usePrepararIntersticial() {
  const { pro, carregado: perfilCarregado } = usePlano();
  useEffect(() => {
    if (perfilCarregado && !pro) iniciarAds().then(prepararIntersticial);
  }, [perfilCarregado, pro]);
}

/** Mostra o intersticial se houver um carregado e já passou o intervalo mínimo. */
export function talvezMostrarIntersticial(pro: boolean) {
  if (pro || !intersticial || !carregado) return;
  if (Date.now() - ultimoIntersticial < INTERVALO_MS) return;
  ultimoIntersticial = Date.now();
  intersticial.show().catch(() => null);
}
