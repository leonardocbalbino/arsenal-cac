import { Global, Module } from '@nestjs/common';
import { PlanosService } from './planos.service';
import { AsaasService } from './asaas.service';
import { AssinaturaService } from './assinatura.service';
import { PlanosController } from './planos.controller';
import { ConfiguracoesService } from './configuracoes.service';

@Global()
@Module({
  providers: [PlanosService, AsaasService, AssinaturaService, ConfiguracoesService],
  controllers: [PlanosController],
  exports: [PlanosService, ConfiguracoesService, AsaasService, AssinaturaService],
})
export class PlanosModule {}
