'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Card, MonoLabel } from '@/components/ui';
import { StatTile } from '@/components/admin/Stats';
import { detalheLog, listarLogs, LogsFiltro, NivelLog, OrigemLog, resumoLogs } from '@/api/admin';
import { colors, fonts } from '@/lib/theme';

const COR_NIVEL: Record<NivelLog, string> = { ERRO: colors.danger, AVISO: colors.warn, INFO: colors.textMuted };
const ROTULO_ORIGEM: Record<OrigemLog, string> = { API: 'Servidor', APP: 'App', WEB: 'Web', TAREFA: 'Tarefa agendada' };

function dataHora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function Filtro<T extends string>({ rotulo, valor, opcoes, onChange }: { rotulo: string; valor: T | ''; opcoes: { valor: T | ''; rotulo: string }[]; onChange: (v: T | '') => void }) {
  return (
    <div role="group" aria-label={rotulo} style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ fontSize: 12, color: colors.textFaint, marginRight: 4 }}>{rotulo}</span>
      {opcoes.map((o) => (
        <button
          key={o.valor || 'todos'}
          type="button"
          aria-pressed={valor === o.valor}
          onClick={() => onChange(o.valor)}
          style={{
            padding: '5px 10px',
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 600,
            border: `1px solid ${valor === o.valor ? colors.accentText : colors.borderSoft}`,
            backgroundColor: valor === o.valor ? colors.accentWashBg : colors.surfaceRaised,
            color: valor === o.valor ? colors.text : colors.textMuted,
            cursor: 'pointer',
          }}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <MonoLabel style={{ fontSize: 9.5, letterSpacing: '0.14em' }}>{titulo}</MonoLabel>
      {children}
    </div>
  );
}

function DetalheLog({ id, onFechar, onFiltrarUsuario }: { id: string; onFechar: () => void; onFiltrarUsuario: (id: string) => void }) {
  const log = useQuery({ queryKey: ['admin-log', id], queryFn: () => detalheLog(id) });

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);

  const l = log.data;
  const pre: React.CSSProperties = {
    margin: 0,
    fontFamily: fonts.mono,
    fontSize: 11.5,
    color: colors.text,
    backgroundColor: colors.bg,
    border: `1px solid ${colors.borderSoft}`,
    borderRadius: 10,
    padding: 12,
    overflow: 'auto',
    maxHeight: 320,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Detalhe do log" style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', justifyContent: 'flex-end' }}>
      <div onClick={onFechar} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,.55)' }} />
      <aside
        style={{
          position: 'relative',
          width: 'min(640px, 100%)',
          height: '100%',
          overflowY: 'auto',
          backgroundColor: colors.surface,
          borderLeft: `1px solid ${colors.borderSoft}`,
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 16, fontWeight: 600, color: colors.text }}>Detalhe do evento</span>
          <button type="button" onClick={onFechar} aria-label="Fechar" style={{ background: 'none', border: 'none', color: colors.textMuted, fontSize: 22, cursor: 'pointer' }}>
            ×
          </button>
        </div>
        {!l ? (
          <span style={{ color: colors.textMuted }}>Carregando…</span>
        ) : (
          <>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: fonts.mono, fontSize: 11, fontWeight: 700, color: COR_NIVEL[l.nivel] }}>{l.nivel}</span>
              {l.status && <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.text }}>HTTP {l.status}</span>}
              <span style={{ fontSize: 12.5, color: colors.textMuted }}>{ROTULO_ORIGEM[l.origem]}</span>
              <span style={{ fontSize: 12.5, color: colors.textMuted }}>{dataHora(l.criadoEm)}</span>
            </div>
            <span style={{ fontSize: 15, color: colors.text, lineHeight: 1.5 }}>{l.mensagem}</span>

            {(l.metodo || l.rota) && (
              <Bloco titulo="REQUISIÇÃO">
                <code style={{ fontFamily: fonts.mono, fontSize: 12.5, color: colors.text }}>
                  {l.metodo} {l.rota}
                </code>
              </Bloco>
            )}

            <Bloco titulo="USUÁRIO">
              {l.usuario ? (
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', fontSize: 13.5 }}>
                  <span style={{ color: colors.text }}>
                    {l.usuario.nome} · <span style={{ color: colors.textMuted }}>{l.usuario.email}</span>
                  </span>
                  <Link href={`/admin/usuarios/${l.usuario.id}`} style={{ color: colors.accentText, fontWeight: 600, fontSize: 12.5 }}>
                    Abrir ficha
                  </Link>
                  <button
                    type="button"
                    onClick={() => onFiltrarUsuario(l.usuario!.id)}
                    style={{ background: 'none', border: 'none', padding: 0, color: colors.accentText, fontWeight: 600, fontSize: 12.5, cursor: 'pointer' }}
                  >
                    Ver todos os logs dele
                  </button>
                </div>
              ) : (
                <span style={{ fontSize: 13, color: colors.textMuted }}>Sem usuário identificado (não logado ou erro antes do login)</span>
              )}
            </Bloco>

            <Bloco titulo="APARELHO">
              <span style={{ fontSize: 13, color: colors.text }}>
                {l.plataforma ?? 'desconhecido'}
                {l.versaoApp ? ` · app ${l.versaoApp}` : ''}
              </span>
            </Bloco>

            {l.detalhes && (
              <Bloco titulo="DETALHES (senhas e documentos pessoais ficam ocultos)">
                <pre style={pre}>{JSON.stringify(l.detalhes, null, 2)}</pre>
              </Bloco>
            )}
            {l.stack && (
              <Bloco titulo="STACK">
                <pre style={pre}>{l.stack}</pre>
              </Bloco>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

export function LogsAdmin() {
  const [nivel, setNivel] = useState<NivelLog | ''>('');
  const [origem, setOrigem] = useState<OrigemLog | ''>('');
  const [periodo, setPeriodo] = useState<'1h' | '24h' | '7d' | '30d' | ''>('7d');
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [pagina, setPagina] = useState(1);
  const [aberto, setAberto] = useState<string | null>(null);

  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get('usuario');
    if (u) {
      setUsuarioId(u);
      setPeriodo('30d');
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setBuscaAplicada(busca);
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [busca]);

  const resumo = useQuery({ queryKey: ['admin-logs-resumo'], queryFn: resumoLogs, refetchInterval: 60_000 });
  const filtro: LogsFiltro = {
    nivel: nivel || undefined,
    origem: origem || undefined,
    periodo: periodo || undefined,
    busca: buscaAplicada || undefined,
    usuarioId: usuarioId || undefined,
    pagina,
  };
  const logs = useQuery({ queryKey: ['admin-logs', filtro], queryFn: () => listarLogs(filtro), placeholderData: keepPreviousData, refetchInterval: 30_000 });

  const r = resumo.data;
  const maxSerie = Math.max(1, ...(r?.serie.map((s) => s.erros + s.avisos) ?? [1]));
  const d = logs.data;
  const totalPaginas = d ? Math.max(1, Math.ceil(d.total / d.porPagina)) : 1;
  const th: React.CSSProperties = { textAlign: 'left', padding: '8px 10px', fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: colors.textMuted, fontWeight: 500, whiteSpace: 'nowrap' };
  const td: React.CSSProperties = { padding: '9px 10px', fontSize: 12.5, color: colors.text, borderTop: `1px solid ${colors.divider}`, verticalAlign: 'top' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <StatTile label="Erros (24h)" value={r?.erros24h ?? '—'} />
        <StatTile label="Avisos (24h)" value={r?.avisos24h ?? '—'} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <MonoLabel style={{ fontSize: 10.5, letterSpacing: '0.14em' }}>ERROS E AVISOS POR DIA · 14 DIAS</MonoLabel>
          <div role="img" aria-label={r?.serie.map((s) => `${s.dia}: ${s.erros} erros, ${s.avisos} avisos`).join('; ')} style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 110, borderBottom: `1px solid ${colors.divider}` }}>
            {r?.serie.map((s) => (
              <div key={s.dia} title={`${s.dia.split('-').reverse().slice(0, 2).join('/')}: ${s.erros} erro(s), ${s.avisos} aviso(s)`} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 2 }}>
                {s.avisos > 0 && <div style={{ height: `${(s.avisos / maxSerie) * 100}%`, minHeight: 3, backgroundColor: colors.warn, borderRadius: s.erros ? '4px 4px 0 0' : '4px 4px 0 0', opacity: 0.75 }} />}
                {s.erros > 0 && <div style={{ height: `${(s.erros / maxSerie) * 100}%`, minHeight: 3, backgroundColor: colors.danger, borderRadius: s.avisos ? 0 : '4px 4px 0 0' }} />}
                {s.erros + s.avisos === 0 && <div style={{ height: 2, backgroundColor: colors.neutralBar }} />}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 14, fontSize: 12, color: colors.textMuted }}>
            <span><span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, backgroundColor: colors.danger, marginRight: 6 }} />Erros (falha no servidor)</span>
            <span><span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, backgroundColor: colors.warn, opacity: 0.75, marginRight: 6 }} />Avisos (pedido recusado, ex.: arquivo inválido)</span>
          </div>
        </Card>

        <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <MonoLabel style={{ fontSize: 10.5, letterSpacing: '0.14em' }}>MAIS FREQUENTES · 7 DIAS</MonoLabel>
          {!r?.principais.length ? (
            <span style={{ fontSize: 13, color: colors.textMuted }}>Nenhum erro na última semana.</span>
          ) : (
            r.principais.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setBusca(p.mensagem.slice(0, 60));
                  setPeriodo('7d');
                }}
                style={{ display: 'flex', gap: 10, textAlign: 'left', background: 'none', border: 'none', borderTop: i ? `1px solid ${colors.divider}` : 'none', padding: '8px 0 0', cursor: 'pointer' }}
              >
                <span style={{ fontFamily: fonts.mono, fontSize: 13, color: colors.text, minWidth: 28, textAlign: 'right' }}>{p.total}×</span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 13, color: colors.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.mensagem}</span>
                  <span style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.textFaint }}>
                    {p.metodo} {p.rota}
                  </span>
                </span>
              </button>
            ))
          )}
        </Card>
      </div>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            aria-label="Buscar nos logs"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar mensagem, rota ou e-mail do usuário"
            style={{ flex: '1 1 280px', backgroundColor: colors.surfaceRaised, border: `1px solid ${colors.border}`, borderRadius: 11, padding: '10px 12px', color: colors.text, fontSize: 13.5, outline: 'none' }}
          />
          <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted }}>{d ? `${d.total} evento(s)` : ''}</span>
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <Filtro rotulo="Nível" valor={nivel} onChange={(v) => { setNivel(v); setPagina(1); }} opcoes={[{ valor: '', rotulo: 'Todos' }, { valor: 'ERRO', rotulo: 'Erros' }, { valor: 'AVISO', rotulo: 'Avisos' }]} />
          <Filtro
            rotulo="Origem"
            valor={origem}
            onChange={(v) => { setOrigem(v); setPagina(1); }}
            opcoes={[{ valor: '', rotulo: 'Todas' }, { valor: 'API', rotulo: 'Servidor' }, { valor: 'APP', rotulo: 'App' }, { valor: 'WEB', rotulo: 'Web' }, { valor: 'TAREFA', rotulo: 'Tarefas' }]}
          />
          <Filtro
            rotulo="Período"
            valor={periodo}
            onChange={(v) => { setPeriodo(v); setPagina(1); }}
            opcoes={[{ valor: '1h', rotulo: '1h' }, { valor: '24h', rotulo: '24h' }, { valor: '7d', rotulo: '7 dias' }, { valor: '30d', rotulo: '30 dias' }]}
          />
        </div>
        {usuarioId && (
          <span style={{ fontSize: 12.5, color: colors.textMuted }}>
            Mostrando só um usuário.{' '}
            <button type="button" onClick={() => setUsuarioId('')} style={{ background: 'none', border: 'none', padding: 0, color: colors.accentText, fontWeight: 600, cursor: 'pointer' }}>
              Limpar
            </button>
          </span>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={th}>Quando</th>
                <th style={th}>Nível</th>
                <th style={th}>Mensagem</th>
                <th style={th}>Onde</th>
                <th style={th}>Usuário</th>
              </tr>
            </thead>
            <tbody>
              {d?.itens.map((l) => (
                <tr
                  key={l.id}
                  onClick={() => setAberto(l.id)}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = colors.surfaceRaised)}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <td style={{ ...td, whiteSpace: 'nowrap', color: colors.textMuted, fontFamily: fonts.mono, fontSize: 11.5 }}>{dataHora(l.criadoEm)}</td>
                  <td style={{ ...td, whiteSpace: 'nowrap' }}>
                    <span style={{ fontFamily: fonts.mono, fontSize: 11, fontWeight: 700, color: COR_NIVEL[l.nivel] }}>{l.nivel}</span>
                    {l.status && <span style={{ display: 'block', fontFamily: fonts.mono, fontSize: 11, color: colors.textFaint }}>{l.status}</span>}
                  </td>
                  <td style={{ ...td, maxWidth: 420 }}>
                    <button type="button" onClick={() => setAberto(l.id)} style={{ background: 'none', border: 'none', padding: 0, color: colors.text, textAlign: 'left', fontSize: 13, cursor: 'pointer' }}>
                      {l.mensagem}
                    </button>
                  </td>
                  <td style={{ ...td, whiteSpace: 'nowrap', color: colors.textMuted }}>
                    {ROTULO_ORIGEM[l.origem]}
                    {l.rota && <span style={{ display: 'block', fontFamily: fonts.mono, fontSize: 11, color: colors.textFaint }}>{l.metodo} {l.rota}</span>}
                  </td>
                  <td style={{ ...td, color: colors.textMuted }}>
                    {l.usuario ? l.usuario.email : '—'}
                    {l.plataforma && <span style={{ display: 'block', fontSize: 11, color: colors.textFaint }}>{l.plataforma}{l.versaoApp ? ` · ${l.versaoApp}` : ''}</span>}
                  </td>
                </tr>
              ))}
              {d && d.itens.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ ...td, color: colors.textMuted }}>
                    Nenhum evento com esses filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPaginas > 1 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, alignItems: 'center' }}>
            <button type="button" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)} style={{ padding: '6px 12px', borderRadius: 8, border: `1px solid ${colors.border}`, backgroundColor: colors.surfaceRaised, color: pagina <= 1 ? colors.textFaint : colors.text, cursor: 'pointer' }}>
              Anterior
            </button>
            <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted }}>
              {pagina} / {totalPaginas}
            </span>
            <button type="button" disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => p + 1)} style={{ padding: '6px 12px', borderRadius: 8, border: `1px solid ${colors.border}`, backgroundColor: colors.surfaceRaised, color: pagina >= totalPaginas ? colors.textFaint : colors.text, cursor: 'pointer' }}>
              Próxima
            </button>
          </div>
        )}
        <span style={{ fontSize: 12, color: colors.textFaint }}>Os eventos ficam guardados por 30 dias. Login expirado e páginas de robôs não são registrados.</span>
      </Card>

      {aberto && (
        <DetalheLog
          id={aberto}
          onFechar={() => setAberto(null)}
          onFiltrarUsuario={(id) => {
            setUsuarioId(id);
            setBusca('');
            setPagina(1);
            setAberto(null);
          }}
        />
      )}
    </div>
  );
}
