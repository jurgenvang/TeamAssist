// De iconen op de kaarten (S86, 0.99.1): het type uit de code van de bond, en de taken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { icoon, taakHtml, typeIcoon, wedstrijdtype } from '../public/js/iconen.js';
import { kaart, wedstrijdblad } from '../public/js/kaart.js';
import { TAAKNAMEN } from '../src/routes/admin/wedstrijdtaken.js';
import { vervoerKnop } from '../public/js/schermen/vervoer.js';

test('competitie, beker of oefen volgt uit de code van de bond', () => {
  for (const [guid, type] of [
    ['BVBL26279140VBHSE21BAB', 'competitie'], ['BVBL26279170ING1041AKAB', 'competitie'], ['BVBL26279130OVDSE11AAB', 'competitie'], ['BVBL26279160RBTORNAB', 'competitie'],
    ['BVBL26279100BLADSE02AB', 'beker'], ['BVBL26279120BLIHSE16AB', 'beker'], ['BVBL26279130BOVM1204AB', 'beker'], ['BVBL26279110BANHSE16AB', 'beker'], ['BVBL26279180BNADSE08AB', 'beker'],
    ['BVBL26271326OR002317AB', 'oefen'], ['BVBL26279180ORBBSW  AB', 'oefen'],
    ['BVBL26279140ING08PF2AB', null], ['HAND-12', 'eigen'], ['M1', null], ['', null], [null, null],
  ]) assert.equal(wedstrijdtype(guid), type, String(guid));
});

test('elke lijst met een blad toont het type, met een naam voor wie het icoon niet ziet', () => {
  const basis = { datum: '2026-11-14', ploeg: 'U12 A', tegenstander: 'Tienen' };
  assert.match(kaart({ ...basis, blad: wedstrijdblad('BVBL26279180ORBBSW  AB') }), /<div class="wed-ploegen"><span class="type-icoon" data-type="oefen" role="img" aria-label="Oefenwedstrijd"/);
  assert.match(kaart({ ...basis, blad: wedstrijdblad('BVBL26279100BLADSE02AB') }), /aria-label="Beker"/);
  assert.match(kaart({ ...basis, blad: null }), /data-type="oefen" role="img" aria-label="Oefenwedstrijd of toernooi"/);
  assert.doesNotMatch(kaart(basis), /type-icoon/, 'geen blad meegegeven: dan weten we het niet');
  assert.doesNotMatch(kaart({ datum: '2026-11-14', ploeg: 'Training U12 A', blad: null }), /type-icoon/, 'een training heeft geen type');
  assert.equal(typeIcoon('constructor'), '');
});

test('elke taak heeft een icoon, en de 24 is het getal zelf', () => {
  for (const naam of Object.values(TAAKNAMEN)) assert.match(taakHtml(naam), /^<svg /, naam);
  assert.match(taakHtml('24 seconden'), /<span class="alleen-voorlezen">24 <\/span>seconden/);
  // Kort in een vak, voluit voor een schermlezer (0.99.3).
  assert.match(taakHtml('Ploegafgevaardigde', { kort: true }), /voorlezen">Ploegafgevaardigde<\/span><span aria-hidden="true">Ploegafg\.</);
  assert.doesNotMatch(taakHtml('Ploegafgevaardigde'), /Ploegafg\./);
  assert.equal(taakHtml('<b>'), '<span><span>&lt;b&gt;</span></span>');
  assert.ok(vervoerKnop({ id: 1, vervoer: { autos: 0, vrij: 0 } }).includes(icoon('auto')));
});

test('de handleiding toont dezelfde tekeningen als de app', () => {
  const html = readFileSync(new URL('../public/handleiding.html', import.meta.url), 'utf8');
  for (const n of ['competitie', 'beker', 'oefen', 'klok', '24seconden', 'tablet', 'ploegafgevaardigde', 'auto', 'gezin']) assert.ok(html.includes(icoon(n)), n);
});
