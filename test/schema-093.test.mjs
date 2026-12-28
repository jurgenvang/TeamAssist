// Het SQL-bestand van 0.93.0 naast schema.sql.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { schemaVoor093 } from './d1.mjs';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('migratie-0.93.0.sql geeft het schema van nu, met alles wat er stond, en een tweede keer faalt', () => {
  const maak = (sql) => { const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); db.exec(sql); return db; };
  const plat = (sql) => sql?.replace(/--[^\n]*/g, '').replace(/\s+/g, '') ?? null;
  const vorm = (db) => db.prepare(`SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name`).all().map((r) => [r.type, r.name,
    r.type === 'table' ? db.prepare(`PRAGMA table_info("${r.name}")`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value} ${k.pk}`).sort() : plat(r.sql)]);
  const nieuw = lees('schema.sql');
  const oud = schemaVoor093(nieuw);
  assert.doesNotMatch(oud, /antwoord_aan TEXT|inschrijven_tot TEXT|CREATE TABLE (ploegberichten|indeling_)/);
  const db = maak(oud);
  db.exec(`INSERT INTO personen (id, voornaam) VALUES ('p', 'Pia'); INSERT INTO berichten (persoon_id, kanaal, onderwerp) VALUES ('p', 'mail', 'x')`);
  db.exec(lees('migratie-0.93.0.sql'));
  assert.deepEqual(vorm(db), vorm(maak(nieuw)));
  assert.equal(db.prepare(`SELECT activiteit FROM berichten`).get().activiteit, null);
  assert.throws(() => db.exec(lees('migratie-0.93.0.sql')), /duplicate column/);
});

test('geen los aanhalingsteken en geen puntkomma in het commentaar: de D1-console knipt daar', () => {
  for (const r of lees('migratie-0.93.0.sql').split('\n').filter((x) => x.trimStart().startsWith('--'))) assert.doesNotMatch(r, /[';]/, r);
});
