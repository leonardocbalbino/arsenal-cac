import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from '../auth/auth.module';
import { LogsService } from './logs.service';
import { LogsController } from './logs.controller';
import { ExcecoesFilter } from './excecoes.filter';

@Global()
@Module({
  imports: [AuthModule],
  providers: [LogsService, { provide: APP_FILTER, useClass: ExcecoesFilter }],
  controllers: [LogsController],
  exports: [LogsService],
})
export class LogsModule {}
