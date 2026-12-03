'use client';

import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { API_URL } from '@/api/client';
import { Button, Field } from '@/components/ui';
import { colors } from '@/lib/theme';

/** Exclusão sem o app: entra com e-mail e senha só para esta ação (o token não é guardado). */
export function ExclusaoForm() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState(false);

  async function excluir(e: FormEvent) {
    e.preventDefault();
    setErro('');
    if (!email || !senha) return setErro('Informe e-mail e senha.');
    if (!confirmado) return setErro('Marque a confirmação para continuar.');
    setEnviando(true);
    try {
      const { data } = await axios.post<{ accessToken: string }>(`${API_URL}/auth/login`, { email: email.trim(), senha });
      await axios.delete(`${API_URL}/perfil`, { headers: { Authorization: `Bearer ${data.accessToken}` } });
      setFeito(true);
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      setErro(status === 401 ? 'E-mail ou senha incorretos.' : 'Não foi possível excluir agora. Tente novamente ou escreva para o suporte.');
    } finally {
      setEnviando(false);
    }
  }

  const caixa = { border: `1px solid ${colors.borderSoft}`, backgroundColor: colors.surface, borderRadius: 14, padding: 20, margin: '16px 0 8px' };

  if (feito) {
    return (
      <div style={caixa}>
        <strong>Conta excluída.</strong> Todos os seus dados foram apagados. Você pode desinstalar o app.
      </div>
    );
  }

  return (
    <form onSubmit={excluir} style={caixa}>
      <Field label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field label="Senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, color: colors.textMuted, marginBottom: 16, cursor: 'pointer' }}>
        <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} style={{ marginTop: 4 }} />
        Entendo que a exclusão é definitiva e que todos os meus dados serão apagados.
      </label>
      {erro && <p style={{ color: colors.danger, fontSize: 14, margin: '0 0 12px' }}>{erro}</p>}
      <Button type="submit" variant="danger" title="Excluir minha conta" loading={enviando} loadingTitle="Excluindo…" />
    </form>
  );
}
