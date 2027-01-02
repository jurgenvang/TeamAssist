// De handleiding (0.53.0). Een handleiding veroudert stil: een knop krijgt een
// andere naam, en niemand leest ze na. Wat tussen <b> staat, is een tekst uit
// de app; bestaat die niet meer, dan faalt deze test.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GROEPEN, TABBLADEN } from '../public/js/navigatie.js';
import { handleidingAdres, hoofdstukkenVoor, zoeker } from '../public/js/handleiding-delen.js';

const lees = (pad) => readFileSync(new URL(`../public/${pad}`, import.meta.url), 'utf8');
const plat = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ');
const handleiding = plat(lees('handleiding.html'));
const genoemd = [...handleiding.matchAll(/<b>(.*?)<\/b>/g)].map((m) => m[1]);

// Commentaar telt niet als bewijs dat een knop bestaat.
const js = readdirSync(new URL('../public/js/', import.meta.url), { recursive: true })
  .map(String).filter((f) => f.endsWith('.js') && f !== 'handleiding.js')
  .map((f) => lees(`js/${f}`).replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')).join('\n');
// De namen van de instellingen komen uit de backend (0.60.0).
const app = plat(`${lees('index.html')}\n${lees('bevestig.html')}\n${js}\n${lees('../src/routes/admin/instellingen.js')}`);

test('elke knop, titel of keuze die de handleiding noemt, bestaat letterlijk in de app', () => {
  assert.ok(genoemd.length > 60);
  // Als hele tekst van een element, of als hele tekst in de code; na een '—' of
  // een inhoud die de app zelf invult, mag er meer volgen.
  const bestaat = (t) => ['>', "'", '"', '> ', '`', '? '].some((voor) => [`<`, "'", '"', ' <', '`', ' —', ' ('].some((na) => app.includes(voor + t + na)));
  assert.deepEqual([...new Set(genoemd)].filter((t) => !bestaat(t)), []);
});

test('elk tabblad en elk punt van het naammenu komt aan bod', () => {
  for (const g of GROEPEN) assert.ok(genoemd.includes(g.naam), `${g.naam} ontbreekt`);
  // 'Mijn club' heet op het scherm Club: het is het enige scherm van dat tabblad.
  for (const t of TABBLADEN.filter((x) => x.id !== 'mijnclub')) assert.ok(genoemd.includes(t.naam), `${t.naam} ontbreekt`);
  for (const n of ['Mijn berichten', 'Mijn vergoeding', 'Mijn voorkeuren', 'Documenten', 'Afmelden']) assert.ok(genoemd.includes(n), `${n} ontbreekt`);
});

test('elke rol die een beheerder kan geven, staat in de tabel', () => {
  const keuze = lees('index.html').match(/<select id="persoonrolkeuze"[^>]*>([\s\S]*?)<\/select>/)[1];
  for (const [, tekst] of keuze.matchAll(/<option[^>]*>([^<]*)</g)) {
    assert.ok(genoemd.includes(tekst.split(' — ')[0]), `${tekst} ontbreekt`);
  }
});

test('elke verwijzing binnen de pagina komt ergens uit', () => {
  const doelen = [...handleiding.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  assert.ok(doelen.length >= 9);
  for (const d of doelen) assert.ok(handleiding.includes(`id="${d}"`), d);
  for (const [, id] of handleiding.matchAll(/<h2 id="([^"]+)"/g)) assert.ok(doelen.includes(id), `${id} staat niet in de inhoud`);
});

test('per rol: elk hoofdstuk hoort bij iemand, en wat voor iedereen is staat er altijd (S76)', () => {
  const alle = [...handleiding.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(handleidingAdres(['mij', 'mijnclub']), '/handleiding.html?voor=speler');
  assert.equal(handleidingAdres(['mij', 'ploegen', 'vergoedingen', 'cijfers']), '/handleiding.html?voor=speler,begeleiding,vergoedingen');
  const voor = (tabs) => hoofdstukkenVoor(new URL(handleidingAdres(tabs), 'https://x').searchParams.get('voor'), alle);
  assert.deepEqual(voor(['mij']), ['beginnen', 'iedereen', 'speler', 'problemen']);
  assert.deepEqual(voor(TABBLADEN.map((t) => t.id)), alle, 'wie alles heeft, mist geen enkel hoofdstuk');
  assert.deepEqual([hoofdstukkenVoor(null, alle), hoofdstukkenVoor('onzin', alle)], [alle, alle]);
});

test('zoeken: elk woord moet er staan, zonder te letten op hoofdletters of accenten', () => {
  const klopt = zoeker('Één  CODE');
  assert.deepEqual([klopt('Je krijgt een code'), klopt('Je krijgt een mail')], [true, false]);
  assert.equal(zoeker(' a '), null);
});

test('te openen vanuit het naammenu', () => {
  assert.match(lees('index.html'), /id="naammenu-handleiding" href="\/handleiding\.html"/);
});

test('de handleiding kent de donkere modus van wie op dit toestel aanmeldde', () => {
  assert.match(lees('js/app.js'), /if \(!gegevens\.aanmelden_als\?\.bezig\) \{\s*bewaarLokaleModus\(gegevens\.persoon\.donkere_modus\);/);
});
