import type { Metadata } from 'next';
import Link from 'next/link';
import { EMAIL_SUPORTE, LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Suporte — Arsenal Ativo',
  description: 'Ajuda e contato do Arsenal Ativo.',
};

export default function SuportePage() {
  return (
    <LegalPage titulo="Suporte">
      <p>
        Precisa de ajuda com o Arsenal Ativo? Escreva para <a href={`mailto:${EMAIL_SUPORTE}`}>{EMAIL_SUPORTE}</a> contando o que aconteceu, o modelo do
        aparelho e a versão do app. Respondemos em até 2 dias úteis.
      </p>

      <h2>Perguntas frequentes</h2>

      <h3>Esqueci minha senha</h3>
      <p>Envie um e-mail para o suporte a partir do endereço cadastrado e redefinimos o acesso para você.</p>

      <h3>Não recebo os avisos de vencimento</h3>
      <p>
        Confira se as notificações do Arsenal Ativo estão permitidas nos ajustes do aparelho. Os avisos são agendados quando você abre o app; abra-o
        ao menos uma vez depois de cadastrar ou alterar um documento.
      </p>

      <h3>Como uso o bloqueio por Face ID ou digital?</h3>
      <p>Em Configurações, ative &quot;Bloqueio por biometria&quot;. A biometria fica no seu aparelho — o app não recebe nem armazena esses dados.</p>

      <h3>Como gero o comprovante de habitualidade ou o dossiê?</h3>
      <p>Registre suas sessões de treino na aba Habitualidade. O dossiê completo em PDF fica em Configurações → Exportações.</p>

      <h3>Como excluo minha conta?</h3>
      <p>
        No app, vá em Configurações → Excluir conta. Todos os dados (armas, documentos, munição, treinos e alertas) são apagados definitivamente. Veja
        também a <Link href="/privacidade">Política de Privacidade</Link>.
      </p>
    </LegalPage>
  );
}
