// Het SQL-bestand van 0.88.0 naast schema.sql.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { schemaVoor088, schemaVoor093 } from './d1.mjs';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('migratie-0.88.0.sql geeft het schema van nu, met alles wat er stond, en een tweede keer faalt', () => {
  const maak = (sql) => { const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); db.exec(sql); return db; };
  const plat = (sql) => sql?.replace(/--[^\n]*/g, '').replace(/\s+/g, '') ?? null;
  // ALTER zet een kolom achteraan in de tekst; de volgorde telt niet, de inhoud wel.
  const vorm = (db) => db.prepare(`SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name`).all().map((r) => [r.type, r.name,
    r.type === 'table' ? db.prepare(`PRAGMA table_info("${r.name}")`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value} ${k.pk}`).sort() : plat(r.sql)]);
  const nieuw = schemaVoor093(lees('schema.sql')).replace(/^ {2}lid_club_zelf_op TEXT,\n/m, '').replace(/^ {2}vervoer_training .*\n/m, '').replace(/^ {2}taal_gekozen .*\n/m, '');
  const oud = schemaVoor088(nieuw);
  assert.doesNotMatch(oud, /agenda_weergave|CREATE TABLE activiteiten|rugnummer {2}|functie {4}TEXT/);
  const db = maak(oud);
  db.exec(`INSERT INTO personen (id, voornaam) VALUES ('p', 'Pia'); INSERT INTO rollen (persoon_id, rol) VALUES ('p', 'ADMIN')`);
  db.exec(lees('migratie-0.88.0.sql'));
  assert.deepEqual(vorm(db), vorm(maak(nieuw)));
  assert.deepEqual({ ...db.prepare(`SELECT voornaam, taal, agenda_weergave, lid_club, foto_toestemming, diploma FROM personen`).get() },
    { voornaam: 'Pia', taal: 'nl', agenda_weergave: 'lijst', lid_club: null, foto_toestemming: null, diploma: null });
  for (const fout of [`UPDATE personen SET taal = 'de'`, `UPDATE personen SET diploma = 'ooit'`, `UPDATE rollen SET functie = 'x'`]) assert.throws(() => db.exec(fout), /CHECK/, fout);
  assert.throws(() => db.exec(lees('migratie-0.88.0.sql')), /duplicate column/);
});

test('geen los aanhalingsteken en geen puntkomma in het commentaar: de D1-console knipt daar', () => {
  const commentaar = lees('migratie-0.88.0.sql').split('\n').filter((l) => l.startsWith('--'));
  assert.ok(commentaar.length > 10);
  assert.deepEqual(commentaar.filter((l) => /[';]/.test(l)), []);
});
