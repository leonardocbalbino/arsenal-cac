import { ArgumentsHost, Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Request, Response } from 'express';
import { LogsService } from './logs.service';

/** Ruído que não vale registrar: robôs procurando arquivos, sessão expirada, paywall do Pro. */
function ignorar(status: number, req: Request, corpo: unknown) {
  if (status === 401) return true;
  if (status === 404 && !req.originalUrl.startsWith('/api/')) return true;
  if (status === 403 && (corpo as { code?: string })?.code === 'PLANO_PRO') return true;
  return false;
}

/** Registra toda resposta de erro da API no painel de logs, com contexto para suporte. */
@Catch()
export class ExcecoesFilter extends BaseExceptionFilter {
  private readonly log = new Logger('Erros');

  constructor(private readonly logs: LogsService) {
    super();
  }

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') return super.catch(exception, host);
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request & { user?: { userId?: string }; file?: Express.Multer.File; arquivoRecusado?: unknown }>();
    const res = ctx.getResponse<Response>();

    // Arquivo inexistente em /uploads (robôs) virava 500: responde 404.
    const erroArquivo = (exception as NodeJS.ErrnoException)?.code === 'ENOENT';
    const status = exception instanceof HttpException ? exception.getStatus() : erroArquivo ? 404 : HttpStatus.INTERNAL_SERVER_ERROR;
    const corpo = exception instanceof HttpException ? exception.getResponse() : null;

    if (!ignorar(status, req, corpo)) {
      const msgCorpo = (corpo as { message?: string | string[] })?.message;
      const mensagem = Array.isArray(msgCorpo) ? msgCorpo.join('; ') : (msgCorpo ?? (exception as Error)?.message ?? 'Erro desconhecido');
      const arquivo = req.file ? { nome: req.file.originalname, tipo: req.file.mimetype, tamanho: req.file.size } : req.arquivoRecusado;
      void this.logs.registrar({
        nivel: status >= 500 ? 'ERRO' : 'AVISO',
        origem: 'API',
        mensagem: typeof mensagem === 'string' ? mensagem : JSON.stringify(mensagem),
        status,
        metodo: req.method,
        rota: req.originalUrl.split('?')[0],
        usuarioId: req.user?.userId ?? null,
        plataforma: (req.headers['x-client-platform'] as string) ?? null,
        versaoApp: (req.headers['x-app-version'] as string) ?? null,
        detalhes: {
          query: req.query,
          params: req.params,
          corpo: req.body,
          ...(arquivo ? { arquivo } : {}),
          userAgent: req.headers['user-agent'],
        },
        stack: status >= 500 ? (exception as Error)?.stack : null,
      });
    }

    if (erroArquivo) {
      res.status(404).json({ statusCode: 404, message: 'Não encontrado' });
      return;
    }
    if (status >= 500) this.log.error((exception as Error)?.message, (exception as Error)?.stack);
    return super.catch(exception, host);
  }
}
