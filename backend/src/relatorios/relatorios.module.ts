import { Module } from '@nestjs/common';
import { RelatoriosService } from './relatorios.service';
import { RelatoriosController } from './relatorios.controller';
import { SessoesTreinoModule } from '../sessoes-treino/sessoes-treino.module';

@Module({
  imports: [SessoesTreinoModule],
  providers: [RelatoriosService],
  controllers: [RelatoriosController],
})
export class RelatoriosModule {}
