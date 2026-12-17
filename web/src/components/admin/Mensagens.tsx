'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Field, MonoLabel, SegmentedControl } from '@/components/ui';
import {
  Automacao,
  Canal,
  CampanhaInput,
  enviarCampanha,
  executarAutomacoes,
  getConfiguracoes,
  listarAutomacoes,
  listarCampanhas,
  previaCampanha,
  Publico,
  ResultadoDisparo,
  salvarAutomacao,
  testarAutomacao,
  testarCampanha,
  TipoMensagem,
} from '@/api/admin';
import { colors, fonts } from '@/lib/theme';

const CANAIS: { valor: Canal; rotulo: string; detalhe: string }[] = [
  { valor: 'APP', rotulo: 'Caixa de avisos', detalhe: 'Aparece em Avisos no app e na web' },
  { valor: 'PUSH', rotulo: 'Push', detalhe: 'Notificação no celular' },
  { valor: 'EMAIL', rotulo: 'E-mail', detalhe: 'Para o e-mail da conta' },
];

const PUBLICOS: { valor: Publico; rotulo: string }[] = [
  { valor: 'TODOS', rotulo: 'Todos' },
  { valor: 'GRATIS', rotulo: 'Plano grátis' },
  { valor: 'PRO', rotulo: 'Pro (pago e cortesia)' },
  { valor: 'INATIVOS', rotulo: 'Sem acesso há 30+ dias' },
  { valor: 'SEM_ARMA', rotulo: 'Sem arma cadastrada' },
  { valor: 'EMAILS', rotulo: 'E-mails específicos' },
];

const ROTULO_PUBLICO = Object.fromEntries(PUBLICOS.map((p) => [p.valor, p.rotulo]));
const ROTULO_CANAL: Record<Canal, string> = { APP: 'Avisos', PUSH: 'Push', EMAIL: 'E-mail' };

export function mensagemErro(e: unknown, padrao: string) {
  const m = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(m) ? m.join(' ') : (m ?? padrao);
}

function resumoEnvio(r: ResultadoDisparo) {
  const partes = [`${r.enviadosApp} na caixa de avisos`, `${r.enviadosPush} por push`, `${r.enviadosEmail} por e-mail`];
  return `${partes.join(', ')}${r.falhas ? ` · ${r.falhas} falha(s)${r.erros.length ? `: ${r.erros.join('; ')}` : ''}` : ''}.`;
}

function Pilula({ ativo, onClick, children, desabilitado }: { ativo: boolean; onClick: () => void; children: React.ReactNode; desabilitado?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      disabled={desabilitado}
      onClick={onClick}
      style={{
        padding: '8px 12px',
        borderRadius: 10,
        fontSize: 13,
        fontWeight: 600,
        textAlign: 'left',
        border: `1px solid ${ativo ? colors.accentText : colors.borderSoft}`,
        backgroundColor: ativo ? colors.accentWashBg : colors.surfaceRaised,
        color: desabilitado ? colors.textFaint : ativo ? colors.text : colors.textMuted,
        cursor: desabilitado ? 'not-allowed' : 'pointer',
      }}
    >
      {children}
    </button>
  );
}

const estiloArea: React.CSSProperties = {
  backgroundColor: colors.surfaceRaised,
  borderRadius: 11,
  padding: '12px 13px',
  color: colors.text,
  fontSize: 14,
  border: `1px solid ${colors.borderSoft}`,
  width: '100%',
  minHeight: 120,
  resize: 'vertical',
  fontFamily: 'inherit',
  lineHeight: 1.5,
};

function Rotulo({ children }: { children: React.ReactNode }) {
  return <span style={{ fontSize: 12, color: colors.textMuted, display: 'block', marginBottom: 6 }}>{children}</span>;
}

