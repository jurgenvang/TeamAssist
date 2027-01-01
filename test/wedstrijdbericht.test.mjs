// De bond verplaatst een wedstrijd: wie bericht krijgt, en wat er met de
// antwoorden gebeurt (0.79.0). Tegen de echte route, met een nagemaakte bond.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { wedstrijdenSync } from '../src/routes/admin/wedstrijden.js';
import { maakWedstrijdplan } from '../src/lib/wedstrijdsync.js';
import { moetNogKomen, vraagtAandacht } from '../src/lib/wedstrijdbericht.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';

const dag = (n) => plusDagen(brusselDatum(), n);
const seizoen = { code: 'S', naam: 'S' };
const w = (guid, team, n, uur = '10.30', extra = {}) => ({
  guid, tTGUID: team, tTNaam: team, tUGUID: 'X', tUNaam: 'Lier', datumString: dag(n).split('-').reverse().join('-'),
  beginTijd: uur, accGUID: 'A', accNaam: 'Ter Bank', gespeeld: 'N', wedOff: [], ...extra,
});

/** `bond`: per ploeg wat ze teruggeeft; te wijzigen tussen twee rondes. */
async function zetKlaar(bond, modus = 'normaal') {
  const db = maakDb();
  const sql = (q) => db._sqlite.exec(q);
  // Een stille periode die nooit valt: anders faalt dit bestand van 28 december
  // tot 3 januari en in de zomer. Een lege lijst betekent 'de standaard'.
  sql(`
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('stille_periodes', '[{"van_dag":"99-01","tot_dag":"99-02"}]');
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd, selectie_aan) VALUES
      ('T1', 'S', 'Bears G14 A', 'U14 A', 'G14', 1, 1), ('T2', 'S', 'Bears J16 A', 'U16 A', 'J16', 1, 0);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('ada', 'Ada', 'A', 'ada@x.be', '1990-01-01'), ('kim', 'Kim', 'K', NULL, '${dag(-4000)}'), ('mama', 'Mia', 'M', 'mama@x.be', '1980-01-01'),
      ('coach', 'Carl', 'C', 'coach@x.be', '1980-01-01'), ('klok', 'Kobe', 'K', 'klok@x.be', '1980-01-01'), ('ref', 'Rik', 'R', 'ref@x.be', '1980-01-01'),
      ('ander', 'Bo', 'B', 'ander@x.be', '1990-01-01'), ('weg', 'W', 'W', 'weg@x.be', '1990-01-01');
    UPDATE personen SET actief = 0 WHERE id = 'weg';
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kim');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('ada', 'T1', 'S'), ('kim', 'T1', 'S'), ('weg', 'T1', 'S'), ('ander', 'T2', 'S');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S'), ('coach', 'COACH', 'T2', 'S');
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('bericht_modus', '${modus}'), ('bericht_omleidadres', 'test@x.be');
  `);
  const ronde = async () => {
    const mails = [];
    let oproepen = 0;
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, opties) => {
      if (String(url).includes('resend.com')) {
        oproepen += 1;
        mails.push(...[JSON.parse(opties.body)].flat().map((m) => ({ ...m, to: [m.to].flat()[0] })));
        return new Response('{"id":"x","data":[]}');
      }
      return new Response(JSON.stringify(bond[decodeURIComponent(String(url)).includes('T2') ? 'T2' : 'T1'] ?? []));
    };
    try {
      const r = await (await wedstrijdenSync({ db, persoon: { id: null }, seizoen, env: { RESEND_API_KEY: 'x' }, request: new Request('https://x/?uitvoeren=1', { method: 'POST' }) })).json();
      return { r, mails, oproepen, aan: mails.map((m) => m.to).sort(), van: (a) => mails.find((m) => m.to === a) };
    } finally {
      globalThis.fetch = oud;
    }
  };
  const rij = (q) => ({ ...db._sqlite.prepare(q).get() });
  await ronde();
  const id = rij(`SELECT id FROM wedstrijden WHERE wedstrijd_guid = 'W1'`).id;
  sql(`
    UPDATE wedstrijden SET selectie_gepubliceerd = 1 WHERE id = ${id};
    INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (${id}, 'ada');
    UPDATE wedstrijdtaken SET persoon_id = 'klok' WHERE wedstrijd_id = ${id} AND taak = 'klok';
    INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id) VALUES (${id}, 'ref');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_door) VALUES
      ('wedstrijd', ${id}, 'T1', 'S', 'ada', 'SPELER', 'aanwezig', 'ada'), ('training', ${id}, 'T1', 'S', 'ada', 'SPELER', 'aanwezig', 'ada')`);
  const antwoord = (soort = 'wedstrijd') => rij(`SELECT opgave_status AS s FROM aanwezigheden WHERE soort = '${soort}' AND persoon_id = 'ada'`).s;
  return { db, sql, ronde, rij, id, antwoord };
}

