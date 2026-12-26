// Het scherm Zaalbeheer (0.61.0): alle zalen om te kijken, één om te wijzigen.

import test from 'node:test';
import assert from 'node:assert/strict';
import { zalenHtml, bewaardTekst, formulierHtml } from '../public/js/schermen/zaalbeheer.js';

const blok = (id, weekdag, begin, einde, ploegen = []) => ({ id, weekdag, begin, einde, ploegen, bezet: ploegen.length > 0 });
const ZALEN = [
  { id: 'a', naam: 'Zaal <A>', open_op_feestdagen: 1, blokken: [blok(1, 2, '18:00', '20:00', ['U12 A', 'U14 <B>']), blok(2, 2, '20:00', '22:00')] },
  { id: 'b', naam: 'Zaal B', open_op_feestdagen: 0, blokken: [blok(3, 3, '18:00', '19:30')] },
];
const html = (gekozen = '', open = null, zalen = ZALEN) => zalenHtml({ zalen, gekozen, open });

test('alle zalen: elk blok als blokje per dag, met wie erop zit of vrij, en niets te wijzigen', () => {
  const h = html();
  assert.match(h, /Zaal &lt;A&gt;<\/b> <span class="klein">2 blokken, waarvan 1 vrij · open op feestdagen/);
  assert.match(h, /1 blok, waarvan 1 vrij/);
  assert.match(h, /<li class="bezet">18:00-20:00 <span class="blok-wie">U12 A · U14 &lt;B&gt;<\/span>/);
  assert.match(h, /<li class="vrij">20:00-22:00 <span class="blok-vrij">vrij<\/span>/);
  assert.equal((h.match(/data-zaal=/g) ?? []).length, 2);
  assert.doesNotMatch(h, /data-blok|data-nieuw|maandag/, 'enkel dagen met blokken');
});

test('één zaal: enkel haar blokken, elke dag, elk blok een knop en overal een blok bij', () => {
  const h = html('a');
  assert.doesNotMatch(h, /Zaal B|18:00-19:30/);
  assert.match(h, /data-blok="1"/);
  assert.equal((h.match(/data-nieuw=/g) ?? []).length, 7);
  assert.match(h, /id="zaalfeestdagen" checked/);
  assert.doesNotMatch(html('b'), /id="zaalfeestdagen" checked/);
  assert.doesNotMatch(h, /<form/);
});

test('een blok openen toont zijn uren; een nieuw blok begint waar het vorige stopt', () => {
  const w = html('a', { id: 1 });
  assert.equal((w.match(/<form/g) ?? []).length, 1);
  assert.match(w, /<option value="2" selected>dinsdag/);
  assert.match(w, /value="18:00".*value="20:00".*Bewaren.*data-verwijder/s);
  const n = html('a', { dag: 2 });
  assert.match(n, /data-veld="begin" value="22:00".*data-veld="einde" value="".*Toevoegen/s);
  assert.doesNotMatch(n, /data-verwijder/);
  assert.match(html('a', { dag: 5 }), /data-veld="begin" value=""/);
  assert.match(formulierHtml(null, 7), /value="7" selected/);
});

test('geen zalen, een verdwenen zaal, een zaal zonder blokken', () => {
  assert.match(html('', null, []), /Nog geen zalen/);
  assert.match(html('weg'), /Zaal B/, 'dan weer allemaal');
  assert.match(html('', null, [{ id: 'c', naam: 'C', blokken: [] }]), /nog geen blokken/);
});

test('na het bewaren staat er welke ploeg nog op het oude uur traint', () => {
  assert.equal(bewaardTekst({ los: [] }), 'Blok bewaard.');
  assert.match(bewaardTekst({ los: ['U12 A'] }), /U12 A traint nog op het oude uur/);
  assert.match(bewaardTekst({ los: ['U12 A', 'U14 B'] }), /U12 A, U14 B trainen/);
});
