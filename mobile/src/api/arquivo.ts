const EXT_POR_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Arquivo no formato que o FormData do React Native aceita. Garante a extensão no
 * nome (o seletor do Android às vezes devolve "CR digital" sem ".pdf") e um tipo MIME. */
export function arquivoParaUpload(arquivo: { uri: string; name?: string | null; type?: string | null }) {
  const type = arquivo.type && arquivo.type !== 'application/octet-stream' ? arquivo.type : tipoPeloNome(arquivo.name ?? arquivo.uri);
  let name = (arquivo.name || arquivo.uri.split('/').pop() || 'arquivo').split('?')[0];
  const ext = EXT_POR_MIME[type];
  if (ext && !/\.[a-z0-9]{2,5}$/i.test(name)) name = `${name}.${ext}`;
  return { uri: arquivo.uri, name, type } as unknown as Blob;
}

function tipoPeloNome(nome: string) {
  const ext = nome.split('?')[0].split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}
