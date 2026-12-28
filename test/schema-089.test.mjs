// Het SQL-bestand van 0.89.0 naast schema.sql.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('migratie-0.89.0.sql geeft het schema van nu, met alles wat er stond, en een tweede keer faalt', () => {
  const maak = (sql) => { const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); db.exec(sql); return db; };
  const plat = (sql) => sql?.replace(/--[^\n]*/g, '').replace(/\s+/g, '') ?? null;
  const vorm = (db) => db.prepare(`SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name`).all().map((r) => [r.type, r.name,
    r.name === 'zaal_blokken' ? db.prepare(`PRAGMA table_info("${r.name}")`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value} ${k.pk}`).sort() : plat(r.sql)]);
  const nieuw = lees('schema.sql');
  const oud = nieuw.replace(/^  terreinen INTEGER [^\n]*\n/m, '').replace(/CREATE TABLE app_meldingen \([\s\S]*?\n\);/, '').replace(/CREATE INDEX idx_app_meldingen[^\n]*\n?/g, '');
  assert.doesNotMatch(oud, /terreinen INTEGER|app_meldingen \(/);
  const db = maak(oud);
  db.exec(`INSERT INTO seizoenen (code, naam) VALUES ('S', 'S'); INSERT INTO zalen (id, naam) VALUES ('z', 'Z');
    INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde) VALUES ('z', 'S', 1, '18:00', '20:00')`);
  db.exec(lees('migratie-0.89.0.sql'));
  assert.deepEqual(vorm(db), vorm(maak(nieuw)));
  assert.equal(db.prepare('SELECT terreinen FROM zaal_blokken').get().terreinen, 1);
  for (const fout of ['UPDATE zaal_blokken SET terreinen = 0', `INSERT INTO app_meldingen (soort, titel, uitleg, belang) VALUES ('vraag', 'x', 'x', 1)`]) assert.throws(() => db.exec(fout), /CHECK/, fout);
  assert.throws(() => db.exec(lees('migratie-0.89.0.sql')), /duplicate column/);
});

test('geen los aanhalingsteken en geen puntkomma in het commentaar: de D1-console knipt daar', () => {
  const commentaar = lees('migratie-0.89.0.sql').split('\n').filter((l) => l.startsWith('--'));
  assert.ok(commentaar.length > 4);
  assert.deepEqual(commentaar.filter((l) => /[';]/.test(l)), []);
});
