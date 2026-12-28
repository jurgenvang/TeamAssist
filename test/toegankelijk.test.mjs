// Toegankelijkheid (C22, 0.88.0). De volledige controle doet axe in de browser; dit
// bewaakt wat makkelijk stukgaat.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lees = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8');
const html = lees('index.html');
const css = lees('stijl.css');

test('elk veld heeft een naam, ook als het voorbeeld verdwijnt', () => {
  const labels = [...html.matchAll(/<label\b[\s\S]*?<\/label>/g)].map((m) => [m.index, m.index + m[0].length]);
  const zonder = [...html.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)]
    .filter((m) => !/aria-label|aria-labelledby/.test(m[0]) && !labels.some(([a, b]) => m.index > a && m.index < b))
    .filter((m) => !html.includes(`for="${/id="([^"]+)"/.exec(m[0])?.[1]}"`));
  assert.deepEqual(zonder.map((m) => m[0]), []);
});

test('elk paneel heeft een naam, een kop en een knop om te sluiten', () => {
  const panelen = [...html.matchAll(/<section id="([\w-]+)"(?: translate="no")? class="paneel"([^>]*)>([\s\S]{0,400})/g)];
  assert.ok(panelen.length > 8);
  for (const [, id, kenmerken, begin] of panelen) {
    assert.match(kenmerken, /role="dialog" aria-modal="true" aria-label/, id);
    assert.match(begin, /<h2[\s\S]*data-sluit aria-label="Sluiten"/, id);
  }
});

/** Contrast volgens WCAG. */
const licht = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [licht(a), licht(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('gedempte tekst blijft leesbaar op elke achtergrond, en niets wordt flets door doorschijnendheid', () => {
  const gedempt = [...css.matchAll(/--gedempt: (#\w{6})/g)].map((m) => m[1]);
  assert.ok(contrast(gedempt[0], '#ffffff') >= 4.5 && contrast(gedempt[0], '#e9edf7') >= 4.5, 'licht');
  for (const g of gedempt.slice(1)) assert.ok(contrast(g, '#1e2740') >= 4.5, 'donker');
  assert.ok(contrast('#6b7076', '#e9edf7') < 4.5, 'de meting zelf: de vorige kleur haalde het niet');
  assert.doesNotMatch(css, /\.(wed|ov)[^{}]*\{[^}]*opacity: \.\d/);
});

test('een paneel neemt de focus, houdt Tab binnen, en geeft ze terug', async () => {
  const luister = {};
  const maak = (naam, extra = {}) => ({ naam, hidden: false, offsetParent: {}, focus() { document.activeElement = this; }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, ...extra });
  const [eerst, midden, laatst, kop, knop, achter] = ['eerst', 'midden', 'laatst', 'kop', 'knop', 'achter'].map((n) => maak(n));
  const vakken = { p: maak('p', { querySelector: () => kop, querySelectorAll: () => [eerst, midden, laatst] }), paneelachtergrond: achter, naammenuknop: maak('menu') };
  globalThis.history = { pushState() {}, replaceState() {} };
  globalThis.document = { activeElement: knop, body: { classList: { add() {}, remove() {} } }, getElementById: (id) => vakken[id], querySelectorAll: () => [], addEventListener: (n, f) => { luister[n] = f; } };
  const { koppelPanelen, openPaneel, sluitPaneel } = await import('../public/js/paneel.js');
  koppelPanelen();
  const tab = (shiftKey = false) => { let tegen = false; luister.keydown({ key: 'Tab', shiftKey, preventDefault: () => { tegen = true; } }); return [tegen, document.activeElement.naam]; };
  openPaneel('p');
  assert.equal(document.activeElement, kop);
  assert.deepEqual(tab(true), [true, 'laatst']);
  assert.deepEqual(tab(), [true, 'eerst']);
  document.activeElement = midden;
  assert.deepEqual(tab(), [false, 'midden']);
  sluitPaneel();
  assert.equal(document.activeElement, knop);
  openPaneel('p');
  knop.offsetParent = null; // de knop zat in het menu, en dat is dicht
  document.activeElement = knop;
  sluitPaneel();
  openPaneel('p');
  sluitPaneel();
  assert.equal(document.activeElement.naam, 'menu');
});
