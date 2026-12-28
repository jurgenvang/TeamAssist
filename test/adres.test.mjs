// Het adres van de app (0.78.0): in elke mail, en op het oude adres de weg ernaar.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import worker, { doorverwijzingVoor } from '../src/index.js';
import { appAdres, gekozenAdres, magAdresZijn, STANDAARD } from '../src/lib/adres.js';
import { mailOpgave, tekstOpgave } from '../src/lib/opgaveherinnering.js';
import { instellingBewaren } from '../src/routes/admin/instellingen.js';
import { brandingTonen } from '../src/routes/admin/branding.js';

const NIEUW = 'https://leuvenbears.clubassist.org';
const zet = (db, waarde) => db._sqlite.prepare(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('app_adres', ?)`).run(waarde);
const kies = (db, vanaf, waarde) => instellingBewaren({
  db, persoon: { id: 'ivo' }, rechten: { mag: () => true },
  request: new Request(`${vanaf}/api/admin/instellingen`, { method: 'POST', body: JSON.stringify({ sleutel: 'app_adres', waarde }) }),
});

test('het adres is dat van de pagina, wat er ook meegestuurd wordt', async () => {
  const db = maakDb();
  assert.equal(await appAdres(db), STANDAARD);
  assert.equal(await appAdres(db, 'https://x.be'), 'https://x.be', 'zolang niemand koos');
  assert.equal((await kies(db, NIEUW, 'https://kwaad.example')).status, 200);
  assert.equal(await gekozenAdres(db), NIEUW);
  for (const mis of ['https://teamassist.iemand.workers.dev', 'http://leuvenbears.clubassist.org', 'https://yoassist.org', 'https://www.yoassist.org']) {
    assert.equal(magAdresZijn(mis), false, mis);
    assert.equal((await kies(db, mis)).status, 400, mis);
  }
  assert.equal(await gekozenAdres(db), NIEUW);
  zet(db, 'https://x.be/"onmouseover=');
  assert.equal(await gekozenAdres(db), null, 'een rare waarde in de databank telt niet');
});

test('de mail en het bericht verwijzen naar het gekozen adres', async () => {
  const p = { voornaam: 'Ada', activiteiten: [{ soort: 'training', id: 1, naam: 'Training U14 A', datum: '2027-01-05', begin: '18:30', sluit: 'morgen' }] };
  const mail = await mailOpgave('s', { persoon: 'ada', ...p }, { id: 'ada', email: 'a@x.be' }, { app: NIEUW });
  assert.equal(mail.split(NIEUW).length - 1, 3, 'aanwezig, afwezig en de app');
  assert.match(tekstOpgave(p, NIEUW).inhoud, new RegExp(`${NIEUW}$`));
  assert.doesNotMatch(mail + tekstOpgave(p, NIEUW).inhoud, /teamassist\.|undefined/);
});

test('het oude adres weet waar de app nu is, en stuurt niemand vanzelf door', async () => {
  const db = maakDb();
  const adres = async () => (await (await brandingTonen({ db })).json()).adres;
  assert.equal(await adres(), null);
  zet(db, NIEUW);
  assert.equal(await adres(), NIEUW);
  assert.equal(doorverwijzingVoor(new URL('https://teamassist.clubassist.org/')), null, 'een agendalink op het oude adres blijft werken');
  const r = await worker.fetch(new Request('https://yoassist.org/x?a=1'), { DB: db }, {});
  assert.equal(r.headers.get('location'), `${NIEUW}/x?a=1`);
});

test('het adres staat op één plaats in de code', () => {
  const waar = readdirSync(new URL('../src', import.meta.url), { recursive: true })
    .filter((f) => f.endsWith('.js') && readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').includes('https://teamassist.clubassist.org'));
  assert.deepEqual(waar, ['lib/adres.js']);
});
