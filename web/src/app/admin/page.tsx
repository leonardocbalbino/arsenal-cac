'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ScreenTitle, LoadingState, MonoLabel } from '@/components/ui';
import { StatTile, BarList, WeeklyBars } from '@/components/admin/Stats';
import { getAdminStats, getAdminUsuarios } from '@/api/admin';
import { ConfiguracoesSistema } from '@/components/admin/Configuracoes';
import { RegraHabitualidadeCard } from '@/components/admin/Habitualidade';
import { EmailConfigCard } from '@/components/admin/EmailConfig';
import { MensagensAdmin } from '@/components/admin/Mensagens';
import { LogsAdmin } from '@/components/admin/Logs';
import { rotuloTipo } from '@/lib/format';
import { colors, fonts } from '@/lib/theme';
import type { FiltroPlano, OrigemPro, TipoDocumento } from '@/api/types';

const FILTROS: { valor: FiltroPlano | ''; rotulo: string }[] = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'ASSINATURA', rotulo: 'Pro pago' },
  { valor: 'CORTESIA', rotulo: 'Cortesia' },
  { valor: 'GRATIS', rotulo: 'Grátis' },
  { valor: 'ADMIN', rotulo: 'Admin' },
];

function rotuloPlano(origem: OrigemPro | undefined, ciclo?: string | null) {
  if (origem === 'ASSINATURA') return { texto: ciclo === 'ANUAL' ? 'Pro anual' : ciclo === 'MENSAL' ? 'Pro mensal' : 'Pro', cor: colors.accentText };
  if (origem === 'CORTESIA') return { texto: 'Cortesia', cor: colors.warn };
  if (origem === 'ADMIN') return { texto: 'Admin', cor: colors.textMuted };
  return { texto: 'Grátis', cor: colors.textMuted };
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const ROTULO_CATEGORIA: Record<string, string> = {
  ATIRADOR: 'Atirador',
  CACADOR: 'Caçador',
  COLECIONADOR: 'Colecionador',
  NAO_INFORMADA: 'Não informada',
};

const ROTULO_PLATAFORMA: Record<string, string> = {
  ios: 'iOS',
  android: 'Android',
  web: 'Web',
  desconhecida: 'Sem acesso registrado',
};

function formatData(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

function formatRelativo(iso: string | null) {
  if (!iso) return 'nunca';
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  if (dias < 30) return `há ${dias} dias`;
  return formatData(iso);
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <MonoLabel>{titulo}</MonoLabel>
      {children}
    </section>
  );
}

function TabelaUsuarios() {
  const router = useRouter();
  const [plano, setPlano] = useState<FiltroPlano | ''>('');
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setBuscaAplicada(busca);
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [busca]);

  const usuarios = useQuery({
    queryKey: ['admin-usuarios', buscaAplicada, pagina, plano],
    queryFn: () => getAdminUsuarios({ busca: buscaAplicada || undefined, pagina, plano: plano || undefined }),
    placeholderData: keepPreviousData,
  });

  const d = usuarios.data;
  const totalPaginas = d ? Math.max(1, Math.ceil(d.total / d.porPagina)) : 1;
  const th: React.CSSProperties = { textAlign: 'left', padding: '10px 12px', fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: colors.textMuted, fontWeight: 500, whiteSpace: 'nowrap' };
  const td: React.CSSProperties = { padding: '10px 12px', fontSize: 13, color: colors.text, borderTop: `1px solid ${colors.divider}`, whiteSpace: 'nowrap' };
  const tdNum: React.CSSProperties = { ...td, fontFamily: fonts.mono, textAlign: 'right' };

  return (
    <div style={{ backgroundColor: colors.surface, border: `1px solid ${colors.borderSoft}`, borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <label htmlFor="busca-usuarios" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          Buscar usuário
        </label>
        <input
          id="busca-usuarios"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome, e-mail ou CR"
          style={{ flex: '1 1 260px', backgroundColor: colors.surfaceRaised, border: `1px solid ${colors.border}`, borderRadius: 11, padding: '10px 12px', color: colors.text, fontSize: 13.5, outline: 'none' }}
        />
        <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted }}>{d ? `${d.total} usuário(s)` : ''}</span>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Filtrar por plano">
        {FILTROS.map((f) => (
          <button
            key={f.valor || 'todos'}
            type="button"
            aria-pressed={plano === f.valor}
            onClick={() => {
              setPlano(f.valor);
              setPagina(1);
            }}
            style={{
              padding: '6px 12px',
              borderRadius: 9,
              fontSize: 12.5,
              fontWeight: 600,
              border: `1px solid ${plano === f.valor ? colors.accentText : colors.borderSoft}`,
              backgroundColor: plano === f.valor ? colors.accentWashBg : colors.surfaceRaised,
              color: plano === f.valor ? colors.text : colors.textMuted,
              cursor: 'pointer',
            }}
          >
            {f.rotulo}
          </button>
        ))}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={th}>Nome</th>
              <th style={th}>E-mail</th>
              <th style={th}>Plano</th>
              <th style={th}>Categoria</th>
              <th style={th}>Cadastro</th>
              <th style={th}>Último acesso</th>
              <th style={th}>Plataforma</th>
              <th style={{ ...th, textAlign: 'right' }}>Armas</th>
              <th style={{ ...th, textAlign: 'right' }}>Docs</th>
              <th style={{ ...th, textAlign: 'right' }}>Treinos</th>
            </tr>
          </thead>
          <tbody>
            {d?.itens.map((u) => {
              const p = rotuloPlano(u.origemPro, u.assinaturaCiclo);
              return (
              <tr
                key={u.id}
                onClick={() => router.push(`/admin/usuarios/${u.id}`)}
                style={{ cursor: 'pointer' }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = colors.surfaceRaised)}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <td style={td}>
                  <a href={`/admin/usuarios/${u.id}`} onClick={(e) => e.preventDefault()} style={{ color: colors.text, textDecoration: 'none' }}>
                    {u.nome}
                  </a>
                  {u.role === 'ADMIN' && <span style={{ marginLeft: 6, fontFamily: fonts.mono, fontSize: 10, color: colors.accentText }}>ADMIN</span>}
                </td>
                <td style={{ ...td, color: colors.textMuted }}>{u.email}</td>
                <td style={{ ...td, color: p.cor, fontWeight: 600, fontSize: 12.5 }}>{p.texto}</td>
                <td style={td}>{ROTULO_CATEGORIA[u.categoriaCac ?? 'NAO_INFORMADA']}</td>
                <td style={{ ...td, fontFamily: fonts.mono }}>{formatData(u.criadoEm)}</td>
                <td style={td}>{formatRelativo(u.ultimoAcessoEm)}</td>
                <td style={td}>{u.ultimaPlataforma ? ROTULO_PLATAFORMA[u.ultimaPlataforma] ?? u.ultimaPlataforma : '—'}</td>
                <td style={tdNum}>{u.totalArmas}</td>
                <td style={tdNum}>{u.totalDocumentos}</td>
                <td style={tdNum}>{u.totalSessoes}</td>
              </tr>
              );
            })}
            {d && d.itens.length === 0 && (
              <tr>
                <td style={{ ...td, color: colors.textMuted }} colSpan={10}>
                  Nenhum usuário encontrado
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPaginas > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10 }}>
          <button type="button" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)} style={botaoPagina(pagina <= 1)}>
            Anterior
          </button>
          <span style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted }}>
            {pagina} / {totalPaginas}
          </span>
          <button type="button" disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => p + 1)} style={botaoPagina(pagina >= totalPaginas)}>
            Próxima
          </button>
        </div>
      )}
    </div>
  );
}

