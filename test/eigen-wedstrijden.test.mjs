// Eigen wedstrijden (0.52.0): oefenwedstrijden en toernooien.
//
// Het zwaartepunt: de synchronisatie met de bond laat ze met rust, en wie erbij
// betrokken is hoort van een wijziging. Geen vaste datums: alles ligt rond
// vandaag, en het seizoen volgt daaruit.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { leesDatum, leesUur, maakPlan, beoordeel, ploegZoeker, EIGEN_GUID } from '../src/lib/eigenwedstrijd.js';
import {
  eigenTonen, eigenToevoegen, eigenWijzigen, eigenVerwijderen, eigenSjabloon, eigenInlezen,
} from '../src/routes/admin/eigen-wedstrijden.js';
import { wedstrijdenSync, wedstrijdenTonen } from '../src/routes/admin/wedstrijden.js';
import { officialsSync } from '../src/officials/sync-route.js';
import { clubOverzicht } from '../src/officials/overzicht.js';
import { agenda } from '../src/routes/agenda.js';
import { wedstrijdbladUrl } from '../src/officials/routes.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { csvLezen } from '../src/lib/csv.js';
import { wedstrijdblad } from '../public/js/kaart.js';

const plus = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
// Het seizoen rond vandaag, zo gekozen dat alle datums van deze test erin vallen.
const midden = new Date(Date.now() - 181 * 86400000).getUTCFullYear();
const S = `${midden}-${String(midden + 1).slice(2)}`;
const G12 = 'BVBL1125G12  1';
const J16 = 'BVBL1125J16  1';
const G10 = 'BVBL1125G10  1';
// Binnen het seizoen, maar aan de juiste kant van vandaag.
const eind = `${midden + 1}-06-30`;
const start = `${midden}-07-01`;
const later = (n) => (plus(n) <= eind ? plus(n) : eind);
const vroeger = (n) => (plus(-n) >= start ? plus(-n) : start);

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', '${S}', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd, officials) VALUES
      ('${G12}', '${S}', 'Leuven Bears G12 A', 'U12 A', 'G12', 1, 1),
      ('${J16}', '${S}', 'Leuven Bears J16 A', 'U16 A', 'J16', 1, 1),
      ('${G10}', '${S}', 'Leuven Bears G10 A', 'U10 A', 'G10', 0, 1),
      ('G8', '${S}', 'Leuven Bears G08 A', 'U8 A', 'G08', 1, 1),
      ('NIET', '${S}', 'Leuven Bears HSE', 'HSE', 'HSE', 0, 0);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be'), ('coach', 'Carl', 'Coach', 'coach@x.be'), ('klok', 'Kim', 'Klok', 'klok@x.be'),
      ('ref', 'Rik', 'Ref', 'ref@x.be'), ('volger', 'Vera', 'Volger', 'volger@x.be'), ('speler', 'Sam', 'Speler', 'speler@x.be');
    INSERT INTO personen (id, voornaam, achternaam, email, is_testpersoon) VALUES ('testpersoon', 'Test', 'Persoon', 'proef@x.be', 1);
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'YOADM'), ('ref', 'YO');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', '${G12}', '${S}'), ('testpersoon', 'COACH', '${G12}', '${S}');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('speler', '${G12}', '${S}');
    INSERT INTO mijnclub_ploegen (persoon_id, team_guid, op_de_hoogte) VALUES ('volger', '${G12}', 1);
    INSERT INTO zalen (id, naam, vbl_acc_guid) VALUES ('tb', 'Ter Bank', 'A1');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  return db;
}

