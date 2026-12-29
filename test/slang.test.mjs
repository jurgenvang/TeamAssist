// Het wisselschema van de U10 (C56, 0.98.0). De twee voorbeelden komen uit de spelregels van de bond.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { aanwezigheidTonen } from '../src/routes/admin/aanwezigheid-beheer.js';
import { beurten, metWissel, slang } from '../public/js/slang.js';
import { deelnemers, kortNamen, schemaAfdruk, schemaHtml } from '../public/js/schermen/wisselschema.js';

const TIEN = ['Otis', 'Jef', 'Kato', 'Mila', 'Selim', 'Louis', 'Noor', 'Emma', 'Youssef', 'Noah'];
const op = (schema) => schema.map((p) => p.op.join(' '));

test('zonder vervanging, zoals het voorbeeld van de bond', () => {
  const s = slang(TIEN);
  assert.deepEqual(op(s), [
    'Otis Jef Kato Mila', 'Selim Louis Noor Emma', 'Youssef Noah Otis Jef', 'Kato Mila Selim Louis',
    'Noor Emma Youssef Noah', 'Otis Jef Kato Mila', 'Selim Louis Noor Emma', 'Youssef Noah Otis Jef',
  ]);
  assert.deepEqual(s.map((p) => p.quarter), [1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual([s[0].volgende, s[1].volgende], ['Selim', 'Youssef']);
});

test('met vervanging, zoals het voorbeeld van de bond', () => {
  const s = slang(TIEN, { wissels: { 1: { uit: 'Mila', lang: true }, 7: { uit: 'Louis', lang: false } } });
  assert.deepEqual(op(s), [
    'Otis Jef Kato Mila', 'Louis Noor Emma Youssef', 'Noah Otis Jef Kato', 'Mila Selim Louis Noor',
    'Emma Youssef Noah Otis', 'Jef Kato Mila Selim', 'Louis Noor Emma Youssef', 'Noah Otis Jef Kato',
  ]);
  assert.deepEqual([s[0].uit, s[0].in, s[6].uit, s[6].in], ['Mila', 'Selim', 'Louis', 'Noah']);
  // Selim viel lang in, dat telt; Noah kort, dat telt niet.
  const keer = beurten(TIEN, s);
  assert.deepEqual([keer.Selim, keer.Noah], [3, 3]);
});

test('een vervanging per quarter', () => {
  const een = metWissel({}, 1, { uit: 'a', lang: true });
  assert.deepEqual(metWissel(een, 2, { uit: 'b', lang: false }), { 2: { uit: 'b', lang: false } });
  assert.deepEqual(Object.keys(metWissel(een, 3, { uit: 'b', lang: false })), ['1', '3']);
  assert.deepEqual(metWissel(een, 1, null), {});
});

test('wie uitvalt, wordt overgeslagen; met vier is er geen vervanger; met minder speelt wie er is', () => {
  const s = slang(['a', 'b', 'c', 'd', 'e'], { weg: { b: 2 } });
  assert.deepEqual(op(s).slice(0, 3), ['a b c d', 'e a c d', 'e a c d']);
  const vier = slang(['a', 'b', 'c', 'd'], { wissels: { 1: { uit: 'a', lang: true } } });
  assert.deepEqual([vier[0].volgende, vier[0].in, op(vier)[7]], [null, undefined, 'a b c d']);
  assert.deepEqual(op(slang(['a', 'b', 'c', 'd'], { weg: { a: 5 } }))[4], 'b c d');
  assert.deepEqual(op(slang([]))[0], '');
  // Een wissel van wie er door een andere wijziging niet meer op staat, telt niet.
  assert.equal(slang(TIEN, { wissels: { 2: { uit: 'Otis', lang: true } } })[1].in, undefined);
});

test('elk speelt ongeveer evenveel, met elk aantal spelers', () => {
  for (let n = 5; n <= 12; n += 1) {
    const wie = Array.from({ length: n }, (_, i) => `s${i}`);
    const keer = Object.values(beurten(wie, slang(wie)));
    assert.ok(Math.max(...keer) - Math.min(...keer) <= 1, `${n}: ${keer}`);
  }
});

test('wie doet mee: de selectie, anders wie er is, anders wie niet afmeldde', () => {
  const s = [{ id: 1, opgave_status: 'aanwezig' }, { id: 2, opgave_status: 'afwezig' }, { id: 3 }, { id: 4, uitgesloten: 1 }];
  assert.deepEqual(deelnemers(s, null), [1, 3]);
  assert.deepEqual(deelnemers(s, { aan: true, geselecteerd: [2, 3, 4] }), [2, 3]);
  assert.deepEqual(deelnemers(s, { aan: true, geselecteerd: [] }), [1, 3]);
  assert.deepEqual(deelnemers([...s, { id: 5, vaststelling_status: 'te_laat' }], null), [5]);
});

test('op het scherm en op papier', () => {
  const namen = kortNamen([{ id: 'a', voornaam: 'Lou', achternaam: 'Peeters' }, { id: 'b', voornaam: 'Lou', achternaam: 'Maes' }, { id: 'c', voornaam: '<b>', achternaam: 'x' }]);
  assert.deepEqual([...namen.values()], ['Lou P.', 'Lou M.', '<b>']);
  const vijf = new Map(TIEN.map((n) => [n, n]));
  const s = slang(TIEN, { wissels: { 1: { uit: 'Mila', lang: true } } });
  assert.match(schemaHtml(s, vijf, { periode: 1, id: 'Mila' }), /Mila → <b>Selim<\/b>.*meer dan 2 minuten[\s\S]*Toch niet vervangen/);
  assert.doesNotMatch(schemaHtml(slang(['a', 'b', 'c', 'x']), new Map([['a', 'A'], ['b', 'B'], ['c', '<i>'], ['x', 'X']])), /<i>/);
  const blad = schemaAfdruk('U10 – Lier', TIEN, s, vijf);
  assert.match(blad, /Mila<\/td><td>S<\/td>/);
  assert.match(blad, /Selim<\/td><td>V<\/td>/);
});

test('enkel bij een wedstrijd van de U10, en enkel voor de coach', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('nu', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, categorie) VALUES ('T', 'nu', 'U10', 'G10'), ('U', 'nu', 'U12', 'G12');
    INSERT INTO personen (id, voornaam) VALUES ('coach', 'Cas'), ('pv', 'Pia');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T', 'nu'), ('coach', 'COACH', 'U', 'nu'), ('pv', 'PLOEGV', 'T', 'nu');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (1, 'T', 'nu', '2026-01-01', '10:00', '11:00');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES (1, 'W1', 'T', 'nu', '2026-01-01', '10:00', 1), (2, 'W2', 'U', 'nu', '2026-01-01', '10:00', 1)`);
  const vraag = async (wie, soort, id) => (await (await aanwezigheidTonen({ db, persoon: { id: wie }, rechten: await rechtenVoor(db, wie, 'nu'), seizoen: { code: 'nu' }, request: new Request(`https://x/?soort=${soort}&activiteit=${id}`) })).json()).slang;
  assert.deepEqual([await vraag('coach', 'wedstrijd', 1), await vraag('coach', 'wedstrijd', 2), await vraag('coach', 'training', 1), await vraag('pv', 'wedstrijd', 1)], [true, false, false, false]);
});