function Aviso({ aviso }: { aviso: { ok: boolean; texto: string } | null }) {
  if (!aviso) return null;
  return (
    <span role="status" style={{ fontSize: 13, color: aviso.ok ? colors.accentText : colors.danger, lineHeight: 1.45 }}>
      {aviso.texto}
    </span>
  );
}

/** Pré-visualização simples de como a mensagem chega. */
function Previa({ titulo, corpo, link }: { titulo: string; corpo: string; link?: string }) {
  const trocar = (t: string) => t.replace(/\{nome\}|\{primeiroNome\}/g, 'Carlos').replace(/\{dias\}/g, '30');
  return (
    <div style={{ backgroundColor: colors.bg, border: `1px solid ${colors.borderSoft}`, borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <MonoLabel style={{ fontSize: 9.5, letterSpacing: '0.14em' }}>PRÉ-VISUALIZAÇÃO</MonoLabel>
      <span style={{ fontSize: 15, fontWeight: 600, color: colors.text }}>{trocar(titulo) || 'Título da mensagem'}</span>
      <span style={{ fontSize: 13.5, color: colors.textMuted, whiteSpace: 'pre-line', lineHeight: 1.5 }}>{trocar(corpo) || 'Texto da mensagem'}</span>
      {link && <span style={{ fontSize: 12.5, color: colors.accentText }}>Abre: {link}</span>}
    </div>
  );
}

function NovaMensagem() {
  const queryClient = useQueryClient();
  const config = useQuery({ queryKey: ['admin-config'], queryFn: getConfiguracoes });
  const [tipo, setTipo] = useState<TipoMensagem>('AVISO');
  const [canais, setCanais] = useState<Canal[]>(['APP', 'PUSH']);
  const [publico, setPublico] = useState<Publico>('TODOS');
  const [emails, setEmails] = useState('');
  const [titulo, setTitulo] = useState('');
  const [corpo, setCorpo] = useState('');
  const [link, setLink] = useState('');
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  const listaEmails = emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);
  const previa = useQuery({
    queryKey: ['admin-previa', publico, tipo, publico === 'EMAILS' ? listaEmails.join(',') : ''],
    queryFn: () => previaCampanha(publico, tipo, publico === 'EMAILS' ? listaEmails : undefined),
  });
  const emailOk = config.data?.email.configurado ?? false;

  const input = (): CampanhaInput => ({
    tipo,
    titulo: titulo.trim(),
    corpo: corpo.trim(),
    link: link.trim() || undefined,
    canais,
    publico,
    emails: publico === 'EMAILS' ? listaEmails : undefined,
  });

  const teste = useMutation({
    mutationFn: () => testarCampanha(input()),
    onSuccess: (r) => setAviso({ ok: r.falhas === 0, texto: `Teste enviado para você: ${resumoEnvio(r)}` }),
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível enviar o teste.') }),
  });
  const enviar = useMutation({
    mutationFn: () => enviarCampanha(input()),
    onSuccess: () => {
      setAviso({ ok: true, texto: 'Envio iniciado. Acompanhe o resultado no Histórico.' });
      setTitulo('');
      setCorpo('');
      setLink('');
      queryClient.invalidateQueries({ queryKey: ['admin-campanhas'] });
    },
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível enviar.') }),
  });

  const alcance = previa.data?.alcancaveis ?? 0;
  const pronto = !!titulo.trim() && !!corpo.trim() && canais.length > 0 && (publico !== 'EMAILS' || listaEmails.length > 0);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 14, alignItems: 'start' }}>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <Rotulo>Tipo</Rotulo>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Pilula ativo={tipo === 'AVISO'} onClick={() => setTipo('AVISO')}>Aviso do serviço</Pilula>
            <Pilula ativo={tipo === 'MARKETING'} onClick={() => setTipo('MARKETING')}>Marketing / novidade</Pilula>
          </div>
          <span style={{ fontSize: 12, color: colors.textFaint, display: 'block', marginTop: 6, lineHeight: 1.45 }}>
            {tipo === 'MARKETING'
              ? 'Não vai para quem desligou "Novidades e ofertas". O e-mail leva link de descadastro.'
              : 'Use para assuntos da conta e do serviço (mudança de regra, manutenção). Chega para todos.'}
          </span>
        </div>

        <div>
          <Rotulo>Canais</Rotulo>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {CANAIS.map((c) => (
              <Pilula
                key={c.valor}
                ativo={canais.includes(c.valor)}
                desabilitado={c.valor === 'EMAIL' && !emailOk}
                onClick={() => setCanais((atual) => (atual.includes(c.valor) ? atual.filter((x) => x !== c.valor) : [...atual, c.valor]))}
              >
                {c.rotulo}
                <span style={{ display: 'block', fontSize: 11, fontWeight: 400, color: colors.textFaint }}>{c.valor === 'EMAIL' && !emailOk ? 'Configure o SMTP em Configurações' : c.detalhe}</span>
              </Pilula>
            ))}
          </div>
        </div>

        <div>
          <Rotulo>Para quem</Rotulo>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {PUBLICOS.map((p) => (
              <Pilula key={p.valor} ativo={publico === p.valor} onClick={() => setPublico(p.valor)}>
                {p.rotulo}
              </Pilula>
            ))}
          </div>
          {publico === 'EMAILS' && (
            <textarea
              aria-label="E-mails dos destinatários"
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder="um@email.com, outro@email.com"
              style={{ ...estiloArea, minHeight: 70, marginTop: 10 }}
            />
          )}
        </div>

        <div>
          <Field label="Título" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Nova regra de habitualidade" />
          <Rotulo>Mensagem</Rotulo>
          <textarea aria-label="Mensagem" value={corpo} maxLength={4000} onChange={(e) => setCorpo(e.target.value)} placeholder="Olá, {nome}! ..." style={estiloArea} />
          <span style={{ fontSize: 12, color: colors.textFaint, display: 'block', margin: '6px 0 14px' }}>
            Use <code style={{ fontFamily: fonts.mono, color: colors.text }}>{'{nome}'}</code> para o primeiro nome. Linha em branco separa parágrafos.
          </span>
          <Field label="Link ao tocar (opcional)" value={link} onChange={(e) => setLink(e.target.value)} placeholder="/app/plano ou https://..." />
        </div>
      </Card>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Previa titulo={titulo} corpo={corpo} link={link} />
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <MonoLabel style={{ fontSize: 10, letterSpacing: '0.14em' }}>ALCANCE</MonoLabel>
          {previa.data ? (
            <span style={{ fontSize: 14, color: colors.text, lineHeight: 1.6 }}>
              <strong style={{ fontSize: 22 }}>{alcance}</strong> {alcance === 1 ? 'pessoa' : 'pessoas'}
              <span style={{ display: 'block', fontSize: 12.5, color: colors.textMuted }}>
                {previa.data.comPush} com push ativo no celular
                {tipo === 'MARKETING' && previa.data.optOut > 0 ? ` · ${previa.data.optOut} desligaram novidades e ficam de fora` : ''}
              </span>
            </span>
          ) : (
            <span style={{ fontSize: 13, color: colors.textMuted }}>Calculando…</span>
          )}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <Button title="Enviar teste para mim" variant="secondary" compact disabled={!pronto} loading={teste.isPending} onClick={() => { setAviso(null); teste.mutate(); }} />
            <Button
              title={`Enviar para ${alcance}`}
              compact
              disabled={!pronto || alcance === 0}
              loading={enviar.isPending}
              onClick={() => {
                if (window.confirm(`Enviar "${titulo}" para ${alcance} pessoa(s) por ${canais.map((c) => ROTULO_CANAL[c]).join(', ')}? Não dá para desfazer.`)) {
                  setAviso(null);
                  enviar.mutate();
                }
              }}
            />
          </div>
          <Aviso aviso={aviso} />
        </Card>
      </div>
    </div>
  );
}