async function doe(db, route, body, { pad = '/x', wie = 'baas' } = {}) {
  const mails = [];
  const oud = globalThis.fetch;
  globalThis.fetch = async (url, opties) => {
    mails.push(...[JSON.parse(opties.body)].flat());
    return new Response(JSON.stringify({ id: 'm' }), { status: 200 });
  };
  try {
    const request = new Request(`https://x${pad}`, body === undefined ? {} : { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
    const r = await route({
      db, request, env: { RESEND_API_KEY: 'k', MAIL_AFZENDER: 'a@x.be' }, seizoen: { code: S, naam: S },
      persoon: db._sqlite.prepare('SELECT * FROM personen WHERE id = ?').get(wie), rechten: await rechtenVoor(db, wie, S),
    });
    const tekst = await r.text();
    let uit = tekst;
    try { uit = JSON.parse(tekst); } catch { /* een CSV */ }
    return { status: r.status, body: uit, mails: mails.flat(), aan: mails.flat().flatMap((m) => m.to).sort() };
  } finally {
    globalThis.fetch = oud;
  }
}

const rij = (db, sql, ...p) => ({ ...db._sqlite.prepare(sql).get(...p) });
const alle = (db, sql, ...p) => db._sqlite.prepare(sql).all(...p).map((x) => ({ ...x }));
const OEFEN = { ploeg: G12, datum: later(10), uur: '14:00', thuis: 'thuis', tegenstander: 'Haacht', zaal: 'ter bank' };

test('datum en uur: ook zoals Excel ze schrijft, en geen datum die niet bestaat', () => {
  assert.equal(leesDatum('2026-09-05'), '2026-09-05');
  assert.equal(leesDatum('5/9/2026'), '2026-09-05');
  assert.equal(leesDatum('05-09-2026'), '2026-09-05');
  for (const x of ['31/02/2026', '2026-13-01', 'zaterdag', '', null]) assert.equal(leesDatum(x), null, String(x));
  assert.deepEqual(['9:30', '09.30', '9u30', '09:30:00'].map(leesUur), ['09:30', '09:30', '09:30', '09:30']);
  for (const x of ['24:00', '12:60', '9', '']) assert.equal(leesUur(x), null, x);
});

test('wat niet kan: elk met zijn eigen reden', () => {
  const zoek = ploegZoeker([{ guid: 'T', naam: 'Leuven Bears G12 A', naam_kort: 'U12 A', gevolgd: 1 }, { guid: 'O', naam: 'Leuven G10', naam_kort: 'U10 A', gevolgd: 0 }]);
  const goed = { ploeg: 'u12a', datum: '2026-09-05', uur: '14:00', thuis: 'UIT', tegenstander: ' Haacht ', zaal: '' };
  assert.deepEqual(beoordeel(goed, zoek, '2026-27').wedstrijd, {
    team_guid: 'T', ploeg: 'U12 A', thuis: false, datum: '2026-09-05', begin: '14:00', tegenstander: 'Haacht', locatie_tekst: null,
  });
  for (const [anders, reden] of [
    [{ ploeg: 'U99' }, /U99.*niet gekend/], [{ datum: 'x' }, /datum/], [{ uur: 'x' }, /uur/], [{ thuis: '' }, /thuis/],
    [{ tegenstander: ' ' }, /tegenstander/], [{ datum: '2025-09-05' }, /seizoen/], [{ datum: '2027-07-01' }, /seizoen/],
    [{ ploeg: 'U10 A' }, /niet gevolgd/],
  ]) assert.match(beoordeel({ ...goed, ...anders }, zoek, '2026-27').fout ?? '', reden, JSON.stringify(anders));
  assert.ok(beoordeel({ ...goed, ploeg: 'U10 A', thuis: 'thuis' }, zoek, '2026-27').wedstrijd, 'thuis kan wel');
});

test('toevoegen: een gewone wedstrijd, met taken en een plaats in de aanduidingslijst', async () => {
  const db = zetKlaar();
  assert.equal((await doe(db, eigenToevoegen, OEFEN)).status, 200);
  const w = rij(db, 'SELECT * FROM wedstrijden');
  assert.deepEqual([w.bron, w.thuis, w.bij_bond, w.datum, w.begin, w.tegenstander, w.vbl_acc_guid], ['handmatig', 1, 1, OEFEN.datum, '14:00', 'Haacht', 'A1']);
  assert.ok(w.wedstrijd_guid.startsWith(EIGEN_GUID));
  assert.deepEqual(alle(db, 'SELECT taak FROM wedstrijdtaken ORDER BY taak').map((t) => t.taak), ['klok', 'ploegafgevaardigde']);
  assert.deepEqual(rij(db, 'SELECT cat_code, scope, scope_reden, off_aantal FROM officials_wedstrijd'), { cat_code: 'G12', scope: 1, scope_reden: 'auto', off_aantal: 0 });

  // Vanaf U14 ook meteen: de bond duidt hier niemand aan.
  await doe(db, eigenToevoegen, { ...OEFEN, ploeg: J16 });
  assert.equal(rij(db, `SELECT scope FROM officials_wedstrijd WHERE cat_code = 'J16'`).scope, 1);
  // Een categorie waar nooit een official komt, niet.
  await doe(db, eigenToevoegen, { ...OEFEN, ploeg: 'G8' });
  assert.deepEqual(rij(db, `SELECT scope, scope_reden FROM officials_wedstrijd WHERE cat_code = 'G08'`), { scope: 0, scope_reden: null });
});

test('uit: geen officials; een ploeg die TeamAssist niet beheert: geen taken', async () => {
  const db = zetKlaar();
  await doe(db, eigenToevoegen, { ...OEFEN, thuis: 'uit' });
  assert.deepEqual(alle(db, 'SELECT * FROM officials_wedstrijd'), []);
  assert.deepEqual(alle(db, 'SELECT taak FROM wedstrijdtaken ORDER BY taak').map((t) => t.taak), ['ploegafgevaardigde', 'tablet']);
  await doe(db, eigenToevoegen, { ...OEFEN, ploeg: G10 });
  assert.equal(rij(db, 'SELECT count(*) AS n FROM wedstrijdtaken').n, 2, 'geen taken erbij');
  assert.equal(rij(db, 'SELECT count(*) AS n FROM officials_wedstrijd').n, 1);
  assert.match((await doe(db, eigenToevoegen, { ...OEFEN, ploeg: 'NIET' })).body.fout, /niet gekend/);
});

test('een ploeg speelt geen twee wedstrijden tegelijk', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, bij_bond) VALUES
    ('W1', '${G12}', '${S}', '${OEFEN.datum}', '14:00', 1, 'Diest', 1), ('W2', '${G12}', '${S}', '${OEFEN.datum}', '16:00', 1, 'Weg', 0)`);
  const r = await doe(db, eigenToevoegen, OEFEN);
  assert.equal(r.status, 409);
  assert.match(r.body.fout, /de bond/);
  assert.equal((await doe(db, eigenToevoegen, { ...OEFEN, uur: '16:00' })).status, 200, 'wat bij de bond verdween, staat niet in de weg');
  assert.match((await doe(db, eigenToevoegen, { ...OEFEN, uur: '16:00', tegenstander: 'Iemand anders' })).body.fout, /al een eigen wedstrijd/);
  assert.equal((await doe(db, eigenToevoegen, { ...OEFEN, ploeg: J16 })).status, 200, 'een andere ploeg wel');
});

test('de ophaling bij de bond laat ze met rust, en ze tellen niet mee voor de rem', async () => {
  const db = zetKlaar();
  await doe(db, eigenToevoegen, OEFEN);
  await doe(db, eigenToevoegen, { ...OEFEN, uur: '16:00' });
  await doe(db, eigenToevoegen, { ...OEFEN, ploeg: G10 });
  const vbl = (guid) => ({
    guid, tTGUID: G12, tTNaam: 'x', tUGUID: 'BVBL1053G12  1', tUNaam: 'Gast', datumString: OEFEN.datum.split('-').reverse().join('-'),
    beginTijd: '10.30', accGUID: 'A1', accNaam: 'Ter Bank', gespeeld: 'N', wedOff: null,
  });
  const sync = async (route) => {
    const oud = globalThis.fetch;
    globalThis.fetch = async (url) => new Response(JSON.stringify(String(url).includes('G12') || route === officialsSync ? [vbl(`BVBL${S.slice(2).replace('-', '')}9170G12AB`)] : []), { status: 200 });
    try {
      const r = await route({ db, env: {}, persoon: { id: 'baas' }, seizoen: { code: S }, request: new Request('https://x/y?uitvoeren=1', { method: 'POST' }) });
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = oud; }
  };
  const uit = await sync(wedstrijdenSync);
  assert.equal(uit.status, 200);
  assert.equal(uit.body.totalen.verdwenen, 0);
  assert.ok(uit.body.ploegen.every((p) => !p.genegeerd_verdwenen?.length && p.status !== 'deels'), JSON.stringify(uit.body.ploegen.map((p) => p.melding)));
  const o = await sync(officialsSync);
  assert.equal(o.status, 200);
  assert.deepEqual(alle(db, `SELECT DISTINCT bij_bond FROM wedstrijden WHERE bron = 'handmatig'`), [{ bij_bond: 1 }]);
  assert.equal(rij(db, `SELECT count(*) AS n FROM wedstrijden WHERE bron = 'handmatig'`).n, 3);
  assert.doesNotMatch(JSON.stringify(o.body), /nul wedstrijden/);
});

test('de officials-ophaling zegt niet "mislukt" als er enkel eigen wedstrijden zijn', async () => {
  const db = zetKlaar();
  await doe(db, eigenToevoegen, OEFEN);
  const oud = globalThis.fetch;
  globalThis.fetch = async () => new Response('[]', { status: 200 });
  try {
    const r = await officialsSync({ db, env: {}, persoon: { id: 'baas' }, seizoen: { code: S }, request: new Request('https://x/y', { method: 'POST' }) });
    assert.doesNotMatch(await r.text(), /nul wedstrijden/);
  } finally { globalThis.fetch = oud; }
});

test('ze staat overal waar een wedstrijd staat, zonder link naar een wedstrijdblad', async () => {
  const db = zetKlaar();
  await doe(db, eigenToevoegen, { ...OEFEN, datum: later(3) });
  for (const [naam, route, pad, wie] of [
    ['de agenda van de speler', agenda, '/x', 'speler'], ['het cluboverzicht', clubOverzicht, '/x', 'baas'],
    ['de wedstrijden van de ploeg', wedstrijdenTonen, `/x?team=${encodeURIComponent(G12)}`, 'coach'],
  ]) {
    const r = await doe(db, route, undefined, { pad, wie });
    assert.match(JSON.stringify(r.body), /Haacht/, naam);
    assert.doesNotMatch(JSON.stringify(r.body), /MatchDetail/, naam);
  }
  assert.equal(wedstrijdbladUrl('HAND-1'), null);
  assert.match(wedstrijdbladUrl('BVBL1'), /wedguid=BVBL1/);
  assert.equal(wedstrijdblad(`${EIGEN_GUID}1`), null, 'de browser kent hetzelfde voorvoegsel');
  assert.match(wedstrijdblad('BVBL1'), /wedguid=BVBL1/);
});

async function metBetrokkenen(datum = OEFEN.datum) {
  const db = zetKlaar();
  await doe(db, eigenToevoegen, { ...OEFEN, datum });
  const id = rij(db, 'SELECT id FROM wedstrijden').id;
  db._sqlite.exec(`
    UPDATE wedstrijdtaken SET persoon_id = 'klok' WHERE taak = 'klok';
    UPDATE wedstrijdtaken SET persoon_id = 'coach' WHERE taak = 'ploegafgevaardigde';
    INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id) VALUES (${id}, 'ref')`);
  return { db, id };
}

test('wijzigen: elke betrokkene één keer verwittigd, en wat eraan hangt blijft', async () => {
  const { db, id } = await metBetrokkenen();
  const r = await doe(db, eigenWijzigen, { id, datum: OEFEN.datum, uur: '15:30', tegenstander: 'Haacht', zaal: 'Sportoase' });
  assert.deepEqual([r.status, r.body], [200, { gewijzigd: true, verwittigd: 4 }]);
  // De coach heeft ook een taak: één mail. De volger krijgt zijn eigen bericht.
  assert.deepEqual(r.aan, ['coach@x.be', 'klok@x.be', 'ref@x.be', 'speler@x.be', 'volger@x.be']);
  assert.match(r.mails.find((m) => [m.to].flat()[0] === 'ref@x.be').text, /tegen Haacht\nNieuw: .*15:30, Sportoase\nWas: .*14:00, ter bank/i);
  assert.deepEqual(rij(db, 'SELECT begin, locatie_tekst, vbl_acc_guid FROM wedstrijden'), { begin: '15:30', locatie_tekst: 'Sportoase', vbl_acc_guid: null });
  assert.equal(rij(db, `SELECT count(*) AS n FROM officials_aanduidingen WHERE status = 'toegewezen'`).n, 1);
  assert.match(rij(db, `SELECT details FROM logboek WHERE wat = 'eigen wedstrijd gewijzigd'`).details, /was .*14:00.*wordt .*15:30/);
});

test('wijzigen naar een andere dag: het antwoord van een speler vervalt', { skip: later(9) === OEFEN.datum }, async () => {
  const { db, id } = await metBetrokkenen();
  db._sqlite.exec(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_door)
    VALUES ('wedstrijd', ${id}, '${G12}', '${S}', 'speler', 'SPELER', 'aanwezig', 'speler')`);
  const naar = { id, uur: '14:00', tegenstander: 'Haacht', zaal: 'ter bank' };
  const antwoord = () => rij(db, 'SELECT opgave_status AS s FROM aanwezigheden').s;
  await doe(db, eigenWijzigen, { ...naar, datum: OEFEN.datum, uur: '15:00' });
  assert.equal(antwoord(), 'aanwezig', 'enkel een ander uur');
  const r = await doe(db, eigenWijzigen, { ...naar, datum: later(9) });
  assert.equal(antwoord(), null);
  assert.match(r.mails.find((m) => [m.to].flat()[0] === 'speler@x.be').text, /Zeg opnieuw of je komt/);
});

