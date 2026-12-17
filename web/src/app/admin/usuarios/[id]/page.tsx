'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, DateField, Field, LoadingState, MonoLabel } from '@/components/ui';
import { StatTile } from '@/components/admin/Stats';
import { concederCortesia, getAdminUsuario, revogarCortesia } from '@/api/admin';
import type { AdminUsuarioDetalhe } from '@/api/types';
import { rotuloTipo } from '@/lib/format';
import { colors, fonts } from '@/lib/theme';

const DIA = 86_400_000;

function data(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function dataHora(iso: string | null | undefined) {
  if (!iso) return 'nunca';
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function isoDaqui(dias: number) {
  return new Date(Date.now() + dias * DIA).toISOString().slice(0, 10);
}

function mensagemErro(e: unknown, padrao: string) {
  const m = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(m) ? m.join(' ') : (m ?? padrao);
}

const ROTULO_ORIGEM = { ADMIN: 'Admin', ASSINATURA: 'Pro pago', CORTESIA: 'Pro cortesia' } as const;
const ROTULO_PLATAFORMA: Record<string, string> = { ios: 'iOS', android: 'Android', web: 'Web' };
const ROTULO_CATEGORIA: Record<string, string> = { ATIRADOR: 'Atirador', CACADOR: 'Caçador', COLECIONADOR: 'Colecionador' };
const STATUS_ASAAS: Record<string, string> = { ACTIVE: 'ativa', INACTIVE: 'inativa', EXPIRED: 'expirada', CANCELADA: 'cancelada' };

function Linha({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '7px 0', borderTop: `1px solid ${colors.divider}`, fontSize: 13.5 }}>
      <span style={{ color: colors.textMuted }}>{rotulo}</span>
      <span style={{ color: colors.text, textAlign: 'right' }}>{valor}</span>
    </div>
  );
}

function Titulo({ children }: { children: React.ReactNode }) {
  return <span style={{ fontSize: 15, fontWeight: 600, color: colors.text, marginBottom: 6 }}>{children}</span>;
}

