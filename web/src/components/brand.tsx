'use client';

import type { CSSProperties } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import { colors, fonts } from '@/lib/theme';

const TRACOS = 'M50 13 V30 M50 70 V87 M13 50 H30 M70 50 H87';

/** Traço mais grosso em tamanhos pequenos para a mira não sumir. */
function espessura(tamanho: number) {
  if (tamanho >= 64) return 5.5;
  if (tamanho >= 40) return 6.5;
  if (tamanho >= 28) return 7.5;
  if (tamanho >= 20) return 8;
  return 9;
}

/** Símbolo da marca: anel verde + retícula clara. */
export function Mira({ size = 24, anel = colors.accentText, reticula = colors.onAccent, style }: { size?: number; anel?: string; reticula?: string; style?: CSSProperties }) {
  const e = espessura(size);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={style}>
      <circle cx="50" cy="50" r="25" fill="none" stroke={anel} strokeWidth={e} />
      <path d={TRACOS} stroke={reticula} strokeWidth={e} strokeLinecap="round" />
      {size > 18 && <circle cx="50" cy="50" r={e * 0.8} fill={reticula} />}
    </svg>
  );
}

/** Logo horizontal: mira + "Arsenal Ativo". */
export function Lockup({ size = 24, fontSize = 16 }: { size?: number; fontSize?: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: Math.round(size * 0.38) }}>
      <Mira size={size} />
      <span style={{ fontSize, fontWeight: 600, letterSpacing: '-0.01em', color: colors.text }}>Arsenal Ativo</span>
    </span>
  );
}

/** Spinner "mira": o arco do anel gira, a retícula fica parada. */
export function SpinnerMira({ size = 32, label = 'Carregando' }: { size?: number; label?: string }) {
  const e = espessura(size);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label}>
      <circle cx="50" cy="50" r="25" fill="none" stroke="rgba(78,156,130,0.22)" strokeWidth={e} />
      <circle className="aa-ring" cx="50" cy="50" r="25" fill="none" stroke={colors.accentText} strokeWidth={e} strokeLinecap="round" strokeDasharray="48 110" />
      <path d={TRACOS} stroke={colors.onAccent} strokeWidth={e} strokeLinecap="round" />
      {size >= 40 && <circle className="aa-cdot" cx="50" cy="50" r={e * 0.9} fill={colors.onAccent} />}
    </svg>
  );
}

/** Abertura: o anel se desenha enquanto a sessão carrega. */
export function TelaAbertura() {
  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={80} height={80} viewBox="0 0 100 100" role="img" aria-label="Abrindo Arsenal Ativo">
        <circle className="aa-drawring" cx="50" cy="50" r="25" fill="none" stroke={colors.accentText} strokeWidth={5.5} strokeLinecap="round" transform="rotate(-90 50 50)" />
        <path d={TRACOS} stroke={colors.onAccent} strokeWidth={5.5} strokeLinecap="round" />
        <circle cx="50" cy="50" r="5" fill={colors.onAccent} />
      </svg>
    </div>
  );
}

/** Spinner pequeno para botões. */
export function SpinnerBotao({ cor = colors.onAccent, trilho = 'rgba(234,243,239,0.3)' }: { cor?: string; trilho?: string }) {
  return (
    <svg className="aa-btnspin" width={16} height={16} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="none" stroke={trilho} strokeWidth="2" />
      <path d="M8 1.5 A6.5 6.5 0 0 1 14.5 8" fill="none" stroke={cor} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Bloco de skeleton com pulso suave. */
export function Sk({ w, h, r = 6, style }: { w: number | string; h: number; r?: number; style?: CSSProperties }) {
  return <div className="aa-sk" aria-hidden="true" style={{ width: w, height: h, borderRadius: r, flexShrink: 0, ...style }} />;
}

/** 3 linhas de lista em skeleton, a última esmaecida. */
export function SkLista({ linhas = 3, icone = true }: { linhas?: number; icone?: boolean }) {
  const larguras = [['70%', '45%'], ['55%', '35%'], ['62%', '40%']];
  return (
    <div role="status" aria-label="Carregando" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {Array.from({ length: linhas }, (_, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '13px 16px',
            minHeight: 64,
            backgroundColor: colors.surface,
            border: `1px solid ${colors.borderSoft}`,
            borderRadius: 12,
            opacity: i === linhas - 1 && linhas > 1 ? 0.6 : 1,
          }}
        >
          {icone && <Sk w={34} h={34} r={10} />}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <Sk w={larguras[i % 3][0]} h={11} />
            <Sk w={larguras[i % 3][1]} h={9} />
          </div>
          <Sk w={56} h={14} />
        </div>
      ))}
    </div>
  );
}

/** Barra fina no topo enquanto alguma consulta atualiza. */
export function BarraTopo() {
  const buscando = useIsFetching();
  if (!buscando) return null;
  return (
    <div role="progressbar" aria-label="Atualizando" style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 3, backgroundColor: 'rgba(78,156,130,0.15)', overflow: 'hidden', zIndex: 100 }}>
      <div className="aa-bar" style={{ width: '40%', height: 3, backgroundColor: colors.accentText }} />
    </div>
  );
}

export const tagline = { fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.18em' } as const;
