import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { BasePeriodo, BASES, REGRA_PADRAO, RegraHabitualidade } from '../sessoes-treino/habitualidade.config';

/** Chaves que o admin pode editar. Secretas ficam cifradas no banco e nunca voltam inteiras para a tela. */
export const CHAVES = {
  'asaas.apiKey': { secreta: true },
  'asaas.ambiente': { secreta: false }, // sandbox | producao
  'asaas.webhookToken': { secreta: true },
  'admob.ativo': { secreta: false }, // 'true' | 'false'
  'admob.bannerIos': { secreta: false },
  'admob.bannerAndroid': { secreta: false },
  'admob.intersticialIos': { secreta: false },
  'admob.intersticialAndroid': { secreta: false },
  'habitualidade.minimo': { secreta: false },
  'habitualidade.periodoMeses': { secreta: false },
  'habitualidade.base': { secreta: false }, // ver BASES em habitualidade.config
  'habitualidade.dataFixa': { secreta: false }, // AAAA-MM-DD
  'email.host': { secreta: false },
  'email.porta': { secreta: false },
  'email.usuario': { secreta: false },
  'email.senha': { secreta: true },
  'email.remetente': { secreta: false }, // "Arsenal Ativo <contato@arsenalativo.com.br>"
  'expo.accessToken': { secreta: true }, // opcional: só se o "push security" estiver ligado no Expo
} as const;
export type Chave = keyof typeof CHAVES;

const PREFIXO = 'enc:v1:';
const CACHE_MS = 30_000;

@Injectable()
export class ConfiguracoesService {
  private cache: { em: number; valores: Map<string, string> } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  private chaveCripto() {
    const segredo = process.env.CONFIG_SECRET ?? process.env.JWT_SECRET;
    if (!segredo) throw new Error('JWT_SECRET ausente');
    return createHash('sha256').update(`arsenal-config:${segredo}`).digest();
  }

  private cifrar(texto: string) {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.chaveCripto(), iv);
    const dados = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
    return PREFIXO + Buffer.concat([iv, c.getAuthTag(), dados]).toString('base64');
  }

  private decifrar(valor: string) {
    if (!valor.startsWith(PREFIXO)) return valor;
    const buf = Buffer.from(valor.slice(PREFIXO.length), 'base64');
    const d = createDecipheriv('aes-256-gcm', this.chaveCripto(), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
  }

  private async todas() {
    if (this.cache && Date.now() - this.cache.em < CACHE_MS) return this.cache.valores;
    const linhas = await this.prisma.configuracao.findMany();
    const valores = new Map<string, string>();
    for (const l of linhas) {
      try {
        valores.set(l.chave, this.decifrar(l.valor));
      } catch {
        // Segredo trocado: ignora o valor ilegível em vez de derrubar o serviço.
      }
    }
    this.cache = { em: Date.now(), valores };
    return valores;
  }

  async get(chave: Chave): Promise<string | undefined> {
    const v = (await this.todas()).get(chave);
    return v === '' ? undefined : v;
  }

  async salvar(valores: Partial<Record<Chave, string | null>>) {
    for (const [chave, valor] of Object.entries(valores) as [Chave, string | null | undefined][]) {
      if (!(chave in CHAVES) || valor === undefined) continue;
      if (valor === null || valor.trim() === '') {
        await this.prisma.configuracao.deleteMany({ where: { chave } });
        continue;
      }
      const limpo = valor.trim();
      const gravado = CHAVES[chave].secreta ? this.cifrar(limpo) : limpo;
      await this.prisma.configuracao.upsert({ where: { chave }, create: { chave, valor: gravado }, update: { valor: gravado } });
    }
    this.cache = null;
  }

  /** Regra de habitualidade vigente (painel admin), com o padrão legal quando nada foi salvo. */
  async regraHabitualidade(): Promise<RegraHabitualidade> {
    const v = await this.todas();
    const inteiro = (s: string | undefined, padrao: number) => {
      const n = Number(s);
      return Number.isInteger(n) && n > 0 ? n : padrao;
    };
    const base = v.get('habitualidade.base') as BasePeriodo | undefined;
    return {
      minimo: inteiro(v.get('habitualidade.minimo'), REGRA_PADRAO.minimo),
      periodoMeses: inteiro(v.get('habitualidade.periodoMeses'), REGRA_PADRAO.periodoMeses),
      base: base && BASES.includes(base) ? base : REGRA_PADRAO.base,
      dataFixa: v.get('habitualidade.dataFixa') || null,
    };
  }

  /** Visão para o painel: segredos só como "definido" + 4 últimos caracteres. */
  async paraAdmin() {
    const v = await this.todas();
    const mascara = (s?: string) => (s ? `••••${s.slice(-4)}` : null);
    return {
      asaas: {
        apiKey: mascara(v.get('asaas.apiKey') ?? process.env.ASAAS_API_KEY),
        ambiente: v.get('asaas.ambiente') ?? (process.env.ASAAS_BASE_URL?.includes('sandbox') === false ? 'producao' : 'sandbox'),
        webhookToken: mascara(v.get('asaas.webhookToken') ?? process.env.ASAAS_WEBHOOK_TOKEN),
        webhookUrl: 'https://arsenalativo.com.br/api/webhooks/asaas',
      },
      admob: {
        ativo: v.get('admob.ativo') !== 'false',
        bannerIos: v.get('admob.bannerIos') ?? '',
        bannerAndroid: v.get('admob.bannerAndroid') ?? '',
        intersticialIos: v.get('admob.intersticialIos') ?? '',
        intersticialAndroid: v.get('admob.intersticialAndroid') ?? '',
      },
      habitualidade: await this.regraHabitualidade(),
      email: {
        host: v.get('email.host') ?? '',
        porta: v.get('email.porta') ?? '587',
        usuario: v.get('email.usuario') ?? '',
        senha: mascara(v.get('email.senha')),
        remetente: v.get('email.remetente') ?? '',
        configurado: !!(v.get('email.host') && v.get('email.remetente')),
      },
      push: { accessToken: mascara(v.get('expo.accessToken')) },
    };
  }

  /** Config pública lida pelo app (só IDs de bloco de anúncio, nada secreto). */
  async paraApp() {
    const v = await this.todas();
    const ativo = v.get('admob.ativo') !== 'false';
    return {
      anuncios: {
        ativo,
        ios: { banner: v.get('admob.bannerIos') ?? '', intersticial: v.get('admob.intersticialIos') ?? '' },
        android: { banner: v.get('admob.bannerAndroid') ?? '', intersticial: v.get('admob.intersticialAndroid') ?? '' },
      },
    };
  }
}
