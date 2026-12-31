// Vanaf welke dag een ploeg traint (S36, 0.87.0).

import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { planStart } from '../src/lib/trainingsstart.js';
import { trainingsstartBewaren, trainingsstartTonen } from '../src/routes/admin/trainingsstart.js';
import { reeksAanmaken, reeksenTonen, reeksGenereren } from '../src/routes/admin/trainingsreeksen.js';
import { maakReeksensjabloonplan } from '../src/lib/reeksensjabloonplan.js';
import { startRij, startTekst } from '../public/js/schermen/trainingsstart.js';

// De klok staat stil: de planning voor een seizoen hangt aan dagen in augustus.
mock.timers.enable({ apis: ['Date'], now: new Date('2026-08-05T10:00:00Z') });

const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), 'utf8');
const seizoen = { code: '2026-27', naam: '2026-2027' };
const persoon = { id: 'baas' };

async function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas', 'An', 'Baas'), ('kim', 'Kim', 'Kind');
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('A', '2026-27', 'Ploeg A', 'U12 A', 1), ('B', '2026-27', 'Ploeg B', 'U14 A', 1), ('N', '2026-27', 'Niet gevolgd', 'X', 0);
    INSERT INTO team_spelers (team_guid, seizoen, persoon_id) VALUES ('A', '2026-27', 'kim');
    -- Dinsdag en donderdag beginnen samen, een extra zaterdag pas in januari.
    INSERT INTO trainingsreeksen (id, team_guid, seizoen, weekdag, begin, einde, locatie_tekst, van, tot) VALUES
      (1, 'A', '2026-27', 2, '18:00', '19:30', 'Hal', '2026-08-10', '2027-05-31'),
      (2, 'A', '2026-27', 4, '18:00', '19:30', 'Hal', '2026-08-10', '2027-05-31'),
      (3, 'A', '2026-27', 6, '10:00', '11:00', 'Hal', '2027-01-04', '2027-05-31');
  `);
  for (const id of [1, 2, 3]) await reeksGenereren({ db, persoon, seizoen, request: new Request(`https://x/x?reeks=${id}&uitvoeren=1`, { method: 'POST' }) });
  const alle = (sql, ...w) => db._sqlite.prepare(sql).all(...w).map((x) => ({ ...x }));
  const start = async (starts, uitvoeren = true) => {
    const res = await trainingsstartBewaren({ db, persoon, seizoen, request: new Request('https://x/x', { method: 'POST', body: JSON.stringify({ starts, uitvoeren }) }) });
    return { status: res.status, body: await res.json() };
  };
  const dagen = (voor = '2026-09-01') => alle(`SELECT datum, status FROM trainingen WHERE team_guid = 'A' AND datum < ? ORDER BY datum`, voor).map((t) => (t.status === 'gepland' ? t.datum : `${t.datum} ${t.status}`));
  return { db, alle, start, dagen, vans: () => alle('SELECT van FROM trainingsreeksen ORDER BY id').map((x) => x.van) };
}

test('later beginnen: de vroege trainingen verdwijnen, een droogloop wijzigt niets', async () => {
  const k = await zetKlaar();
  assert.deepEqual(k.dagen(), ['2026-08-11', '2026-08-13', '2026-08-18', '2026-08-20', '2026-08-25', '2026-08-27']);
  const proef = await k.start([{ team: 'A', datum: '2026-08-19' }], false);
  assert.deepEqual(proef.body.ploegen, [{ team: 'A', naam: 'U12 A', datum: '2026-08-19', was: '2026-08-10', reeksen: 2, later: 1, vervallen: 3, afgelast: 0, erbij: 0, behouden: 0 }]);
  assert.equal(k.dagen().length, 6);
  assert.deepEqual(k.vans(), ['2026-08-10', '2026-08-10', '2027-01-04']);

  await k.start([{ team: 'A', datum: '2026-08-19' }]);
  assert.deepEqual(k.dagen(), ['2026-08-20', '2026-08-25', '2026-08-27']);
  assert.deepEqual(k.vans(), ['2026-08-19', '2026-08-19', '2027-01-04'], 'wat bewust later begint, blijft staan');
  assert.match(k.alle(`SELECT details FROM logboek WHERE wat = 'begin van de trainingen gewijzigd'`)[0].details, /^U12 A: 2026-08-10 → 2026-08-19$/);
});

