// De eigen vensters voor een vraag, een tekst of een melding (vraag.js, 0.93.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { bevestig, vraagTekst, vraagKeuze } from '../public/js/vraag.js';

const map = new URL('../public/js/', import.meta.url);
const bestanden = readdirSync(map, { recursive: true }).filter((f) => f.endsWith('.js') && !['taal.js', 'vraag.js', 'talen/fr.js', 'talen/en.js'].includes(f));

test('geen enkel scherm gebruikt nog het venster van de browser', () => {
  for (const f of bestanden) {
    const bron = readFileSync(new URL(f, map), 'utf8');
    assert.doesNotMatch(bron, /(?<![\w.])(confirm|alert|prompt)\(/, f);
    // In app.js ontbrak dit tot 0.109.0, en dan gebeurde er bij die tik gewoon niets.
    for (const n of ['zeg', 'bevestig', 'vraagTekst', 'vraagKeuze']) if (new RegExp(`await ${n}\\(`).test(bron)) assert.match(bron, new RegExp(`import \\{[^}]*\\b${n}\\b[^}]*\\} from '[./]+/vraag\\.js'|(function|const) ${n}\\b`), `${f}: ${n} niet geïmporteerd`);
    // Zonder await is een belofte altijd waar, en gaat alles door zonder dat iemand ja zei.
    assert.doesNotMatch(bron, /(?<!await )\bbevestig\((?=['`])/, `${f}: bevestig zonder await`);
    assert.doesNotMatch(bron, /(?<!await )\b(vraagTekst|vraagKeuze)\(/, `${f}: een vraag zonder await`);
  }
});

test('zonder <dialog> komt het venster van de browser: een vraag valt nooit weg', async () => {
  const echt = [globalThis.confirm, globalThis.prompt];
  globalThis.confirm = (t) => t === 'Zeker?';
  globalThis.prompt = (t, s) => (t.startsWith('Wie?') ? '2' : s);
  try {
    assert.deepEqual([await bevestig('Zeker?'), await bevestig('Nee')], [true, false]);
    assert.equal(await vraagTekst('Wat?', { standaard: 'x' }), 'x');
    assert.equal(await vraagKeuze('Wie?', [{ id: 'a', naam: 'A' }, { id: 'b', naam: 'B' }]), 'b');
  } finally {
    [globalThis.confirm, globalThis.prompt] = echt;
  }
});
