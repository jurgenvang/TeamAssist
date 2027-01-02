// Is het openen trager of zwaarder geworden dan `laden-grenzen.json`? (0.111.0)
// Apart van meet-laden.mjs, zodat de gewone tests dit gebruiken zonder browser.

import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { modules } from './genereer-preload.mjs';

const EENHEID = { ms: ' ms', kB: ' kB', verzoeken: ' verzoeken', databank: ' vragen aan de databank', modules: ' modules' };
const kB = (pad) => gzipSync(readFileSync(new URL(`../public${pad}`, import.meta.url))).length / 1024;
const rond = (x) => Math.round(x * 10) / 10;

/** Wat er zonder browser te tellen valt: wat elk toestel ophaalt vóór de agenda er staat, zoals het over het net gaat. */
export function gewicht() {
  return {
    modules: modules().length,
    openen: rond(['/index.html', '/stijl.css', ...modules()].reduce((som, pad) => som + kB(pad), 0)),
    frans: rond(kB('/js/talen/fr.js')),
    engels: rond(kB('/js/talen/en.js')),
  };
}

/** Hoeveel het hoogstens mag zijn: '10%' bovenop wat we maten, of een vast aantal erbij. */
export const grens = (was, speling) => (typeof speling === 'string' ? was * (1 + parseFloat(speling) / 100) : was + speling);

/** Elke meting naast haar grens. Sneller of lichter is nooit een fout. */
export function oordeel(meting, { meting: toen, speling }) {
  const uit = [];
  for (const [net, keren] of Object.entries(toen)) {
    for (const [keer, waarden] of Object.entries(keren)) {
      for (const [wat, was] of Object.entries(waarden)) {
        const nu = meting[net]?.[keer]?.[wat];
        const hoogst = grens(was, speling[wat]);
        // Niet gemeten is geen goede meting.
        uit.push({ net, keer, wat, mis: !(nu <= hoogst), tekst: `${net}, ${keer === 'eerst' ? 'eerste keer' : 'daarna'}: ${nu}${EENHEID[wat]} (was ${was}, hoogstens ${Math.floor(hoogst)})` });
      }
    }
  }
  return uit;
}
