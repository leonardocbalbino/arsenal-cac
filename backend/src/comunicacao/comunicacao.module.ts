import { Global, Module } from '@nestjs/common';
import { SessoesTreinoModule } from '../sessoes-treino/sessoes-treino.module';
import { EmailService } from './email.service';
import { PushService } from './push.service';
import { DisparoService } from './disparo.service';
import { CampanhasService } from './campanhas.service';
import { AutomacoesService } from './automacoes.service';
import { NotificacoesController } from './notificacoes.controller';
import { DescadastroController } from './descadastro.controller';

@Global()
@Module({
  imports: [SessoesTreinoModule],
  providers: [EmailService, PushService, DisparoService, CampanhasService, AutomacoesService],
  controllers: [NotificacoesController, DescadastroController],
  exports: [EmailService, PushService, DisparoService, CampanhasService, AutomacoesService],
})
export class ComunicacaoModule {}
