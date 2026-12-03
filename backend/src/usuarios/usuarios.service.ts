import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatePerfilDto } from './dto/update-perfil.dto';
import { planoDe } from '../planos/planos.service';

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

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
        criadoEm: true,
        proAte: true,
      },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    return { ...usuario, plano: usuario.role === 'ADMIN' ? 'PRO' : planoDe(usuario.proAte) };
  }

  async updatePerfil(usuarioId: string, dto: UpdatePerfilDto) {
    return this.prisma.usuario.update({
      where: { id: usuarioId },
      data: {
        ...dto,
        crValidade: dto.crValidade ? new Date(dto.crValidade) : undefined,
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
    await this.prisma.usuario.delete({ where: { id: usuarioId } });
  }
}
