// Het SQL-bestand van 0.98.0 naast schema.sql.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { schemaVoor098, schemaVoor099 } from './d1.mjs';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('migratie-0.98.0.sql geeft het schema van nu, en een tweede keer verandert er niets', () => {
  const maak = (sql) => { const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); db.exec(sql); return db; };
  const plat = (sql) => sql?.replace(/--[^\n]*/g, '').replace(/\s+/g, '') ?? null;
  const vorm = (db) => db.prepare(`SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name`).all().map((r) => [r.type, r.name, plat(r.sql)]);
  const nieuw = lees('schema.sql');
  const oud = schemaVoor098(nieuw);
  assert.doesNotMatch(oud, /(TABLE|ON) (clubvragen|passkey)/);
  const db = maak(oud);
  db.exec(`INSERT INTO personen (id, voornaam) VALUES ('p', 'Pia')`);
  db.exec(lees('migratie-0.98.0.sql'));
  assert.deepEqual(vorm(db), vorm(maak(schemaVoor099(nieuw))));
  db.exec(`INSERT INTO clubvragen (persoon_id, tekst) VALUES ('p', 'Hoe laat?')`);
  db.exec(lees('migratie-0.98.0.sql'));
  assert.equal(db.prepare('SELECT count(*) AS n FROM clubvragen').get().n, 1);
  assert.throws(() => db.exec(`INSERT INTO clubvragen (persoon_id, soort, tekst) VALUES ('p', 'app', 'x')`), /CHECK/);
});

test('geen los aanhalingsteken en geen puntkomma in het commentaar: de D1-console knipt daar', () => {
  const commentaar = lees('migratie-0.98.0.sql').split('\n').filter((x) => x.trimStart().startsWith('--'));
  assert.ok(commentaar.length > 4);
  for (const r of commentaar) assert.doesNotMatch(r, /[';]/, r);
});
