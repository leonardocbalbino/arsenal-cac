'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Chip, EmptyState, GhostFAB, ScreenTitle } from '@/components/ui';
import { SkLista } from '@/components/brand';
import { listarDocumentos } from '@/api/documentos';
import { Documento, TipoDocumento } from '@/api/types';
import { colors, fonts } from '@/lib/theme';
import { diasRestantes, formatDataMono, rotuloTipo } from '@/lib/format';

const FILTROS: { chave: string; label: string; tipos: TipoDocumento[] | null }[] = [
  { chave: 'todos', label: 'TODOS', tipos: null },
  { chave: 'cr', label: 'CR · CRAF', tipos: ['CR', 'CRAF'] },
  { chave: 'guias', label: 'GUIAS', tipos: ['GUIA_TRAFEGO'] },
  { chave: 'clube', label: 'CLUBE', tipos: ['TITULO_FILIACAO'] },
  { chave: 'psico', label: 'LAUDOS', tipos: ['EXAME_PSICOLOGICO', 'ATESTADO_SANIDADE'] },
  { chave: 'outros', label: 'OUTROS', tipos: ['COMPROVANTE_RESIDENCIA', 'OUTRO'] },
];

const SIGLA: Record<TipoDocumento, string> = {
  CR: 'CR',
  CRAF: 'CRAF',
  GUIA_TRAFEGO: 'GT',
  ATESTADO_SANIDADE: 'AS',
  EXAME_PSICOLOGICO: 'PSI',
  COMPROVANTE_RESIDENCIA: 'RES',
  TITULO_FILIACAO: 'CLB',
  OUTRO: 'DOC',
};

type Situacao = 'vencido' | 'vencendo' | 'ok' | 'sem';

function situacaoDe(dias: number | null): Situacao {
  if (dias === null) return 'sem';
  if (dias < 0) return 'vencido';
  if (dias <= 30) return 'vencendo';
  return 'ok';
}

const ESTILO: Record<Situacao, { cor: string; fundo: string; borda: string }> = {
  vencido: { cor: colors.danger, fundo: 'rgba(217,127,98,0.12)', borda: 'rgba(217,127,98,0.35)' },
  vencendo: { cor: colors.warn, fundo: 'rgba(201,162,39,0.12)', borda: 'rgba(201,162,39,0.35)' },
  ok: { cor: colors.accentText, fundo: colors.accentWashBg, borda: colors.accentWashBorder },
  sem: { cor: colors.textMuted, fundo: colors.surfaceRaised, borda: colors.borderSoft },
};

function textoValidade(dias: number | null) {
  if (dias === null) return 'SEM VALIDADE';
  if (dias < -1) return `VENCIDO HÁ ${-dias} DIAS`;
  if (dias === -1) return 'VENCEU ONTEM';
  if (dias === 0) return 'VENCE HOJE';
  if (dias === 1) return 'VENCE AMANHÃ';
  if (dias <= 30) return `VENCE EM ${dias} DIAS`;
  return 'VÁLIDO';
}

function vinculo(d: Documento) {
  if (d.arma) return `${d.arma.marca} ${d.arma.modelo}${d.arma.calibre ? ` · ${d.arma.calibre}` : ''}`;
  if (d.clube) return d.clube.nome;
  return d.entidadeAlvo === 'CLUBE' ? 'Clube' : 'Pessoal';
}

function ClipeIcone() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21.4 11.1 12.2 20.3a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 1 1 5.7 5.7l-9.2 9.2a2 2 0 1 1-2.8-2.8l8.5-8.5" />
    </svg>
  );
}

function LinhaDocumento({ d, onClick }: { d: Documento; onClick: () => void }) {
  const [hover, setHover] = useState(false);
  const dias = diasRestantes(d.dataValidade);
  const s = situacaoDe(dias);
  const e = ESTILO[s];
  const extensao = d.arquivoUrl?.split('.').pop()?.toUpperCase();

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'grid',
        gridTemplateColumns: '48px minmax(0, 1fr) auto 14px',
        alignItems: 'center',
        gap: 14,
        backgroundColor: hover ? colors.surfaceRaised : colors.surface,
        border: `1px solid ${colors.borderSoft}`,
        borderLeft: `3px solid ${s === 'sem' ? colors.borderSoft : e.cor}`,
        borderRadius: 13,
        padding: '12px 14px',
        width: '100%',
        textAlign: 'left',
        cursor: 'pointer',
        transition: 'background-color .12s',
      }}
    >
      <span
        aria-hidden
        style={{
          width: 48,
          height: 48,
          borderRadius: 11,
          backgroundColor: e.fundo,
          border: `1px solid ${e.borda}`,
          color: e.cor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: fonts.mono,
          fontSize: SIGLA[d.tipo].length > 3 ? 11 : 13,
          fontWeight: 700,
          letterSpacing: '0.04em',
        }}
      >
        {SIGLA[d.tipo]}
      </span>

      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 14.5, fontWeight: 600, color: colors.text }}>{rotuloTipo[d.tipo]}</span>
        <span style={{ fontSize: 12.5, color: colors.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {vinculo(d)}
          {d.numero ? <span style={{ fontFamily: fonts.mono, color: colors.textFaint }}> · nº {d.numero}</span> : null}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: extensao ? colors.textMuted : colors.textFaint }}>
          {extensao ? (
            <>
              <ClipeIcone /> {extensao} anexado
            </>
          ) : (
            'Sem anexo'
          )}
        </span>
      </span>

      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5 }}>
        <span
          style={{
            fontFamily: fonts.mono,
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: e.cor,
            backgroundColor: e.fundo,
            border: `1px solid ${e.borda}`,
            borderRadius: 6,
            padding: '3px 7px',
            whiteSpace: 'nowrap',
          }}
        >
          {textoValidade(dias)}
        </span>
        {d.dataValidade && <span style={{ fontFamily: fonts.mono, fontSize: 11.5, color: colors.textMuted, whiteSpace: 'nowrap' }}>{formatDataMono(d.dataValidade)}</span>}
      </span>

      <span aria-hidden style={{ fontSize: 16, color: 'rgba(236,239,236,.3)' }}>
        ›
      </span>
    </button>
  );
}

