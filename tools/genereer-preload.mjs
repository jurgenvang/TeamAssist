// De lijst met modules bovenaan index.html (0.76.1).
//
// Zonder die lijst ontdekt de browser elk bestand pas als hij het vorige gelezen
// heeft: op een traag netwerk wordt dat wachten in vijf of zes rondes. Een test
// (laden.test.mjs) zegt wanneer dit opnieuw moet lopen.
//
//   node tools/genereer-preload.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(`${PUBLIC}/index.html`, metLijst(lees('/index.html')));
  console.log(`${modules().length} modules in index.html`);
}
