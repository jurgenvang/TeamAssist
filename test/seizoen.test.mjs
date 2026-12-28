// Een nieuw seizoen starten vanuit de app (0.67.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { seizoenTonen, seizoenStarten, seizoenTerug, PLOEGKOLOMMEN } from '../src/routes/admin/seizoen.js';
import { volgendSeizoen, seizoenVanMaand, seizoenVanWedstrijd, startbaarVanaf, isVoorbij } from '../src/lib/seizoensgrens.js';
import { herinnerAanSeizoen } from '../src/lib/seizoenalarm.js';
import { takenVoorUur } from '../src/lib/planner.js';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';
import { wedstrijdenSync } from '../src/routes/admin/wedstrijden.js';
import { ledenSync } from '../src/routes/admin/leden.js';
import { officialsSync } from '../src/officials/sync-route.js';
import { facturatieOverzicht, facturatieAfsluiten, mijnVergoeding } from '../src/officials/facturatie.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { seizoenHtml, seizoenStappen } from '../public/js/schermen/seizoen.js';
import { ledenplanHtml } from '../public/js/schermen/ploegen.js';

// Geen vaste jaartallen: het lopende seizoen volgt uit vandaag, het vorige is dus
// zeker voorbij 1 mei en mag een volgend starten.
const jaarNu = Number(seizoenVanMaand(new Date().toISOString().slice(0, 7)).slice(0, 4));
const sz = (j) => ({ code: `${j}-${String((j + 1) % 100).padStart(2, '0')}`, naam: `${j}-${j + 1}` });
const OUD = sz(jaarNu - 1);
const NU = sz(jaarNu);
const T = 'BVBL1125G12  1';
const T2 = 'BVBL1125G14  1';

function zetKlaar(actief = OUD) {
  const db = maakDb();
  const j = Number(actief.code.slice(0, 4));
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${actief.code}', '${actief.naam}', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, onderwijsgroep, gevolgd, selectie_aan, opgave_toegelaten_training,
        opgave_toegelaten_wedstrijd, opgave_termijn_training_uren, opgave_termijn_wedstrijd_uren, officials, herinnering_opgave, afspraak_minuten, laatst_gezien)
      VALUES ('${T}', '${actief.code}', 'Bears G12 A', 'U12 A', 'G12', 'secundair', 1, 1, 0, 0, 5, 48, 0, 1, 60, '2020-01-01');
    INSERT INTO teams (guid, seizoen, naam, categorie, bij_bond) VALUES ('${T2}', '${actief.code}', 'Weg bij de bond', 'G14', 0);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('baas', 'Bea', 'Baas', 'b@x.be'), ('cora', 'Cora', 'C', 'c@x.be'),
      ('carl', 'Carl', 'C', NULL), ('vbl', 'Vic', 'B', NULL), ('kind', 'Kim', 'K', NULL);
    INSERT INTO personen (id, voornaam, achternaam, actief) VALUES ('weg', 'Wout', 'Weg', 0);
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 1);
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen, bron) VALUES
      ('cora', 'COORD', '${T}', '${actief.code}', 'club'), ('carl', 'COACH', '${T}', '${actief.code}', 'club'), ('carl', 'PLOEGV', '${T}', '${actief.code}', 'club'),
      ('vbl', 'COACH', '${T}', '${actief.code}', 'vbl'), ('weg', 'COORD', '${T}', '${actief.code}', 'club'), ('proef', 'COACH', '${T}', '${actief.code}', 'club'),
      ('cora', 'COORD', '${T2}', '${actief.code}', 'club');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron) VALUES ('kind', '${T}', '${actief.code}', 'club');
    INSERT INTO zalen (id, naam) VALUES ('z', 'Zaal');
    INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde) VALUES ('z', '${actief.code}', 2, '18:00', '20:00');
    INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot, vakantie_doorlopen, actief) VALUES
      ('${T}', '${actief.code}', 2, '18:30', '19:30', 'z', '${j}-09-01', '${j + 1}-06-15', 1, 1),
      ('${T}', '${actief.code}', 3, '18:30', '19:30', 'z', '${j}-09-01', '${j + 1}-06-15', 0, 0);
    INSERT INTO instellingen (sleutel, waarde) VALUES ('leden_bron', 'club'), ('club_guid', 'BVBL1125')
      ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde;
  `);
  return db;
}

const rijen = (db, sql) => db._sqlite.prepare(sql).all().map((r) => ({ ...r }));
const actieve = (db) => rijen(db, `SELECT code FROM seizoenen WHERE actief = 1`).map((r) => r.code);

async function vraag(db, doe, { body, seizoen = OUD, pad = '/x', wie = 'baas', env = {} } = {}) {
  const res = await doe({
    db, env, seizoen, persoon: { id: wie }, rechten: await rechtenVoor(db, 'baas', seizoen.code),
    request: new Request(`https://x${pad}`, { method: body === undefined ? 'GET' : 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  });
  return { status: res.status, body: await res.json() };
}
const ALLES = { zaaluren: true, trainingsuren: true, coordinatoren: true, begeleiding: true };
const start = (db, body = {}, o = {}) => vraag(db, seizoenStarten, { body: { seizoen: volgendSeizoen((o.seizoen ?? OUD).code)?.code, ...body }, ...o });

