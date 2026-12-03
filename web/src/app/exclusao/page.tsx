import type { Metadata } from 'next';
import Link from 'next/link';
import { EMAIL_SUPORTE, LegalPage } from '@/components/LegalPage';
import { ExclusaoForm } from './ExclusaoForm';

export const metadata: Metadata = {
  title: 'Excluir conta — Arsenal Ativo',
  description: 'Como excluir sua conta do Arsenal Ativo e todos os dados associados.',
};

export default function ExclusaoPage() {
  return (
    <LegalPage titulo="Excluir conta e dados" atualizadoEm="3 de dezembro de 2026">
      <p>
        Esta página explica como excluir sua conta do app <strong>Arsenal Ativo</strong> (Android, iOS e web) e todos os dados ligados a ela. A
        exclusão é definitiva e não pode ser desfeita.
      </p>

      <h2>Opção 1 — Pelo app</h2>
      <ol>
        <li>Abra o Arsenal Ativo e entre na sua conta.</li>
        <li>
          Vá em <strong>Configurações</strong>.
        </li>
        <li>
          Toque em <strong>Excluir minha conta</strong> e confirme.
        </li>
      </ol>

      <h2>Opção 2 — Por esta página</h2>
      <p>Se você não tem mais o app instalado, entre com seu e-mail e senha abaixo para excluir a conta agora mesmo.</p>
      <ExclusaoForm />

      <h2>Opção 3 — Por e-mail</h2>
      <p>
        Escreva para <a href={`mailto:${EMAIL_SUPORTE}?subject=Excluir%20minha%20conta`}>{EMAIL_SUPORTE}</a> a partir do endereço cadastrado, com o
        assunto &quot;Excluir minha conta&quot;. Confirmamos a exclusão em até 7 dias.
      </p>

      <h2>O que é apagado</h2>
      <p>Todos os dados da conta são apagados do nosso banco de dados no momento da exclusão:</p>
      <ul>
        <li>dados de cadastro (nome, e-mail, CPF, número e categoria do CR, foto);</li>
        <li>armas, fotos e CRAF;</li>
        <li>documentos, arquivos enviados e alertas de vencimento;</li>
        <li>sessões de treino, comprovantes de habitualidade e registros de munição;</li>
        <li>vínculos com clubes.</li>
      </ul>
      <p>Se você tem o plano Pro, a assinatura é cancelada automaticamente e não há novas cobranças.</p>

      <h2>O que pode ser mantido</h2>
      <p>
        Os registros de pagamento do plano Pro (valor, data e nota) ficam com a processadora de pagamentos Asaas pelo prazo exigido pela legislação
        fiscal brasileira (até 5 anos). Cópias de segurança do servidor são sobrescritas em até 30 dias. Nenhum outro dado é mantido.
      </p>
      <p>
        Veja também a <Link href="/privacidade">Política de Privacidade</Link>.
      </p>
    </LegalPage>
  );
}
