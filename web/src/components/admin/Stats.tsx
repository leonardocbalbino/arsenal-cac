'use client';
import { useState } from 'react';

import { colors, fonts } from '@/lib/theme';

export function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 140,
        backgroundColor: colors.surface,
        border: `1px solid ${colors.borderSoft}`,
        borderRadius: 14,
        padding: '14px 15px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <span style={{ fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: colors.textMuted }}>
        {label}
      </span>
      <span style={{ fontSize: 28, fontWeight: 600, color: colors.text, letterSpacing: '-0.02em' }}>{value}</span>
    </div>
  );
}

export function BarList({ title, items }: { title: string; items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div style={{ backgroundColor: colors.surface, border: `1px solid ${colors.borderSoft}`, borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span style={{ fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: colors.textMuted }}>
        {title}
      </span>
      {items.length === 0 ? (
        <span style={{ color: colors.textMuted, fontSize: 13.5 }}>Sem dados ainda</span>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((item) => (
            <div key={item.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 13, color: colors.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
                <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted, flexShrink: 0 }}>{item.value}</span>
              </div>
              <div style={{ height: 6, borderRadius: 4, backgroundColor: colors.chartBg, overflow: 'hidden' }}>
                <div style={{ width: `${(item.value / max) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: colors.accent }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function rotuloSemana(iso: string) {
  const [, mes, dia] = iso.split('-').map(Number);
  return `${dia} ${MESES_CURTOS[mes - 1]}`;
}

/** Colunas semanais de uma única série. Hover mostra o valor exato da semana;
 * o total do período fica no cabeçalho. */
export function WeeklyBars({ title, unidade, serie }: { title: string; unidade: string; serie: { semana: string; total: number }[] }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const max = Math.max(1, ...serie.map((s) => s.total));
  const total = serie.reduce((acc, s) => acc + s.total, 0);
  const alturaPlot = 140;
  const destaque = ativo != null ? serie[ativo] : null;

  return (
    <div style={{ backgroundColor: colors.surface, border: `1px solid ${colors.borderSoft}`, borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 14, flex: 1, minWidth: 300 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: colors.textMuted }}>{title}</span>
        <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.text }} aria-live="polite">
          {destaque ? `semana de ${rotuloSemana(destaque.semana)}: ${destaque.total} ${unidade}` : `${total} ${unidade} em 12 semanas`}
        </span>
      </div>
      <div
        role="img"
        aria-label={`${title}: ${serie.map((s) => `semana de ${rotuloSemana(s.semana)}, ${s.total}`).join('; ')}`}
        style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: alturaPlot, borderBottom: `1px solid ${colors.divider}` }}
        onMouseLeave={() => setAtivo(null)}
      >
        {serie.map((s, i) => (
          <div
            key={s.semana}
            onMouseEnter={() => setAtivo(i)}
            style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'flex-end', cursor: 'default' }}
          >
            <div
              style={{
                width: '100%',
                height: s.total === 0 ? 2 : `${Math.max(4, (s.total / max) * 100)}%`,
                borderRadius: '4px 4px 0 0',
                backgroundColor: s.total === 0 ? colors.neutralBar : ativo === i ? colors.accentHover : colors.accent,
              }}
            />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: fonts.mono, fontSize: 11, color: colors.textMuted }}>
        <span>{serie[0] ? rotuloSemana(serie[0].semana) : ''}</span>
        <span>esta semana</span>
      </div>
    </div>
  );
}