async function metBond(antwoord, doe) {
  const oud = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify(antwoord), { status: 200 });
  try { return await doe(); } finally { globalThis.fetch = oud; }
}

test('de routes vragen systeem.beheren', () => {
  const r = ROUTES.filter((x) => x.pad.startsWith('/api/admin/seizoen'));
  assert.equal(r.length, 3);
  assert.ok(r.every((x) => x.recht === 'systeem.beheren'));
});

test('de codes: volgend seizoen, eeuwwissel, onbekende vorm, maand en wedstrijd', () => {
  assert.deepEqual(volgendSeizoen('2026-27'), { code: '2027-28', naam: '2027-2028' });
  assert.equal(volgendSeizoen('2098-99').code, '2099-00');
  assert.equal(volgendSeizoen('2099-00').code, '2100-01');
  for (const x of ['S', '2026-28', null]) assert.equal(volgendSeizoen(x), null);
  assert.equal(seizoenVanMaand('2027-06'), '2026-27');
  assert.equal(seizoenVanMaand('2027-07'), '2027-28');
  assert.equal(seizoenVanWedstrijd('BVBL26279170INJ1621FAB'), '2026-27');
  for (const x of ['W1', 'HAND-1', 'BVBL11259170', null]) assert.equal(seizoenVanWedstrijd(x), null, String(x));
  assert.equal(startbaarVanaf('2026-27'), '2027-05-01');
  assert.equal(isVoorbij('2026-27', '2027-06-30'), false);
  assert.equal(isVoorbij('2026-27', '2027-07-01'), true);
});

test('starten neemt over wat gevraagd is, en precies één seizoen is actief', async () => {
  const db = zetKlaar();
  const uit = await start(db, ALLES);
  assert.equal(uit.status, 200, JSON.stringify(uit.body));
  assert.deepEqual(actieve(db), [NU.code]);
  const velden = PLOEGKOLOMMEN.join(', ');
  assert.deepEqual(rijen(db, `SELECT guid, ${velden}, bij_bond, laatst_gezien FROM teams WHERE seizoen = '${NU.code}'`), [
    { ...rijen(db, `SELECT guid, ${velden} FROM teams WHERE seizoen = '${OUD.code}' AND guid = '${T}'`)[0], bij_bond: 1, laatst_gezien: null },
  ]);
  assert.deepEqual(rijen(db, `SELECT zaal_id, weekdag, begin, einde FROM zaal_blokken WHERE seizoen = '${NU.code}'`), [{ zaal_id: 'z', weekdag: 2, begin: '18:00', einde: '20:00' }]);
  assert.deepEqual(rijen(db, `SELECT weekdag, begin, einde, zaal_id, van, tot, vakantie_doorlopen, actief FROM trainingsreeksen WHERE seizoen = '${NU.code}'`), [
    { weekdag: 2, begin: '18:30', einde: '19:30', zaal_id: 'z', van: `${jaarNu}-09-01`, tot: `${jaarNu + 1}-06-15`, vakantie_doorlopen: 1, actief: 1 },
  ]);
  // Niet: de coach van de bond, wie vertrok, de testpersoon, en een ploeg die weg is.
  assert.deepEqual(rijen(db, `SELECT persoon_id, rol, team_guid, bron FROM rollen WHERE seizoen = '${NU.code}' ORDER BY persoon_id, rol`), [
    { persoon_id: 'carl', rol: 'COACH', team_guid: T, bron: 'club' }, { persoon_id: 'carl', rol: 'PLOEGV', team_guid: T, bron: 'club' },
    { persoon_id: 'cora', rol: 'COORD', team_guid: T, bron: 'club' },
  ]);
  assert.equal(rijen(db, `SELECT * FROM team_spelers WHERE seizoen = '${NU.code}'`).length, 0, 'spelers komen nooit mee');
  assert.equal(rijen(db, `SELECT * FROM team_spelers WHERE seizoen = '${OUD.code}'`).length, 1, 'er is niets gewist');
  assert.equal(rijen(db, `SELECT * FROM logboek WHERE wat LIKE 'seizoen %gestart'`).length, 1);
});

