'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { getPerfil } from '@/api/auth';
import { listarFiliacoes } from '@/api/clubes';
import { listarArmas } from '@/api/armas';
import { colors, fonts } from '@/lib/theme';
import { diasRestantes, formatDataBr } from '@/lib/format';

const CATEGORIAS: Record<string, string> = { ATIRADOR: 'Atirador desportivo', CACADOR: 'Caçador', COLECIONADOR: 'Colecionador' };

interface Campo {
  rotulo: string;
  valor: string | null;
  mono?: boolean;
  destaque?: boolean;
}

interface Carteira {
  id: string;
  aba: string;
  tipo: string;
  titulo: string;
  faixa: string;
  validade: string | null;
  campos: Campo[];
  emissor: string;
  completar?: { href: string; texto: string };
}

function statusValidade(validadeIso: string | null) {
  if (!validadeIso) return null;
  const dias = diasRestantes(validadeIso);
  if (dias === null) return null;
  if (dias < 0) return { texto: 'VENCIDA', cor: '#B4492F', fundo: 'rgba(180,73,47,0.1)' };
  if (dias <= 30) return { texto: `VENCE EM ${dias} DIA${dias === 1 ? '' : 'S'}`, cor: '#8A6400', fundo: 'rgba(176,131,0,0.12)' };
  return { texto: 'VÁLIDA', cor: '#1F5C4A', fundo: 'rgba(31,92,74,0.1)' };
}

