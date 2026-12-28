// Een SQL-bestand voor de D1-console (0.93.0). Twee keer voerde de console enkel uit wat voor
// het eerste commentaar tussen de opdrachten stond. Uitleg hoort dus bovenaan, of in schema.sql.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const MAP = new URL('../', import.meta.url);
const VANAF = [0, 93, 0];
const nummer = (naam) => /^migratie-(\d+)\.(\d+)\.(\d+)\.sql$/.exec(naam)?.slice(1).map(Number);
const vanaf = (v) => v && (v.map((n, i) => n - VANAF[i]).find((n) => n !== 0) ?? 0) >= 0;

test('een SQL-bestand voor de console heeft enkel bovenaan commentaar, zonder aanhalingsteken of puntkomma', () => {
  const bestanden = readdirSync(MAP).filter((naam) => vanaf(nummer(naam)));
  assert.ok(bestanden.length);
  for (const naam of bestanden) {
    const regels = readFileSync(new URL(naam, MAP), 'utf8').split('\n');
    const eerste = regels.findIndex((r) => r.trim() && !r.startsWith('--'));
    assert.ok(!regels.slice(eerste).some((r) => r.includes('--')), `${naam}: commentaar tussen de opdrachten`);
    assert.ok(!regels.slice(0, eerste).some((r) => /[';]/.test(r)), `${naam}: aanhalingsteken of puntkomma in het commentaar`);
  }
});
