import { HttpException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

/** Cliente mínimo da API v3 do Asaas (https://docs.asaas.com). */
@Injectable()
export class AsaasService {
  private readonly logger = new Logger(AsaasService.name);

  get configurado() {
    return !!process.env.ASAAS_API_KEY;
  }

  private get baseUrl() {
    return process.env.ASAAS_BASE_URL ?? 'https://api-sandbox.asaas.com/v3';
  }

  private async req<T>(metodo: 'GET' | 'POST' | 'DELETE', caminho: string, corpo?: unknown): Promise<T> {
    if (!this.configurado) throw new ServiceUnavailableException('Pagamentos ainda não configurados.');
    const res = await fetch(`${this.baseUrl}${caminho}`, {
      method: metodo,
      headers: {
        access_token: process.env.ASAAS_API_KEY as string,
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
