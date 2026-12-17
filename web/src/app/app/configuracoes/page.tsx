'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, DateField, Field, ScreenTitle } from '@/components/ui';
import { getPerfil, updatePerfil } from '@/api/auth';
import { baixarDossie } from '@/api/relatorios';
import { ProBloqueio, usePlanoPro } from '@/components/ProBloqueio';
import { useAuthStore } from '@/store/authStore';
import { colors, fonts } from '@/lib/theme';
import { META_HABITUALIDADE_PADRAO } from '@/lib/habitualidade';
import { obterStatusHabitualidade } from '@/api/sessoesTreino';

export default function ConfiguracoesPage() {
  const router = useRouter();
  const { pro } = usePlanoPro();
  const queryClient = useQueryClient();
  const signOut = useAuthStore((s) => s.signOut);

  const perfil = useQuery({ queryKey: ['perfil'], queryFn: getPerfil });
  const [crNumero, setCrNumero] = useState('');
  const [metaHabitualidade, setMetaHabitualidade] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const habitualidade = useQuery({ queryKey: ['habitualidade'], queryFn: obterStatusHabitualidade });
  const minimoPadrao = habitualidade.data?.minimoPadrao ?? META_HABITUALIDADE_PADRAO;
  const porPeriodo = habitualidade.data && habitualidade.data.periodoMeses !== 12 ? `a cada ${habitualidade.data.periodoMeses} meses` : 'por ano';

  useEffect(() => {
    if (!perfil.data) return;
    setCrNumero(perfil.data.crNumero ?? '');
    setMetaHabitualidade(perfil.data.metaHabitualidade != null ? String(perfil.data.metaHabitualidade) : '');
    setDataNascimento(perfil.data.dataNascimento ? perfil.data.dataNascimento.slice(0, 10) : '');
  }, [perfil.data]);

  const salvarPerfil = useMutation({
    mutationFn: updatePerfil,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      queryClient.invalidateQueries({ queryKey: ['habitualidade'] });
    },
  });

  function handleSalvarPerfil() {
    const metaTrimmed = metaHabitualidade.trim();
    salvarPerfil.mutate({
      crNumero,
      metaHabitualidade: metaTrimmed ? Number(metaTrimmed) : null,
      dataNascimento: dataNascimento || null,
    });
  }

  function handleLogout() {
    if (!window.confirm('Deseja realmente sair da conta?')) return;
    signOut();
    router.replace('/login');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <ScreenTitle>Configurações</ScreenTitle>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ color: colors.text, fontWeight: 600, fontSize: 15 }}>Perfil</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ color: colors.textMuted, fontSize: 14, fontFamily: fonts.sans }}>{perfil.data?.nome}</span>
          <span style={{ color: colors.textMuted, fontSize: 14, fontFamily: fonts.sans }}>{perfil.data?.email}</span>
        </div>
        <Field label="Número do CR" value={crNumero} onChange={(e) => setCrNumero(e.target.value)} placeholder="Atualizar número do CR" />
        <div>
          <Field
            label={`Meta de habitualidade (sessões ${porPeriodo})`}
            type="number"
            value={metaHabitualidade}
            onChange={(e) => setMetaHabitualidade(e.target.value)}
            placeholder={`Padrão: mínimo legal (${minimoPadrao})`}
          />
          <p style={{ color: colors.textFaint, fontSize: 12, marginBottom: 16 }}>
            Deixe em branco para usar o mínimo legal vigente ({minimoPadrao} sessões {porPeriodo}). Cadastre sua própria meta
            se a exigência aplicável a você for diferente.
          </p>
        </div>
        <div>
          <DateField label="Data de nascimento (opcional)" value={dataNascimento} onChange={setDataNascimento} />
          <p style={{ color: colors.textFaint, fontSize: 12, marginTop: -8, marginBottom: 16 }}>
            Usada só para contar a habitualidade quando a norma conta o período a partir do aniversário.
          </p>
        </div>
        <Button title="Salvar perfil" variant="secondary" onClick={handleSalvarPerfil} loading={salvarPerfil.isPending} />
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ color: colors.text, fontWeight: 600, fontSize: 15 }}>Notificações</span>
        {([
          ['alertasEmail', 'Alertas de vencimento por e-mail', 'Aviso 90, 30, 15 e 7 dias antes de cada documento vencer.'],
          ['receberMarketing', 'Novidades e ofertas', 'Dicas, novos recursos e promoções do Arsenal Ativo. Avisos da sua conta chegam sempre.'],
        ] as const).map(([chave, titulo, descricao]) => (
          <label key={chave} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={perfil.data?.[chave] ?? true}
              disabled={salvarPerfil.isPending}
              onChange={(e) => salvarPerfil.mutate({ [chave]: e.target.checked })}
              style={{ width: 18, height: 18, marginTop: 2, accentColor: colors.accent }}
            />
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 14, color: colors.text }}>{titulo}</span>
              <span style={{ fontSize: 12.5, color: colors.textMuted }}>{descricao}</span>
            </span>
          </label>
        ))}
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ color: colors.text, fontWeight: 600, fontSize: 15 }}>Exportações</span>
        {pro ? (
          <Button title="Baixar dossiê completo (PDF)" variant="secondary" onClick={() => baixarDossie()} />
        ) : (
          <ProBloqueio titulo="Dossiê completo em PDF" descricao="Todo o acervo, documentos, munição e treinos num único PDF." />
        )}
      </Card>

      <Button title="Sair da conta" variant="danger" onClick={handleLogout} />
    </div>
  );
}
