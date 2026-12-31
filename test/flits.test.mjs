// Een melding na een actie (S91): te zien waar je bent, en de pagina blijft staan.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

/** Een vak dat al dan niet op het scherm staat. */
function vak(zichtbaar = false) {
  const klassen = new Set();
  return {
    hidden: true, textContent: '', innerHTML: '', offsetWidth: 1, naarBeeld: 0,
    classList: { toggle: (k, aan) => (aan ? klassen.add(k) : klassen.delete(k)), add: (k) => klassen.add(k), remove: (k) => klassen.delete(k), contains: (k) => klassen.has(k) },
    getBoundingClientRect: () => ({ left: 0, top: zichtbaar ? 10 : -500, width: 10, height: 10 }), getClientRects: () => [1],
    contains: (x) => x === 'hier', scrollIntoView() { this.naarBeeld += 1; }, addEventListener(s, f) { this[s] = f; },
  };
}
const luister = {};
let vakken;
globalThis.document = { getElementById: (id) => vakken[id], elementFromPoint: (x, y) => (y > 0 ? 'hier' : null), addEventListener: (s, f) => { luister[s] = f; } };
const { koppelFlits, meldKort, toon, waarom } = await import('../public/js/hulp.js');

test('een melding buiten beeld komt onderaan het scherm, en de pagina blijft staan', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  vakken = { flits: vak(), boven: vak(), hier: vak(true) };
  koppelFlits();
  toon('boven', 'Ophalen lukte niet.', true);
  t.mock.timers.tick(200);
  assert.equal(vakken.flits.innerHTML, '', 'bij het laden, zonder tik ervoor');

  luister.pointerdown();
  toon('hier', 'Bewaard.');
  t.mock.timers.tick(200);
  assert.equal(vakken.flits.innerHTML, '', 'wat er al staat, komt geen twee keer');
  assert.ok(vakken.hier.classList.contains('vers'));

  toon('boven', 'Bewaard <b>.');
  t.mock.timers.tick(200);
  assert.match(vakken.flits.innerHTML, /✓.*Bewaard &lt;b&gt;\./);
  assert.equal(vakken.boven.naarBeeld, 0);

  toon('boven', 'x'.repeat(300));
  t.mock.timers.tick(200);
  assert.equal(vakken.boven.naarBeeld, 1, 'een lange tekst komt zelf in beeld');
  meldKort('Klaar', true); // zet ook de klok af voor de volgende test
});

test('gelukt verdwijnt vanzelf, een fout blijft tot iemand ze sluit', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  vakken = { flits: vak() };
  koppelFlits();
  meldKort('De taak is weer vrij.');
  t.mock.timers.tick(5000);
  assert.match(vakken.flits.innerHTML, /weer vrij/);
  t.mock.timers.tick(2000);
  assert.equal(vakken.flits.innerHTML, '');
  meldKort('Gelukt.');
  meldKort('Dat lukte niet: geen verbinding', true);
  t.mock.timers.tick(60_000);
  assert.match(vakken.flits.innerHTML, /class="flits-in fout"/, 'ook de klok van de vorige haalt ze niet weg');
  vakken.flits.click({ target: { closest: () => true } });
  assert.equal(vakken.flits.innerHTML, '');
});

test('geen scherm schuift nog naar zijn melding', () => {
  const map = new URL('../public/js/schermen/', import.meta.url);
  for (const f of readdirSync(map)) assert.doesNotMatch(readFileSync(new URL(f, map), 'utf8'), /el\('\w*melding'\)\.scrollIntoView/, f);
});

test('een groen vinkje enkel als er iets gelukt is, en verder tikken haalt de melding weg', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 9_000_000 });
  vakken = { flits: vak() };
  koppelFlits();
  meldKort('Er is nog niets gewijzigd.');
  assert.match(vakken.flits.innerHTML, /flits-in let[\s\S]*>i</);
  meldKort('Bewaard.');
  assert.match(vakken.flits.innerHTML, />✓</);
  luister.click({ target: 'elders' });
  assert.match(vakken.flits.innerHTML, /Bewaard/, 'niet door de tik die ze opriep');
  t.mock.timers.tick(2000);
  luister.click({ target: 'elders' });
  assert.equal(vakken.flits.innerHTML, '');
  meldKort('Dat lukte.', true);
  t.mock.timers.tick(2000);
  luister.click({ target: 'elders' });
  assert.match(vakken.flits.innerHTML, /Dat lukte/, 'een fout blijft tot je ze sluit');
});

test('wie geen bericht kreeg: de reden in gewone woorden', () => {
  assert.equal(waarom('modus uit'), ' (de club verstuurt nog geen berichten)');
  assert.equal(waarom(null), '');
});
