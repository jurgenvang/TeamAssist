// De standaardtaal van de club (S99, 0.102.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { bouwRechten } from '../src/lib/rechten.js';
import { maakDb } from './d1.mjs';
import { instellingBewaren, instellingenTonen } from '../src/routes/admin/instellingen.js';
import { brandingTonen } from '../src/routes/admin/branding.js';
import { persoonNieuw } from '../src/routes/admin/persoon.js';
import { schrijfPersoon } from '../src/routes/admin/leden.js';

const met = (...rollen) => bouwRechten({ rollen: rollen.map((rol) => ({ rol, team_guid: null })) });
const vraag = (db, body, rechten = met('ADMIN')) => ({ db, env: {}, persoon: { id: 'baas' }, rechten, request: new Request('https://x/', { method: 'POST', body: JSON.stringify(body) }) });
const zet = (db, waarde, rechten) => instellingBewaren(vraag(db, { sleutel: 'standaardtaal', waarde }, rechten));
const taal = (db, id) => db.prepare(`SELECT taal FROM personen WHERE id = ?`).bind(id).first('taal');

test('standaard Nederlands; een clubbeheerder kiest een andere taal, en enkel een die de app kent', async () => {
  const db = maakDb();
  const toon = async () => (await (await instellingenTonen({ db, rechten: met('ADMIN') })).json()).instellingen.standaardtaal.waarde;
  const scherm = async () => (await (await brandingTonen({ db })).json()).taal;
  assert.deepEqual([await toon(), await scherm()], ['nl', 'nl']);
  assert.equal((await zet(db, 'de')).status, 400);
  assert.equal((await zet(db, 'fr', met('ITADM'))).status, 403);
  assert.deepEqual([await toon(), await scherm()], ['nl', 'nl']);
  assert.equal((await zet(db, 'fr')).status, 200);
  assert.deepEqual([await toon(), await scherm()], ['fr', 'fr'], 'het aanmeldscherm krijgt ze mee');
});

test('wie de app al gebruikt of een eigen taal kreeg, houdt die; wie nog nooit aanmeldde, gaat mee', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, email, taal) VALUES ('nieuw', 'An', 'A', 'a@x.be', 'nl'), ('bezig', 'Bo', 'B', 'b@x.be', 'nl'), ('fiche', 'Cas', 'C', 'c@x.be', 'en');
    INSERT INTO accounts (sub, persoon_id, email) VALUES ('s', 'bezig', 'b@x.be')`);
  const stand = async () => Promise.all(['nieuw', 'bezig', 'fiche'].map((id) => taal(db, id)));
  await zet(db, 'nl');
  assert.deepEqual(await stand(), ['nl', 'nl', 'en']);
  await zet(db, 'fr');
  assert.deepEqual(await stand(), ['fr', 'nl', 'en']);
  await zet(db, 'nl');
  assert.deepEqual(await stand(), ['nl', 'nl', 'en'], 'en weer terug');
});

test('wie er nieuw bij komt, krijgt de taal van de club, langs welke weg ook', async () => {
  const db = maakDb();
  const maak = async (voornaam) => (await (await persoonNieuw(vraag(db, { voornaam, achternaam: 'Nieuw' }))).json()).id;
  assert.equal(await taal(db, await maak('Nederlands')), 'nl');
  await zet(db, 'en');
  assert.equal(await taal(db, await maak('Engels')), 'en');
  await schrijfPersoon(db, 'bond', { voornaam: 'Van', achternaam: 'De Bond', naam_vbl: 'DE BOND VAN', rel_guid: 'r9', lid_nr: '9', geboortedatum: null }).run();
  assert.equal(await taal(db, 'bond'), 'en');
  // Elke INSERT in personen, ook een die er later bij komt. De testpersoon is van niemand.
  const map = new URL('../src/', import.meta.url);
  for (const f of readdirSync(map, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    for (const [stuk] of readFileSync(new URL(f, map), 'utf8').matchAll(/`INSERT INTO personen[^`]*(?:`[^`]*){0,1}/g)) {
      if (!stuk.includes('is_testpersoon')) assert.ok(/taal\)/.test(stuk.replace(/\$\{[^}]*\}/g, '')), `${f}: een nieuwe persoon krijgt geen taal`);
    }
  }
});
