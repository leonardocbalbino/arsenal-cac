import Link from 'next/link';
import type { ReactNode } from 'react';
import { colors } from '@/lib/theme';

/** Endereço público de contato — usado nas páginas de suporte e privacidade
 * (e informado nas lojas). Precisa existir como caixa de e-mail ou redirecionamento. */
export const EMAIL_SUPORTE = 'suporte@arsenalativo.com.br';

export function LegalPage({ titulo, atualizadoEm, children }: { titulo: string; atualizadoEm?: string; children: ReactNode }) {
  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh' }}>
      <header style={{ maxWidth: 760, margin: '0 auto', padding: '24px 24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link href="/" style={{ fontSize: 17, fontWeight: 600, color: colors.text }}>
          Arsenal Ativo
        </Link>
        <nav style={{ display: 'flex', gap: 18 }}>
          <Link href="/suporte" style={{ fontSize: 14, color: colors.textMuted }}>
            Suporte
          </Link>
          <Link href="/privacidade" style={{ fontSize: 14, color: colors.textMuted }}>
            Privacidade
          </Link>
          <Link href="/exclusao" style={{ fontSize: 14, color: colors.textMuted }}>
            Excluir conta
          </Link>
        </nav>
      </header>
      <main className="legal" style={{ maxWidth: 760, margin: '0 auto', padding: '48px 24px 80px', color: colors.text, fontSize: 15, lineHeight: 1.7 }}>
        <h1 style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.02em', margin: 0 }}>{titulo}</h1>
        {atualizadoEm && <p style={{ color: colors.textMuted, fontSize: 13.5, marginTop: 8 }}>Última atualização: {atualizadoEm}</p>}
        {children}
      </main>
    </div>
  );
}
