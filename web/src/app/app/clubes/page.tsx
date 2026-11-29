'use client';

import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, DateField, Field, MonoLabel } from '@/components/ui';
import { criarClube, filiar, listarClubes, listarFiliacoes, removerFiliacao } from '@/api/clubes';
import { Clube } from '@/api/types';
import { colors } from '@/lib/theme';
import { formatDataBr } from '@/lib/format';
import { useToastStore } from '@/store/uiStore';

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export default function ClubesPage() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.showToast);

  const filiacoes = useQuery({ queryKey: ['filiacoes'], queryFn: listarFiliacoes });
  const clubes = useQuery({ queryKey: ['clubes'], queryFn: listarClubes });

  const [formAberto, setFormAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [selecionado, setSelecionado] = useState<Clube | null>(null);
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const [numeroSocio, setNumeroSocio] = useState('');
  const [dataFiliacao, setDataFiliacao] = useState('');
  const [dataValidade, setDataValidade] = useState('');
  const [erro, setErro] = useState('');

  const jaFiliado = useMemo(() => new Set((filiacoes.data ?? []).map((f) => f.clubeId)), [filiacoes.data]);
  const sugestoes = useMemo(() => {
    const busca = normalizar(nome);
    if (selecionado || busca.length < 2) return [];
    return (clubes.data ?? []).filter((c) => !jaFiliado.has(c.id) && normalizar(c.nome).includes(busca)).slice(0, 5);
  }, [nome, selecionado, clubes.data, jaFiliado]);

  function limpar() {
    setNome('');
    setSelecionado(null);
    setCidade('');
    setUf('');
    setNumeroSocio('');
    setDataFiliacao('');
    setDataValidade('');
    setErro('');
  }

  function invalidar() {
    queryClient.invalidateQueries({ queryKey: ['filiacoes'] });
    queryClient.invalidateQueries({ queryKey: ['clubes'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const salvar = useMutation({
    mutationFn: async () => {
      const clube =
        selecionado ??
        (await criarClube({ nome: nome.trim(), cidade: cidade.trim() || undefined, uf: uf.trim().toUpperCase() || undefined }));
      return filiar({
        clubeId: clube.id,
        numeroSocio: numeroSocio.trim() || undefined,
        dataFiliacao: dataFiliacao || undefined,
        dataValidade: dataValidade || undefined,
      });
    },
    onSuccess: () => {
      invalidar();
      limpar();
      setFormAberto(false);
      showToast('Clube cadastrado');
    },
    onError: (error: { response?: { data?: { message?: string } } }) => setErro(error?.response?.data?.message ?? 'Não foi possível salvar. Tente novamente.'),
  });

  const remover = useMutation({ mutationFn: removerFiliacao, onSuccess: invalidar });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selecionado && nome.trim().length < 2) {
      setErro('Informe o nome do clube.');
      return;
    }
    setErro('');
    salvar.mutate();
  }

  const lista = filiacoes.data ?? [];

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ fontSize: 26, fontWeight: 600, color: colors.text, letterSpacing: '-0.025em' }}>Clubes de tiro</h1>
        <p style={{ fontSize: 13.5, color: colors.textMuted, lineHeight: 1.5 }}>
          Os clubes em que você é filiado aparecem nas Carteiras e no registro de treinos.
        </p>
      </div>

      {lista.map((f) => (
        <Card key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ fontSize: 16, fontWeight: 600, color: colors.text }}>{f.clube.nome}</span>
              {(f.clube.cidade || f.clube.uf) && (
                <span style={{ fontSize: 12.5, color: colors.textMuted }}>{[f.clube.cidade, f.clube.uf].filter(Boolean).join(' / ')}</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 28 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <MonoLabel style={{ fontSize: 9.5, textTransform: 'uppercase' }}>Nº de sócio</MonoLabel>
                <MonoLabel style={{ fontSize: 13 }} color={colors.text}>
                  {f.numeroSocio ?? '-'}
                </MonoLabel>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <MonoLabel style={{ fontSize: 9.5, textTransform: 'uppercase' }}>Validade</MonoLabel>
                <MonoLabel style={{ fontSize: 13 }} color={colors.text}>
                  {f.dataValidade ? formatDataBr(f.dataValidade) : '-'}
                </MonoLabel>
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              if (window.confirm(`Remover a filiação a ${f.clube.nome}?`)) remover.mutate(f.id);
            }}
            style={{ background: 'none', border: 'none', color: colors.danger, fontSize: 13, fontWeight: 500, flexShrink: 0 }}
          >
            Remover
          </button>
        </Card>
      ))}

      {!lista.length && !formAberto && !filiacoes.isLoading && (
        <Card>
          <span style={{ color: colors.textMuted, fontSize: 14 }}>Nenhum clube cadastrado ainda.</span>
        </Card>
      )}

      {formAberto ? (
        <Card>
          <form onSubmit={handleSubmit}>
            <h2 style={{ fontSize: 15, fontWeight: 600, color: colors.text, marginBottom: 14 }}>Adicionar clube</h2>

            <div style={{ position: 'relative' }}>
              <Field
                label="Nome do clube"
                value={selecionado ? selecionado.nome : nome}
                onChange={(e) => {
                  setSelecionado(null);
                  setNome(e.target.value);
                }}
                placeholder="Ex.: Clube de Tiro Esportivo..."
                autoFocus
                autoComplete="off"
              />
              {sugestoes.length > 0 && (
                <div style={{ marginTop: -8, marginBottom: 16, border: `1px solid ${colors.border}`, borderRadius: 11, overflow: 'hidden' }}>
                  {sugestoes.map((c, i) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => setSelecionado(c)}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '11px 13px',
                        border: 'none',
                        borderTop: i ? `1px solid ${colors.divider}` : 'none',
                        backgroundColor: colors.surfaceRaised,
                        color: colors.text,
                        fontSize: 14,
                      }}
                    >
                      {c.nome}
                      {(c.cidade || c.uf) && (
                        <span style={{ display: 'block', fontSize: 12, color: colors.textMuted }}>{[c.cidade, c.uf].filter(Boolean).join(' / ')}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!selecionado && (
              <div style={{ display: 'flex', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <Field label="Cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Opcional" />
                </div>
                <div style={{ width: 90 }}>
                  <Field label="UF" value={uf} onChange={(e) => setUf(e.target.value.slice(0, 2).toUpperCase())} placeholder="SP" />
                </div>
              </div>
            )}

            <Field label="Nº de sócio / matrícula" value={numeroSocio} onChange={(e) => setNumeroSocio(e.target.value)} placeholder="Opcional" />
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <DateField label="Data de filiação" value={dataFiliacao} onChange={setDataFiliacao} />
              </div>
              <div style={{ flex: 1 }}>
                <DateField label="Validade da filiação" value={dataValidade} onChange={setDataValidade} />
              </div>
            </div>

            {erro && <p style={{ color: colors.danger, fontSize: 13, marginBottom: 12 }}>{erro}</p>}

            <div style={{ display: 'flex', gap: 10 }}>
              <Button type="submit" title="Salvar clube" loading={salvar.isPending} />
              <Button
                variant="secondary"
                title="Cancelar"
                onClick={() => {
                  limpar();
                  setFormAberto(false);
                }}
              />
            </div>
          </form>
        </Card>
      ) : (
        <Button title={lista.length ? 'Adicionar outro clube' : 'Adicionar clube'} onClick={() => setFormAberto(true)} />
      )}
    </>
  );
}