function Grupo({ titulo, cor, docs, abrir }: { titulo: string; cor: string; docs: Documento[]; abrir: (d: Documento) => void }) {
  if (!docs.length) return null;
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <h2 style={{ margin: '6px 0 2px', fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.16em', fontWeight: 600, color: cor, textTransform: 'uppercase' }}>
        {titulo} · {docs.length}
      </h2>
      {docs.map((d) => (
        <LinhaDocumento key={d.id} d={d} onClick={() => abrir(d)} />
      ))}
    </section>
  );
}

export default function DocumentosPage() {
  const router = useRouter();
  const { data, isLoading } = useQuery({ queryKey: ['documentos'], queryFn: listarDocumentos });
  const [filtro, setFiltro] = useState('todos');

  const documentos = useMemo(() => {
    const ativo = FILTROS.find((f) => f.chave === filtro);
    if (!ativo?.tipos) return data ?? [];
    return (data ?? []).filter((d) => ativo.tipos!.includes(d.tipo));
  }, [data, filtro]);

  const grupos = useMemo(() => {
    const porDias = (a: Documento, b: Documento) => (diasRestantes(a.dataValidade) ?? 0) - (diasRestantes(b.dataValidade) ?? 0);
    const atencao = documentos.filter((d) => ['vencido', 'vencendo'].includes(situacaoDe(diasRestantes(d.dataValidade)))).sort(porDias);
    const ok = documentos.filter((d) => situacaoDe(diasRestantes(d.dataValidade)) === 'ok').sort(porDias);
    const sem = documentos.filter((d) => d.dataValidade === null);
    return { atencao, ok, sem };
  }, [documentos]);

  const contagem = (tipos: TipoDocumento[] | null) => (tipos ? (data ?? []).filter((d) => tipos.includes(d.tipo)).length : (data?.length ?? 0));
  const abrir = (d: Documento) => router.push(`/app/documentos/${d.id}`);
  const vencidos = grupos.atencao.filter((d) => (diasRestantes(d.dataValidade) ?? 0) < 0).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 4 }}>
        <ScreenTitle action={<GhostFAB onPress={() => router.push('/app/documentos/novo')} />}>Documentos</ScreenTitle>
        {data && data.length > 0 && (
          <span style={{ fontSize: 13.5, color: colors.textMuted }}>
            {vencidos > 0 && <strong style={{ color: colors.danger }}>{vencidos} vencido{vencidos > 1 ? 's' : ''} · </strong>}
            {grupos.atencao.length - vencidos > 0 && (
              <strong style={{ color: colors.warn }}>
                {grupos.atencao.length - vencidos} vence{grupos.atencao.length - vencidos > 1 ? 'm' : ''} em até 30 dias ·{' '}
              </strong>
            )}
            {grupos.ok.length} em dia
          </span>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {FILTROS.map((f) => {
            const n = contagem(f.tipos);
            if (f.tipos && n === 0) return null;
            return <Chip key={f.chave} label={`${f.label} · ${n}`} active={filtro === f.chave} onPress={() => setFiltro(f.chave)} />;
          })}
        </div>
      </div>

      {isLoading && !data ? (
        <SkLista />
      ) : documentos.length === 0 ? (
        <EmptyState message="Nenhum documento cadastrado ainda" />
      ) : (
        <>
          <Grupo titulo="Precisa de atenção" cor={grupos.atencao.some((d) => (diasRestantes(d.dataValidade) ?? 0) < 0) ? colors.danger : colors.warn} docs={grupos.atencao} abrir={abrir} />
          <Grupo titulo="Em dia" cor={colors.accentText} docs={grupos.ok} abrir={abrir} />
          <Grupo titulo="Sem validade" cor={colors.textMuted} docs={grupos.sem} abrir={abrir} />
        </>
      )}
    </div>
  );
}
