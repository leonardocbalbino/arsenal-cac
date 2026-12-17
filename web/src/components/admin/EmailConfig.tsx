'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Field } from '@/components/ui';
import { getConfiguracoes, getPerfilEmail, salvarConfiguracoes, testarEmail } from '@/api/admin';
import { colors } from '@/lib/theme';
import { mensagemErro } from './Mensagens';

/** SMTP para e-mails (vencimentos, mensagens e automáticas) e token opcional do Expo Push. */
export function EmailConfigCard() {
  const queryClient = useQueryClient();
  const config = useQuery({ queryKey: ['admin-config'], queryFn: getConfiguracoes });
  const meuEmail = useQuery({ queryKey: ['perfil-email'], queryFn: getPerfilEmail });
  const [host, setHost] = useState('');
  const [porta, setPorta] = useState('587');
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [remetente, setRemetente] = useState('');
  const [expoToken, setExpoToken] = useState('');
  const [para, setPara] = useState('');
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    const e = config.data?.email;
    if (!e) return;
    setHost(e.host);
    setPorta(e.porta || '587');
    setUsuario(e.usuario);
    setRemetente(e.remetente);
  }, [config.data]);
  useEffect(() => {
    if (meuEmail.data && !para) setPara(meuEmail.data);
  }, [meuEmail.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const salvar = useMutation({
    mutationFn: () =>
      salvarConfiguracoes({
        emailHost: host.trim(),
        emailPorta: porta.trim(),
        emailUsuario: usuario.trim(),
        emailSenha: senha || undefined,
        emailRemetente: remetente.trim(),
        expoAccessToken: expoToken || undefined,
      }),
    onSuccess: (d) => {
      queryClient.setQueryData(['admin-config'], d);
      setSenha('');
      setExpoToken('');
      setAviso({ ok: true, texto: 'Configurações de envio salvas.' });
    },
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível salvar.') }),
  });
  const testar = useMutation({
    mutationFn: () => testarEmail(para.trim()),
    onSuccess: () => setAviso({ ok: true, texto: `E-mail de teste enviado para ${para}. Confira a caixa de entrada (e o spam).` }),
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'O envio falhou.') }),
  });

  if (!config.data) return null;
  const e = config.data.email;

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 15, fontWeight: 600, color: colors.text }}>E-mail · SMTP</span>
        <span style={{ fontSize: 12.5, color: e.configurado ? colors.accentText : colors.textMuted }}>{e.configurado ? 'Configurado' : 'Não configurado'}</span>
      </div>
      <span style={{ fontSize: 12, color: colors.textMuted, lineHeight: 1.5, marginBottom: 12 }}>
        Usado nos alertas de vencimento, nas mensagens e nas automáticas. Funciona com qualquer provedor SMTP (Brevo, Amazon SES, Resend, Zoho, Google
        Workspace…).
      </span>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10 }}>
        <Field label="Servidor SMTP" value={host} onChange={(ev) => setHost(ev.target.value)} placeholder="smtp-relay.brevo.com" autoComplete="off" />
        <Field label="Porta" value={porta} onChange={(ev) => setPorta(ev.target.value)} placeholder="587" inputMode="numeric" />
      </div>
      <Field label="Usuário" value={usuario} onChange={(ev) => setUsuario(ev.target.value)} autoComplete="off" />
      <Field
        label="Senha / chave SMTP"
        type="password"
        autoComplete="new-password"
        value={senha}
        onChange={(ev) => setSenha(ev.target.value)}
        placeholder={e.senha ? `Atual ${e.senha} · em branco mantém` : ''}
      />
      <Field label="Remetente" value={remetente} onChange={(ev) => setRemetente(ev.target.value)} placeholder="Arsenal Ativo <contato@arsenalativo.com.br>" />
      <Field
        label="Token de acesso do Expo Push (opcional)"
        type="password"
        autoComplete="off"
        value={expoToken}
        onChange={(ev) => setExpoToken(ev.target.value)}
        placeholder={config.data.push.accessToken ? `Atual ${config.data.push.accessToken} · em branco mantém` : 'Só se o "Enhanced push security" estiver ligado no Expo'}
      />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Button title="Salvar" compact loading={salvar.isPending} onClick={() => { setAviso(null); salvar.mutate(); }} />
        <div style={{ flex: '1 1 200px' }}>
          <Field label="Enviar teste para" value={para} onChange={(ev) => setPara(ev.target.value)} style={{ marginBottom: 0 }} />
        </div>
        <div style={{ marginBottom: 16 }}>
          <Button title="Testar envio" variant="secondary" compact disabled={!e.configurado || !para.includes('@')} loading={testar.isPending} onClick={() => { setAviso(null); testar.mutate(); }} />
        </div>
      </div>
      {aviso && (
        <span role="status" style={{ fontSize: 13, color: aviso.ok ? colors.accentText : colors.danger, lineHeight: 1.45 }}>
          {aviso.texto}
        </span>
      )}
    </Card>
  );
}
