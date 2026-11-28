// Gera todos os ícones do app (iOS, Android adaptativo, splash, favicon) e do
// site a partir do conceito de logo escolhido.
//
//   node scripts/gerar-icones.mjs a   # Escudo
//   node scripts/gerar-icones.mjs b   # Retícula (escolhido)
//   node scripts/gerar-icones.mjs c   # Acervo
//
// O sharp vem como dependência do Next (pacote web), por isso o require a partir de lá.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = dirname(dirname(fileURLToPath(import.meta.url)));
const requireWeb = createRequire(join(raiz, '..', 'web', 'package.json'));
const sharp = createRequire(requireWeb.resolve('next/package.json'))('sharp');

const CLARO = '#EAF3EF';

// Cada conceito: cor de fundo + o desenho (glyph) numa grade 100×100.
// `glyph(cor)` devolve só o desenho, sem fundo, para reaproveitar no ícone
// adaptativo e no monocromático.
const CONCEITOS = {
  a: {
    nome: 'Escudo',
    fundo: '#1F5C4A',
    glyph: (c) => `
      <path d="M50 14 L80 25 V48 C80 68 67 81 50 87 C33 81 20 68 20 48 V25 Z" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M37 67 L50 35 L63 67" fill="none" stroke="${c}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M42 57 H58" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
  },
  b: {
    nome: 'Retícula',
    fundo: '#0D0F0E',
    glyph: (c, mono) => `
      <circle cx="50" cy="50" r="25" fill="none" stroke="${mono ? c : '#4E9C82'}" stroke-width="5.5"/>
      <path d="M50 13 V30 M50 70 V87 M13 50 H30 M70 50 H87" stroke="${c}" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="5" fill="${c}"/>`,
  },
  c: {
    nome: 'Acervo',
    fundo: '#1F5C4A',
    glyph: (c, mono) => {
      const ponta = mono ? c : '#C9A227';
      return `
      <path d="M25 52 C25 43 28 38 31.5 37 C35 38 38 43 38 52 Z" fill="${ponta}"/>
      <rect x="25" y="54" width="13" height="24" rx="1.5" fill="${c}"/>
      <path d="M43.5 42 C43.5 33 46.5 28 50 27 C53.5 28 56.5 33 56.5 42 Z" fill="${ponta}"/>
      <rect x="43.5" y="44" width="13" height="34" rx="1.5" fill="${c}"/>
      <path d="M62 32 C62 23 65 18 68.5 17 C72 18 75 23 75 32 Z" fill="${ponta}"/>
      <rect x="62" y="34" width="13" height="44" rx="1.5" fill="${c}"/>
      <rect x="20" y="81" width="60" height="4" rx="2" fill="${c}" fill-opacity="${mono ? 1 : 0.5}"/>`;
    },
  },
};

const chave = (process.argv[2] ?? 'b').toLowerCase();
const conceito = CONCEITOS[chave];
if (!conceito) {
  console.error(`Conceito "${chave}" não existe. Use a, b ou c.`);
  process.exit(1);
}

/** SVG quadrado. `escala` encolhe o desenho em volta do centro (zona segura do Android). */
function svg({ fundo, arredondado = false, escala = 1, cor = CLARO, mono = false }) {
  const t = 50 - 50 * escala;
  const bg = fundo ? `<rect width="100" height="100" ${arredondado ? 'rx="22"' : ''} fill="${fundo}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${bg}<g transform="translate(${t} ${t}) scale(${escala})">${conceito.glyph(cor, mono)}</g></svg>`;
}

async function png(destino, tamanho, opcoes) {
  mkdirSync(dirname(destino), { recursive: true });
  await sharp(Buffer.from(svg(opcoes)), { density: 600 }).resize(tamanho, tamanho).png().toFile(destino);
  console.log(`  ${destino.replace(raiz + '\\', '').replace(raiz + '/', '')} (${tamanho}px)`);
}

const assets = join(raiz, 'assets');
const webApp = join(raiz, '..', 'web', 'src', 'app');

console.log(`Gerando ícones — conceito ${chave.toUpperCase()} · ${conceito.nome}`);

// iOS: quadrado cheio, sem transparência e sem cantos (o sistema aplica a máscara).
await png(join(assets, 'icon.png'), 1024, { fundo: conceito.fundo });
// Android adaptativo: fundo sólido + desenho dentro da zona segura (66%).
await png(join(assets, 'android-icon-background.png'), 512, { fundo: conceito.fundo, escala: 0 });
await png(join(assets, 'android-icon-foreground.png'), 512, { escala: 0.62 });
await png(join(assets, 'android-icon-monochrome.png'), 432, { escala: 0.62, cor: '#FFFFFF', mono: true });
// Ícone de notificação do Android: precisa ser branco sobre transparente.
await png(join(assets, 'notification-icon.png'), 96, { escala: 0.9, cor: '#FFFFFF', mono: true });
// Splash: ícone arredondado no centro, fundo vem do app.json.
await png(join(assets, 'splash-icon.png'), 1024, { fundo: conceito.fundo, arredondado: true });
await png(join(assets, 'favicon.png'), 48, { fundo: conceito.fundo, arredondado: true });

// Site (Next.js usa app/icon.png e app/apple-icon.png automaticamente).
await png(join(webApp, 'icon.png'), 512, { fundo: conceito.fundo, arredondado: true });
await png(join(webApp, 'apple-icon.png'), 180, { fundo: conceito.fundo });

// Fonte vetorial, pra uso em material de divulgação.
const marca = join(assets, 'brand');
mkdirSync(marca, { recursive: true });
writeFileSync(join(marca, 'logo.svg'), svg({ fundo: conceito.fundo, arredondado: true }) + '\n');
writeFileSync(join(marca, 'logo-glyph.svg'), svg({}) + '\n');
console.log('  assets/brand/logo.svg, assets/brand/logo-glyph.svg');
