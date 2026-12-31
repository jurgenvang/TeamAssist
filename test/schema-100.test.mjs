// Het SQL-bestand van 0.100.0 naast schema.sql.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('migratie-0.100.0.sql geeft het schema van nu, met alles wat er stond', () => {
  const maak = (sql) => { const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); db.exec(sql); return db; };
  const plat = (sql) => sql?.replace(/--[^\n]*/g, '').replace(/\s+/g, '') ?? null;
  const vorm = (db) => db.prepare(`SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name`).all().map((r) => [r.type, r.name,
    r.name === 'zalen' ? db.prepare(`PRAGMA table_info("zalen")`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value} ${k.pk}`).sort() : plat(r.sql)]);
  const nieuw = lees('schema.sql');
  const oud = nieuw.replace(/^  terreinen    INTEGER CHECK [^\n]*\n/m, '');
  assert.notEqual(oud, nieuw);
  const db = maak(oud);
  db.exec(`INSERT INTO zalen (id, naam) VALUES ('z', 'Zaal')`);
  db.exec(lees('migratie-0.100.0.sql'));
  assert.deepEqual(vorm(db), vorm(maak(nieuw)));
  assert.equal(db.prepare('SELECT terreinen FROM zalen').get().terreinen, null);
  assert.throws(() => db.exec('UPDATE zalen SET terreinen = 7'), /CHECK/);
});

test('geen los aanhalingsteken en geen puntkomma in het commentaar: de D1-console knipt daar', () => {
  for (const r of lees('migratie-0.100.0.sql').split('\n').filter((x) => x.startsWith('--'))) assert.doesNotMatch(r, /[';]/, r);
});
