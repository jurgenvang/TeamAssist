// De databank minder laten lezen (M20, 0.96.0).
//
// Het gratis plan van Cloudflare laat vijf miljoen gelezen rijen per dag toe. Eén vraag die door een
// hele tabel loopt, telt elke rij mee, bij elk lid dat de app opent. Hier staat dat de vragen
// die vaak lopen, een index gebruiken voor de tabellen die groot worden.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { maakWorker } from '../src/index.js';
import { werkAfwezighedenBij } from '../src/lib/afwezigheid.js';

const GROOT = ['aanwezigheden', 'wedstrijdtaken', 'logboek', 'berichten', 'sessies', 'personen'];

/** Welke grote tabellen worden helemaal gelezen, met de vraag erbij? */
function helemaal(db, vragen) {
  const uit = [];
  for (const sql of vragen) {
    // Van achter naar voor, en stoppen na honderd regels: dat is geen hele tabel.
    if (/ORDER BY l\.id DESC LIMIT \d+$/.test(sql)) continue;
    const stappen = db._sqlite.prepare(`EXPLAIN QUERY PLAN ${sql}`).all().map((r) => r.detail);
    for (const tabel of GROOT) {
      const namen = [tabel, ...[...sql.matchAll(new RegExp(`\\b${tabel} (?:AS )?([a-z]\\w{0,3})\\b`, 'g'))].map((m) => m[1])];
      if (stappen.some((s) => /^SCAN /.test(s) && !/USING/.test(s) && namen.includes(s.split(' ')[1]))) uit.push(`${tabel}: ${sql.replace(/\s+/g, ' ').slice(0, 120)}`);
    }
  }
  return uit;
}

test('wat vaak loopt, leest geen grote tabel van voor tot achter', async () => {
  const db = maakDb();
  const jaar = new Date().getFullYear() + 1;
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam, gevolgd) VALUES ('T1', 'S', 'U12', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES ('ma', 'Ma', 'M', 'ma@x.be', '1980-01-01'), ('kind', 'Ki', 'M', NULL, '${jaar - 11}-01-01'), ('baas', 'Ba', 'B', 'baas@x.be', '1980-01-01');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ma', 'kind');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', 'S');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W1', 'T1', 'S', '${jaar}-01-10', '10:30', 1, 'Tegen');
    INSERT INTO wedstrijdtaken (wedstrijd_id, taak) VALUES (1, 'klok');
  `);
  const vragen = new Set();
  const env = { DB: { ...db, prepare: (sql) => { if (!/^\s*(INSERT|CREATE)/i.test(sql)) vragen.add(sql); return db.prepare(sql); } } };
  const worker = maakWorker();
  const haal = async (wie, pad) => {
    const r = await worker.fetch(new Request(`https://localhost${pad}`, { headers: { cookie: koekje(db, `${wie}@x.be`) } }), env, {});
    assert.equal(r.status, 200, pad);
    return r.json();
  };
  const { ploegen } = await haal('ma', '/api/mij');
  assert.deepEqual(ploegen.map((p) => [p.guid, p.speelt]), [['T1', 0]], 'de ploeg van je kind, waar je zelf niet speelt');
  assert.match(JSON.stringify(await haal('ma', '/api/mij/agenda')), /"vrije_taken":\[\{/);
  for (const pad of ['/api/berichten', '/api/berichten/ongelezen', '/api/mededeling']) await haal('ma', pad);
  for (const pad of ['/api/mij', '/api/admin/logboek', '/api/admin/trainingen?team=T1']) await haal('baas', pad);
  await werkAfwezighedenBij(env.DB);
  assert.ok(vragen.size > 30, `${vragen.size} vragen`);
  assert.deepEqual(helemaal(db, vragen), []);
});