test('een andere dag: spelers, ouders, begeleiding en wie een taak heeft; het antwoord vervalt', async () => {
  const bond = { T1: [w('W1', 'T1', 5)] };
  const { ronde, rij, antwoord } = await zetKlaar(bond);
  bond.T1 = [w('W1', 'T1', 8, '14.00')];
  const { aan, van, oproepen } = await ronde();
  assert.deepEqual(aan, ['ada@x.be', 'coach@x.be', 'klok@x.be', 'mama@x.be'], 'de official krijgt het van YOAssist');
  assert.equal(oproepen, 1, 'één oproep voor iedereen');
  assert.match(van('ada@x.be').subject, /^Wedstrijd verplaatst: U14 A, nu .* om 14:00$/);
  assert.match(van('ada@x.be').text, /U14 A tegen Lier\nNieuw: .*14:00, Ter Bank\nWas: .*10:30, Ter Bank\nTer plaatse om 13:15\.\nEen eerder antwoord telt niet meer\. Zeg opnieuw of je komt: https:/);
  assert.match(van('mama@x.be').subject, /^Voor Kim: /);
  assert.match(van('coach@x.be').text, /selectie is niet meer gepubliceerd/);
  assert.doesNotMatch(van('coach@x.be').text, /eerder antwoord|taak/);
  assert.match(van('coach@x.be').text, /Ter plaatse om 13:15/);
  assert.match(van('klok@x.be').text, /Je hebt een taak/);
  assert.doesNotMatch(van('klok@x.be').text, /Ter plaatse/);
  assert.equal(antwoord(), null);
  assert.equal(antwoord('training'), 'aanwezig', 'de training met hetzelfde nummer blijft');
  assert.deepEqual(rij(`SELECT selectie_gepubliceerd AS p, datum, begin FROM wedstrijden WHERE wedstrijd_guid = 'W1'`), { p: 0, datum: dag(8), begin: '14:00' });
  assert.equal(rij('SELECT count(*) AS n FROM wedstrijdselecties').n, 1, 'de namen blijven staan als klad');
  assert.equal((await ronde()).aan.length, 0, 'de volgende ronde meldt niets meer');
});

test('enkel een ander uur of een andere zaal: het antwoord en de selectie blijven', async () => {
  const bond = { T1: [w('W1', 'T1', 5)] };
  const { ronde, rij, antwoord } = await zetKlaar(bond);
  bond.T1 = [w('W1', 'T1', 5, '11.00')];
  let r = await ronde();
  assert.match(r.van('ada@x.be').subject, /^Ander uur: /);
  assert.match(r.van('ada@x.be').text, /Je antwoord blijft staan/);
  assert.doesNotMatch(r.van('coach@x.be').text, /selectie/);
  bond.T1 = [w('W1', 'T1', 5, '11.00', { accNaam: 'De Komeet' })];
  r = await ronde();
  assert.match(r.van('ada@x.be').subject, /^Andere zaal: /);
  assert.equal(antwoord(), 'aanwezig');
  assert.equal(rij(`SELECT selectie_gepubliceerd AS p FROM wedstrijden WHERE wedstrijd_guid = 'W1'`).p, 1);
});