test('eerder beginnen: de ontbrekende trainingen komen erbij, met de vakanties, en nooit in het verleden', async () => {
  const k = await zetKlaar();
  await k.start([{ team: 'A', datum: '2026-08-24' }]);
  assert.deepEqual(k.dagen(), ['2026-08-25', '2026-08-27']);
  k.db._sqlite.exec(`INSERT INTO periodes (seizoen, naam, van, tot, soort, doelgroep, bron) VALUES ('2026-27', 'Kamp', '2026-08-13', '2026-08-14', 'vakantie', 'iedereen', 'club')`);
  const r = await k.start([{ team: 'A', datum: '2026-08-01' }]);
  assert.equal(r.body.ploegen[0].erbij, 4);
  assert.deepEqual(k.dagen(), ['2026-08-06', '2026-08-11', '2026-08-18', '2026-08-20', '2026-08-25', '2026-08-27'], 'niet op 4 augustus: dat is voorbij');
  assert.deepEqual(k.vans(), ['2026-08-01', '2026-08-01', '2027-01-04']);
});

test('een reeks die nog niet uitgeschreven was, wordt dat hier ook niet', async () => {
  const k = await zetKlaar();
  k.db._sqlite.exec('DELETE FROM trainingen');
  assert.equal((await k.start([{ team: 'A', datum: '2026-08-06' }])).body.ploegen[0].erbij, 0);
  assert.deepEqual(k.dagen(), []);
});

