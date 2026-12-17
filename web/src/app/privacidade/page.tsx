import type { Metadata } from 'next';
import { EMAIL_SUPORTE, LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Política de Privacidade — Arsenal Ativo',
  description: 'Como o Arsenal Ativo coleta, usa, armazena e exclui seus dados.',
};

export default function PrivacidadePage() {
  return (
    <LegalPage titulo="Política de Privacidade" atualizadoEm="3 de dezembro de 2026">
      <p>
        Esta política explica quais dados o <strong>Arsenal Ativo</strong> (aplicativo para iOS e Android e site arsenalativo.com.br) coleta, por que
        coleta, como protege e como você pode excluí-los. Ela segue a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).
      </p>

      <h2>1. Dados que coletamos</h2>
      <p>Coletamos somente o que você mesmo cadastra para usar o app:</p>
      <ul>
        <li>
          <strong>Conta:</strong> nome, e-mail e senha (guardada apenas como hash criptográfico — nunca em texto).
        </li>
        <li>
          <strong>Perfil CAC:</strong> número e validade do CR, categoria (atirador, caçador, colecionador), meta de habitualidade e data de nascimento (usada só para contar o período de habitualidade), se informados.
        </li>
        <li>
          <strong>Acervo:</strong> armas (marca, modelo, calibre, número de série, categoria, CRAF e validade) e fotos que você anexar.
        </li>
        <li>
          <strong>Documentos:</strong> tipo, número, datas de emissão e validade, observações e arquivos/fotos anexados (CR, CRAF, guias, atestados,
          comprovantes, filiações).
        </li>
        <li>
          <strong>Atividade:</strong> sessões de treino, clubes e filiações, movimentações de munição e alertas de vencimento.
        </li>
        <li>
          <strong>Assinatura Pro:</strong> se você assinar, CPF ou CNPJ, ciclo (mensal/anual), situação e validade da assinatura. Os dados de pagamento
          (cartão, Pix) são digitados diretamente no ambiente do Asaas e não passam pelos nossos servidores.
        </li>
        <li>
          <strong>Dados técnicos de uso:</strong> data do último acesso e a plataforma usada (iOS, Android ou web), para métricas internas de uso.
        </li>
      </ul>
      <p>
        <strong>Não coletamos</strong> localização, contatos nem dados biométricos. O desbloqueio por Face ID ou digital
        é feito inteiramente pelo sistema do seu aparelho; o app recebe apenas a resposta &quot;autorizado&quot; ou &quot;não autorizado&quot;.
      </p>

      <h2>2. Para que usamos</h2>
      <ul>
        <li>Exibir e organizar seu acervo, documentos, munição e habitualidade.</li>
        <li>Calcular e avisar sobre vencimentos (as notificações são agendadas no próprio aparelho).</li>
        <li>Gerar os relatórios e o dossiê em PDF que você solicitar.</li>
        <li>Métricas agregadas de uso (por exemplo, quantos usuários ativos por semana), para manter e melhorar o serviço.</li>
      </ul>
      <p>A base legal é a execução do serviço que você contratou ao criar a conta ou assinar o Pro (art. 7º, V, da LGPD) e o legítimo interesse para a
        exibição de anúncios não personalizados no plano grátis (art. 7º, IX).</p>

      <h2>3. Compartilhamento</h2>
      <p>
        Não vendemos nem alugamos seus dados. Seu acervo, documentos, munição e treinos nunca são compartilhados com anunciantes. Os dados ficam em
        servidor contratado exclusivamente para hospedar o serviço e só são entregues a autoridades mediante ordem judicial. Usamos apenas estes
        prestadores:
      </p>
      <ul>
        <li>
          <strong>Google AdMob (anúncios no plano grátis do app):</strong> exibimos somente anúncios <em>não personalizados</em>. Para entregá-los e
          medir cliques e fraudes, o SDK do Google pode tratar dados técnicos do aparelho, como endereço IP, modelo, sistema e identificador do
          dispositivo. Não pedimos permissão de rastreamento entre apps e não enviamos ao Google nenhum dado que você cadastra no Arsenal Ativo. Quem
          assina o Pro não vê anúncios. Saiba mais em policies.google.com/technologies/partner-sites.
        </li>
        <li>
          <strong>Asaas (pagamento da assinatura Pro):</strong> recebe nome, e-mail e CPF/CNPJ para emitir a cobrança e processa o Pix ou o cartão.
        </li>
      </ul>

      <h2>4. Armazenamento e segurança</h2>
      <ul>
        <li>Toda comunicação entre o app e o servidor é criptografada (HTTPS/TLS).</li>
        <li>O acesso aos dados exige login; cada usuário só enxerga os próprios registros.</li>
        <li>No aparelho, o token de acesso fica no armazenamento seguro do sistema (Keychain no iOS, Keystore no Android).</li>
      </ul>

      <h2>5. Por quanto tempo guardamos</h2>
      <p>Enquanto sua conta existir. Ao excluir a conta, todos os dados são apagados de forma definitiva do banco de dados.</p>

      <h2>6. Seus direitos e exclusão da conta</h2>
      <p>
        Você pode consultar e corrigir seus dados a qualquer momento no próprio app. Para <strong>excluir sua conta e todos os dados</strong>, abra o app
        e vá em <strong>Configurações → Excluir conta</strong>, ou use a página <a href="/exclusao">arsenalativo.com.br/exclusao</a>. Também pode pedir acesso, correção, portabilidade ou exclusão pelo e-mail{' '}
        <a href={`mailto:${EMAIL_SUPORTE}`}>{EMAIL_SUPORTE}</a>; respondemos em até 15 dias.
      </p>

      <h2>7. Crianças</h2>
      <p>O Arsenal Ativo é destinado a maiores de 18 anos e não coleta intencionalmente dados de menores.</p>

      <h2>8. Alterações</h2>
      <p>Se esta política mudar, a data no topo será atualizada e, em mudanças relevantes, avisaremos no app.</p>

      <h2>9. Contato</h2>
      <p>
        Dúvidas sobre privacidade: <a href={`mailto:${EMAIL_SUPORTE}`}>{EMAIL_SUPORTE}</a>.
      </p>
    </LegalPage>
  );
}