test('wijzigen: niets veranderd is geen bericht, en dezelfde zaal houdt haar GUID', async () => {
  const { db, id } = await metBetrokkenen();
  const zelfde = { id, datum: OEFEN.datum, uur: '14:00', tegenstander: 'Haacht', zaal: 'ter bank' };
  const r = await doe(db, eigenWijzigen, zelfde);
  assert.deepEqual([r.body.gewijzigd, r.aan], [false, []]);
  assert.equal((await doe(db, eigenWijzigen, { ...zelfde, tegenstander: 'Haacht B' })).status, 200, 'ze zit zichzelf niet in de weg');
  db._sqlite.exec(`UPDATE zalen SET actief = 0`);
  await doe(db, eigenWijzigen, { ...zelfde, uur: '14:30' });
  assert.equal(rij(db, 'SELECT vbl_acc_guid AS g FROM wedstrijden').g, 'A1');
});

test('wijzigen: geen ander moment dat bezet is, en nooit een wedstrijd van de bond', async () => {
  const { db, id } = await metBetrokkenen();
  db._sqlite.exec(`INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (99, 'W1', '${G12}', '${S}', '${OEFEN.datum}', '18:00', 1, 'Diest')`);
  const nieuw = { datum: OEFEN.datum, uur: '18:00', tegenstander: 'Haacht', zaal: '' };
  assert.equal((await doe(db, eigenWijzigen, { id, ...nieuw })).status, 409);
  assert.equal((await doe(db, eigenWijzigen, { id, ...nieuw, uur: 'laat' })).status, 400);
  assert.equal((await doe(db, eigenWijzigen, { id: 99, ...nieuw, uur: '19:00' })).status, 404);
  assert.equal((await doe(db, eigenVerwijderen, { id: 99 })).status, 404);
  assert.equal(rij(db, 'SELECT begin FROM wedstrijden WHERE id = 99').begin, '18:00');
});

