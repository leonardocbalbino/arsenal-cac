import { Global, Module } from '@nestjs/common';
import { PlanosService } from './planos.service';
import { AsaasService } from './asaas.service';
import { AssinaturaService } from './assinatura.service';
import { PlanosController } from './planos.controller';

@Global()
@Module({
  providers: [PlanosService, AsaasService, AssinaturaService],
  controllers: [PlanosController],
  exports: [PlanosService],
})
export class PlanosModule {}