function botaoPagina(desabilitado: boolean): React.CSSProperties {
  return {
    minHeight: 36,
    padding: '0 14px',
    borderRadius: 9,
    border: `1px solid ${colors.border}`,
    backgroundColor: colors.surfaceRaised,
    color: desabilitado ? colors.textFaint : colors.text,
    cursor: desabilitado ? 'default' : 'pointer',
    fontSize: 13,
  };
}

function VisaoGeral() {
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats, refetchInterval: 60_000 });

  if (stats.isLoading || !stats.data) return <LoadingState />;

  const d = stats.data;
  const retencao = d.totalUsuarios > 0 ? Math.round((d.ativos30Dias / d.totalUsuarios) * 100) : 0;
  const pl = d.planos;
  const hab = d.habitualidade;
  const pctHab = hab && hab.avaliados ? Math.round((hab.emDia / hab.avaliados) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>

      <Secao titulo="Usuários">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <StatTile label="Total" value={d.totalUsuarios} />
          <StatTile label="Assinantes Pro" value={d.usuariosPro ?? 0} />
          <StatTile label="Novos (30 dias)" value={d.novosUsuarios30Dias} />
          <StatTile label="Ativos (7 dias)" value={d.ativos7Dias} />
          <StatTile label="Ativos (30 dias)" value={`${d.ativos30Dias} · ${retencao}%`} />
          {d.inativos30Dias != null && <StatTile label="Sem acesso há 30+ dias" value={d.inativos30Dias} />}
        </div>
      </Secao>

      {pl && (
        <Secao titulo="Receita e planos">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <StatTile label="Receita mensal (MRR)" value={brl(pl.mrr)} />
            <StatTile label="Pagantes" value={`${pl.pagantes} · ${pl.conversao.toLocaleString('pt-BR')}%`} />
            <StatTile label="Mensal · anual" value={`${pl.mensal} · ${pl.anual}`} />
            <StatTile label="Cortesias ativas" value={pl.cortesias} />
            <StatTile label="Cortesias vencem em 30d" value={pl.cortesiasVencendo30Dias} />
            <StatTile label="Grátis no limite de armas" value={pl.noLimiteGratis} />
          </div>
          <span style={{ fontSize: 12, color: colors.textMuted }}>
            MRR estimado pelos preços de tabela (anual ÷ 12). &quot;No limite&quot; = usuários grátis com 2 armas: os mais prováveis de assinar.
          </span>
        </Secao>
      )}

      {(d.funil || hab) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
          {d.funil && (
            <BarList
              title="Funil de ativação (usuários)"
              items={d.funil.map((f) => ({
                label: `${f.etapa}${d.totalUsuarios ? ` · ${Math.round((f.total / d.totalUsuarios) * 100)}%` : ''}`,
                value: f.total,
              }))}
            />
          )}
          {hab && (
            <BarList
              title={`Habitualidade · ${pctHab}% em dia`}
              items={[
                { label: 'Em dia', value: hab.emDia },
                { label: 'Atrasados', value: hab.atrasados },
                { label: 'Sem a data que a regra pede', value: hab.semBase },
              ]}
            />
          )}
        </div>
      )}

      <Secao titulo="Uso do app">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <StatTile label="Armas ativas" value={d.totalArmas} />
          <StatTile label="Documentos" value={d.totalDocumentos} />
          <StatTile label="Treinos (30 dias)" value={d.sessoes30Dias} />
          <StatTile label="Munição usada (30 dias)" value={d.municaoUsada30Dias.toLocaleString('pt-BR')} />
        </div>
      </Secao>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <WeeklyBars title="Cadastros por semana" unidade="cadastros" serie={d.cadastrosPorSemana} />
        <WeeklyBars title="Treinos registrados por semana" unidade="treinos" serie={d.sessoesPorSemana} />
      </div>

      <Secao titulo="Documentos dos usuários">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <StatTile label="Vencidos" value={d.documentosVencidos} />
          <StatTile label="Vencem em 30 dias" value={d.documentosVencendo30Dias} />
          <StatTile label="Treinos (total)" value={d.totalSessoesTreino} />
        </div>
      </Secao>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        <BarList
          title="Plataforma (último acesso)"
          items={d.usuariosPorPlataforma.map((item) => ({ label: ROTULO_PLATAFORMA[item.plataforma] ?? item.plataforma, value: item.total }))}
        />
        <BarList
          title="Usuários por categoria"
          items={d.usuariosPorCategoria.map((item) => ({ label: ROTULO_CATEGORIA[item.categoria] ?? item.categoria, value: item.total }))}
        />
        <BarList
          title="Documentos por tipo"
          items={d.documentosPorTipo.map((item) => ({ label: rotuloTipo[item.tipo as TipoDocumento] ?? item.tipo, value: item.total }))}
        />
        <BarList
          title="Modelos mais comuns"
          items={d.armasPorModelo.map((item) => ({ label: `${item.marca} ${item.modelo}`, value: item.total }))}
        />
        <BarList title="Calibres mais comuns" items={d.armasPorCalibre.map((item) => ({ label: item.calibre, value: item.total }))} />
      </div>


      <span style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.textMuted }}>
        Atualizado às {new Date(d.geradoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · recarrega a cada minuto. &quot;Ativo&quot; conta a partir desta versão (último acesso ainda não era registrado antes).
      </span>
    </div>
  );
}