// Op 1 juli is er in dit seizoen nog geen voorbije dag.
test('een voorbije wedstrijd rechtzetten of wissen: geen bericht', { skip: plus(-1) < start }, async () => {
  const { db, id } = await metBetrokkenen(vroeger(5));
  const r = await doe(db, eigenWijzigen, { id, datum: vroeger(5), uur: '11:00', tegenstander: 'Haacht', zaal: '' });
  assert.deepEqual([r.body.gewijzigd, r.aan], [true, []]);
  db._sqlite.exec(`UPDATE officials_aanduidingen SET status = 'vrijgegeven'`);
  const w = await doe(db, eigenVerwijderen, { id });
  assert.deepEqual([w.status, w.aan], [200, []]);
});

test('verwijderen: niet met een aanduiding, een vergoeding of een vaststelling', async () => {
  const { db, id } = await metBetrokkenen();
  const weg = () => doe(db, eigenVerwijderen, { id });
  let r = await weg();
  assert.equal(r.status, 409);
  assert.match(r.body.fout, /vrij/);
  const guid = rij(db, 'SELECT wedstrijd_guid AS g FROM wedstrijden').g;
  db._sqlite.exec(`UPDATE officials_aanduidingen SET status = 'vrijgegeven';
    INSERT INTO officials_vergoeding_verwerkt (wedstrijd_guid, persoon_id, maand, cat_code, tarief_cent, aantal) VALUES ('${guid}', 'ref', '2026-09', 'G12', 1500, 1)`);
  r = await weg();
  assert.match(r.body.fout, /vergoeding/);
  db._sqlite.exec(`DELETE FROM officials_vergoeding_verwerkt;
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, vaststelling_status, vaststelling_door, vaststelling_tijdstip)
      VALUES ('wedstrijd', ${id}, '${G12}', '${S}', 'speler', 'SPELER', 'aanwezig', 'coach', '2026-09-05')`);
  r = await weg();
  assert.match(r.body.fout, /aanwezigheden/);
  assert.equal(rij(db, 'SELECT count(*) AS n FROM wedstrijden').n, 1);
});

