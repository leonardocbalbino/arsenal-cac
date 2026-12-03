import type { PropsWithChildren } from 'react';
import { colors } from '@/lib/theme';
import { Lockup, tagline } from '@/components/brand';

const DESTAQUES = ['Habitualidade com comprovante automático', 'Arsenal, munição e manutenções', 'Alertas de documentos antes de vencer'];

/** Login e cadastro: painel da marca à esquerda, formulário à direita (empilha no celular). */
export function AuthLayout({ children }: PropsWithChildren) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexWrap: 'wrap', backgroundColor: colors.bg }}>
      <div
        style={{
          flex: '1 1 480px',
          minHeight: 360,
          padding: '48px 56px',
          backgroundColor: '#111412',
          borderRight: `1px solid ${colors.borderSoft}`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 40,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <svg width={560} height={560} viewBox="0 0 100 100" aria-hidden="true" style={{ position: 'absolute', right: -180, bottom: -160, opacity: 0.07 }}>
          <circle cx="50" cy="50" r="25" fill="none" stroke={colors.accentText} strokeWidth={2} />
          <path d="M50 13 V30 M50 70 V87 M13 50 H30 M70 50 H87" stroke={colors.onAccent} strokeWidth={2} strokeLinecap="round" />
          <circle cx="50" cy="50" r="2" fill={colors.onAccent} />
        </svg>
        <div style={{ position: 'relative' }}>
          <Lockup size={30} fontSize={18} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 440, position: 'relative' }}>
          <h2 style={{ fontSize: 36, lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.025em', color: colors.text }}>
            Seu acervo CAC em ordem, do treino ao vencimento.
          </h2>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {DESTAQUES.map((d) => (
              <li key={d} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'rgba(236,239,236,0.75)' }}>
                <span aria-hidden style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accentText }} />
                {d}
              </li>
            ))}
          </ul>
        </div>
        <span style={{ ...tagline, color: 'rgba(236,239,236,0.55)', position: 'relative' }}>GESTÃO DO ACERVO CAC</span>
      </div>

      <div style={{ flex: '1 1 420px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 24px' }}>{children}</div>
    </div>
  );
}
