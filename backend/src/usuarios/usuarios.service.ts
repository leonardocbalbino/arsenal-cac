import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatePerfilDto } from './dto/update-perfil.dto';
import { origemPro, planoDe, proValidoAte } from '../planos/planos.service';
import { AsaasService } from '../planos/asaas.service';

@Injectable()
export class UsuariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly asaas: AsaasService,
  ) {}

  async getPerfil(usuarioId: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        email: true,
        nome: true,
        crNumero: true,
        crValidade: true,
        categoriaCac: true,
        fotoUrl: true,
        role: true,
        metaHabitualidade: true,
        dataNascimento: true,
        receberMarketing: true,
        alertasEmail: true,
        criadoEm: true,
        proAte: true,
        cortesiaAte: true,
      },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    const { cortesiaAte, ...resto } = usuario;
    // proAte = fim do Pro mais distante (assinatura ou cortesia), assim apps antigos mostram a data certa.
    return { ...resto, proAte: proValidoAte(usuario), plano: planoDe(usuario), origemPro: origemPro(usuario), cortesiaAte };
  }

  async updatePerfil(usuarioId: string, dto: UpdatePerfilDto) {
    return this.prisma.usuario.update({
      where: { id: usuarioId },
      data: {
        ...dto,
        crValidade: dto.crValidade ? new Date(dto.crValidade) : undefined,
        dataNascimento:
          dto.dataNascimento === undefined ? undefined : dto.dataNascimento ? new Date(`${dto.dataNascimento.slice(0, 10)}T00:00:00Z`) : null,
      },
      select: {
        id: true,
        email: true,
        nome: true,
        crNumero: true,
        crValidade: true,
        categoriaCac: true,
        fotoUrl: true,
        role: true,
        metaHabitualidade: true,
        dataNascimento: true,
        receberMarketing: true,
        alertasEmail: true,
      },
    });
  }

  // Resumo usado no dashboard: vencimentos próximos + status de habitualidade
  async getDashboard(usuarioId: string) {
    const hoje = new Date();
    const em30dias = new Date(hoje.getTime() + 30 * 24 * 60 * 60 * 1000);

    const documentosProximosVencimento = await this.prisma.documento.findMany({
      where: {
        usuarioId,
        dataValidade: { not: null, lte: em30dias },
      },
      orderBy: { dataValidade: 'asc' },
      take: 10,
    });

    const [totalArmas, totalDocumentos, usuario, filiacoes, docsCr, docsGuia, sessoes] = await Promise.all([
      this.prisma.arma.count({ where: { usuarioId, ativa: true } }),
      this.prisma.documento.count({ where: { usuarioId } }),
      this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { crNumero: true } }),
      this.prisma.filiacao.count({ where: { usuarioId, ativa: true } }),
      this.prisma.documento.count({ where: { usuarioId, tipo: 'CR' } }),
      this.prisma.documento.count({ where: { usuarioId, tipo: 'GUIA_TRAFEGO' } }),
      this.prisma.sessaoTreino.count({ where: { usuarioId } }),
    ]);

    // Ordem lógica de quem está começando: clube → CR → arma → guia → treino.
    const primeirosPassos = {
      clube: filiacoes > 0,
      cr: docsCr > 0 || !!usuario?.crNumero,
      arma: totalArmas > 0,
      guia: docsGuia > 0,
      treino: sessoes > 0,
    };

    return {
      totalArmas,
      totalDocumentos,
      documentosProximosVencimento,
      primeirosPassos,
    };
  }

  async excluirConta(usuarioId: string) {
    // Encerra a assinatura no Asaas antes de apagar, senão a cobrança continuaria.
    const u = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { asaasSubscriptionId: true } });
    if (u?.asaasSubscriptionId) await this.encerrarAssinatura(u.asaasSubscriptionId);
    await this.prisma.usuario.delete({ where: { id: usuarioId } });
  }

  /** Cancela no Asaas; se já estiver encerrada lá, segue. Se o Asaas falhar, a exclusão para (melhor do que cobrar quem saiu). */
  private async encerrarAssinatura(id: string) {
    try {
      await this.asaas.cancelarAssinatura(id);
    } catch (erro) {
      const sub = await this.asaas.buscarAssinatura(id).catch(() => null);
      if (!sub || (!sub.deleted && sub.status === 'ACTIVE')) throw erro;
    }
  }
}