test('verwijderen: alles wat eraan hangt is weg, en de betrokkenen weten het', async () => {
  const { db, id } = await metBetrokkenen();
  db._sqlite.exec(`UPDATE officials_aanduidingen SET status = 'vrijgegeven';
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_door) VALUES
      ('wedstrijd', ${id}, '${G12}', '${S}', 'speler', 'SPELER', 'aanwezig', 'speler'), ('training', ${id}, '${G12}', '${S}', 'speler', 'SPELER', 'aanwezig', 'speler');
    INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (${id}, 'speler')`);
  const r = await doe(db, eigenVerwijderen, { id });
  assert.deepEqual([r.status, r.body, r.aan], [200, { verwijderd: true, verwittigd: 3 }, ['coach@x.be', 'klok@x.be', 'speler@x.be']]);
  assert.match(r.mails[0].subject, /Gaat niet door — U12 A/);
  for (const t of ['wedstrijden', 'wedstrijdtaken', 'wedstrijdselecties', 'officials_wedstrijd', 'officials_aanduidingen']) {
    assert.equal(rij(db, `SELECT count(*) AS n FROM ${t}`).n, 0, t);
  }
  assert.deepEqual(alle(db, 'SELECT soort FROM aanwezigheden'), [{ soort: 'training' }], 'de training met hetzelfde nummer blijft');
});

