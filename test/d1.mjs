// Een dunne schil die node:sqlite laat doorgaan voor D1.
//
// Zo draaien de tests tegen echt SQL en tegen het echte schema.sql, zonder
// netwerk en zonder dependencies. Dat laatste is bewust: in YOAssist vraagt
// better-sqlite3 een native build die niet overal lukt, waardoor `npm test`
// soms al bij het installeren strandt.

import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const hier = dirname(fileURLToPath(import.meta.url));

class Statement {
  constructor(sqlite, sql) {
    this.sqlite = sqlite;
    this.sql = sql;
    this.args = [];
  }

  bind(...args) {
    this.args = args;
    return this;
  }

  #stmt() {
    return this.sqlite.prepare(this.sql);
  }

  async all() {
    const results = this.#stmt().all(...this.args);
    return { results, success: true, meta: {} };
  }

  async first(kolom) {
    const rij = this.#stmt().get(...this.args);
    if (!rij) return null;
    return kolom === undefined ? rij : rij[kolom];
  }

  async run() {
    const uit = this.#stmt().run(...this.args);
    return { success: true, meta: { changes: uit.changes, last_row_id: uit.lastInsertRowid } };
  }
}

/** Zonder deze tabellen en hun indexen. */
const zonder = (sql, tabellen) => tabellen.reduce((s, t) => s.replace(new RegExp(`CREATE TABLE ${t} \\([\\s\\S]*?\\n\\);`), '').replace(new RegExp(`CREATE INDEX \\w+ ON ${t} [^\\n]*(\\n|$)`, 'g'), ''), sql);

/** Het schema zoals het was vóór migratie-0.99.0.sql. */
export const schemaVoor099 = (sql) => zonder(sql, ['blijfvragen', 'blijfantwoorden']);

/** Het schema zoals het was vóór migratie-0.98.0.sql. */
export const schemaVoor098 = (sql) => zonder(schemaVoor099(sql), ['clubvragen', 'passkeys', 'passkey_uitdagingen']);

/** Het schema zoals het was vóór migratie-0.93.0.sql. */
export function schemaVoor093(sql) {
  for (const t of ['activiteit_notas', 'ploegberichten', 'indeling_ploegen', 'indeling_spelers']) {
    sql = sql.replace(new RegExp(`CREATE TABLE ${t} \\([\\s\\S]*?\\n\\);`), '').replace(new RegExp(`CREATE INDEX \\w+ ON ${t} [^\\n]*\\n`, 'g'), '');
  }
  return sql.replace(/^( {2}--[^\n]*\n)? {2}(activiteit TEXT|antwoord_aan TEXT|ploegen {5}TEXT|plaatsen {5}INTEGER CHECK \(plaatsen BETWEEN 1 AND 1000\)|inschrijven_tot TEXT|prijs {8}TEXT),\n/gm, '');
}

/** schema.sql zoals het vóór 0.88.0 was. Voor de tests van oudere SQL-bestanden. */
export function schemaVoor088(sql) {
  sql = schemaVoor093(sql).replace(/^ {2}lid_club_zelf_op TEXT,\n/m, '');
  const nieuw = ['vervoer_autos', 'vervoer_passagiers', 'activiteiten', 'activiteit_ploegen', 'activiteit_antwoorden', 'standen', 'zaal_botsingen', 'mail_problemen',
    'te_wissen_accounts', 'coach_tarieven', 'coach_vast', 'coach_maanden', 'coach_vergoeding_regels', 'ouder_vragen', 'ledenbestand_invoer'];
  for (const t of nieuw) sql = sql.replace(new RegExp(`CREATE TABLE ${t} \\([\\s\\S]*?\\n\\);`), '').replace(new RegExp(`CREATE INDEX \\w+ ON ${t} [^\\n]*\\n`, 'g'), '');
  return sql
    .replace(/(agenda_sleutel_alles TEXT),\n[\s\S]*?\n\);/, '$1\n);')
    .replace(/^\s*functie\s+TEXT CHECK \(functie IN \('hoofd', 'assistent', 'geen'\)\),\n/m, '')
    .replace(/^\s*rugnummer [^\n]*\n/m, '');
}

export function maakDb({ metSchema = true } = {}) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  if (metSchema) {
    sqlite.exec(readFileSync(join(hier, '..', 'schema.sql'), 'utf8'));
  }
  return {
    prepare: (sql) => new Statement(sqlite, sql),
    exec: async (sql) => sqlite.exec(sql),
    // Zoals D1: alles of niets, in volgorde.
    batch: async (opdrachten) => {
      sqlite.exec('BEGIN');
      try {
        const uit = [];
        for (const o of opdrachten) uit.push(await o.run());
        sqlite.exec('COMMIT');
        return uit;
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    },
    _sqlite: sqlite,
  };
}
