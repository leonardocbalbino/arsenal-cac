'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { relatorioMunicao } from '@/api/municao';
import { Card, MonoLabel } from '@/components/ui';
import { ProBloqueio, usePlanoPro } from '@/components/ProBloqueio';
import { colors, fonts } from '@/lib/theme';

const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Relatório de munição (Pro): consumo mensal, custo por disparo e uso por arma. */
export function RelatorioMunicao() {
  const { pro, carregando } = usePlanoPro();
  const rel = useQuery({ queryKey: ['municao-relatorio'], queryFn: relatorioMunicao, enabled: pro });
  const [hover, setHover] = useState<number | null>(null);

  if (carregando) return null;
  if (!pro) {
    return <ProBloqueio titulo="Relatórios de munição" descricao="Consumo por mês, gasto e custo por disparo de cada calibre, e quanto cada arma atirou." />;
  }
  const r = rel.data;
  if (!r) return null;
  const max = Math.max(1, ...r.meses.map((m) => m.disparos));
  const custoMedio = r.calibres.filter((c) => c.custoPorDisparo != null);

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <MonoLabel style={{ fontSize: 10.5, letterSpacing: '0.16em' }}>RELATÓRIO · ÚLTIMOS 12 MESES</MonoLabel>
        <span style={{ fontSize: 13, color: colors.textMuted }}>
          {r.totalDisparos.toLocaleString('pt-BR')} disparos · {brl(r.totalGasto)} em munição
        </span>
      </div>

      <div role="img" aria-label="Disparos por mês nos últimos 12 meses" style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 120, position: 'relative' }}>
        {r.meses.map((m, i) => {
          const mes = Number(m.mes.slice(5, 7)) - 1;
          return (
            <div
              key={m.mes}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end', cursor: 'default' }}
            >
              {hover === i && (
                <span style={{ fontFamily: fonts.mono, fontSize: 10.5, color: colors.text, whiteSpace: 'nowrap' }}>
                  {m.disparos}
                  {m.gasto ? ` · ${brl(m.gasto)}` : ''}
                </span>
              )}
              <div
                style={{
                  width: '100%',
                  height: m.disparos ? Math.max(4, (m.disparos / max) * 84) : 3,
                  backgroundColor: m.disparos ? (hover === i ? colors.accentHover : colors.accent) : colors.chartTrack,
                  borderRadius: '4px 4px 0 0',
                }}
              />
              <span style={{ fontFamily: fonts.mono, fontSize: 9, color: colors.textFaint }}>{MESES[mes]}</span>
            </div>
          );
        })}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.1em', color: colors.textMuted, textAlign: 'right' }}>
              <th style={{ textAlign: 'left', padding: '6px 0', fontWeight: 500 }}>CALIBRE</th>
              <th style={{ padding: '6px 8px', fontWeight: 500 }}>COMPRADO</th>
              <th style={{ padding: '6px 8px', fontWeight: 500 }}>USADO</th>
              <th style={{ padding: '6px 8px', fontWeight: 500 }}>SALDO</th>
              <th style={{ padding: '6px 8px', fontWeight: 500 }}>GASTO</th>
              <th style={{ padding: '6px 0 6px 8px', fontWeight: 500 }}>R$/DISPARO</th>
            </tr>
          </thead>
          <tbody>
            {r.calibres.map((c) => (
              <tr key={c.calibre} style={{ borderTop: `1px solid ${colors.divider}`, color: colors.text, textAlign: 'right', fontFamily: fonts.mono }}>
                <td style={{ textAlign: 'left', padding: '9px 0' }}>{c.calibre}</td>
                <td style={{ padding: '9px 8px' }}>{c.comprado}</td>
                <td style={{ padding: '9px 8px' }}>{c.usado}</td>
                <td style={{ padding: '9px 8px' }}>{c.saldo}</td>
                <td style={{ padding: '9px 8px' }}>{c.gasto ? brl(c.gasto) : '—'}</td>
                <td style={{ padding: '9px 0 9px 8px' }}>{c.custoPorDisparo != null ? brl(c.custoPorDisparo) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!custoMedio.length && (
          <p style={{ fontSize: 12, color: colors.textFaint, marginTop: 8 }}>Informe o valor pago nas compras para calcular o custo por disparo.</p>
        )}
      </div>

      {r.armas.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <MonoLabel style={{ fontSize: 10, letterSpacing: '0.14em' }}>DISPAROS POR ARMA</MonoLabel>
          {r.armas.map((a) => (
            <div key={a.arma} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 140, fontSize: 13, color: colors.text, flexShrink: 0 }}>{a.arma}</span>
              <div style={{ flex: 1, height: 8, backgroundColor: colors.chartTrack, borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ width: `${(a.disparos / Math.max(1, r.armas[0].disparos)) * 100}%`, height: '100%', backgroundColor: colors.accent, borderRadius: 4 }} />
              </div>
              <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted, width: 48, textAlign: 'right' }}>{a.disparos}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
