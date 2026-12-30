// De lijst met modules bovenaan index.html (0.76.1), en die van de service worker (0.95.2).
//
// Zonder die lijst ontdekt de browser elk bestand pas als hij het vorige gelezen
// heeft: op een traag netwerk wordt dat wachten in vijf of zes rondes. Een test
// (laden.test.mjs) zegt wanneer dit opnieuw moet lopen.
//
// sw.js krijgt elk bestand met zijn controlegetal: na elke wijziging in public/ dus opnieuw.
//
//   node tools/genereer-preload.mjs

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSIE } from '../src/versie.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const lees = (pad) => readFileSync(PUBLIC + pad, 'utf8');
const BLOK = /(<!-- modules:begin[^\n]*-->\n)[\s\S]*?(<!-- modules:einde -->)/;

/** Alles wat app.js meteen nodig heeft, rechtstreeks of via een ander bestand. */
export function modules(begin = '/js/app.js') {
  const gezien = new Set([begin]);
  for (const pad of gezien) {
    for (const [, naar] of lees(pad).matchAll(/^(?:import|export)\b[^'";]*?(?:from\s*)?['"](\.\.?\/[^'"]+)['"]/gm)) {
      gezien.add(posix.join(posix.dirname(pad), naar));
    }
  }
  return [...gezien];
}

export const metLijst = (html) =>
  html.replace(BLOK, (_, a, b) => a + modules().map((m) => `<link rel="modulepreload" href="${m}">\n`).join('') + b);

export const metVersie = (html) => html.replace(/(<meta name="versie" content=")[^"]*/, `$1${VERSIE}`);

const kort = (inhoud) => createHash('sha256').update(inhoud).digest('hex').slice(0, 16);

/** Wat de app nodig heeft om te openen zonder net (de kopie van sw.js): elk bestand met zijn controlegetal. */
export function bestanden() {
  const paden = ['js', 'icoon'].flatMap((map) => readdirSync(`${PUBLIC}/${map}`, { recursive: true }).map((n) => `/${map}/${n.replaceAll('\\', '/')}`))
    .filter((pad) => /\.\w+$/.test(pad));
  return Object.fromEntries([['/', '/index.html'], ...[...paden, '/stijl.css', '/manifest.json'].sort().map((pad) => [pad, pad])]
    .map(([naam, pad]) => [naam, kort(readFileSync(PUBLIC + pad))]));
}

export const metBestanden = (sw) => {
  const lijst = bestanden();
  return sw.replace(/(\/\/ bestanden:begin[^\n]*\n)[\s\S]*?(\/\/ bestanden:einde)/, (_, a, b) =>
    `${a}const SET = 'toestel-${VERSIE}-${kort(JSON.stringify(lijst)).slice(0, 8)}';\nconst BESTANDEN = ${JSON.stringify(lijst, null, 1)};\n${b}`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(`${PUBLIC}/index.html`, metVersie(metLijst(lees('/index.html'))));
  writeFileSync(`${PUBLIC}/sw.js`, metBestanden(lees('/sw.js')));
  console.log(`${modules().length} modules in index.html, ${Object.keys(bestanden()).length} bestanden in sw.js`);
}