test('wie al antwoordde, ziet de training als afgelast; een eigen wijziging blijft', async () => {
  const k = await zetKlaar();
  const id = (d) => k.alle('SELECT id FROM trainingen WHERE datum = ?', d)[0].id;
  const antwoord = (d, extra) => k.db._sqlite.exec(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, ${extra[0]}) VALUES ('training', ${id(d)}, 'A', '2026-27', 'kim', 'SPELER', ${extra[1]})`);
  antwoord('2026-08-11', ['opgave_status', `'aanwezig'`]);
  // Een langere afwezigheid vulde dit in: niemand antwoordde op deze training zelf.
  k.db._sqlite.exec(`INSERT INTO afwezigheden (id, persoon_id, van, tot, reden, door) VALUES (9, 'kim', '2026-08-13', '2026-08-13', 'ander', 'kim')`);
  antwoord('2026-08-13', ['opgave_status, afwezigheid_id', `'afwezig', 9`]);
  k.db._sqlite.exec(`UPDATE trainingen SET handmatig_gewijzigd = 1, begin = '17:00' WHERE datum = '2026-08-18'`);
  const r = await k.start([{ team: 'A', datum: '2026-08-24' }]);
  const { vervallen, afgelast, behouden } = r.body.ploegen[0];
  assert.deepEqual([vervallen, afgelast, behouden], [2, 1, 1]);
  assert.deepEqual(k.dagen(), ['2026-08-11 afgelast', '2026-08-18', '2026-08-25', '2026-08-27']);
  assert.match(k.alle(`SELECT opmerking FROM trainingen WHERE datum = '2026-08-11'`)[0].opmerking, /beginnen op/);
  assert.equal(k.alle('SELECT count(*) AS n FROM aanwezigheden')[0].n, 1, 'geen antwoorden zonder training');

  // Toch weer eerder: dan gaat ze gewoon door, met haar antwoord.
  await k.start([{ team: 'A', datum: '2026-08-10' }]);
  assert.deepEqual(k.alle(`SELECT status, opmerking FROM trainingen WHERE datum = '2026-08-11'`), [{ status: 'gepland', opmerking: null }]);
  assert.equal(k.alle(`SELECT begin FROM trainingen WHERE datum = '2026-08-18'`)[0].begin, '17:00');
});

test('in bulk: elke ploeg haar eigen dag, en één ploeg die niet kan, houdt de rest niet tegen', async () => {
  const k = await zetKlaar();
  k.db._sqlite.exec(`INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, locatie_tekst, van, tot) VALUES ('B', '2026-27', 1, '18:00', '19:00', 'Hal', '2026-08-03', '2026-08-12')`);
  const r = await k.start([{ team: 'A', datum: '2026-08-17' }, { team: 'B', datum: '2026-09-01' }]);
  assert.equal(r.status, 200);
  assert.match(r.body.ploegen[1].fout, /stopt al op 2026-08-12/);
  assert.deepEqual(k.alle('SELECT guid, trainingen_vanaf AS v FROM teams ORDER BY guid'), [{ guid: 'A', v: '2026-08-17' }, { guid: 'B', v: null }, { guid: 'N', v: null }]);
  const t = await (await trainingsstartTonen({ db: k.db, seizoen })).json();
  assert.deepEqual(t.ploegen, [{ guid: 'A', naam: 'U12 A', datum: '2026-08-17', reeksen: 3 }, { guid: 'B', naam: 'U14 A', datum: '2026-08-03', reeksen: 1 }]);
});

test('wat niet klopt, wordt geweigerd voor er iets gebeurt', async () => {
  const k = await zetKlaar();
  for (const [starts, status] of [
    [[], 400], [null, 400], [[{ team: 'N', datum: '2026-08-20' }], 404], [[{ team: 'A', datum: '2026-07-31' }], 400], [[{ team: 'A', datum: '2027-07-01' }], 400],
    [[{ team: 'A', datum: 'morgen' }], 400], [[{ team: 'A', datum: '2026-08-20' }, { team: 'A', datum: '2026-08-21' }], 400], [[{ team: 'A', datum: '2026-08-20' }, null], 404],
  ]) assert.equal((await k.start(starts)).status, status, JSON.stringify(starts));
  assert.equal(k.dagen().length, 6);
  for (const r of ROUTES.filter((x) => x.pad === '/api/admin/trainingen/start')) assert.equal(r.recht, 'trainingen.plannen');
});

test('een nieuwe reeks begint niet voor de ploeg', async () => {
  const k = await zetKlaar();
  await k.start([{ team: 'B', datum: '2026-08-20' }]);
  const maak = (van) => reeksAanmaken({ db: k.db, persoon, seizoen, request: new Request('https://x/x', { method: 'POST', body: JSON.stringify({ team_guid: 'B', weekdag: 1, begin: '18:00', einde: '19:00', locatie_tekst: 'Hal', van, tot: '2027-05-31' }) }) });
  assert.equal((await maak('2026-08-10')).status, 400);
  assert.equal((await maak('2026-08-20')).status, 200);
  const b = await (await reeksenTonen({ db: k.db, seizoen, request: new Request('https://x/x?team=B') })).json();
  assert.equal(b.begin, '2026-08-20');
  const rij = (van) => ({ team_naam: 'U14 A', zaal: 'Hal', weekdag: '3', begin: '18:00', einde: '19:00', seizoen: '2026-27', van, tot: '' });
  const plan = (van, vanaf) => maakReeksensjabloonplan([rij(van)], [{ guid: 'B', naam: 'Ploeg B', naam_kort: 'U14 A', seizoen: '2026-27', trainingen_vanaf: vanaf }], [{ id: 'h', naam: 'Hal' }], [], { van: '2026-08-01', tot: '2027-06-30' }).nieuweReeksen[0].van;
  assert.deepEqual([plan('', '2026-08-20'), plan('2026-08-05', '2026-08-20'), plan('2026-09-01', '2026-08-20'), plan('', null)], ['2026-08-20', '2026-08-20', '2026-09-01', '2026-08-01']);
});

test('een ploeg zonder reeksen onthoudt gewoon haar dag', () => {
  assert.deepEqual(planStart({ datum: '2026-08-20', vanaf: null, reeksen: [], trainingen: [] }), { oud: null, schuift: [], vervroegd: [], wissen: [], afgelasten: [], behouden: [] });
});

test('het scherm zegt per ploeg wat er gebeurt', () => {
  const basis = { naam: 'U12 A', datum: '2026-08-19', vervallen: 0, afgelast: 0, erbij: 0, behouden: 0, later: 0 };
  assert.match(startTekst([basis]), /^U12 A: vanaf wo 19 augustus\.$/);
  assert.match(startTekst([{ ...basis, vervallen: 1, afgelast: 2, later: 1 }]), /1 training weg; 2 trainingen afgelast, want er is al op geantwoord; 1 vaste training begint bewust later en blijft zo/);
  assert.match(startTekst([{ naam: 'B', fout: 'x' }]), /B: lukt niet, x\./);
  assert.doesNotMatch(startRij({ guid: 'A', naam: '<i>', datum: null, reeksen: 0 }, { van: 'a', tot: 'b' }), /<i>/);
});

test('migratie-0.87.0.sql geeft het schema van nu, en een tweede keer faalt', () => {
  const maak = (sql) => { const db = new DatabaseSync(':memory:'); db.exec(sql); return db; };
  const vorm = (db) => db.prepare(`PRAGMA table_info(teams)`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value}`);
  // Wat na 0.87.0 kwam, hoort niet bij deze stap.
  const nieuw = lees('schema.sql').replace(/^\s*(trainingen_per_week|training_minuten) [^\n]*\n/gm, '');
  const db = maak(nieuw.replace(/^\s*trainingen_vanaf [^\n]*\n/m, ''));
  assert.notDeepEqual(vorm(db), vorm(maak(nieuw)));
  db.exec(lees('migratie-0.87.0.sql'));
  assert.deepEqual(vorm(db), vorm(maak(nieuw)));
  assert.throws(() => db.exec(lees('migratie-0.87.0.sql')), /duplicate column/);
});