test('de lijst met overgenomen kolommen volgt het schema', () => {
  const db = maakDb();
  const alle = rijen(db, `SELECT name FROM pragma_table_info('teams')`).map((r) => r.name);
  const bewustNiet = ['guid', 'seizoen', 'bij_bond', 'laatst_gezien', 'aangemaakt',
    // Elk seizoen een andere dag; de overgenomen reeksen zeggen al wanneer ze beginnen.
    'trainingen_vanaf'];
  assert.deepEqual([...PLOEGKOLOMMEN, ...bewustNiet].sort(), alle.sort(), 'nieuwe kolom in teams: beslis of ze meekomt naar een nieuw seizoen');
});

test('elke keuze apart: niets aangevinkt neemt enkel de ploegen mee', async () => {
  const tabellen = { zaaluren: 'zaal_blokken', trainingsuren: 'trainingsreeksen' };
  const tel = (db) => ({
    zaaluren: rijen(db, `SELECT 1 FROM ${tabellen.zaaluren} WHERE seizoen = '${NU.code}'`).length,
    trainingsuren: rijen(db, `SELECT 1 FROM ${tabellen.trainingsuren} WHERE seizoen = '${NU.code}'`).length,
    coordinatoren: rijen(db, `SELECT 1 FROM rollen WHERE rol = 'COORD' AND seizoen = '${NU.code}'`).length,
    begeleiding: rijen(db, `SELECT 1 FROM rollen WHERE rol IN ('COACH', 'PLOEGV') AND seizoen = '${NU.code}'`).length,
  });
  const niets = { zaaluren: 0, trainingsuren: 0, coordinatoren: 0, begeleiding: 0 };
  let db = zetKlaar();
  await start(db);
  assert.deepEqual(tel(db), niets);
  for (const [k, n] of [['zaaluren', 1], ['trainingsuren', 1], ['coordinatoren', 1], ['begeleiding', 2]]) {
    db = zetKlaar();
    await start(db, { [k]: true });
    assert.deepEqual(tel(db), { ...niets, [k]: n }, k);
  }
});

test('te vroeg, een verouderd scherm, of een onbekende code: niets verandert', async () => {
  const db = zetKlaar();
  assert.equal((await start(db, { seizoen: '1999-00' })).status, 409);
  assert.equal((await vraag(db, seizoenStarten, { body: {} })).status, 409);
  assert.deepEqual(actieve(db), [OUD.code]);
  // Een tweede tik op dezelfde knop: het scherm toonde nog het vorige.
  await start(db);
  assert.equal((await vraag(db, seizoenStarten, { seizoen: NU, body: { seizoen: NU.code } })).status, 409);
  assert.deepEqual(actieve(db), [NU.code]);

  // Een seizoen dat nog lang niet eindigt.
  const straks = sz(jaarNu + 1);
  const db2 = zetKlaar(straks);
  const vroeg = await start(db2, {}, { seizoen: straks });
  assert.equal(vroeg.status, 409);
  assert.match(vroeg.body.fout, /vanaf/);
  assert.deepEqual(actieve(db2), [straks.code]);
  assert.equal((await vraag(db2, seizoenTonen, { seizoen: straks })).body.mag_starten, false);

  const db3 = zetKlaar();
  assert.equal((await start(db3, {}, { seizoen: { code: 'S', naam: 'S' } })).status, 409);
});

test('alles of niets: lukt één stuk niet, dan blijft het oude seizoen actief', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`CREATE TRIGGER stuk BEFORE INSERT ON zaal_blokken BEGIN SELECT raise(ABORT, 'stuk'); END`);
  await assert.rejects(start(db, ALLES));
  assert.deepEqual(actieve(db), [OUD.code]);
  assert.equal(rijen(db, `SELECT * FROM seizoenen`).length, 1);
});