function EditorAutomacao({ a, emailOk }: { a: Automacao; emailOk: boolean }) {
  const queryClient = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [dias, setDias] = useState(String(a.dias));
  const [canais, setCanais] = useState<Canal[]>(a.canais);
  const [tipo, setTipo] = useState<TipoMensagem>(a.tipo);
  const [titulo, setTitulo] = useState(a.titulo);
  const [corpo, setCorpo] = useState(a.corpo);
  const [link, setLink] = useState(a.link ?? '');
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDias(String(a.dias));
    setCanais(a.canais);
    setTipo(a.tipo);
    setTitulo(a.titulo);
    setCorpo(a.corpo);
    setLink(a.link ?? '');
  }, [a]);

  const atualizar = (d: Automacao) => queryClient.setQueryData<Automacao[]>(['admin-automacoes'], (lista) => lista?.map((x) => (x.gatilho === d.gatilho ? d : x)));
  const salvar = useMutation({
    mutationFn: (dados: Parameters<typeof salvarAutomacao>[1]) => salvarAutomacao(a.gatilho, dados),
    onSuccess: (d) => {
      atualizar(d);
      setAviso({ ok: true, texto: 'Salvo.' });
    },
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível salvar.') }),
  });
  const teste = useMutation({
    mutationFn: () => testarAutomacao(a.gatilho),
    onSuccess: (r) => setAviso({ ok: r.falhas === 0, texto: `Teste enviado para você (modelo salvo): ${resumoEnvio(r)}` }),
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível enviar o teste.') }),
  });

  function inserirVariavel(v: string) {
    const el = areaRef.current;
    const token = `{${v}}`;
    if (!el) return setCorpo((c) => c + token);
    const ini = el.selectionStart ?? corpo.length;
    const fim = el.selectionEnd ?? corpo.length;
    setCorpo(corpo.slice(0, ini) + token + corpo.slice(fim));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(ini + token.length, ini + token.length);
    });
  }

  const quando = a.quando.replace('{dias}', String(a.dias));

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 10, borderColor: a.ativo ? colors.accentWashBorder : colors.borderSoft }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', paddingTop: 2 }} title={a.ativo ? 'Desligar' : 'Ligar'}>
          <input
            type="checkbox"
            checked={a.ativo}
            disabled={salvar.isPending}
            onChange={(e) => {
              setAviso(null);
              salvar.mutate({ ativo: e.target.checked });
            }}
            aria-label={`${a.ativo ? 'Desligar' : 'Ligar'} ${a.nome}`}
            style={{ width: 20, height: 20, accentColor: colors.accent }}
          />
        </label>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: colors.text }}>{a.nome}</span>
            <span style={{ fontFamily: fonts.mono, fontSize: 10.5, color: a.ativo ? colors.accentText : colors.textFaint }}>{a.ativo ? 'LIGADA' : 'DESLIGADA'}</span>
          </div>
          <span style={{ fontSize: 12.5, color: colors.textMuted, lineHeight: 1.45 }}>{quando}</span>
          <span style={{ fontSize: 12, color: colors.textFaint }}>
            {a.canais.map((c) => ROTULO_CANAL[c]).join(' · ')} · {a.envios30Dias} envio(s) nos últimos 30 dias
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          style={{ background: 'none', border: 'none', color: colors.accentText, fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
        >
          {aberto ? 'Fechar' : 'Editar modelo'}
        </button>
      </div>

      {aberto && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, borderTop: `1px solid ${colors.divider}`, paddingTop: 14 }}>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            {a.usaDias && (
              <div style={{ width: 200 }}>
                <Field label={a.rotuloDias ?? 'Dias'} type="number" min={0} value={dias} onChange={(e) => setDias(e.target.value)} />
              </div>
            )}
            <div>
              <Rotulo>Tipo</Rotulo>
              <div style={{ display: 'flex', gap: 6 }}>
                <Pilula ativo={tipo === 'AVISO'} onClick={() => setTipo('AVISO')}>Aviso</Pilula>
                <Pilula ativo={tipo === 'MARKETING'} onClick={() => setTipo('MARKETING')}>Marketing</Pilula>
              </div>
            </div>
          </div>
          <div>
            <Rotulo>Canais</Rotulo>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {CANAIS.map((c) => (
                <Pilula
                  key={c.valor}
                  ativo={canais.includes(c.valor)}
                  desabilitado={c.valor === 'EMAIL' && !emailOk && !canais.includes('EMAIL')}
                  onClick={() => setCanais((atual) => (atual.includes(c.valor) ? atual.filter((x) => x !== c.valor) : [...atual, c.valor]))}
                >
                  {c.rotulo}
                </Pilula>
              ))}
            </div>
          </div>
          <Field label="Título" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} />
          <div>
            <Rotulo>Mensagem</Rotulo>
            <textarea ref={areaRef} aria-label="Mensagem" value={corpo} maxLength={4000} onChange={(e) => setCorpo(e.target.value)} style={estiloArea} />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
              <span style={{ fontSize: 12, color: colors.textFaint }}>Inserir:</span>
              {a.variaveis.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => inserirVariavel(v)}
                  style={{ fontFamily: fonts.mono, fontSize: 11.5, padding: '3px 8px', borderRadius: 7, border: `1px solid ${colors.borderSoft}`, backgroundColor: colors.surfaceRaised, color: colors.text, cursor: 'pointer' }}
                >
                  {`{${v}}`}
                </button>
              ))}
            </div>
          </div>
          <Field label="Link ao tocar (opcional)" value={link} onChange={(e) => setLink(e.target.value)} placeholder="/app/habitualidade" />
          <Previa titulo={titulo} corpo={corpo} link={link} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button
              title="Salvar modelo"
              compact
              loading={salvar.isPending}
              onClick={() => {
                setAviso(null);
                salvar.mutate({ dias: Number(dias) || 0, canais, tipo, titulo, corpo, link: link.trim() || null });
              }}
            />
            <Button title="Enviar teste para mim" variant="secondary" compact loading={teste.isPending} onClick={() => { setAviso(null); teste.mutate(); }} />
          </div>
        </div>
      )}
      <Aviso aviso={aviso} />
    </Card>
  );
}

