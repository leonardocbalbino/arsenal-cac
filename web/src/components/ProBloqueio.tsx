'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { getPerfil } from '@/api/auth';
import { colors, fonts } from '@/lib/theme';

export function usePlanoPro() {
  const perfil = useQuery({ queryKey: ['perfil'], queryFn: getPerfil });
  return { pro: perfil.data?.plano === 'PRO', carregando: perfil.isLoading };
}

/** Cartão exibido no lugar de um recurso exclusivo do Pro. */
export function ProBloqueio({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <div
      style={{
        border: `1px dashed ${colors.accentWashBorder}`,
        backgroundColor: colors.accentWashBg,
        borderRadius: 14,
        padding: 16,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 200 }}>
        <span style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.16em', color: colors.accentText }}>RECURSO PRO</span>
        <span style={{ fontSize: 14.5, fontWeight: 600, color: colors.text }}>{titulo}</span>
        <span style={{ fontSize: 13, color: colors.textMuted, lineHeight: 1.5 }}>{descricao}</span>
      </div>
      <Link
        href="/app/plano"
        style={{ fontSize: 13, fontWeight: 600, color: colors.onAccent, backgroundColor: colors.accent, padding: '10px 16px', borderRadius: 10, whiteSpace: 'nowrap' }}
      >
        Conhecer o Pro
      </Link>
    </div>
  );
}