test('het scherm krijgt enkel eigen wedstrijden, en de ploegen en zalen om te kiezen', async () => {
  const { db } = await metBetrokkenen();
  db._sqlite.exec(`INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst, vbl_acc_guid) VALUES
    ('W1', '${G12}', '${S}', '${OEFEN.datum}', '18:00', 1, 'Diest', 'Ter Bank', 'A1'), ('W2', '${G12}', '${S}', '${OEFEN.datum}', '20:00', 0, 'Lier', 'De Komeet', 'A9')`);
  const r = (await doe(db, eigenTonen)).body;
  assert.deepEqual(r.wedstrijden.map((w) => [w.tegenstander, w.in_lijst, w.aangeduid]), [['Haacht', 1, 1]]);
  assert.deepEqual(r.zalen, ['De Komeet', 'Ter Bank'], 'elke zaal één keer');
  assert.deepEqual(r.ploegen.map((p) => p.naam), ['U12 A', 'U16 A', 'U8 A', 'U10 A']);
  db._sqlite.exec(`INSERT INTO zalen (id, naam) VALUES ('dk', 'De Komeet')`);
  // Een zaal waar enkel de bond een GUID voor kent, geeft die ook mee.
  await doe(db, eigenToevoegen, { ...OEFEN, uur: '09:00', zaal: 'de komeet' });
  assert.equal(rij(db, `SELECT vbl_acc_guid AS g FROM wedstrijden WHERE begin = '09:00'`).g, 'A9');
});

