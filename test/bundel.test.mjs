// De grens van D1: duizend opdrachten per aanroep op het gratis plan, een
// bundel telt als één (0.60.1). Boven de grens lukt niets meer, ook het
// noteren van de mislukking niet — daarom telt deze test met een volle club.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';
import { ledenSync } from '../src/routes/admin/leden.js';
import { voerBundelUit, PER_BUNDEL } from '../src/lib/bundel.js';

const GRENS = 1000;
const PLOEGEN = Array.from({ length: 36 }, (_, i) => `BVBL1125J16 ${String(i + 1).padStart(2)}`);
const PER_PLOEG = 20;
const env = { RESEND_API_KEY: 'x' };

/** Dezelfde databank, maar met de teller en de grens van D1. */
function metGrens(db) {
  const teller = { n: 0 };
  const tel = () => {
    teller.n += 1;
    if (teller.n > GRENS) throw new Error('Too many API requests by single Worker invocation');
  };
  const schil = (st) => ({
    echt: st,
    bind: (...a) => schil(st.bind(...a)),
    all: async () => { tel(); return st.all(); },
    first: async (k) => { tel(); return st.first(k); },
    run: async () => { tel(); return st.run(); },
  });
  return {
    teller,
    prepare: (sql) => schil(db.prepare(sql)),
    batch: async (lijst) => { tel(); return db.batch(lijst.map((s) => s.echt)); },
    _sqlite: db._sqlite,
  };
}