function Automaticas() {
  const automacoes = useQuery({ queryKey: ['admin-automacoes'], queryFn: listarAutomacoes });
  const config = useQuery({ queryKey: ['admin-config'], queryFn: getConfiguracoes });
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const queryClient = useQueryClient();
  const rodar = useMutation({
    mutationFn: executarAutomacoes,
    onSuccess: (r) => {
      const total = Object.values(r).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
      setAviso({ ok: true, texto: total ? `${total} mensagem(ns) enviada(s) agora.` : 'Nenhum usuário se encaixa nas regras ligadas agora.' });
      queryClient.invalidateQueries({ queryKey: ['admin-automacoes'] });
    },
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível executar.') }),
  });

  if (!automacoes.data) return <span style={{ color: colors.textMuted }}>Carregando…</span>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, color: colors.textMuted, lineHeight: 1.5, maxWidth: 640 }}>
          As regras ligadas rodam sozinhas a cada hora, das 9h às 21h (horário de Brasília). Cada pessoa recebe a mesma automática só uma vez por situação.
        </span>
        <Button title="Rodar agora" variant="secondary" compact loading={rodar.isPending} onClick={() => { setAviso(null); rodar.mutate(); }} />
      </div>
      <Aviso aviso={aviso} />
      {automacoes.data.map((a) => (
        <EditorAutomacao key={a.gatilho} a={a} emailOk={config.data?.email.configurado ?? false} />
      ))}
    </div>
  );
}

