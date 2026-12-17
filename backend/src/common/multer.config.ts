import { diskStorage } from 'multer';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { BadRequestException } from '@nestjs/common';

const ALLOWED_EXT = ['.png', '.jpg', '.jpeg', '.pdf', '.webp'];

/** Android às vezes entrega o arquivo sem extensão no nome ("CR digital"): o tipo MIME resolve. */
const EXT_POR_MIME: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function extensaoPermitida(file: Pick<Express.Multer.File, 'originalname' | 'mimetype'>): string | null {
  const ext = extname(file.originalname ?? '').toLowerCase();
  if (ALLOWED_EXT.includes(ext)) return ext;
  return EXT_POR_MIME[(file.mimetype ?? '').toLowerCase()] ?? null;
}

export const uploadStorage = diskStorage({
  destination: process.env.UPLOADS_DIR ?? './uploads',
  filename: (_req, file, callback) => {
    callback(null, `${randomUUID()}${extensaoPermitida(file) ?? ''}`);
  },
});

export function fileFilter(req: unknown, file: Express.Multer.File, callback: (error: Error | null, accept: boolean) => void) {
  if (!extensaoPermitida(file)) {
    // Vai para o painel de logs junto com o erro.
    (req as { arquivoRecusado?: unknown }).arquivoRecusado = { nome: file.originalname, tipo: file.mimetype };
    const heic = /heic|heif/i.test(`${file.mimetype} ${file.originalname}`);
    callback(
      new BadRequestException(
        heic
          ? 'Fotos no formato HEIC não são aceitas. Envie em JPG ou PDF (no iPhone: Ajustes > Câmera > Formatos > Mais Compatível).'
          : `Formato não aceito (${file.mimetype || 'desconhecido'}). Envie PDF, JPG, PNG ou WEBP.`,
      ),
      false,
    );
    return;
  }
  callback(null, true);
}
