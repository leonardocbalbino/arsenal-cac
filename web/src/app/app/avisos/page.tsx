'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmptyState, LoadingState, ScreenTitle } from '@/components/ui';
import { listarNotificacoes, marcarLida, marcarTodasLidas, Notificacao } from '@/api/notificacoes';
import { colors, fonts } from '@/lib/theme';

const ROTULO: Record<Notificacao['tipo'], { texto: string; cor: string }> = {
  VENCIMENTO: { texto: 'VENCIMENTO', cor: colors.warn },
  AVISO: { texto: 'AVISO', cor: colors.accentText },
  MARKETING: { texto: 'NOVIDADE', cor: colors.textMuted },
};

function quando(iso: string) {
  const d = new Date(iso);
  const dias = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (dias <= 0) return `hoje, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function AvisosPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const avisos = useQuery({ queryKey: ['notificacoes'], queryFn: listarNotificacoes });

  const lerTodas = useMutation({
    mutationFn: marcarTodasLidas,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificacoes'] });
      queryClient.setQueryData(['notificacoes-nao-lidas'], 0);
    },
  });

  // Abrir a caixa marca tudo como lido (o destaque some na próxima visita).
  const naoLidas = avisos.data?.naoLidas ?? 0;
  useEffect(() => {
    if (naoLidas > 0) {
      const t = setTimeout(() => lerTodas.mutate(), 1500);
      return () => clearTimeout(t);
    }
  }, [naoLidas]); // eslint-disable-line react-hooks/exhaustive-deps

  function abrir(n: Notificacao) {
    if (!n.lidaEm) marcarLida(n.id).catch(() => undefined);
    if (!n.link) return;
    if (/^https?:\/\//.test(n.link)) window.open(n.link, '_blank', 'noopener');
    else router.push(n.link);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ScreenTitle>Avisos</ScreenTitle>
      {!avisos.data ? (
        <LoadingState />
      ) : avisos.data.itens.length === 0 ? (
        <EmptyState message="Nenhum aviso por enquanto. Os alertas de vencimento e as novidades aparecem aqui." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {avisos.data.itens.map((n) => {
            const r = ROTULO[n.tipo] ?? ROTULO.AVISO;
            const nova = !n.lidaEm;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => abrir(n)}
                style={{
                  display: 'flex',
                  gap: 12,
                  textAlign: 'left',
                  width: '100%',
                  padding: '14px 16px',
                  borderRadius: 13,
                  border: `1px solid ${nova ? colors.accentWashBorder : colors.borderSoft}`,
                  backgroundColor: nova ? colors.accentWashBg : colors.surface,
                  cursor: n.link ? 'pointer' : 'default',
                }}
              >
                <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, flexShrink: 0, backgroundColor: nova ? colors.accentText : 'transparent' }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.12em', color: r.cor }}>{r.texto}</span>
                    <span style={{ fontSize: 11.5, color: colors.textFaint }}>{quando(n.criadoEm)}</span>
                  </div>
                  <span style={{ fontSize: 14.5, fontWeight: 600, color: colors.text }}>{n.titulo}</span>
                  <span style={{ fontSize: 13.5, color: colors.textMuted, lineHeight: 1.5, whiteSpace: 'pre-line' }}>{n.corpo}</span>
                </div>
                {n.link && <span style={{ fontSize: 16, color: 'rgba(236,239,236,.3)', alignSelf: 'center' }}>›</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
