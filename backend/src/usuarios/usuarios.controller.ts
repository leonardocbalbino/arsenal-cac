import { Body, Controller, Delete, Get, HttpCode, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { UsuariosService } from './usuarios.service';
import { UpdatePerfilDto } from './dto/update-perfil.dto';

@UseGuards(JwtAuthGuard)
@Controller('perfil')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  getPerfil(@CurrentUser() user: { userId: string }) {
    return this.usuariosService.getPerfil(user.userId);
  }

  @Patch()
  updatePerfil(@CurrentUser() user: { userId: string }, @Body() dto: UpdatePerfilDto) {
    return this.usuariosService.updatePerfil(user.userId, dto);
  }

  // Exigido pela App Store (diretriz 5.1.1(v)): quem cria conta no app precisa
  // conseguir excluí-la por dentro do app. Cascata no schema apaga armas,
  // documentos, sessões, munição e alertas junto.
  @Delete()
  @HttpCode(204)
  async excluirConta(@CurrentUser() user: { userId: string }) {
    await this.usuariosService.excluirConta(user.userId);
  }

  @Get('dashboard')
  getDashboard(@CurrentUser() user: { userId: string }) {
    return this.usuariosService.getDashboard(user.userId);
  }
}
