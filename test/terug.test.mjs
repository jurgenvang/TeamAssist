// De terugknop van het toestel (S43, 0.93.0): één stap terug in de app, niet eruit.

import test from 'node:test';
import assert from 'node:assert/strict';

/** Een browsergeschiedenis die zich gedraagt zoals de echte: back() roept popstate op. */
const gesch = { lijst: [{ state: null }], i: 0, uit: 0 };
let popstate = () => {};
globalThis.window = { addEventListener: (n, f) => { if (n === 'popstate') popstate = f; } };
globalThis.history = {
  pushState(state) { gesch.lijst.splice(gesch.i + 1); gesch.lijst.push({ state }); gesch.i += 1; },
  replaceState(state) { gesch.lijst[gesch.i].state = state; },
  back() { if (gesch.i === 0) { gesch.uit += 1; return; } gesch.i -= 1; popstate({ state: gesch.lijst[gesch.i].state }); },
};
const { stap, stapKlaar, koppelTerug } = await import('../public/js/terug.js');
koppelTerug();

test('terug maakt de laatste stap ongedaan, en pas daarna ga je uit de app', () => {
  const log = [];
  stap('tab', () => log.push('tab'));
  stap('paneel', () => log.push('paneel'));
  history.back();
  assert.deepEqual(log, ['paneel']);
  history.back();
  assert.deepEqual([log, gesch.uit], [['paneel', 'tab'], 0]);
  history.back();
  assert.equal(gesch.uit, 1);
});

test('wat met een knop op het scherm gesloten werd, kost geen extra tik', () => {
  const log = [];
  stap('tab', () => log.push('tab'));
  stap('paneel', () => log.push('paneel'));
  stapKlaar('paneel');
  history.back();
  assert.deepEqual(log, ['tab'], 'de lege plaats wordt overgeslagen');
  assert.equal(gesch.i, 0);
});

test('een lege plaats wordt hergebruikt: vijf panelen na elkaar is één stap', () => {
  const log = [];
  for (let n = 0; n < 5; n += 1) {
    stap('paneel', () => log.push(n));
    if (n < 4) stapKlaar('paneel');
  }
  assert.equal(gesch.i, 1);
  history.back();
  assert.deepEqual(log, [4]);
});

test('een anker of de vooruitknop doet niets', () => {
  const log = [];
  stap('tab', () => log.push('tab'));
  popstate({ state: null });
  popstate({ state: { stap: 3 } });
  assert.deepEqual(log, []);
});
