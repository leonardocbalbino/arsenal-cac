'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Field, MonoLabel } from '@/components/ui';
import { ConfiguracoesInput, getConfiguracoes, salvarConfiguracoes, testarAsaas } from '@/api/admin';
import { colors, fonts } from '@/lib/theme';

function mensagemErro(e: unknown, padrao: string) {
  const m = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(m) ? m.join(' ') : (m ?? padrao);
}

function gerarToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function Situacao({ ok, texto }: { ok: boolean; texto: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: ok ? colors.accentText : colors.textMuted }}>
      <span aria-hidden style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: ok ? colors.accentText : colors.textFaint }} />
      {texto}
    </span>
  );
}

/** Chaves do Asaas e IDs do AdMob, editáveis sem novo deploy. */
export function ConfiguracoesSistema() {
  const queryClient = useQueryClient();
  const config = useQuery({ queryKey: ['admin-config'], queryFn: getConfiguracoes });

  const [apiKey, setApiKey] = useState('');
  const [ambiente, setAmbiente] = useState<'sandbox' | 'producao'>('sandbox');
  const [webhookToken, setWebhookToken] = useState('');
  const [admob, setAdmob] = useState({ ativo: true, bannerIos: '', bannerAndroid: '', intersticialIos: '', intersticialAndroid: '' });
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [tokenCopiar, setTokenCopiar] = useState<string | null>(null);

  useEffect(() => {
    if (!config.data) return;
    setAmbiente(config.data.asaas.ambiente);
    setAdmob(config.data.admob);
  }, [config.data]);

  const salvar = useMutation({
    mutationFn: (input: ConfiguracoesInput) => salvarConfiguracoes(input),
    onSuccess: (data) => {
      queryClient.setQueryData(['admin-config'], data);
      setApiKey('');
      setWebhookToken('');
      setAviso({ ok: true, texto: 'Configurações salvas.' });
    },
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível salvar.') }),
  });

  const testar = useMutation({
    mutationFn: testarAsaas,
    onSuccess: (r) => setAviso({ ok: true, texto: `Asaas conectado (${ambiente === 'producao' ? 'produção' : 'sandbox'}). Saldo: ${r.saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.` }),
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'A chave não foi aceita pelo Asaas.') }),
  });

  if (!config.data) return null;
  const c = config.data;

  function salvarAsaas() {
    setAviso(null);
    salvar.mutate({ asaasApiKey: apiKey || undefined, asaasAmbiente: ambiente, asaasWebhookToken: webhookToken || undefined });
  }

  function salvarAdmob() {
    setAviso(null);
    salvar.mutate({
      admobAtivo: admob.ativo,
      admobBannerIos: admob.bannerIos.trim(),
      admobBannerAndroid: admob.bannerAndroid.trim(),
      admobIntersticialIos: admob.intersticialIos.trim(),
      admobIntersticialAndroid: admob.intersticialAndroid.trim(),
    });
  }

  const campoAdmob = (chave: keyof typeof admob, label: string) => (
    <Field
      label={label}
      value={admob[chave] as string}
      onChange={(e) => setAdmob((a) => ({ ...a, [chave]: e.target.value }))}
      placeholder="ca-app-pub-0000000000000000/0000000000"
      style={{ fontFamily: fonts.mono, fontSize: 12.5 }}
    />
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: colors.text }}>Asaas · pagamentos</span>
          <Situacao ok={!!c.asaas.apiKey} texto={c.asaas.apiKey ? `Chave ${c.asaas.apiKey}` : 'Sem chave'} />
        </div>

        <span style={{ fontSize: 12, color: colors.textMuted, marginBottom: 6 }}>Ambiente</span>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {(['sandbox', 'producao'] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAmbiente(a)}
              style={{
                flex: 1,
                padding: 10,
                borderRadius: 10,
                border: `1px solid ${ambiente === a ? colors.accentText : colors.borderSoft}`,
                backgroundColor: ambiente === a ? colors.accentWashBg : colors.surfaceRaised,
                color: ambiente === a ? colors.text : colors.textMuted,
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {a === 'sandbox' ? 'Sandbox (teste)' : 'Produção'}
            </button>
          ))}
        </div>

        <Field
          label="Chave da API"
          type="password"
          autoComplete="off"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={c.asaas.apiKey ? 'Deixe em branco para manter a atual' : '$aact_…'}
        />

        <Field
          label="Token do webhook"
          type="password"
          autoComplete="off"
          value={webhookToken}
          onChange={(e) => setWebhookToken(e.target.value)}
          placeholder={c.asaas.webhookToken ? `Atual ${c.asaas.webhookToken} · em branco mantém` : 'Defina o mesmo token no Asaas'}
        />
        <button
          type="button"
          onClick={() => {
            const t = gerarToken();
            setWebhookToken(t);
            setTokenCopiar(t);
            navigator.clipboard?.writeText(t).catch(() => null);
          }}
          style={{ alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, marginTop: -8, marginBottom: 14, color: colors.accentText, fontSize: 12.5, fontWeight: 600 }}
        >
          Gerar token aleatório
        </button>
        {tokenCopiar && (
          <span style={{ fontSize: 12, color: colors.textMuted, marginBottom: 12, wordBreak: 'break-all' }}>
            Copiado: <code style={{ fontFamily: fonts.mono, color: colors.text }}>{tokenCopiar}</code> — cole no webhook do Asaas antes de salvar.
          </span>
        )}

        <div style={{ backgroundColor: colors.surfaceRaised, borderRadius: 10, padding: '10px 12px', marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <MonoLabel style={{ fontSize: 9.5, letterSpacing: '0.14em' }}>URL DO WEBHOOK NO ASAAS</MonoLabel>
          <code style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.text, wordBreak: 'break-all' }}>{c.asaas.webhookUrl}</code>
          <span style={{ fontSize: 11.5, color: colors.textMuted }}>Eventos: cobrança confirmada, recebida, estornada e chargeback.</span>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <Button title="Salvar Asaas" onClick={salvarAsaas} loading={salvar.isPending} compact />
          <Button title="Testar conexão" variant="secondary" onClick={() => { setAviso(null); testar.mutate(); }} loading={testar.isPending} disabled={!c.asaas.apiKey} compact />
        </div>
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: colors.text }}>AdMob · anúncios do plano grátis</span>
          <Situacao ok={admob.ativo} texto={admob.ativo ? 'Ligados' : 'Desligados'} />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: colors.text, marginBottom: 16, cursor: 'pointer' }}>
          <input type="checkbox" checked={admob.ativo} onChange={(e) => setAdmob((a) => ({ ...a, ativo: e.target.checked }))} style={{ width: 18, height: 18, accentColor: colors.accent }} />
          Exibir anúncios para usuários do plano grátis
        </label>

        {campoAdmob('bannerIos', 'Banner · iOS')}
        {campoAdmob('bannerAndroid', 'Banner · Android')}
        {campoAdmob('intersticialIos', 'Tela cheia · iOS')}
        {campoAdmob('intersticialAndroid', 'Tela cheia · Android')}

        <span style={{ fontSize: 12, color: colors.textMuted, lineHeight: 1.5, marginBottom: 14 }}>
          Os IDs de bloco valem na hora, sem atualizar o app. O <strong style={{ color: colors.text }}>App ID</strong> do AdMob (com “~”) fica dentro do
          app e só muda com um novo build.
        </span>

        <Button title="Salvar AdMob" onClick={salvarAdmob} loading={salvar.isPending} compact />
      </Card>

      {aviso && (
        <p role="status" style={{ gridColumn: '1 / -1', margin: 0, fontSize: 13, color: aviso.ok ? colors.accentText : colors.danger }}>
          {aviso.texto}
        </p>
      )}
    </div>
  );
}
