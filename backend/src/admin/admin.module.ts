import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SessoesTreinoModule } from '../sessoes-treino/sessoes-treino.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [PrismaModule, SessoesTreinoModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