const CSV = (scheiding = ',', d = OEFEN.datum) => [
  'ploeg,datum,uur,thuis,tegenstander,zaal',
  `U12 A,${d},14:00,thuis,Haacht,Ter Bank`,
  `u16a,${d.split('-').reverse().join('/')},9u30,uit,Tornooi Aarschot,`,
  `U12 A,${d},14:00,uit,Dubbel,`,
  `U99,${d},14:00,thuis,Haacht,`,
  `U12 A,${d},16:00,thuis,Naam van de tegenstander,`,
].join('\n').replaceAll(',', scheiding);

test('CSV: eerst een droogloop, dan uitvoeren, en een tweede keer niets', async () => {
  const db = zetKlaar();
  const proef = (await doe(db, eigenInlezen, CSV())).body;
  assert.deepEqual([proef.droogloop, proef.nieuw.length, proef.bestaat.map((x) => x.regel), proef.rijfouten.map((x) => x.regel)], [true, 2, [4], [5]]);
  assert.equal(rij(db, 'SELECT count(*) AS n FROM wedstrijden').n, 0);
  await doe(db, eigenInlezen, CSV(), { pad: '/x?uitvoeren=1' });
  assert.deepEqual(alle(db, 'SELECT tegenstander, thuis, begin, datum FROM wedstrijden ORDER BY begin'), [
    { tegenstander: 'Tornooi Aarschot', thuis: 0, begin: '09:30', datum: OEFEN.datum }, { tegenstander: 'Haacht', thuis: 1, begin: '14:00', datum: OEFEN.datum },
  ]);
  assert.equal(rij(db, 'SELECT count(*) AS n FROM wedstrijdtaken').n, 4, 'elke wedstrijd haar eigen taken');
  assert.equal(rij(db, 'SELECT count(*) AS n FROM officials_wedstrijd').n, 1);
  const weer = (await doe(db, eigenInlezen, CSV(), { pad: '/x?uitvoeren=1' })).body;
  assert.deepEqual([weer.nieuw.length, weer.bestaat.length], [0, 3]);
  assert.equal(rij(db, `SELECT count(*) AS n FROM logboek WHERE wat = 'eigen wedstrijden ingelezen'`).n, 1);
});

test('CSV: puntkomma\'s uit een Belgische Excel, en een komma in een veld blijft heel', () => {
  assert.deepEqual(csvLezen(CSV(';')), csvLezen(CSV(',')));
  assert.deepEqual(csvLezen('a;b\n1,5;2'), [{ a: '1,5', b: '2' }]);
  assert.deepEqual(csvLezen('a,b\n"x;y",2'), [{ a: 'x;y', b: '2' }]);
});

