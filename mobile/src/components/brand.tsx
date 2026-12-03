import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, Text, View, ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts, ls } from '@/constants/theme';

const TRACOS = 'M50 13 V30 M50 70 V87 M13 50 H30 M70 50 H87';
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Traço mais grosso em tamanhos pequenos para a mira não sumir. */
function espessura(tamanho: number) {
  if (tamanho >= 64) return 5.5;
  if (tamanho >= 40) return 6.5;
  if (tamanho >= 28) return 7.5;
  if (tamanho >= 20) return 8;
  return 9;
}

function useLoop(duracao: number, easing = Easing.linear) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: duracao, easing, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [v, duracao, easing]);
  return v;
}

/** Símbolo da marca: anel verde + retícula clara. */
export function Mira({ size = 24, anel = colors.accentText, reticula = colors.onAccent }: { size?: number; anel?: string; reticula?: string }) {
  const e = espessura(size);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="50" r="25" fill="none" stroke={anel} strokeWidth={e} />
      <Path d={TRACOS} stroke={reticula} strokeWidth={e} strokeLinecap="round" />
      {size > 18 && <Circle cx="50" cy="50" r={e * 0.8} fill={reticula} />}
    </Svg>
  );
}

/** Ícone em "tile" (login). */
export function MiraTile({ size = 56 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.22, backgroundColor: colors.surface, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
      <Mira size={size} />
    </View>
  );
}

/** Spinner "mira": o arco do anel gira, a retícula fica parada. */
export function SpinnerMira({ size = 32 }: { size?: number }) {
  const e = espessura(size);
  const giro = useLoop(1100);
  const rotate = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Carregando" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Circle cx="50" cy="50" r="25" fill="none" stroke="rgba(78,156,130,0.22)" strokeWidth={e} />
      </Svg>
      <Animated.View style={{ position: 'absolute', width: size, height: size, transform: [{ rotate }] }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="25" fill="none" stroke={colors.accentText} strokeWidth={e} strokeLinecap="round" strokeDasharray="48 110" />
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Path d={TRACOS} stroke={colors.onAccent} strokeWidth={e} strokeLinecap="round" />
        {size >= 40 && <Circle cx="50" cy="50" r={e * 0.9} fill={colors.onAccent} />}
      </Svg>
    </View>
  );
}

/** Spinner pequeno de botão (arco girando). */
export function SpinnerBotao({ cor = colors.onAccent, trilho = 'rgba(234,243,239,0.3)' }: { cor?: string; trilho?: string }) {
  const giro = useLoop(800);
  const rotate = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View style={{ width: 16, height: 16, transform: [{ rotate }] }}>
      <Svg width={16} height={16} viewBox="0 0 16 16">
        <Circle cx="8" cy="8" r="6.5" fill="none" stroke={trilho} strokeWidth={2} />
        <Path d="M8 1.5 A6.5 6.5 0 0 1 14.5 8" fill="none" stroke={cor} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

/** Abertura: o anel se desenha enquanto fontes e sessão carregam. */
export function TelaAbertura({ comNome = true }: { comNome?: boolean }) {
  const t = useLoop(1800, Easing.bezier(0.6, 0, 0.3, 1));
  const dashOffset = t.interpolate({ inputRange: [0, 0.55, 1], outputRange: [157, 0, 0] });
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      <Svg width={96} height={96} viewBox="0 0 100 100" accessibilityLabel="Abrindo Arsenal Ativo">
        <AnimatedCircle
          cx="50"
          cy="50"
          r="25"
          fill="none"
          stroke={colors.accentText}
          strokeWidth={5.5}
          strokeLinecap="round"
          strokeDasharray="157"
          strokeDashoffset={dashOffset}
          transform="rotate(-90 50 50)"
        />
        <Path d={TRACOS} stroke={colors.onAccent} strokeWidth={5.5} strokeLinecap="round" />
        <Circle cx="50" cy="50" r="5" fill={colors.onAccent} />
      </Svg>
      {comNome && (
        <View style={{ alignItems: 'center', gap: 5 }}>
          {/* Fontes podem não ter carregado ainda: usa a fonte do sistema aqui. */}
          <Text style={{ fontSize: 24, fontWeight: '600', color: colors.text, letterSpacing: -0.5 }}>Arsenal Ativo</Text>
          <Text style={{ fontSize: 10.5, letterSpacing: 1.9, color: 'rgba(236,239,236,0.6)' }}>GESTÃO DO ACERVO CAC</Text>
        </View>
      )}
    </View>
  );
}

/** Cabeçalho pequeno "mira + ARSENAL ATIVO" (Início). */
export function MarcaTopo() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <Mira size={18} />
      <Text style={{ fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: ls(10.5, 0.16), color: 'rgba(236,239,236,0.65)' }}>ARSENAL ATIVO</Text>
    </View>
  );
}

/** Bloco de skeleton com pulso suave. */
export function Sk({ w, h, r = 6, style }: { w: number | `${number}%`; h: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const t = useLoop(1400, Easing.inOut(Easing.ease));
  const opacity = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.55, 1, 0.55] });
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: '#1F2522', opacity }, style]} />;
}

/** 3 linhas de lista em skeleton, a última esmaecida. */
export function SkLista({ linhas = 3, icone = true }: { linhas?: number; icone?: boolean }) {
  const larguras: [`${number}%`, `${number}%`][] = [['70%', '45%'], ['55%', '35%'], ['62%', '40%']];
  return (
    <View accessibilityLabel="Carregando" style={{ gap: 8 }}>
      {Array.from({ length: linhas }, (_, i) => (
        <View
          key={i}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 12,
            paddingHorizontal: 14,
            minHeight: 60,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.borderSoft,
            borderRadius: 12,
            opacity: i === linhas - 1 && linhas > 1 ? 0.6 : 1,
          }}
        >
          {icone && <Sk w={34} h={34} r={10} />}
          <View style={{ flex: 1, gap: 7 }}>
            <Sk w={larguras[i % 3][0]} h={11} />
            <Sk w={larguras[i % 3][1]} h={9} />
          </View>
          <Sk w={52} h={13} />
        </View>
      ))}
    </View>
  );
}

/** Topo das telas de login/cadastro: ícone em tile + "ARSENAL ATIVO", com a mira grande ao fundo. */
export function CabecalhoAuth() {
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', right: -170, top: -150, opacity: 0.06 }}>
        <Svg width={420} height={420} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="25" fill="none" stroke={colors.accentText} strokeWidth={2} />
          <Path d={TRACOS} stroke={colors.onAccent} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </View>
      <View style={{ gap: 18, marginBottom: 6 }}>
        <MiraTile size={56} />
        <Text style={{ fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: ls(10.5, 0.18), color: colors.accentText }}>ARSENAL ATIVO</Text>
      </View>
    </>
  );
}
