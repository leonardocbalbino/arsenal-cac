'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Field, MonoLabel } from '@/components/ui';
import { cancelarAssinatura, getAssinatura, iniciarCheckout } from '@/api/assinatura';
import { colors, fonts } from '@/lib/theme';
import { formatDataBr } from '@/lib/format';

const RECURSOS: { nome: string; gratis: string; pro: string }[] = [
  { nome: 'Armas no acervo', gratis: 'Até 2', pro: 'Ilimitadas' },
  { nome: 'Anúncios no app', gratis: 'Sim', pro: 'Sem anúncios' },
  { nome: 'Documentos, vencimentos e avisos', gratis: 'Incluído', pro: 'Incluído' },
  { nome: 'Habitualidade e comprovante em PDF', gratis: 'Incluído', pro: 'Incluído' },
  { nome: 'Carteiras para fiscalização', gratis: 'Incluído', pro: 'Incluído' },
  { nome: 'Dossiê completo em PDF', gratis: '—', pro: 'Incluído' },
  { nome: 'Histórico de manutenção por arma', gratis: '—', pro: 'Incluído' },
  { nome: 'Relatórios de munição e custo por disparo', gratis: '—', pro: 'Incluído' },
];

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function mascaraDoc(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}

export default function PlanoPage() {
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ['assinatura'], queryFn: getAssinatura });
  const [ciclo, setCiclo] = useState<'MENSAL' | 'ANUAL'>('ANUAL');
  const [doc, setDoc] = useState('');
  const [erro, setErro] = useState('');

  const checkout = useMutation({
    mutationFn: () => iniciarCheckout({ ciclo, cpfCnpj: doc }),
    onSuccess: (r) => {
      if (r.invoiceUrl) window.location.href = r.invoiceUrl;
      else setErro('Não foi possível gerar a cobrança. Tente novamente.');
    },
    onError: (e: { response?: { data?: { message?: string | string[] } } }) => {
      const m = e.response?.data?.message;
      setErro(Array.isArray(m) ? m.join(' ') : m ?? 'Não foi possível iniciar o pagamento.');
    },
  });

  const cancelar = useMutation({
    mutationFn: cancelarAssinatura,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assinatura'] });
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
    },
  });

  const s = status.data;
  const pro = s?.plano === 'PRO';
  const precos = s?.precos ?? { MENSAL: 9.9, ANUAL: 79.9 };
  const economia = Math.round((1 - precos.ANUAL / (precos.MENSAL * 12)) * 100);
  const assinaturaAtiva = s?.assinatura && s.assinatura.status === 'ACTIVE';

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ fontSize: 26, fontWeight: 600, color: colors.text, letterSpacing: '-0.025em' }}>Arsenal Ativo Pro</h1>
        <p style={{ fontSize: 14, color: colors.textMuted, lineHeight: 1.5 }}>
          Acervo ilimitado, sem anúncios, dossiê em PDF, manutenção e relatórios de munição. Vale no app e na web.
        </p>
      </div>

      {pro && (
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 10, borderColor: colors.accentWashBorder }}>
          <MonoLabel style={{ fontSize: 10.5, letterSpacing: '0.16em' }} color={colors.accentText}>
            SEU PLANO: PRO
          </MonoLabel>
          <span style={{ fontSize: 15, color: colors.text }}>
            {s?.proAte ? `Acesso Pro garantido até ${formatDataBr(s.proAte)}.` : 'Acesso Pro ativo.'}
            {assinaturaAtiva && s?.assinatura?.proximoVencimento ? ` Próxima cobrança em ${formatDataBr(s.assinatura.proximoVencimento)}.` : ''}
          </span>
          {s?.assinatura?.cobrancaPendenteUrl && (
            <a href={s.assinatura.cobrancaPendenteUrl} style={{ fontSize: 13.5, color: colors.accentText, fontWeight: 600 }}>
              Pagar cobrança em aberto →
            </a>
          )}
          {assinaturaAtiva && (
            <button
              onClick={() => {
                if (window.confirm('Cancelar a renovação? O Pro continua até o fim do período já pago.')) cancelar.mutate();
              }}
              style={{ alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, color: colors.danger, fontSize: 13 }}
            >
              {cancelar.isPending ? 'Cancelando…' : 'Cancelar renovação'}
            </button>
          )}
          {s?.assinatura?.status && s.assinatura.status !== 'ACTIVE' && (
            <span style={{ fontSize: 12.5, color: colors.textMuted }}>Renovação cancelada — você pode assinar de novo quando quiser.</span>
          )}
        </Card>
      )}

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 110px', fontSize: 13.5 }}>
          <span style={{ padding: '12px 16px', color: colors.textMuted }} />
          <span style={{ padding: '12px 8px', fontFamily: fonts.mono, fontSize: 11, color: colors.textMuted, textAlign: 'center' }}>GRÁTIS</span>
          <span style={{ padding: '12px 8px', fontFamily: fonts.mono, fontSize: 11, color: colors.accentText, textAlign: 'center', backgroundColor: colors.accentWashBg }}>PRO</span>
          {RECURSOS.map((r) => (
            <div key={r.nome} style={{ display: 'contents' }}>
              <span style={{ padding: '11px 16px', color: colors.text, borderTop: `1px solid ${colors.divider}` }}>{r.nome}</span>
              <span style={{ padding: '11px 8px', color: colors.textMuted, textAlign: 'center', borderTop: `1px solid ${colors.divider}` }}>{r.gratis}</span>
              <span style={{ padding: '11px 8px', color: colors.text, textAlign: 'center', borderTop: `1px solid ${colors.divider}`, backgroundColor: colors.accentWashBg }}>{r.pro}</span>
            </div>
          ))}
        </div>
      </Card>

      {!assinaturaAtiva && (
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: colors.text }}>{pro ? 'Renovar assinatura' : 'Assinar o Pro'}</span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {(['ANUAL', 'MENSAL'] as const).map((c) => {
              const ativo = ciclo === c;
              return (
                <button
                  key={c}
                  onClick={() => setCiclo(c)}
                  style={{
                    textAlign: 'left',
                    padding: 16,
                    borderRadius: 14,
                    border: `1.5px solid ${ativo ? colors.accentText : colors.border}`,
                    backgroundColor: ativo ? colors.accentWashBg : colors.surfaceRaised,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <span style={{ fontFamily: fonts.mono, fontSize: 10.5, letterSpacing: '0.12em', color: ativo ? colors.accentText : colors.textMuted }}>
                    {c === 'ANUAL' ? `ANUAL · ECONOMIZE ${economia}%` : 'MENSAL'}
                  </span>
                  <span style={{ fontSize: 22, fontWeight: 600, color: colors.text }}>{brl(precos[c])}</span>
                  <span style={{ fontSize: 12.5, color: colors.textMuted }}>
                    {c === 'ANUAL' ? `por ano · ${brl(precos.ANUAL / 12)}/mês` : 'por mês'}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <Field label="CPF ou CNPJ (para a cobrança)" value={doc} onChange={(e) => setDoc(mascaraDoc(e.target.value))} inputMode="numeric" placeholder="000.000.000-00" />
          </div>

          {erro && <p style={{ color: colors.danger, fontSize: 13 }}>{erro}</p>}

          <Button
            title={`Pagar ${brl(precos[ciclo])} com Pix ou cartão`}
            onClick={() => {
              setErro('');
              checkout.mutate();
            }}
            loading={checkout.isPending}
            disabled={!s?.pagamentosDisponiveis}
          />
          <span style={{ fontSize: 12, color: colors.textFaint, lineHeight: 1.5 }}>
            {s && !s.pagamentosDisponiveis
              ? 'Pagamentos em configuração — volte em breve.'
              : 'Pagamento processado pelo Asaas. A assinatura renova automaticamente e pode ser cancelada aqui a qualquer momento. O Pro é liberado assim que o pagamento é confirmado (Pix: na hora; cartão: em minutos).'}
          </span>
        </Card>
      )}
    </>
  );
}
