'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, DateField, Field } from '@/components/ui';
import { BaseHabitualidade, getConfiguracoes, RegraHabitualidade, salvarConfiguracoes } from '@/api/admin';
import { colors } from '@/lib/theme';

const BASES: { valor: BaseHabitualidade; titulo: string; detalhe: string }[] = [
  { valor: 'ANO_CIVIL', titulo: 'Ano civil', detalhe: 'Começa em 1º de janeiro (com 12 meses: jan–dez).' },
  { valor: 'DATA_FIXA', titulo: 'Data fixa para todos', detalhe: 'Ex.: a partir de 1º/07/2026, igual para todos os usuários.' },
  { valor: 'NASCIMENTO', titulo: 'Aniversário do usuário', detalhe: 'Dia e mês de nascimento de cada um.' },
  { valor: 'CR', titulo: 'Data do CR', detalhe: 'Dia e mês da validade do CR de cada um.' },
  { valor: 'CRAF', titulo: 'Data do CRAF', detalhe: 'Dia e mês da validade do CRAF que vence primeiro.' },
  { valor: 'ULTIMOS_MESES', titulo: 'Janela móvel', detalhe: 'Sempre os últimos N meses até hoje.' },
];

const PERIODOS = [6, 12, 24];

function mensagemErro(e: unknown, padrao: string) {
  const m = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(m) ? m.join(' ') : (m ?? padrao);
}

function resumo(r: { minimo: number; periodoMeses: number; base: BaseHabitualidade; dataFixa: string }) {
  const p = r.periodoMeses === 12 ? 'ano' : r.periodoMeses % 12 === 0 ? `${r.periodoMeses / 12} anos` : `${r.periodoMeses} meses`;
  const n = `${r.minimo} ${r.minimo === 1 ? 'sessão' : 'sessões'}`;
  switch (r.base) {
    case 'ANO_CIVIL':
      return r.periodoMeses === 12 ? `${n} por ano civil (jan–dez).` : `${n} a cada ${p}, contando de 1º de janeiro.`;
    case 'DATA_FIXA':
      return `${n} a cada ${p}, contando de ${r.dataFixa ? r.dataFixa.split('-').reverse().join('/') : '—'}.`;
    case 'NASCIMENTO':
      return `${n} a cada ${p}, contando do aniversário de cada usuário. Quem não cadastrou a data é contado pelo ano civil e recebe um aviso no app.`;
    case 'CR':
      return `${n} a cada ${p}, contando do dia e mês do CR. Sem CR cadastrado, conta pelo ano civil.`;
    case 'CRAF':
      return `${n} a cada ${p}, contando do dia e mês do CRAF. Sem CRAF cadastrado, conta pelo ano civil.`;
    case 'ULTIMOS_MESES':
      return `${n} nos últimos ${r.periodoMeses} meses, sempre até hoje.`;
  }
}

/** Regra de habitualidade: vale na hora para app e web, sem novo build. */
export function RegraHabitualidadeCard() {
  const queryClient = useQueryClient();
  const config = useQuery({ queryKey: ['admin-config'], queryFn: getConfiguracoes });
  const [minimo, setMinimo] = useState('8');
  const [periodo, setPeriodo] = useState('12');
  const [base, setBase] = useState<BaseHabitualidade>('ANO_CIVIL');
  const [dataFixa, setDataFixa] = useState('');
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    const r: RegraHabitualidade | undefined = config.data?.habitualidade;
    if (!r) return;
    setMinimo(String(r.minimo));
    setPeriodo(String(r.periodoMeses));
    setBase(r.base);
    setDataFixa(r.dataFixa ?? '');
  }, [config.data]);

  const salvar = useMutation({
    mutationFn: () =>
      salvarConfiguracoes({
        habitualidadeMinimo: Number(minimo),
        habitualidadePeriodoMeses: Number(periodo),
        habitualidadeBase: base,
        habitualidadeDataFixa: base === 'DATA_FIXA' ? dataFixa : '',
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['admin-config'], data);
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      setAviso({ ok: true, texto: 'Regra salva. Já vale para todos os usuários.' });
    },
    onError: (e) => setAviso({ ok: false, texto: mensagemErro(e, 'Não foi possível salvar a regra.') }),
  });

  if (!config.data) return null;
  const minimoNum = Number(minimo);
  const periodoNum = Number(periodo);
  const valido =
    Number.isInteger(minimoNum) && minimoNum >= 1 && Number.isInteger(periodoNum) && periodoNum >= 1 && periodoNum <= 120 && (base !== 'DATA_FIXA' || !!dataFixa);

  const opcao = (ativo: boolean): React.CSSProperties => ({
    padding: '10px 12px',
    borderRadius: 10,
    border: `1px solid ${ativo ? colors.accentText : colors.borderSoft}`,
    backgroundColor: ativo ? colors.accentWashBg : colors.surfaceRaised,
    color: ativo ? colors.text : colors.textMuted,
    textAlign: 'left',
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    cursor: 'pointer',
  });

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 15, fontWeight: 600, color: colors.text, marginBottom: 12 }}>Regra de habitualidade</span>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Sessões exigidas" type="number" min={1} value={minimo} onChange={(e) => setMinimo(e.target.value)} />
        <div>
          <Field label="Período (meses)" type="number" min={1} max={120} value={periodo} onChange={(e) => setPeriodo(e.target.value)} />
          <div style={{ display: 'flex', gap: 6, marginTop: -8, marginBottom: 12 }}>
            {PERIODOS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPeriodo(String(m))}
                style={{ ...opcao(periodo === String(m)), padding: '4px 10px', fontSize: 12, display: 'inline-block' }}
              >
                {m === 12 ? '1 ano' : m === 24 ? '2 anos' : `${m} meses`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <span style={{ fontSize: 12, color: colors.textMuted, marginBottom: 6 }}>O período começa a contar a partir de</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8, marginBottom: 14 }}>
        {BASES.map((b) => (
          <button key={b.valor} type="button" onClick={() => setBase(b.valor)} style={opcao(base === b.valor)} aria-pressed={base === b.valor}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{b.titulo}</span>
            <span style={{ fontSize: 11.5, color: colors.textMuted, lineHeight: 1.4 }}>{b.detalhe}</span>
          </button>
        ))}
      </div>

      {base === 'DATA_FIXA' && <DateField label="Início do primeiro período" value={dataFixa} onChange={setDataFixa} />}

      <div style={{ backgroundColor: colors.surfaceRaised, borderRadius: 10, padding: '10px 12px', marginBottom: 14, fontSize: 13, color: colors.text, lineHeight: 1.5 }}>
        {valido ? resumo({ minimo: minimoNum, periodoMeses: periodoNum, base, dataFixa }) : 'Preencha sessões (1 ou mais) e período (1 a 120 meses).'}
        <span style={{ display: 'block', color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
          Quem cadastrou uma meta própria no perfil continua com a meta dele. O período e o PDF do comprovante seguem esta regra.
        </span>
      </div>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Button title="Salvar regra" onClick={() => { setAviso(null); salvar.mutate(); }} loading={salvar.isPending} disabled={!valido} compact />
        {aviso && (
          <span role="status" style={{ fontSize: 13, color: aviso.ok ? colors.accentText : colors.danger }}>
            {aviso.texto}
          </span>
        )}
      </div>
    </Card>
  );
}