export default function CarteirasPage() {
  const router = useRouter();
  const perfil = useQuery({ queryKey: ['perfil'], queryFn: getPerfil });
  const filiacoes = useQuery({ queryKey: ['filiacoes'], queryFn: listarFiliacoes });
  const armas = useQuery({ queryKey: ['armas'], queryFn: listarArmas });
  const [idx, setIdx] = useState(0);

  // Mantém a tela acesa no modo apresentação (Screen Wake Lock, quando o navegador suporta).
  useEffect(() => {
    let wakeLock: { release: () => Promise<void> } | null = null;
    (async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock.request('screen');
        }
      } catch {
        // indisponível neste navegador
      }
    })();
    return () => {
      wakeLock?.release().catch(() => undefined);
    };
  }, []);

  const carteiras = useMemo<Carteira[]>(() => {
    const p = perfil.data;
    const lista: Carteira[] = [];
    if (p) {
      lista.push({
        id: 'cr',
        aba: 'CR',
        tipo: 'Certificado de Registro',
        titulo: p.nome,
        faixa: '#1F5C4A',
        validade: p.crValidade,
        campos: [
          { rotulo: 'Nº do CR', valor: p.crNumero, mono: true, destaque: true },
          { rotulo: 'Validade', valor: p.crValidade ? formatDataBr(p.crValidade) : null, mono: true },
          { rotulo: 'Categoria', valor: p.categoriaCac ? CATEGORIAS[p.categoriaCac] ?? p.categoriaCac : null },
        ],
        emissor: 'Exército Brasileiro · SisFPC',
        completar: !p.crNumero ? { href: '/app/configuracoes', texto: 'Cadastre o número do CR em Configurações' } : undefined,
      });
    }
    for (const f of filiacoes.data ?? []) {
      const local = [f.clube.cidade, f.clube.uf].filter(Boolean).join(' / ');
      lista.push({
        id: `clube-${f.id}`,
        aba: f.clube.nome,
        tipo: 'Filiação a clube de tiro',
        titulo: f.clube.nome,
        faixa: '#2C3E50',
        validade: f.dataValidade,
        campos: [
          { rotulo: 'Associado', valor: p?.nome ?? null },
          { rotulo: 'Nº de sócio', valor: f.numeroSocio, mono: true, destaque: true },
          { rotulo: 'Validade', valor: f.dataValidade ? formatDataBr(f.dataValidade) : null, mono: true },
          { rotulo: 'Filiado desde', valor: f.dataFiliacao ? formatDataBr(f.dataFiliacao) : null, mono: true },
        ],
        emissor: [f.clube.nome, local, f.clube.cbte ? `CBTE ${f.clube.cbte}` : null].filter(Boolean).join(' · '),
        completar: !f.numeroSocio || !f.dataValidade ? { href: '/app/clubes', texto: 'Complete nº de sócio e validade em Clubes' } : undefined,
      });
    }
    for (const a of armas.data ?? []) {
      if (!a.ativa || !a.crafNumero) continue;
      lista.push({
        id: `craf-${a.id}`,
        aba: `CRAF ${a.modelo}`,
        tipo: 'Registro de arma · CRAF',
        titulo: `${a.marca} ${a.modelo}`,
        faixa: '#5A4632',
        validade: a.crafValidade,
        campos: [
          { rotulo: 'Proprietário', valor: p?.nome ?? null },
          { rotulo: 'Nº do CRAF', valor: a.crafNumero, mono: true, destaque: true },
          { rotulo: 'Validade', valor: a.crafValidade ? formatDataBr(a.crafValidade) : null, mono: true },
          { rotulo: 'Calibre', valor: a.calibre, mono: true },
          { rotulo: 'Nº de série', valor: a.numeroSerie, mono: true },
        ],
        emissor: 'Exército Brasileiro · SIGMA',
      });
    }
    return lista;
  }, [perfil.data, filiacoes.data, armas.data]);

  const total = carteiras.length;
  const atualIdx = Math.min(idx, Math.max(0, total - 1));
  const atual = carteiras[atualIdx];
  const status = atual ? statusValidade(atual.validade) : null;

  const ir = useCallback((delta: number) => setIdx((i) => (total ? (Math.min(i, total - 1) + delta + total) % total : 0)), [total]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowRight') ir(1);
      if (e.key === 'ArrowLeft') ir(-1);
      if (e.key === 'Escape') router.back();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ir, router]);

  const sinc = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const carregando = perfil.isLoading || filiacoes.isLoading || armas.isLoading;

  const setaStyle = {
    width: 44,
    height: 44,
    borderRadius: 99,
    border: `1px solid ${colors.walletCardBorder}`,
    backgroundColor: colors.walletCard,
    color: colors.walletText,
    fontSize: 18,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  } as const;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, backgroundColor: colors.walletBg, overflowY: 'auto' }}>
      <div style={{ minHeight: '100%', maxWidth: 560, margin: '0 auto', padding: '28px 20px 32px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span style={{ fontSize: 20, fontWeight: 600, color: colors.walletText, letterSpacing: '-0.02em' }}>Carteiras</span>
            <span style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: colors.walletTextMuted }}>
              Modo apresentação · tela sempre acesa
            </span>
          </div>
          <button
            onClick={() => router.back()}
            aria-label="Fechar"
            style={{ width: 36, height: 36, borderRadius: 99, backgroundColor: colors.walletChip, border: 'none', fontSize: 16, color: colors.walletText }}
          >
            ✕
          </button>
        </header>

        {total > 1 && (
          <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} aria-label="Carteiras disponíveis">
            {carteiras.map((c, i) => {
              const ativa = i === atualIdx;
              return (
                <button
                  key={c.id}
                  onClick={() => setIdx(i)}
                  aria-current={ativa}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 99,
                    border: `1px solid ${ativa ? colors.walletText : colors.walletCardBorder}`,
                    backgroundColor: ativa ? colors.walletText : 'transparent',
                    color: ativa ? colors.walletBg : colors.walletText,
                    fontFamily: fonts.mono,
                    fontSize: 11.5,
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                  }}
                >
                  {c.aba}
                </button>
              );
            })}
          </nav>
        )}

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18 }}>
          {atual ? (
            <article
              style={{
                backgroundColor: colors.walletCard,
                border: `1px solid ${colors.walletCardBorder}`,
                borderRadius: 20,
                overflow: 'hidden',
                boxShadow: '0 24px 48px rgba(20,23,15,0.14)',
              }}
            >
              <div style={{ backgroundColor: atual.faixa, padding: '18px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                  <span style={{ fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>{atual.tipo}</span>
                  <span style={{ fontSize: 22, fontWeight: 600, color: '#fff', letterSpacing: '-0.01em', lineHeight: 1.2 }}>{atual.titulo}</span>
                </div>
                {status && (
                  <span style={{ fontFamily: fonts.mono, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.08em', color: '#fff', border: '1px solid rgba(255,255,255,0.45)', borderRadius: 6, padding: '5px 8px', flexShrink: 0 }}>
                    {status.texto}
                  </span>
                )}
              </div>

              <div style={{ padding: '22px 24px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '18px 20px' }}>
                {atual.campos.map((campo) => (
                  <div key={campo.rotulo} style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: campo.destaque || (!campo.mono && (campo.valor?.length ?? 0) > 18) ? '1 / -1' : undefined }}>
                    <span style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: colors.walletTextFaint }}>{campo.rotulo}</span>
                    <span
                      style={{
                        fontFamily: campo.mono ? fonts.mono : fonts.sans,
                        fontSize: campo.destaque ? 26 : 16,
                        fontWeight: campo.destaque ? 600 : 500,
                        letterSpacing: campo.destaque ? '0.02em' : undefined,
                        color: campo.valor ? colors.walletText : colors.walletTextFaint,
                        wordBreak: 'break-word',
                      }}
                    >
                      {campo.valor ?? 'Não informado'}
                    </span>
                  </div>
                ))}
                <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 4, borderTop: `1px solid ${colors.walletDivider}`, paddingTop: 14 }}>
                  <span style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: colors.walletTextFaint }}>Emissor</span>
                  <span style={{ fontSize: 14, color: colors.walletText }}>{atual.emissor}</span>
                </div>
              </div>

              <div style={{ backgroundColor: 'rgba(20,23,15,0.035)', borderTop: `1px solid ${colors.walletDivider}`, padding: '11px 24px', fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.06em', color: colors.walletTextFaint }}>
                CÓPIA DIGITAL · CONFERIR COM O ORIGINAL · ATUALIZADO {sinc}
              </div>
            </article>
          ) : (
            <article style={{ backgroundColor: colors.walletCard, border: `1px solid ${colors.walletCardBorder}`, borderRadius: 20, padding: 28, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 600, color: colors.walletText }}>{carregando ? 'Carregando…' : 'Nenhuma carteira ainda'}</span>
              {!carregando && (
                <span style={{ fontSize: 14, color: colors.walletTextMuted, lineHeight: 1.5 }}>
                  Cadastre seu CR em <Link href="/app/configuracoes" style={{ color: colors.walletText, textDecoration: 'underline' }}>Configurações</Link>, seus clubes em{' '}
                  <Link href="/app/clubes" style={{ color: colors.walletText, textDecoration: 'underline' }}>Clubes</Link> e o CRAF de cada arma no Arsenal.
                </span>
              )}
            </article>
          )}

          {atual?.completar && (
            <Link href={atual.completar.href} style={{ alignSelf: 'center', fontSize: 13, color: colors.walletTextMuted, textDecoration: 'underline' }}>
              {atual.completar.texto}
            </Link>
          )}

          {total > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
              <button onClick={() => ir(-1)} aria-label="Carteira anterior" style={setaStyle}>
                ‹
              </button>
              <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.walletTextMuted, minWidth: 48, textAlign: 'center' }}>
                {atualIdx + 1} / {total}
              </span>
              <button onClick={() => ir(1)} aria-label="Próxima carteira" style={setaStyle}>
                ›
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