test('terug en weer verder: niets dubbel, niets kwijt', async () => {
  const db = zetKlaar();
  await start(db, ALLES);
  assert.equal((await vraag(db, seizoenTerug, { seizoen: NU, body: { seizoen: 'x' } })).status, 409);
  const terug = await vraag(db, seizoenTerug, { seizoen: NU, body: { seizoen: OUD.code } });
  assert.equal(terug.status, 200);
  assert.deepEqual(actieve(db), [OUD.code]);
  const s = (await vraag(db, seizoenTonen)).body;
  assert.equal(s.volgend.bestaat, true);
  assert.equal(s.vorig, null, 'het nieuwere is geen vorig seizoen');
  assert.equal((await start(db, ALLES)).status, 200);
  assert.deepEqual(actieve(db), [NU.code]);
  assert.equal(rijen(db, `SELECT * FROM zaal_blokken WHERE seizoen = '${NU.code}'`).length, 1);
  assert.equal((await vraag(db, seizoenTerug, { seizoen: OUD, body: { seizoen: OUD.code } })).status, 409, 'geen ouder seizoen');
  // Zodra iemand antwoordde, kan het niet meer.
  assert.equal((await vraag(db, seizoenTonen, { seizoen: NU })).body.mag_terug, true);
  db._sqlite.exec(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status) VALUES ('training', 1, '${T}', '${NU.code}', 'kind', 'SPELER', 'aanwezig')`);
  const stand = (await vraag(db, seizoenTonen, { seizoen: NU })).body;
  assert.equal(stand.mag_terug, false);
  assert.doesNotMatch(seizoenHtml(stand), /seizoenterug/);
  const laat = await vraag(db, seizoenTerug, { seizoen: NU, body: { seizoen: OUD.code } });
  assert.equal(laat.status, 409);
  assert.match(laat.body.fout, /antwoorden/);
  assert.deepEqual(actieve(db), [NU.code]);
});

test('een seizoen dat al bestaat, mag altijd weer aan', async () => {
  const straks = sz(jaarNu + 1);
  const db = zetKlaar(straks);
  db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('${sz(jaarNu + 2).code}', 'x', 0)`);
  assert.equal((await start(db, {}, { seizoen: straks })).status, 200);
});

test('het voorbeeld telt wat er zou meekomen, en wat er verdwijnt', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`
    INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, zaal_id, status) VALUES
      ('${T}', '${OUD.code}', date('now', '+2 days'), '18:00', '19:00', 'z', 'gepland'), ('${T}', '${OUD.code}', date('now', '+3 days'), '18:00', '19:00', 'z', 'afgelast'),
      ('${T}', '${OUD.code}', date('now', '-3 days'), '18:00', '19:00', 'z', 'gepland');
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES ('W', '${T}', '${OUD.code}', date('now', '+2 days'), '10:00', 1);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron) VALUES ('carl', '${T}', '${OUD.code}', 'vbl');`);
  const { body } = await vraag(db, seizoenTonen);
  assert.deepEqual(body.mee, { ploegen: 1, gevolgd: 1, zaaluren: 1, trainingsuren: 1, coordinatoren: 1, begeleiding: 2, spelers_club: 1 });
  assert.deepEqual(body.nog, { trainingen: 1, wedstrijden: 1 });
  assert.equal(body.mag_starten, true);
  assert.equal(body.vorig, null);
  assert.deepEqual(body.stand, { ploegen: true, leden: true, vakanties: false, zaaluren: true, gevolgd: 1, zonder_training: 0, zonder_coach: 0 });

  await start(db);
  const na = (await vraag(db, seizoenTonen, { seizoen: NU })).body;
  assert.deepEqual(na.stand, { ploegen: false, leden: false, vakanties: false, zaaluren: false, gevolgd: 1, zonder_training: 1, zonder_coach: 1 });
  assert.equal(na.vorig.code, OUD.code);
});

const wed = (guid, dag) => ({
  guid, tTGUID: T, tTNaam: 'Bears', tUGUID: 'BVBL1053G12  1', tUNaam: 'Gast', datumString: dag, beginTijd: '10.30', accGUID: 'A', accNaam: 'Zaal', gespeeld: 'N', wedOff: [],
});
const guidVoor = (s, rest) => `BVBL${s.code.slice(2, 4)}${s.code.slice(5)}9170G12${rest}`;

