import { HttpException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfiguracoesService } from './configuracoes.service';

const URLS = { sandbox: 'https://api-sandbox.asaas.com/v3', producao: 'https://api.asaas.com/v3' };

/** Cliente mínimo da API v3 do Asaas (https://docs.asaas.com). */
@Injectable()
export class AsaasService {
  private readonly logger = new Logger(AsaasService.name);

  constructor(private readonly config: ConfiguracoesService) {}

  /** Credenciais: painel admin primeiro, variáveis de ambiente como reserva. */
  private async credenciais() {
    const apiKey = (await this.config.get('asaas.apiKey')) ?? process.env.ASAAS_API_KEY;
    const ambiente = await this.config.get('asaas.ambiente');
    const baseUrl = ambiente === 'producao' || ambiente === 'sandbox' ? URLS[ambiente] : (process.env.ASAAS_BASE_URL ?? URLS.sandbox);
    return { apiKey, baseUrl };
  }

  async configurado() {
    return !!(await this.credenciais()).apiKey;
  }

  /** Testa a chave consultando o saldo da conta. */
  async testar() {
    const r = await this.req<{ balance: number }>('GET', '/finance/balance');
    return { ok: true, saldo: r.balance };
  }

  private async req<T>(metodo: 'GET' | 'POST' | 'DELETE', caminho: string, corpo?: unknown): Promise<T> {
    const { apiKey, baseUrl } = await this.credenciais();
    if (!apiKey) throw new ServiceUnavailableException('Pagamentos ainda não configurados.');
    const res = await fetch(`${baseUrl}${caminho}`, {
      method: metodo,
      headers: {
        access_token: apiKey,
        'Content-Type': 'application/json',
        'User-Agent': 'arsenal-ativo-api',
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const json = (await res.json().catch(() => ({}))) as { errors?: { description: string }[] } & T;
    if (!res.ok) {
      const msg = json.errors?.map((e) => e.description).join(' ') || `Asaas respondeu ${res.status}`;
      this.logger.warn(`${metodo} ${caminho}: ${msg}`);
      throw new HttpException({ statusCode: 400, message: msg }, 400);
    }
    return json;
  }

  criarCliente(dados: { name: string; email: string; cpfCnpj: string; externalReference: string }) {
    return this.req<{ id: string }>('POST', '/customers', { ...dados, notificationDisabled: false });
  }

  criarAssinatura(dados: { customer: string; value: number; cycle: 'MONTHLY' | 'YEARLY'; description: string; externalReference: string }) {
    const hoje = new Date().toISOString().slice(0, 10);
    return this.req<{ id: string; status: string }>('POST', '/subscriptions', { ...dados, billingType: 'UNDEFINED', nextDueDate: hoje });
  }

  buscarAssinatura(id: string) {
    return this.req<{ id: string; status: string; cycle: string; value: number; nextDueDate: string; deleted?: boolean }>('GET', `/subscriptions/${id}`);
  }

  cobrancasDaAssinatura(id: string) {
    return this.req<{ data: { id: string; status: string; invoiceUrl: string; dueDate: string; value: number }[] }>('GET', `/subscriptions/${id}/payments`);
  }

  cancelarAssinatura(id: string) {
    return this.req<{ deleted: boolean }>('DELETE', `/subscriptions/${id}`);
  }
}
