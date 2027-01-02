// Wordt het openen van de app niet stilaan zwaarder? (0.111.0) De grens staat in tools/laden-grenzen.json.
// De tijd zelf meet tools/meet-laden.mjs, in een echte browser.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gewicht, grens, oordeel } from '../tools/laden-oordeel.mjs';

const grenzen = JSON.parse(readFileSync(new URL('../tools/laden-grenzen.json', import.meta.url), 'utf8'));

test('wat elk toestel ophaalt vóór de agenda er staat, blijft binnen de grens', () => {
  const nu = gewicht();
  const uitleg = 'met opzet? node --no-warnings tools/meet-laden.mjs --bewaar, en in BACKLOG waarom';
  assert.ok(nu.modules <= grens(grenzen.gewicht.modules, grenzen.speling.verzoeken), `${nu.modules} modules, was ${grenzen.gewicht.modules}; ${uitleg}`);
  for (const wat of ['openen', 'frans', 'engels']) {
    assert.ok(nu[wat] <= grens(grenzen.gewicht[wat], grenzen.speling.kB), `${wat}: ${nu[wat]} kB, was ${grenzen.gewicht[wat]}; ${uitleg}`);
  }
});

test('trager of zwaarder is een fout, sneller nooit, en niet gemeten ook', () => {
  const toen = { speling: { ms: '10%', kB: 8 }, meting: { net: { eerst: { ms: 1000, kB: 100 } } } };
  const fout = (ms, kB) => oordeel({ net: { eerst: { ms, kB } } }, toen).filter((r) => r.mis).map((r) => r.wat);
  assert.deepEqual([fout(1100, 108), fout(500, 50), fout(1101, 108), fout(1000, 109), fout(undefined, 100)], [[], [], ['ms'], ['kB'], ['ms']]);
  assert.deepEqual(oordeel({}, toen).map((r) => r.mis), [true, true]);
});

test('de speling is kleiner dan één ronde naar de server op een zwak net', () => {
  for (const keer of ['eerst', 'daarna']) {
    const { ms } = grenzen.meting['zwak net'][keer];
    assert.ok(grens(ms, grenzen.speling.ms) - ms < 300, keer);
  }
});