test('CSV: een onbruikbaar bestand zegt wat er scheelt', async () => {
  const db = zetKlaar();
  assert.match((await doe(db, eigenInlezen, 'ploeg,datum\nU12 A,x')).body.fout, /uur, thuis, tegenstander/);
  assert.match((await doe(db, eigenInlezen, 'ploeg,datum,uur,thuis,tegenstander')).body.fout, /geen wedstrijden/);
  const veel = `ploeg,datum,uur,thuis,tegenstander\n${'U12 A,x,x,x,x\n'.repeat(301)}`;
  assert.match((await doe(db, eigenInlezen, veel)).body.fout, /300/);
});

test('CSV: het sjabloon zelf inlezen voegt niets toe', async () => {
  const db = zetKlaar();
  const sjabloon = (await doe(db, eigenSjabloon)).body;
  assert.match(sjabloon, /^ploeg,datum,uur,thuis,tegenstander,zaal\r\nU12 A,/);
  const r = (await doe(db, eigenInlezen, sjabloon)).body;
  assert.deepEqual([r.nieuw, r.bestaat, r.rijfouten], [[], [], []]);
  assert.deepEqual(maakPlan([], [], [], S), { nieuw: [], bestaat: [], rijfouten: [] });
});

test('de routes zijn voor wie de officials beheert; een coach niet', async () => {
  const eigen = ROUTES.filter((r) => r.pad.startsWith('/api/admin/eigen-wedstrijden'));
  assert.equal(eigen.length, 6);
  assert.ok(eigen.every((r) => r.recht === 'wedstrijden.beheren'));
  const db = zetKlaar();
  assert.equal((await rechtenVoor(db, 'baas', S)).mag('wedstrijden.beheren'), true);
  assert.equal((await rechtenVoor(db, 'coach', S)).mag('wedstrijden.beheren'), false);
});

test('het scherm: elk veld bestaat, en de kaart zegt wat er met de officials is', async () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const bron = readFileSync(new URL('../public/js/schermen/eigen-wedstrijden.js', import.meta.url), 'utf8');
  for (const id of ['eigenploeg', 'eigendatum', 'eigenuur', 'eigenthuis', 'eigentegenstander', 'eigenzaal', ...[...bron.matchAll(/el\('(\w+)'\)/g)].map((m) => m[1])]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const { eigenKaart, planTekst } = await import('../public/js/schermen/eigen-wedstrijden.js');
  const w = { id: 7, datum: '2026-09-05', begin: '14:00', thuis: 1, tegenstander: '<b>Haacht', ploeg_naam: 'U12 A', in_lijst: 1, aangeduid: 0 };
  assert.match(eigenKaart(w, '2026-09-01'), /in de aanduidingslijst[\s\S]*data-eigenwijzig="7"/);
  assert.match(eigenKaart({ ...w, aangeduid: 2 }, '2026-09-01'), /2 officials aangeduid/);
  assert.doesNotMatch(eigenKaart({ ...w, thuis: 0 }, '2026-09-01'), /aanduidingslijst/);
  assert.doesNotMatch(eigenKaart(w, '2026-09-01'), /<b>/);
  const tekst = planTekst({ nieuw: [{ regel: 2, ploeg: 'U12 A', thuis: true, tegenstander: 'Haacht', datum: '2026-09-05', begin: '14:00' }], bestaat: [], rijfouten: [{ regel: 3, reden: 'het uur is niet leesbaar' }] });
  assert.match(tekst, /1 nieuw:\n {2}regel 2: U12 A thuis tegen Haacht, 2026-09-05 om 14:00\n1 met een fout:\n {2}regel 3: het uur/);
});

test('een CSV die Excel als Windows-1252 bewaarde, houdt haar accenten', async () => {
  const { leesBestand } = await import('../public/js/schermen/trainingen.js');
  assert.equal(await leesBestand(new Blob([new Uint8Array([0x43, 0x61, 0x66, 0xe9])])), 'Café');
  assert.equal(await leesBestand(new Blob(['Café'])), 'Café');
});