test('meer wedstrijden tegelijk: één bericht per persoon, met enkel de zijne', async () => {
  const bond = { T1: [w('W1', 'T1', 5)], T2: [w('W2', 'T2', 6)] };
  const { ronde } = await zetKlaar(bond);
  bond.T1 = [w('W1', 'T1', 7)];
  bond.T2 = [w('W2', 'T2', 8)];
  const { aan, van, oproepen } = await ronde();
  assert.equal(oproepen, 1);
  assert.equal(aan.length, new Set(aan).size);
  assert.equal(van('coach@x.be').subject, '2 wedstrijden gewijzigd');
  assert.match(van('coach@x.be').text, /U14 A tegen Lier[\s\S]*U16 A tegen Lier/);
  assert.doesNotMatch(van('ander@x.be').text, /U14/);
});

test('een official hoort het van TeamAssist pas na de overstap', async () => {
  const bond = { T1: [w('W1', 'T1', 5)] };
  const { ronde, sql } = await zetKlaar(bond);
  sql(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('officials_automatisch', '1')`);
  bond.T1 = [w('W1', 'T1', 6)];
  assert.match((await ronde()).van('ref@x.be').text, /aangeduid als official/);
});

test('een rechtzetting van een gespeelde wedstrijd: geen bericht, het antwoord blijft', async () => {
  const bond = { T1: [w('W1', 'T1', -3)] };
  const { ronde, rij, antwoord } = await zetKlaar(bond);
  bond.T1 = [w('W1', 'T1', -4)];
  assert.deepEqual((await ronde()).aan, []);
  assert.equal(antwoord(), 'aanwezig');
  assert.equal(rij(`SELECT afgehandeld AS a FROM logboek WHERE wat LIKE 'wedstrijd gewijzigd%'`).a, 1, 'niets te doen voor een beheerder');
  const nu = new Date(`${dag(0)}T12:00:00Z`);
  const [gisteren, morgen] = [{ datum: dag(-1), begin: '10:00' }, { datum: dag(1), begin: '10:00' }];
  assert.equal(moetNogKomen(gisteren, nu), false);
  assert.equal(vraagtAandacht({ ...gisteren, was: morgen }, nu), true, 'vervroegd: wie morgen wou komen, moet het weten');
});

test('lukt het versturen niet, dan staat de wijziging er toch', async () => {
  const bond = { T1: [w('W1', 'T1', 5)] };
  const { ronde, rij } = await zetKlaar(bond, 'uit');
  bond.T1 = [w('W1', 'T1', 6)];
  assert.deepEqual((await ronde()).aan, []);
  assert.equal(rij(`SELECT datum FROM wedstrijden WHERE wedstrijd_guid = 'W1'`).datum, dag(6));
});

test('maanden vooruit in een stille periode: geen bericht, maar het antwoord vervalt wel', async () => {
  const bond = { T1: [w('W1', 'T1', 60)] };
  const { ronde, sql, rij, antwoord } = await zetKlaar(bond);
  sql(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('stille_periodes', '[{"van_dag":"01-01","tot_dag":"12-31"}]')`);
  bond.T1 = [w('W1', 'T1', 70)];
  assert.deepEqual((await ronde()).aan, []);
  assert.equal(rij(`SELECT datum FROM wedstrijden WHERE wedstrijd_guid = 'W1'`).datum, dag(70));
  assert.equal(antwoord(), null);
});

test('een stille periode zwijgt niet over een wedstrijd van de volgende twee weken', () => {
  const altijdStil = [{ van_dag: '01-01', tot_dag: '12-31' }];
  const plan = (was, wordt, vandaag) => maakWedstrijdplan(
    [{ wedstrijd_guid: 'W', datum_ruw: wordt.split('-').reverse().join('-'), begin_ruw: '10.30', thuis: true, tegenstander: 'Lier', locatie_tekst: 'A', gespeeld: false }],
    [{ wedstrijd_guid: 'W', datum: was, begin: '10:30', thuis: 1, tegenstander: 'Lier', locatie_tekst: 'A', wijzigingshash: 'oud' }], altijdStil, vandaag,
  ).gewijzigd[0].meldbaar;
  assert.equal(plan(dag(5), dag(60), dag(0)), true, 'je speelt niet volgende zaterdag');
  assert.equal(plan(dag(60), dag(14), dag(0)), true);
  assert.equal(plan(dag(60), dag(70), dag(0)), false);
  assert.equal(plan(dag(-20), dag(60), dag(0)), false);
});