function Historico() {
  const campanhas = useQuery({
    queryKey: ['admin-campanhas'],
    queryFn: listarCampanhas,
    refetchInterval: (q) => (q.state.data?.some((c) => c.status === 'ENVIANDO') ? 3000 : false),
  });
  const th: React.CSSProperties = { textAlign: 'left', padding: '8px 10px', fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: colors.textMuted, fontWeight: 500, whiteSpace: 'nowrap' };
  const td: React.CSSProperties = { padding: '10px', fontSize: 13, color: colors.text, borderTop: `1px solid ${colors.divider}`, verticalAlign: 'top' };
  const num: React.CSSProperties = { ...td, fontFamily: fonts.mono, textAlign: 'right' };

  if (!campanhas.data) return <span style={{ color: colors.textMuted }}>Carregando…</span>;
  if (!campanhas.data.length) return <span style={{ color: colors.textMuted }}>Nenhuma mensagem enviada ainda.</span>;
  return (
    <Card style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={th}>Quando</th>
            <th style={th}>Mensagem</th>
            <th style={th}>Público</th>
            <th style={{ ...th, textAlign: 'right' }}>Pessoas</th>
            <th style={{ ...th, textAlign: 'right' }}>Avisos</th>
            <th style={{ ...th, textAlign: 'right' }}>Push</th>
            <th style={{ ...th, textAlign: 'right' }}>E-mail</th>
            <th style={th}>Situação</th>
          </tr>
        </thead>
        <tbody>
          {campanhas.data.map((c) => (
            <tr key={c.id}>
              <td style={{ ...td, whiteSpace: 'nowrap', color: colors.textMuted }}>
                {new Date(c.criadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
              </td>
              <td style={td}>
                <span style={{ fontWeight: 600 }}>{c.titulo}</span>
                <span style={{ display: 'block', fontSize: 11.5, color: colors.textFaint }}>
                  {c.tipo === 'MARKETING' ? 'Marketing' : 'Aviso'} · {c.canais.map((x) => ROTULO_CANAL[x]).join(', ')}
                  {c.criadoPorEmail ? ` · por ${c.criadoPorEmail}` : ''}
                </span>
              </td>
              <td style={{ ...td, color: colors.textMuted }}>{c.publico === 'EMAILS' ? `${c.emails.length} e-mail(s)` : ROTULO_PUBLICO[c.publico]}</td>
              <td style={num}>{c.destinatarios}</td>
              <td style={num}>{c.canais.includes('APP') ? c.enviadosApp : '—'}</td>
              <td style={num}>{c.canais.includes('PUSH') ? c.enviadosPush : '—'}</td>
              <td style={num}>{c.canais.includes('EMAIL') ? c.enviadosEmail : '—'}</td>
              <td style={td}>
                <span style={{ color: c.status === 'ERRO' ? colors.danger : c.status === 'ENVIANDO' ? colors.warn : c.falhas ? colors.warn : colors.accentText, fontWeight: 600, fontSize: 12.5 }}>
                  {c.status === 'ENVIANDO' ? 'Enviando…' : c.status === 'ERRO' ? 'Erro' : c.falhas ? `${c.falhas} falha(s)` : 'Enviada'}
                </span>
                {c.erro && <span style={{ display: 'block', fontSize: 11.5, color: colors.textMuted, maxWidth: 260 }}>{c.erro}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export function MensagensAdmin() {
  const [secao, setSecao] = useState<'nova' | 'automaticas' | 'historico'>('nova');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <SegmentedControl
        value={secao}
        onChange={setSecao}
        options={[
          { value: 'nova', label: 'Nova mensagem' },
          { value: 'automaticas', label: 'Automáticas' },
          { value: 'historico', label: 'Histórico' },
        ]}
      />
      {secao === 'nova' && <NovaMensagem />}
      {secao === 'automaticas' && <Automaticas />}
      {secao === 'historico' && <Historico />}
    </div>
  );
}