test('wedstrijden van een ander seizoen komen niet binnen, in geen van beide richtingen', async () => {
  const db = zetKlaar();
  const sync = (seizoen) => vraag(db, wedstrijdenSync, { seizoen, body: {}, pad: '/x?uitvoeren=1' });
  const bond = [wed(guidVoor(OUD, 'AA'), `12-09-${jaarNu - 1}`), wed(guidVoor(NU, 'BB'), `12-09-${jaarNu}`)];
  const een = await metBond(bond, () => sync(OUD));
  assert.equal(een.body.totalen.ander_seizoen, 1);
  await start(db);
  // Na de start staat het oude er nog bij de bond: zonder filter botst dat op
  // UNIQUE (wedstrijd_guid, team_guid), en mislukt de hele ploeg.
  const twee = await metBond(bond, () => sync(NU));
  assert.deepEqual(twee.body.ploegen.map((p) => p.status), ['ok']);
  assert.deepEqual(rijen(db, `SELECT wedstrijd_guid, seizoen FROM wedstrijden ORDER BY seizoen`), [
    { wedstrijd_guid: guidVoor(OUD, 'AA'), seizoen: OUD.code }, { wedstrijd_guid: guidVoor(NU, 'BB'), seizoen: NU.code },
  ]);
});

test('na de start wacht de nachtelijke ledenophaling, en het voorbeeld waarschuwt voor de oude indeling', async () => {
  const db = zetKlaar();
  const lid = (i, team) => ({ relGuid: `R${i}`, vnaam: 'V', naam: `N${i}`, gebdat: '01-01-2014', teams: [{ teamGuid: team, naam: 'x', info: 'Speler' }] });
  const leden = Array.from({ length: 20 }, (_, i) => lid(i, T));
  const sync = (seizoen, wie, pad = '/x') => metBond(leden, () => vraag(db, ledenSync, { seizoen, body: {}, wie, pad }));
  await sync(OUD, 'baas', '/x?uitvoeren=1');
  assert.equal((await sync(OUD, 'baas')).body.lijkt_op_vorig, undefined, 'geen vorig seizoen om mee te vergelijken');
  await start(db);
  assert.match((await sync(NU, null, '/x?uitvoeren=1')).body.wacht, /nazicht/);
  assert.equal(rijen(db, `SELECT 1 FROM team_spelers WHERE seizoen = '${NU.code}'`).length, 0);

  const zelfde = (await sync(NU, 'baas')).body;
  assert.equal(zelfde.lijkt_op_vorig, 100);
  assert.match(ledenplanHtml(zelfde), /Wacht misschien nog even/);
  // Vier van de twintig nieuw: 80 procent, een gewone doorschuif.
  leden.splice(0, 4, ...[100, 101, 102, 103].map((i) => lid(i, T)));
  const anders = (await sync(NU, 'baas')).body;
  assert.equal(anders.lijkt_op_vorig, undefined);
  assert.doesNotMatch(ledenplanHtml(anders), /Wacht misschien/);
});