function club({ gevolgd = 33 } = {}) {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('club_guid', 'BVBL1125');`);
  const zet = db._sqlite.prepare(
    `INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd, officials) VALUES (?, '2026-27', ?, 'J16', ?, 1)`
  );
  PLOEGEN.forEach((g, i) => zet.run(g, `Ploeg ${i}`, i < gevolgd ? 1 : 0));
  return db;
}

const wedstrijd = (g, p, i, extra = {}) => ({
  guid: `BVBL26279120P${p}W${i}`, tTGUID: g, tTNaam: `Ploeg ${p}`, tUGUID: 'BVBL1053J16  1', tUNaam: 'Gasten',
  datumString: '12-09-2026', beginTijd: '10.30', accGUID: 'ACC1', accNaam: 'Zaal', gespeeld: 'N', uitslag: '',
  wedOff: null, pouleNaam: 'Reeks', ...extra,
});
const KALENDER = PLOEGEN.map((g, p) => Array.from({ length: PER_PLOEG }, (_, i) => wedstrijd(g, p, i)));

async function metBond(antwoord, werk) {
  const oude = globalThis.fetch;
  globalThis.fetch = async (url) => new Response(JSON.stringify(antwoord(decodeURIComponent(String(url)))));
  try { return await werk(); } finally { globalThis.fetch = oude; }
}
const bond = (kalender) => (url) =>
  url.includes('OrgMatches') ? kalender.flat() : kalender[PLOEGEN.indexOf(url.split('teamguid=')[1])];

const runs = (db) => db._sqlite.prepare('SELECT taak, status FROM taak_runs ORDER BY id').all().map((r) => `${r.taak}: ${r.status}`);

test('een volle club: beide ophalingen van het uur blijven ruim onder de grens, elke keer', async () => {
  const echt = club();
  await metBond(bond(KALENDER), async () => {
    for (const ronde of ['een lege databank', 'niets veranderd']) {
      const db = metGrens(echt);
      await voerGeplandeTakenUit(['wedstrijden', 'officials'], db, env);
      assert.ok(db.teller.n < GRENS / 3, `${ronde}: ${db.teller.n} opdrachten`);
    }
  });
  assert.deepEqual(runs(echt), ['wedstrijden-sync: ok', 'officials-sync: ok', 'wedstrijden-sync: ok', 'officials-sync: ok']);

  const n = (sql) => echt._sqlite.prepare(sql).get().n;
  assert.equal(n('SELECT count(*) AS n FROM wedstrijden'), 36 * PER_PLOEG);
  assert.equal(n('SELECT count(*) AS n FROM officials_wedstrijd'), 36 * PER_PLOEG, 'ook voor ploegen die niet gevolgd worden');
  assert.equal(
    n(`SELECT count(*) AS n FROM wedstrijden w JOIN teams t ON t.guid = w.team_guid
        WHERE t.gevolgd = 1 AND NOT EXISTS (SELECT 1 FROM wedstrijdtaken x WHERE x.wedstrijd_id = w.id)`),
    0, 'elke nieuwe wedstrijd heeft haar open taken'
  );
});

test('wat verandert, komt juist terecht: uitslag, verdwenen, gezien, en enkel bij die ploeg', async () => {
  const db = club();
  await metBond(bond(KALENDER), () => voerGeplandeTakenUit(['wedstrijden', 'officials'], db, env));
  db._sqlite.exec(`UPDATE wedstrijden SET laatst_gezien = '2020-01-01 00:00:00'`);
  const nieuw = KALENDER.map((l) => [...l]);
  nieuw[0] = [wedstrijd(PLOEGEN[0], 0, 0, { gespeeld: 'G', uitslag: ' 63- 92', wedOff: ['Jan Peeters'] }), ...KALENDER[0].slice(1, -1)];
  nieuw[35] = KALENDER[35].slice(1); // niet gevolgd: dat doet de tweede taak
  // Apart: de tweede taak raakt dezelfde rijen aan en zou de eerste verbergen.
  const gezien = (p) => db._sqlite.prepare(`SELECT laatst_gezien > '2021' AS ja FROM wedstrijden WHERE wedstrijd_guid = ?`).get(`BVBL26279120P${p}W1`).ja;
  await metBond(bond(nieuw), () => voerGeplandeTakenUit(['wedstrijden'], db, env));
  assert.deepEqual([gezien(0), gezien(35)], [1, 0]);
  await metBond(bond(nieuw), () => voerGeplandeTakenUit(['officials'], db, env));
  assert.equal(gezien(35), 1);

  const rij = (p, i) => ({ ...db._sqlite.prepare(
    `SELECT w.uitslag, w.bij_bond, w.laatst_gezien > '2021' AS gezien, o.off_aantal
       FROM wedstrijden w JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id WHERE w.wedstrijd_guid = ?`
  ).get(`BVBL26279120P${p}W${i}`) });
  assert.match(rij(0, 0).uitslag, /63.*92/);
  assert.equal(rij(0, 0).off_aantal, 1);
  assert.deepEqual(rij(0, 1), { uitslag: null, bij_bond: 1, gezien: 1, off_aantal: 0 });
  assert.deepEqual(rij(0, PER_PLOEG - 1), { uitslag: null, bij_bond: 0, gezien: 0, off_aantal: 0 });
  assert.deepEqual(rij(35, 0), { uitslag: null, bij_bond: 0, gezien: 0, off_aantal: 0 });
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM wedstrijden WHERE bij_bond = 0').get().n, 2);
});

test('een wedstrijd zonder uur telt niet telkens als nieuw, en komt erbij zodra het uur er is', async () => {
  const db = club({ gevolgd: 1 });
  const zonder = [[wedstrijd(PLOEGEN[0], 0, 0), wedstrijd(PLOEGEN[0], 0, 1, { beginTijd: '' })]];
  const detail = () => db._sqlite.prepare(`SELECT details FROM logboek WHERE wat = 'wedstrijden gesynchroniseerd' ORDER BY id DESC`).get().details;
  await metBond(bond(zonder), () => voerGeplandeTakenUit(['wedstrijden'], db, env));
  assert.match(detail(), /1 nieuw.*1 nog zonder datum of uur bij de bond/);
  await metBond(bond(zonder), () => voerGeplandeTakenUit(['wedstrijden'], db, env));
  assert.match(detail(), / 0 nieuw/);
  await metBond(bond(KALENDER.map((l) => l.slice(0, 2))), () => voerGeplandeTakenUit(['wedstrijden'], db, env));
  assert.match(detail(), / 1 nieuw/);
  assert.doesNotMatch(detail(), /zonder datum/);
});

test('de leden van een volle club halen de grens niet, ook de eerste keer', async () => {
  const db = metGrens(club());
  const leden = PLOEGEN.flatMap((g, p) => Array.from({ length: 15 }, (_, i) => ({
    relGuid: `R${p}-${i}`, lidNr: `${p}${i}`, vnaam: `Voor${p}`, naam: `Achter${i}`, gebdat: '',
    teams: [{ teamGuid: g, info: i ? 'Speler' : 'Coach' }, ...(i ? [] : [{ teamGuid: g, info: 'Speler' }])],
  })));
  const sync = () => ledenSync({
    db, env, persoon: { id: 'admin' }, seizoen: { code: '2026-27' }, request: new Request('https://x/?uitvoeren=1', { method: 'POST' }),
  });
  const uit = await (await metBond(() => leden, sync)).json();
  assert.equal(uit.totalen.nieuw, 33 * 15);
  assert.ok(db.teller.n < GRENS / 3, `${db.teller.n} opdrachten`);
  const n = (sql) => db._sqlite.prepare(sql).get().n;
  assert.equal(n('SELECT count(*) AS n FROM personen WHERE is_testpersoon = 0'), 33 * 15, 'wie speelt en coacht, is één persoon');
  assert.equal(n('SELECT count(*) AS n FROM team_spelers'), 33 * 15);
  assert.equal(n(`SELECT count(*) AS n FROM rollen WHERE rol = 'COACH'`), 33);
});

test('een lange lijst gaat in stukken, een lege doet niets', async () => {
  const stukken = [];
  const db = { batch: async (l) => stukken.push(l.length) };
  await voerBundelUit(db, []);
  await voerBundelUit(db, Array(PER_BUNDEL + 3).fill('x'));
  assert.deepEqual(stukken, [PER_BUNDEL, 3]);
});
