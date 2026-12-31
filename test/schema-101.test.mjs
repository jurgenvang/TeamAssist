// Het SQL-bestand van 0.101.0 naast schema.sql.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('migratie-0.101.0.sql geeft het schema van nu, met alles wat er stond', () => {
  const maak = (sql) => { const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); db.exec(sql); return db; };
  const plat = (sql) => sql?.replace(/--[^\n]*/g, '').replace(/\s+/g, '') ?? null;
  const vorm = (db) => db.prepare(`SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name`).all().map((r) => [r.type, r.name,
    r.name === 'teams' ? db.prepare(`PRAGMA table_info("teams")`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value} ${k.pk}`).sort() : plat(r.sql)]);
  const nieuw = lees('schema.sql');
  const oud = nieuw.replace(/^ {2}(trainingen_per_week|training_minuten) [^\n]*\n/gm, '').replace(/CREATE TABLE trainingsplannen \([\s\S]*?\n\);/, '');
  const db = maak(oud);
  assert.notDeepEqual(vorm(db), vorm(maak(nieuw)));
  db.exec(`INSERT INTO seizoenen (code, naam) VALUES ('S', 'S'); INSERT INTO teams (guid, seizoen, naam) VALUES ('T', 'S', 'T')`);
  db.exec(lees('migratie-0.101.0.sql'));
  assert.deepEqual(vorm(db), vorm(maak(nieuw)));
  // Ook een ploeg die er al stond, traint twee keer anderhalf uur.
  assert.deepEqual({ ...db.prepare('SELECT trainingen_per_week AS n, training_minuten AS m FROM teams').get() }, { n: 2, m: 90 });
  assert.throws(() => db.exec('UPDATE teams SET trainingen_per_week = 8'), /CHECK/);
  assert.throws(() => db.exec(`INSERT INTO trainingsplannen (seizoen, inhoud) VALUES ('S', 'geen json')`), /CHECK/);
});

test('geen los aanhalingsteken en geen puntkomma in het commentaar: de D1-console knipt daar', () => {
  for (const r of lees('migratie-0.101.0.sql').split('\n').filter((x) => x.startsWith('--'))) assert.doesNotMatch(r, /[';]/, r);
});
