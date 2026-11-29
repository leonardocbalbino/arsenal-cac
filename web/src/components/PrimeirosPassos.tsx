'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PrimeirosPassos as Passos } from '@/api/types';
import { MonoLabel } from '@/components/ui';
import { colors, fonts } from '@/lib/theme';
import { useTrainingSheetStore } from '@/store/uiStore';

const STORAGE_KEY = 'primeiros-passos-ocultos';

type Chave = keyof Passos;

const ETAPAS: { chave: Chave; titulo: string; descricao: string; href?: string }[] = [
  { chave: 'clube', titulo: 'Clube de tiro', descricao: 'O clube em que você é filiado', href: '/app/clubes' },
  { chave: 'cr', titulo: 'CR', descricao: 'Certificado de Registro e validade', href: '/app/documentos/novo?tipo=CR' },
  { chave: 'arma', titulo: 'Arma e CRAF', descricao: 'Seu acervo com o registro de cada arma', href: '/app/arsenal/novo' },
  { chave: 'guia', titulo: 'Guia de tráfego', descricao: 'Para transportar a arma até o clube', href: '/app/documentos/novo?tipo=GUIA_TRAFEGO' },
  { chave: 'treino', titulo: 'Primeiro treino', descricao: 'Começa a contar a habitualidade' },
];

/** Linha lógica de cadastro para quem está começando: clube → CR → arma → guia → treino. */
export function PrimeirosPassos({ passos }: { passos?: Passos }) {
  const router = useRouter();
  const openSheet = useTrainingSheetStore((s) => s.openSheet);
  const [oculto, setOculto] = useState<boolean | null>(null);

  useEffect(() => {
    setOculto(window.localStorage.getItem(STORAGE_KEY) === '1');
  }, []);

  if (!passos || oculto !== false) return null;
  const concluidas = ETAPAS.filter((e) => passos[e.chave]).length;
  if (concluidas === ETAPAS.length) return null;
  const proxima = ETAPAS.find((e) => !passos[e.chave])?.chave;

  return (
    <section
      style={{ backgroundColor: colors.surface, border: `1px solid ${colors.accentWashBorder}`, borderRadius: 18, padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <MonoLabel style={{ fontSize: 10.5, letterSpacing: '0.16em', textTransform: 'uppercase' }} color={colors.accentText}>
            Primeiros passos · {concluidas}/{ETAPAS.length}
          </MonoLabel>
          <span style={{ fontSize: 16, fontWeight: 600, color: colors.text }}>Monte seu cadastro em ordem</span>
        </div>
        <button
          onClick={() => {
            setOculto(true);
            window.localStorage.setItem(STORAGE_KEY, '1');
          }}
          style={{ background: 'none', border: 'none', fontSize: 12, color: colors.textFaint }}
        >
          Ocultar
        </button>
      </div>

      <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {ETAPAS.map((etapa, i) => {
          const feito = passos[etapa.chave];
          const atual = etapa.chave === proxima;
          const ultima = i === ETAPAS.length - 1;
          return (
            <li key={etapa.chave}>
              <button
                onClick={() => (etapa.href ? router.push(etapa.href) : openSheet())}
                style={{ display: 'flex', gap: 12, width: '100%', background: 'none', border: 'none', padding: 0, textAlign: 'left' }}
              >
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 24, flexShrink: 0, alignSelf: 'stretch' }}>
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: feito ? colors.accent : atual ? colors.accentWashBg : 'transparent',
                      border: feito ? 'none' : `1.5px solid ${atual ? colors.accentText : colors.border}`,
                      fontFamily: fonts.mono,
                      fontWeight: 600,
                      fontSize: 11,
                      color: feito ? colors.onAccent : atual ? colors.accentText : colors.textFaint,
                    }}
                  >
                    {feito ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
                        <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      i + 1
                    )}
                  </span>
                  {!ultima && <span style={{ width: 1.5, flex: 1, minHeight: 14, backgroundColor: feito ? colors.accent : colors.divider }} />}
                </span>
                <span style={{ flex: 1, display: 'flex', gap: 8, alignItems: 'flex-start', paddingTop: 2, paddingBottom: ultima ? 0 : 14 }}>
                  <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 14, fontWeight: 500, color: feito ? colors.textMuted : colors.text, textDecoration: feito ? 'line-through' : 'none' }}>
                      {etapa.titulo}
                    </span>
                    {!feito && <span style={{ fontSize: 12, color: colors.textMuted }}>{etapa.descricao}</span>}
                  </span>
                  {atual && <span style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: 11, color: colors.accentText, paddingTop: 2 }}>COMEÇAR →</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
