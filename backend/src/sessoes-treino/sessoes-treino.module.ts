import { Module } from '@nestjs/common';
import { SessoesTreinoService } from './sessoes-treino.service';
import { SessoesTreinoController } from './sessoes-treino.controller';
import { HabitualidadeService } from './habitualidade.service';

@Module({
  providers: [SessoesTreinoService, HabitualidadeService],
  controllers: [SessoesTreinoController],
  exports: [SessoesTreinoService, HabitualidadeService],
})
export class SessoesTreinoModule {}