const ABAS = [
  { id: 'geral', rotulo: 'Visão geral' },
  { id: 'usuarios', rotulo: 'Usuários' },
  { id: 'mensagens', rotulo: 'Mensagens' },
  { id: 'logs', rotulo: 'Logs' },
  { id: 'config', rotulo: 'Configurações' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

export default function AdminPage() {
  const [aba, setAba] = useState<Aba>('geral');

  // A aba fica na URL (?aba=logs) para dar para voltar e compartilhar o link.
  useEffect(() => {
    const inicial = new URLSearchParams(window.location.search).get('aba');
    if (ABAS.some((a) => a.id === inicial)) setAba(inicial as Aba);
  }, []);

  function trocar(nova: Aba) {
    setAba(nova);
    const url = new URL(window.location.href);
    url.searchParams.set('aba', nova);
    window.history.replaceState(null, '', url.toString());
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <ScreenTitle>Painel admin</ScreenTitle>
      <div role="tablist" aria-label="Seções do painel" style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${colors.borderSoft}`, overflowX: 'auto' }}>
        {ABAS.map((a) => {
          const ativa = aba === a.id;
          return (
            <button
              key={a.id}
              role="tab"
              type="button"
              aria-selected={ativa}
              onClick={() => trocar(a.id)}
              style={{
                padding: '10px 14px',
                background: 'none',
                border: 'none',
                borderBottom: `2px solid ${ativa ? colors.accentText : 'transparent'}`,
                marginBottom: -1,
                color: ativa ? colors.text : colors.textMuted,
                fontSize: 14,
                fontWeight: ativa ? 600 : 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {a.rotulo}
            </button>
          );
        })}
      </div>
      <div role="tabpanel">
        {aba === 'geral' && <VisaoGeral />}
        {aba === 'usuarios' && <TabelaUsuarios />}
        {aba === 'mensagens' && <MensagensAdmin />}
        {aba === 'logs' && <LogsAdmin />}
        {aba === 'config' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <ConfiguracoesSistema />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14, alignItems: 'start' }}>
              <EmailConfigCard />
              <RegraHabitualidadeCard />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
