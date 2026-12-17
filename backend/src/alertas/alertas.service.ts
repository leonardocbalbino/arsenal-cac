import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../comunicacao/email.service';
import { LogsService } from '../logs/logs.service';

const ROTULO: Record<string, string> = {
  CR: 'CR',
  CRAF: 'CRAF',
  GUIA_TRAFEGO: 'Guia de Tráfego',
  ATESTADO_SANIDADE: 'Atestado de Sanidade',
  EXAME_PSICOLOGICO: 'Exame Psicológico',
  COMPROVANTE_RESIDENCIA: 'Comprovante de Residência',
  TITULO_FILIACAO: 'Título de Filiação',
  OUTRO: 'Documento',
};

const DIA = 86_400_000;
const dataBr = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
/** "Hoje" no fuso do Brasil, como AAAA-MM-DD. */
const hojeBrasil = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

function quando(dias: number) {
  return dias === 0 ? 'vence hoje' : dias === 1 ? 'vence amanhã' : `vence em ${dias} dias`;
}

@Injectable()
export class AlertasService {
  private readonly logger = new Logger(AlertasService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly logs: LogsService,
  ) {}

  findAllDoUsuario(usuarioId: string) {
    return this.prisma.alerta.findMany({
      where: { usuarioId },
      include: { documento: true },
      orderBy: { criadoEm: 'desc' },
    });
  }

  toggle(usuarioId: string, id: string, ativo: boolean) {
    return this.prisma.alerta.updateMany({
      where: { id, usuarioId },
      data: { ativo },
    });
  }

  /**
   * Todo dia às 9h (Brasília): alertas cuja data (validade − antecedência) é hoje viram
   * aviso na caixa do app/web e e-mail (se o usuário não desligou). O push de vencimento
   * é agendado localmente pelo próprio app, que funciona offline — por isso não sai daqui.
   */
  @Cron('0 9 * * *', { timeZone: 'America/Sao_Paulo' })
  async verificarAlertasDoDia() {
    const hoje = hojeBrasil();
    const inicioHoje = new Date(`${hoje}T00:00:00Z`);
    const alertas = await this.prisma.alerta.findMany({
      where: {
        ativo: true,
        documento: { dataValidade: { gte: inicioHoje } },
        OR: [{ ultimoDisparoEm: null }, { ultimoDisparoEm: { lt: new Date(Date.now() - 20 * 3600_000) } }],
      },
      include: {
        documento: { include: { arma: { select: { marca: true, modelo: true } } } },
        usuario: { select: { id: true, nome: true, email: true, alertasEmail: true } },
      },
    });

    const disparados = alertas.filter((a) => {
      const disparo = new Date(a.documento.dataValidade!.getTime() - a.diasAntecedencia * DIA);
      return disparo.toISOString().slice(0, 10) === hoje;
    });
    if (!disparados.length) return 0;

    const porUsuario = new Map<string, typeof disparados>();
    for (const a of disparados) porUsuario.set(a.usuarioId, [...(porUsuario.get(a.usuarioId) ?? []), a]);
    const emailLigado = await this.email.configurado();
    let falhasEmail = 0;

    for (const [usuarioId, lista] of porUsuario) {
      const linhas = lista.map((a) => {
        const doc = `${ROTULO[a.documento.tipo] ?? a.documento.tipo}${a.documento.arma ? ` (${a.documento.arma.marca} ${a.documento.arma.modelo})` : ''}`;
        return { doc, texto: `${doc} ${quando(a.diasAntecedencia)}, em ${dataBr(a.documento.dataValidade!)}.`, a };
      });
      await this.prisma.notificacao.createMany({
        data: linhas.map((l) => ({
          usuarioId,
          tipo: 'VENCIMENTO',
          titulo: `${l.doc} ${quando(l.a.diasAntecedencia)}`,
          corpo: `${l.texto} Providencie a renovação com antecedência.`,
          link: `/app/documentos/${l.a.documentoId}`,
        })),
      });
      const u = lista[0].usuario;
      if (emailLigado && u.alertasEmail) {
        try {
          await this.email.enviar({
            para: u.email,
            titulo: lista.length === 1 ? `${linhas[0].doc} ${quando(lista[0].diasAntecedencia)}` : `${lista.length} documentos perto do vencimento`,
            corpo: `Olá, ${u.nome.split(' ')[0]}.\n\n${linhas.map((l) => `• ${l.texto}`).join('\n')}\n\nProvidencie a renovação com antecedência para não ficar irregular.`,
            link: '/app/vencimentos',
            textoBotao: 'Ver vencimentos',
          });
        } catch (e) {
          falhasEmail++;
          this.logger.warn(`E-mail de vencimento falhou: ${(e as Error).message}`);
        }
      }
      await this.prisma.alerta.updateMany({ where: { id: { in: lista.map((a) => a.id) } }, data: { ultimoDisparoEm: new Date() } });
    }

    if (falhasEmail) {
      await this.logs.registrar({ nivel: 'AVISO', origem: 'TAREFA', mensagem: `Vencimentos: ${falhasEmail} e-mail(s) não enviado(s)` });
    }
    this.logger.log(`Alertas de vencimento: ${disparados.length} para ${porUsuario.size} usuário(s)`);
    return disparados.length;
  }
}