function Tabela({ colunas, linhas, vazio }: { colunas: string[]; linhas: React.ReactNode[][]; vazio: string }) {
  const th: React.CSSProperties = { textAlign: 'left', padding: '8px 10px', fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: colors.textMuted, fontWeight: 500, whiteSpace: 'nowrap' };
  const td: React.CSSProperties = { padding: '8px 10px', fontSize: 13, color: colors.text, borderTop: `1px solid ${colors.divider}`, whiteSpace: 'nowrap' };
  if (!linhas.length) return <span style={{ color: colors.textMuted, fontSize: 13.5 }}>{vazio}</span>;
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>{colunas.map((c) => <th key={c} style={th}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i}>{l.map((c, j) => <td key={j} style={td}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Validade({ iso }: { iso: string | null }) {
  if (!iso) return <span style={{ color: colors.textFaint }}>—</span>;
  const dias = Math.floor((new Date(iso).getTime() - Date.now()) / DIA);
  const cor = dias < 0 ? colors.danger : dias <= 30 ? colors.warn : colors.text;
  return (
    <span style={{ color: cor }}>
      {data(iso)}
      {dias < 0 ? ' · vencido' : dias <= 30 ? ` · ${dias}d` : ''}
    </span>
  );
}

type Prazo = '30' | '90' | '365' | 'sem' | 'data';
const PRAZOS: { valor: Prazo; rotulo: string }[] = [
  { valor: '30', rotulo: '30 dias' },
  { valor: '90', rotulo: '90 dias' },
  { valor: '365', rotulo: '1 ano' },
  { valor: 'sem', rotulo: 'Sem prazo' },
  { valor: 'data', rotulo: 'Até uma data' },
];

function PlanoCard({ u }: { u: AdminUsuarioDetalhe }) {
  const queryClient = useQueryClient();
  const [prazo, setPrazo] = useState<Prazo>('90');
  const [ate, setAte] = useState(isoDaqui(90));
  const [motivo, setMotivo] = useState('');
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  const aoSalvar = (texto: string) => (d: AdminUsuarioDetalhe) => {
    queryClient.setQueryData(['admin-usuario', u.id], d);
    queryClient.invalidateQueries({ queryKey: ['admin-usuarios'] });
    queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    setAviso({ ok: true, texto });
    setMotivo('');
  };
  const conceder = useMutation({
    mutationFn: () => concederCortesia(u.id, prazo === 'sem' ? null : prazo === 'data' ? ate : isoDaqui(Number(prazo)), motivo),
    onSuccess: aoSalvar('Cortesia Pro concedida.'),
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível conceder.') }),
  });
  const revogar = useMutation({
    mutationFn: () => revogarCortesia(u.id),
    onSuccess: aoSalvar('Cortesia revogada.'),
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível revogar.') }),
  });

  const cortesiaAtiva = !!u.cortesiaAte && new Date(u.cortesiaAte).getTime() > Date.now();
  const pagoAtivo = !!u.proAte && new Date(u.proAte).getTime() > Date.now();

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Titulo>Plano</Titulo>
      <Linha rotulo="Situação" valor={u.origemPro ? ROTULO_ORIGEM[u.origemPro] : 'Grátis'} />
      <Linha rotulo="Assinatura paga" valor={pagoAtivo ? `até ${data(u.proAte)}${u.assinaturaCiclo ? ` · ${u.assinaturaCiclo.toLowerCase()}` : ''}` : u.proAte ? `encerrou em ${data(u.proAte)}` : 'nunca assinou'} />
      {u.temAssinatura && (
        <Linha
          rotulo="Asaas"
          valor={
            u.assinatura
              ? `${STATUS_ASAAS[u.assinatura.status] ?? u.assinatura.status}${u.assinatura.proximoVencimento ? ` · próxima cobrança ${data(u.assinatura.proximoVencimento)}` : ''}${u.assinatura.cobrancaPendenteUrl ? ' · cobrança em aberto' : ''}`
              : 'não foi possível consultar'
          }
        />
      )}
      <Linha
        rotulo="Cortesia"
        valor={cortesiaAtiva ? (u.cortesiaSemPrazo ? 'sem prazo' : `até ${data(u.cortesiaAte)}`) : 'nenhuma'}
      />
      {cortesiaAtiva && u.cortesiaMotivo && <Linha rotulo="Motivo" valor={u.cortesiaMotivo} />}
      {cortesiaAtiva && <Linha rotulo="Concedida em" valor={data(u.cortesiaConcedidaEm)} />}

      {u.role !== 'ADMIN' && (
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <MonoLabel style={{ fontSize: 10, letterSpacing: '0.14em', marginBottom: 6 }}>{cortesiaAtiva ? 'ALTERAR CORTESIA' : 'DAR CORTESIA PRO'}</MonoLabel>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {PRAZOS.map((p) => (
              <button
                key={p.valor}
                type="button"
                aria-pressed={prazo === p.valor}
                onClick={() => setPrazo(p.valor)}
                style={{
                  padding: '7px 12px',
                  borderRadius: 9,
                  fontSize: 12.5,
                  fontWeight: 600,
                  border: `1px solid ${prazo === p.valor ? colors.accentText : colors.borderSoft}`,
                  backgroundColor: prazo === p.valor ? colors.accentWashBg : colors.surfaceRaised,
                  color: prazo === p.valor ? colors.text : colors.textMuted,
                  cursor: 'pointer',
                }}
              >
                {p.rotulo}
              </button>
            ))}
          </div>
          {prazo === 'data' && <DateField label="Pro até" value={ate} onChange={setAte} />}
          <Field label="Motivo (opcional, só aparece aqui)" value={motivo} maxLength={200} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: parceria com clube, influenciador, suporte" />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Button title={cortesiaAtiva ? 'Atualizar cortesia' : 'Conceder Pro'} onClick={() => { setAviso(null); conceder.mutate(); }} loading={conceder.isPending} compact />
            {cortesiaAtiva && (
              <Button
                title="Revogar cortesia"
                variant="danger"
                compact
                loading={revogar.isPending}
                onClick={() => {
                  if (window.confirm(`Revogar a cortesia de ${u.nome}?${pagoAtivo ? ' A assinatura paga continua.' : ' Ele volta para o plano grátis.'}`)) {
                    setAviso(null);
                    revogar.mutate();
                  }
                }}
              />
            )}
          </div>
          <span style={{ fontSize: 12, color: colors.textMuted, lineHeight: 1.5 }}>
            Vale na hora no app e na web. A cortesia é separada da assinatura: não gera cobrança e revogar não mexe no que ele pagou.
          </span>
          {aviso && (
            <span role="status" style={{ fontSize: 13, color: aviso.ok ? colors.accentText : colors.danger }}>
              {aviso.texto}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}

export default function AdminUsuarioPage() {
  const { id } = useParams<{ id: string }>();
  const usuario = useQuery({ queryKey: ['admin-usuario', id], queryFn: () => getAdminUsuario(id), enabled: !!id });

  const voltar = (
    <Link href="/admin?aba=usuarios" style={{ color: colors.accentText, fontSize: 13.5, fontWeight: 600, textDecoration: 'none' }}>
      ← Painel admin
    </Link>
  );

  if (usuario.isError) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {voltar}
        <span style={{ color: colors.textMuted }}>Usuário não encontrado.</span>
      </div>
    );
  }
  if (!usuario.data) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {voltar}
        <LoadingState />
      </div>
    );
  }

  const u = usuario.data;
  const h = u.habitualidade;
  const armasAtivas = u.armas.filter((a) => a.ativa).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {voltar}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 26, fontWeight: 600, color: colors.text, letterSpacing: '-0.025em', margin: 0 }}>{u.nome}</h1>
          <Badge text={u.origemPro ? ROTULO_ORIGEM[u.origemPro].toUpperCase() : 'GRÁTIS'} tone={u.origemPro ? 'accent' : 'neutral'} />
        </div>
        <Link href={`/admin?aba=logs&usuario=${u.id}`} style={{ color: colors.accentText, fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
          Ver logs deste usuário →
        </Link>
        <span style={{ fontSize: 14, color: colors.textMuted }}>
          {u.email} · cadastro em {data(u.criadoEm)} · último acesso {dataHora(u.ultimoAcessoEm)}
          {u.ultimaPlataforma ? ` (${ROTULO_PLATAFORMA[u.ultimaPlataforma] ?? u.ultimaPlataforma})` : ''}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <StatTile label="Armas ativas" value={armasAtivas} />
        <StatTile label="Documentos" value={u.documentos.length} />
        <StatTile label="Treinos" value={u.totalSessoes} />
        <StatTile label="Habitualidade" value={`${h.sessoesNoPeriodo}/${h.minimoSessoesExigido}`} />
        <StatTile label="Alertas ativos" value={u.alertasAtivos} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14, alignItems: 'start' }}>
        <PlanoCard u={u} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <Titulo>Perfil CAC</Titulo>
            <Linha rotulo="Categoria" valor={u.categoriaCac ? ROTULO_CATEGORIA[u.categoriaCac] : '—'} />
            <Linha rotulo="CR" valor={u.crNumero ?? '—'} />
            <Linha rotulo="Validade do CR" valor={<Validade iso={u.crValidade} />} />
            <Linha rotulo="Nascimento" valor={data(u.dataNascimento)} />
            <Linha rotulo="Clubes" valor={u.filiacoes.length ? u.filiacoes.map((f) => f.clube).join(', ') : '—'} />
          </Card>

          <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <Titulo>Habitualidade</Titulo>
            <Linha rotulo="Situação" valor={<span style={{ color: h.emDia ? colors.accentText : colors.warn }}>{h.emDia ? 'Em dia' : `Faltam ${h.faltam}`}</span>} />
            <Linha rotulo="Sessões no período" valor={`${h.sessoesNoPeriodo} de ${h.minimoSessoesExigido}${h.metaPropria ? ' (meta própria)' : ''}`} />
            <Linha rotulo="Período" valor={`${data(h.inicioPeriodo)} a ${h.fimPeriodo ? data(new Date(new Date(h.fimPeriodo).getTime() - DIA).toISOString()) : '—'}`} />
            <Linha rotulo="Contagem" valor={h.descricaoPeriodo ?? '—'} />
            <Linha rotulo="Último treino" valor={data(h.ultimaSessaoEm)} />
            {h.aviso && <span style={{ fontSize: 12.5, color: colors.warn, marginTop: 6 }}>Falta dado: {h.aviso}</span>}
          </Card>
        </div>
      </div>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Titulo>Armas ({u.armas.length})</Titulo>
        <Tabela
          colunas={['Arma', 'Calibre', 'Categoria', 'CRAF', 'Situação', 'Cadastro']}
          vazio="Nenhuma arma cadastrada"
          linhas={u.armas.map((a) => [
            `${a.marca} ${a.modelo}`,
            a.calibre,
            a.categoria === 'RESTRITA' ? 'Restrita' : 'Permitida',
            <Validade key="v" iso={a.crafValidade} />,
            a.ativa ? 'Ativa' : <span key="s" style={{ color: colors.textMuted }}>Inativa</span>,
            data(a.criadoEm),
          ])}
        />
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Titulo>Documentos ({u.documentos.length})</Titulo>
        <Tabela
          colunas={['Tipo', 'Vinculado a', 'Validade', 'Arquivo']}
          vazio="Nenhum documento cadastrado"
          linhas={u.documentos.map((d) => [
            rotuloTipo[d.tipo] ?? d.tipo,
            d.arma ? `${d.arma.marca} ${d.arma.modelo}` : d.entidadeAlvo === 'CLUBE' ? 'Clube' : 'Perfil',
            <Validade key="v" iso={d.dataValidade} />,
            d.temArquivo ? 'Sim' : <span key="a" style={{ color: colors.textMuted }}>Não</span>,
          ])}
        />
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14, alignItems: 'start' }}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Titulo>Últimos treinos</Titulo>
          <Tabela
            colunas={['Data', 'Clube', 'Disparos', 'Comprovante']}
            vazio="Nenhum treino registrado"
            linhas={u.sessoesRecentes.map((s) => [data(s.data), s.clube ?? '—', s.municaoGastaQtd ?? '—', s.temComprovante ? 'Sim' : 'Não'])}
          />
        </Card>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Titulo>Saldo de munição</Titulo>
          <Tabela
            colunas={['Calibre', 'Saldo']}
            vazio="Sem movimentação de munição"
            linhas={u.municao.map((m) => [m.calibre, <span key="s" style={{ fontFamily: fonts.mono, color: m.saldo < 0 ? colors.danger : colors.text }}>{m.saldo.toLocaleString('pt-BR')}</span>])}
          />
        </Card>
      </div>
    </div>
  );
}
