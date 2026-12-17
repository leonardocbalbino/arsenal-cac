import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { wherePlano } from '../admin/admin.service';
import { LogsService } from '../logs/logs.service';
import { Canal, DisparoService, SELECT_DESTINATARIO } from './disparo.service';
import { EmailService } from './email.service';

export const PUBLICOS = ['TODOS', 'GRATIS', 'PRO', 'INATIVOS', 'SEM_ARMA', 'EMAILS'] as const;
export type Publico = (typeof PUBLICOS)[number];

export interface NovaCampanha {
  tipo: 'AVISO' | 'MARKETING';
  titulo: string;
  corpo: string;
  link?: string;
  canais: Canal[];
  publico: Publico;
  emails?: string[];
}

const DIA = 86_400_000;

@Injectable()
export class CampanhasService {
  private readonly logger = new Logger(CampanhasService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly disparo: DisparoService,
    private readonly email: EmailService,
    private readonly logs: LogsService,
  ) {}

  wherePublico(publico: Publico, emails: string[] = []): Prisma.UsuarioWhereInput {
    const agora = new Date();
    switch (publico) {
      case 'GRATIS':
        return wherePlano('GRATIS', agora);
      case 'PRO':
        return { OR: [wherePlano('ASSINATURA', agora), wherePlano('CORTESIA', agora)] };
      case 'INATIVOS':
        return { ultimoAcessoEm: { lt: new Date(Date.now() - 30 * DIA) } };
      case 'SEM_ARMA':
        return { armas: { none: { ativa: true } } };
      case 'EMAILS':
        return { email: { in: emails.map((e) => e.trim().toLowerCase()).filter(Boolean), mode: 'insensitive' } };
      default:
        return {};
    }
  }

  async previa(publico: Publico, emails: string[] = [], tipo: 'AVISO' | 'MARKETING' = 'AVISO') {
    const where = this.wherePublico(publico, emails);
    const [total, optOut, comPush, emailConfigurado] = await Promise.all([
      this.prisma.usuario.count({ where }),
      this.prisma.usuario.count({ where: { AND: [where, { receberMarketing: false }] } }),
      this.prisma.usuario.count({ where: { AND: [where, { pushTokens: { some: {} } }] } }),
      this.email.configurado(),
    ]);
    const alcancaveis = tipo === 'MARKETING' ? total - optOut : total;
    return { total, optOut, alcancaveis, comPush, emailConfigurado };
  }

  private validar(c: NovaCampanha) {
    if (!c.titulo.trim() || !c.corpo.trim()) throw new BadRequestException('Preencha título e mensagem.');
    if (!c.canais.length) throw new BadRequestException('Escolha pelo menos um canal.');
    if (c.publico === 'EMAILS' && !c.emails?.length) throw new BadRequestException('Informe os e-mails dos destinatários.');
  }

  async criar(c: NovaCampanha, adminEmail: string) {
    this.validar(c);
    if (c.canais.includes('EMAIL') && !(await this.email.configurado())) {
      throw new BadRequestException('O envio por e-mail ainda não foi configurado (Configurações → E-mail).');
    }
    const campanha = await this.prisma.campanha.create({
      data: {
        tipo: c.tipo,
        titulo: c.titulo.trim(),
        corpo: c.corpo.trim(),
        link: c.link?.trim() || null,
        canais: c.canais,
        publico: c.publico,
        emails: c.emails ?? [],
        criadoPorEmail: adminEmail,
      },
    });
    // Envia em segundo plano: a tela acompanha pelo histórico.
    void this.processar(campanha.id);
    return campanha;
  }

  private async processar(id: string) {
    const c = await this.prisma.campanha.findUnique({ where: { id } });
    if (!c) return;
    try {
      const destinatarios = await this.prisma.usuario.findMany({
        where: this.wherePublico(c.publico as Publico, c.emails),
        select: SELECT_DESTINATARIO,
      });
      const r = await this.disparo.disparar(destinatarios, c, c.canais as Canal[], { tipo: c.tipo as 'AVISO' | 'MARKETING', campanhaId: c.id });
      await this.prisma.campanha.update({
        where: { id },
        data: {
          status: 'CONCLUIDA',
          destinatarios: r.destinatarios,
          enviadosEmail: r.enviadosEmail,
          enviadosPush: r.enviadosPush,
          enviadosApp: r.enviadosApp,
          falhas: r.falhas,
          erro: r.erros.join(' | ') || null,
          concluidaEm: new Date(),
        },
      });
    } catch (e) {
      this.logger.error(`Campanha ${id}: ${(e as Error).message}`);
      await this.logs.registrar({ nivel: 'ERRO', origem: 'TAREFA', mensagem: `Falha na campanha "${c.titulo}": ${(e as Error).message}`, stack: (e as Error).stack });
      await this.prisma.campanha.update({ where: { id }, data: { status: 'ERRO', erro: (e as Error).message, concluidaEm: new Date() } });
    }
  }

  /** Manda só para o próprio admin, sem registrar campanha. */
  async teste(c: NovaCampanha, adminId: string) {
    this.validar({ ...c, publico: 'TODOS' });
    const admin = await this.prisma.usuario.findUnique({ where: { id: adminId }, select: SELECT_DESTINATARIO });
    if (!admin) throw new NotFoundException();
    return this.disparo.disparar([{ ...admin, receberMarketing: true }], { titulo: `[Teste] ${c.titulo}`, corpo: c.corpo, link: c.link }, c.canais, { tipo: c.tipo });
  }

  listar() {
    return this.prisma.campanha.findMany({ orderBy: { criadoEm: 'desc' }, take: 50 });
  }
}