test('officials: enkel nog het nieuwe seizoen bij de bond is na 30 juni geen storing', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE teams SET officials = 1 WHERE guid = '${T}';
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES ('${guidVoor(OUD, 'AA')}', '${T}', '${OUD.code}', '${jaarNu - 1}-09-12', '10:30', 1);`);
  const bond = [wed(guidVoor(NU, 'BB'), `12-09-${jaarNu}`)];
  const vanzelf = await metBond(bond, () => vraag(db, officialsSync, { body: {}, wie: null, pad: '/x?uitvoeren=1' }));
  assert.equal(vanzelf.status, 200);
  assert.match(vanzelf.body.wacht, /voorbij/);
  assert.equal((await metBond(bond, () => vraag(db, officialsSync, { body: {} }))).status, 409);
  // Zolang het oude er nog bij zit, gewoon verder.
  assert.equal((await metBond([...bond, wed(guidVoor(OUD, 'AA'), `12-09-${jaarNu - 1}`)], () => vraag(db, officialsSync, { body: {} }))).status, 200);
});

test('de vergoedingen van juni zijn nog af te sluiten na de start van het nieuwe seizoen', async () => {
  const db = zetKlaar();
  const juni = `${jaarNu}-06`;
  db._sqlite.exec(`
    INSERT INTO rollen (persoon_id, rol) VALUES ('kind', 'YO');
    INSERT INTO officials_categorieen (code, label, groep, tarief_cent) VALUES ('G12', 'U12', 'jeugd', 1500) ON CONFLICT (code) DO UPDATE SET tarief_cent = 1500;
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES (1, 'W', '${T}', '${OUD.code}', '${juni}-10', '10:30', 1);
    INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code) VALUES (1, 'G12');
    INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id) VALUES (1, 'kind');`);
  await start(db);
  const mijn = async () => (await mijnVergoeding({
    db, env: {}, seizoen: NU, persoon: { id: 'kind' }, rechten: await rechtenVoor(db, 'kind', NU.code), request: new Request('https://x/x'),
  })).json();
  assert.deepEqual((await vraag(db, facturatieOverzicht, { seizoen: NU })).body.open.map((x) => x.maand), [juni]);
  assert.deepEqual((await mijn()).maanden.map((m) => m.maand), [juni]);
  const dicht = await vraag(db, facturatieAfsluiten, { seizoen: NU, body: { maand: juni } });
  assert.equal(dicht.status, 200, JSON.stringify(dicht.body));
  assert.deepEqual(rijen(db, `SELECT seizoen, totaal_cent FROM officials_maanden`), [{ seizoen: OUD.code, totaal_cent: 1500 }]);
  const na = await mijn();
  assert.equal(na.maanden[0].totaal_cent, 1500);
  assert.equal(na.seizoen_totaal_cent, 0, 'hoort niet bij het nieuwe seizoen');
});

test('elke maandag een bericht zolang een voorbij seizoen aan staat', async () => {
  assert.ok(takenVoorUur(9, 1).includes('seizoen'));
  assert.ok(!takenVoorUur(9, 2).includes('seizoen'));
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus'`);
  await metBond({ id: 'm' }, () => voerGeplandeTakenUit(['seizoen'], db, { RESEND_API_KEY: 'x' }));
  const b = rijen(db, `SELECT persoon_id, onderwerp, inhoud FROM berichten`);
  assert.deepEqual(b.map((x) => x.persoon_id), ['baas']);
  assert.match(b[0].inhoud, new RegExp(NU.naam));
  assert.equal(rijen(db, `SELECT status FROM taak_runs WHERE taak = 'seizoen'`)[0].status, 'ok');
  assert.deepEqual(await herinnerAanSeizoen({ db, env: {}, seizoen: NU }), { nodig: false, verwittigd: 0 });
});

test('het scherm: keuzes, waarschuwingen en wat er nog te doen is', async () => {
  const db = zetKlaar();
  const uit = (await vraag(db, seizoenTonen)).body;
  const html = seizoenHtml(uit);
  assert.match(html, /id="seizoenstart"/);
  assert.doesNotMatch(html, /id="seizoenterug"|in niemands agenda/);
  const aan = [...html.matchAll(/data-mee="(\w+)"( checked)?/g)].map((m) => [m[1], Boolean(m[2])]);
  // Toegang tot gegevens van nieuwe spelers geef je niet vanzelf.
  assert.deepEqual(Object.fromEntries(aan), { zaaluren: true, coordinatoren: true, trainingsuren: false, begeleiding: false });
  assert.match(seizoenHtml({ ...uit, nog: { trainingen: 1, wedstrijden: 0 } }), /0 wedstrijden en 1 training in .* in niemands agenda/);
  const vroeg = seizoenHtml({ ...uit, mag_starten: false, startbaar_vanaf: '2030-05-01' });
  assert.doesNotMatch(vroeg, /id="seizoenstart"|data-mee/);
  assert.match(vroeg, /vanaf 1 mei 2030/);
  await start(db);
  const na = (await vraag(db, seizoenTonen, { seizoen: NU })).body;
  assert.match(seizoenHtml(na), new RegExp(`Terug naar ${OUD.naam}`));
  assert.deepEqual(seizoenStappen(na).map((s) => Boolean(s.klaar)), [false, true, false, false, false, false, false]);
  await vraag(db, seizoenTerug, { seizoen: NU, body: { seizoen: OUD.code } });
  assert.doesNotMatch(seizoenHtml((await vraag(db, seizoenTonen)).body), /data-mee/, 'een bestaand seizoen neemt niets opnieuw over');
});
