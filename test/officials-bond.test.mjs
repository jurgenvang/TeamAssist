// De eigen aanduidingen van de bond (0.50.0, V43): zoeken in de wedstrijden
// van alle clubs, en tonen of meetellen waar het hoort. Verzonnen namen,
// datums relatief tegenover vandaag.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { takenVoorUur } from '../src/lib/planner.js';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';
import { verwijderInactievePersonenOp } from '../src/lib/opkuis.js';
import {
  naamSleutel, leesBondNaam, leesBondAanduidingen, synchroniseerBond, bondAanduidingen, bondTonen, bondSync, bondNaamZetten, MAX_CLUBS,
} from '../src/officials/bond.js';
import { officialsWedstrijden, kandidatenTonen, aanduiden } from '../src/officials/routes.js';
import { officialsVoorkeurenTonen, officialsVoorkeurenBewaren } from '../src/officials/voorkeuren.js';
import { automatischAanvullen } from '../src/officials/aanvullen.js';
import { herinner } from '../src/officials/herinneringen.js';
import { kalender } from '../src/officials/extern.js';
import { agenda } from '../src/routes/agenda.js';
import { bondKaart } from '../public/js/schermen/aanduidingen.js';
import { bondOfficialsHtml } from '../public/js/schermen/officials-beheer.js';

const seizoen = { code: '2026-27' };
const vandaag = brusselDatum();
const dag = (n) => plusDagen(vandaag, n);

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('club_guid', 'BVBL1125');
    INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd, officials) VALUES ('T12', '2026-27', 'Bears G12 A', 'G12', 1, 1);
    INSERT INTO personen (id, voornaam, achternaam, email, agenda_sleutel) VALUES
      ('ann', 'Ann', 'Aerts', 'ann@x.be', 'sleutel-van-ann-0001'), ('bert', 'Bert', 'De Smet-Bosmans', 'bert@x.be', NULL),
      ('baas', 'Bea', 'Baas', 'baas@x.be', NULL), ('kind', 'Kim', 'Kind', NULL, NULL), ('ouder', 'Olga', 'Kind', 'olga@x.be', NULL);
    INSERT INTO rollen (persoon_id, rol) VALUES ('ann', 'YOPLUS'), ('bert', 'YO'), ('baas', 'YOADM'), ('kind', 'YO');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ouder', 'kind');
  `);
  return db;
}

const wed = (guid, thuis, uit, refs, { datum = dag(3), uur = '10.00', uitslag = '' } = {}) => ({
  guid, tTGUID: `${thuis}G14  1`, tTNaam: `${thuis} G14`, tUGUID: `${uit}G14  1`, tUNaam: `${uit} G14`,
  datumString: datum && datum.split('-').reverse().join('-'), beginTijd: uur, uitslag, accNaam: 'Zaal', accGUID: 'A9', wedOff: refs,
});

/** De bond nagebootst: per club een lijst wedstrijden, of een Error. */
function bond(perClub) {
  const gevraagd = [];
  const fetcher = async (url) => {
    const guid = new URL(url).searchParams.get('issguid');
    gevraagd.push(guid);
    const data = perClub[guid] ?? [];
    if (data instanceof Error) throw data;
    return new Response(JSON.stringify(data));
  };
  return { fetcher, gevraagd };
}
const rijen = (db) => db._sqlite.prepare(`SELECT guid, persoon_id FROM officials_vbl_aanduidingen ORDER BY guid, persoon_id`).all().map((r) => `${r.guid}:${r.persoon_id}`);
const zet = (db, { guid = 'W1', wie = 'ann', datum = dag(3), uur = '10:00', acc = 'A9' } = {}) =>
  db._sqlite.exec(`INSERT INTO officials_vbl_aanduidingen (guid, persoon_id, club, datum, uur, cat_code, thuis_naam, uit_naam, acc_naam, acc_guid)
    VALUES ('${guid}', '${wie}', 'BVBL1053', '${datum}', '${uur}', 'G14', 'Aarschot G14 C', 'Diest G14', 'Demervallei', '${acc}')`);
async function ctx(db, wie, { pad = 'https://x/', body } = {}) {
  return {
    db, env: {}, seizoen, persoon: db._sqlite.prepare('SELECT * FROM personen WHERE id = ?').get(wie),
    rechten: await rechtenVoor(db, wie, seizoen.code),
    request: new Request(pad, body ? { method: 'POST', body: JSON.stringify(body) } : undefined),
  };
}
function clubWedstrijd(db, { guid = 'E1', datum = dag(3), uur = '11:00' } = {}) {
  db._sqlite.exec(`
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, vbl_acc_guid) VALUES ('${guid}', 'T12', '2026-27', '${datum}', '${uur}', 1, 'Tienen', 'A1');
    INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code, scope) SELECT id, 'G12', 1 FROM wedstrijden WHERE wedstrijd_guid = '${guid}';`);
  return db._sqlite.prepare('SELECT id FROM wedstrijden WHERE wedstrijd_guid = ?').get(guid).id;
}

test('namen: volgorde, accenten, hoofdletters en koppeltekens tellen niet, één woord is te weinig', () => {
  assert.equal(naamSleutel('Zoë  De Smet-Bosmans'), naamSleutel('DE SMET BOSMANS zoe'));
  assert.notEqual(naamSleutel('Ann Aerts'), naamSleutel('An Aerts'));
  assert.equal(naamSleutel('Aerts'), null);
  assert.equal(naamSleutel(null), null);
});

test('lezen: enkel wat nog komt, met een uur, zonder forfait, en van een eigen official', () => {
  const opNaam = new Map([[naamSleutel('Ann Aerts'), ['ann']]]);
  const A = 'BVBL1053'; const B = 'BVBL1060';
  const r = leesBondAanduidingen([
    wed('OK', A, B, ['Aerts Ann', 'Ann Aerts', 'Piet Vreemd']), wed('NU', A, B, ['Ann Aerts'], { datum: vandaag }),
    wed('OUD', A, B, ['Ann Aerts'], { datum: dag(-1) }), wed('MIDDERNACHT', A, B, ['Ann Aerts'], { uur: '00.00' }),
    wed('FORFAIT', A, B, ['Ann Aerts'], { uitslag: ' 20-  0 BFOR' }), wed('NIEMAND', A, B, null),
    wed('ZONDERDATUM', A, B, ['Ann Aerts'], { datum: null }), wed('VREEMD', A, B, ['Piet Vreemd']),
  ], opNaam, vandaag);
  assert.deepEqual(r.rijen.map((x) => x.guid), ['OK', 'NU']);
  assert.equal(r.rijen[0].cat_code, 'G14');
  assert.ok(r.gezien.has('NIEMAND'));
  assert.deepEqual([...r.clubs], [A, B]);
});

test('de clubs komen uit de tegenstanders, elk één keer, en niets van een vreemde naam blijft bewaard', async () => {
  const db = zetKlaar();
  const { fetcher, gevraagd } = bond({
    BVBL1125: [wed('W1', 'BVBL1125', 'BVBL1053', ['Piet Vreemd'])],
    BVBL1053: [wed('W1', 'BVBL1125', 'BVBL1053', ['Piet Vreemd']), wed('W2', 'BVBL1053', 'BVBL1060', ['AERTS Ann'])],
    BVBL1060: [wed('W2', 'BVBL1053', 'BVBL1060', ['AERTS Ann']), wed('W3', 'BVBL1060', 'BVBL1053', ['Bosmans De Smet Bert', 'Ann Aerts'])],
  });
  const r = await synchroniseerBond(db, { fetcher });
  assert.deepEqual(gevraagd, ['BVBL1125', 'BVBL1053', 'BVBL1060']);
  assert.deepEqual(rijen(db), ['W2:ann', 'W3:ann', 'W3:bert']);
  assert.deepEqual([r.opgehaald, r.clubs, r.nieuw, r.weg], [3, 3, 3, 0]);
  assert.ok(!JSON.stringify(db._sqlite.prepare('SELECT * FROM officials_vbl_aanduidingen').all()).includes('Vreemd'));
  // Dezelfde nacht nog een ronde: niets meer te doen. Met de knop wel.
  assert.equal((await synchroniseerBond(db, { fetcher })).opgehaald, 0);
  assert.equal((await synchroniseerBond(db, { fetcher, alles: true })).opgehaald, 3);
  assert.equal((await synchroniseerBond(db, { fetcher, nu: new Date(Date.now() + 22 * 3600000) })).opgehaald, 3);
});

test('nooit meer dan het maximum per keer, en de volgende keer verder met wie nog wacht', async () => {
  const db = zetKlaar();
  const code = (i) => `BVBL${2000 + i}`;
  const { fetcher, gevraagd } = bond({ BVBL1125: Array.from({ length: 60 }, (_, i) => wed(`W${i}`, 'BVBL1125', code(i), null)) });
  await synchroniseerBond(db, { fetcher });
  assert.equal(gevraagd.length, MAX_CLUBS);
  assert.ok(MAX_CLUBS < 50);
  await synchroniseerBond(db, { fetcher });
  assert.equal(gevraagd.length, 61);
  assert.equal(new Set(gevraagd).size, 61);
  // Ook met de knop komt wie het langst wacht eerst: twee keer volstaat.
  gevraagd.length = 0;
  for (const uren of [1, 2]) await synchroniseerBond(db, { fetcher, alles: true, nu: new Date(Date.now() + uren * 3600000) });
  assert.equal(new Set(gevraagd).size, 61);
});

test('van de wedstrijd gehaald of wedstrijd verdwenen: weg; een storing of een lege lijst wist niets', async () => {
  const db = zetKlaar();
  const T = 'BVBL1053';
  const ronde = (lijst) => synchroniseerBond(db, { fetcher: bond({ BVBL1125: [wed('W0', 'BVBL1125', T, null)], [T]: lijst }).fetcher, alles: true });
  const twee = [wed('W1', T, 'BVBL1125', ['Ann Aerts']), wed('W2', T, 'BVBL1125', ['Ann Aerts'])];
  await ronde(twee);
  await ronde(new Error('plat'));
  await ronde([]);
  assert.deepEqual(rijen(db), ['W1:ann', 'W2:ann']);
  await ronde([wed('W1', T, 'BVBL1125', ['Piet Vreemd']), twee[1]]);
  assert.deepEqual(rijen(db), ['W2:ann']);
  assert.equal((await ronde([wed('W3', T, 'BVBL1125', null)])).weg, 1);
  assert.deepEqual(rijen(db), []);
  // Ook bij de tegenstander gelezen telt, als de thuisclub net niet antwoordt.
  await ronde([wed('W5', T, 'BVBL1125', ['Ann Aerts'])]);
  await synchroniseerBond(db, { fetcher: bond({ BVBL1125: [wed('W5', T, 'BVBL1125', ['Piet Vreemd'])], [T]: new Error('plat') }).fetcher, alles: true });
  assert.deepEqual(rijen(db), []);
  // Verplaatst: de rij volgt.
  await ronde([wed('W4', T, 'BVBL1125', ['Ann Aerts'])]);
  await ronde([wed('W4', T, 'BVBL1125', ['Ann Aerts'], { datum: dag(9), uur: '14.30' })]);
  const rij = db._sqlite.prepare('SELECT datum, uur FROM officials_vbl_aanduidingen').get();
  assert.deepEqual({ ...rij }, { datum: dag(9), uur: '14:30' });
});

test('ligt de bond plat, dan stopt de ronde meteen en houdt elke club haar beurt', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO officials_vbl_clubs (guid) VALUES ${Array.from({ length: 20 }, (_, i) => `('BVBL${2000 + i}')`).join(',')}`);
  let n = 0;
  const r = await synchroniseerBond(db, { fetcher: async () => { n += 1; throw new Error('plat'); } });
  assert.equal(n, 6);
  assert.equal(r.fouten.length, 6);
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM officials_vbl_clubs WHERE geprobeerd IS NOT NULL').get().n, 0);
});

test('voorbij, of geen official meer: opgeruimd; zonder officials geen enkele oproep', async () => {
  const db = zetKlaar();
  zet(db, { guid: 'OUD', datum: dag(-1) }); zet(db, { guid: 'B', wie: 'baas' }); zet(db);
  await synchroniseerBond(db, { fetcher: bond({}).fetcher });
  assert.deepEqual(rijen(db), ['W1:ann']);
  db._sqlite.exec(`DELETE FROM rollen WHERE rol IN ('YO', 'YOPLUS')`);
  const b = bond({});
  await synchroniseerBond(db, { fetcher: b.fetcher, alles: true });
  assert.deepEqual([rijen(db), b.gevraagd], [[], []]);
});

test('de planner geeft elke club haar beurt binnen één nacht, en een storing telt als mislukte taak', async () => {
  for (let d = 1; d <= 7; d += 1) {
    const uren = Array.from({ length: 24 }, (_, u) => u).filter((u) => takenVoorUur(u, d).includes('bond'));
    assert.ok(uren.length * MAX_CLUBS >= 260);
    // Enkel naast de ping en de opkuis: andere taken doen zelf oproepen. De afwezigheden (0.72.0) blijven in de databank,
    // en de nachtelijke backup gaat naar R2: dat telt Cloudflare apart.
    for (const u of uren) assert.deepEqual(takenVoorUur(u, d).filter((t) => !['bond', 'ping', 'opkuis', 'afwezigheden', 'nachtbackup'].includes(t)), []);
  }
  const db = zetKlaar();
  const oud = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('plat'); };
  try { await voerGeplandeTakenUit(['bond'], db, {}); } finally { globalThis.fetch = oud; }
  assert.equal(db._sqlite.prepare(`SELECT status FROM taak_runs WHERE taak = 'bond-sync'`).get().status, 'fout');
});

test('Aanduidingen en Mijn agenda tonen ze; een ouder ziet die van zijn kind; andermans niet', async () => {
  const db = zetKlaar();
  zet(db); zet(db, { guid: 'K', wie: 'kind' });
  const mijn = await (await officialsWedstrijden(await ctx(db, 'ann'))).json();
  assert.deepEqual(mijn.bond.map((b) => [b.guid, b.ploeg, b.cat_label]), [['W1', 'Aarschot G14 C', 'U14']]);
  assert.match(mijn.bond[0].wedstrijdblad, /wedguid=W1$/);
  assert.equal(mijn.wedstrijden.length, 0);
  assert.equal((await (await officialsWedstrijden(await ctx(db, 'ouder', { pad: 'https://x/?namens=kind' }))).json()).bond[0].guid, 'K');
  const a = await (await agenda(await ctx(db, 'ouder'))).json();
  assert.deepEqual(a.agenda.map((i) => [i.soort, i.bond, i.id, i.voor.id]), [['fluiten', true, 'K', 'kind']]);
});

test('staat de official ook via de club op dezelfde wedstrijd, dan staat ze er één keer', async () => {
  const db = zetKlaar();
  const id = clubWedstrijd(db);
  zet(db, { guid: 'E1', uur: '11:00' });
  assert.equal((await bondAanduidingen(db, ['ann'], { van: vandaag })).length, 1);
  db._sqlite.exec(`INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id) VALUES (${id}, 'ann')`);
  assert.equal((await bondAanduidingen(db, ['ann'], { van: vandaag })).length, 0);
});

test('aanduiden: een botsing met de bond vraagt bevestiging, en staat bij de kandidaten', async () => {
  const db = zetKlaar();
  const id = clubWedstrijd(db);
  zet(db); // 10:00 in een andere zaal, de wedstrijd van de club is om 11:00
  zet(db, { guid: 'ver', wie: 'bert', uur: '16:00' });
  const k = await (await kandidatenTonen(await ctx(db, 'baas', { pad: `https://x/?wedstrijd_id=${id}` }))).json();
  assert.match(k.kandidaten.find((x) => x.id === 'ann').botsingen[0], /Aarschot G14 C - Diest G14 \(aangeduid door de bond\)/);
  assert.deepEqual(k.kandidaten.find((x) => x.id === 'bert').botsingen, []);
  const doe = async (extra) => aanduiden(await ctx(db, 'baas', { body: { wedstrijd_id: id, persoon_id: 'ann', ...extra } }));
  const nee = await doe({});
  assert.equal(nee.status, 409);
  assert.match((await nee.json()).fout, /door de bond.*bevestig/);
  assert.equal((await doe({ forceer: true })).status, 200);
});

test('automatisch aanvullen slaat over wie dan voor de bond fluit', async () => {
  const db = zetKlaar();
  const id = clubWedstrijd(db);
  zet(db);
  db._sqlite.exec(`INSERT INTO officials_beschikbaarheid (persoon_id, wedstrijd_id, status) VALUES ('ann', ${id}, 'ja'), ('bert', ${id}, 'ja')`);
  const r = await (await automatischAanvullen(await ctx(db, 'baas', { body: {} }))).json();
  assert.deepEqual(r.toewijzingen.map((t) => t.persoon_id), ['bert']);
  assert.deepEqual(r.verdeling.filter((v) => v.persoon_id === 'ann'), [], 'telt niet mee in de verdeling');
});

test('agendalink en herinneringen: standaard mee, met één schakelaar weg; de gewone herinnering blijft gelden', async () => {
  const db = zetKlaar();
  zet(db, { datum: dag(1) });
  const feed = async () => (await kalender({ db, request: new Request('https://x/api/kalender/sleutel-van-ann-0001.ics') })).text();
  assert.match(await feed(), /SUMMARY:VBL: Aarschot G14 C - Diest G14/);
  // Samen met een wedstrijd van de club: één bericht, in volgorde van uur.
  const id = clubWedstrijd(db, { datum: dag(1), uur: '15:00' });
  db._sqlite.exec(`INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id) VALUES (${id}, 'ann')`);
  const mails = [];
  const oud = globalThis.fetch;
  globalThis.fetch = async (url, o) => { mails.push(JSON.parse(o.body)); return new Response('{"id":"1"}'); };
  try { await herinner({ ...(await ctx(db, 'baas')), env: { RESEND_API_KEY: 'x' } }, { avond: true }); } finally { globalThis.fetch = oud; }
  assert.equal(mails.length, 1);
  const inhoud = mails[0].text;
  assert.match(inhoud, /10:00 Aarschot G14 C - Diest G14 \(Demervallei\) — aangeduid door Basketbal Vlaanderen\n- 15:00 [\s\S]*op het terrein om 14:40/);
  db._sqlite.exec(`DELETE FROM officials_aanduidingen`);
  assert.doesNotMatch(inhoud, /undefined/);
  assert.equal((await herinner(await ctx(db, 'baas'), { avond: false })).personen, 0, 'pas morgen');
  db._sqlite.exec(`INSERT INTO officials_voorkeuren (persoon_id, herinner_avond) VALUES ('ann', 0)`);
  assert.equal((await herinner(await ctx(db, 'baas'), { avond: true })).personen, 0);
  db._sqlite.exec(`UPDATE officials_voorkeuren SET herinner_avond = 1, bond_agenda = 0`);
  assert.equal((await herinner(await ctx(db, 'baas'), { avond: true })).personen, 0);
  assert.doesNotMatch(await feed(), /VBL/);
});

test('de naam bij de bond: zelf of door de beheerder, met de bondsnaam als standaard', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE personen SET naam_vbl = 'Anna Aerts' WHERE id = 'ann'`);
  zet(db);
  const zelf = async (body) => officialsVoorkeurenBewaren(await ctx(db, 'ann', { body }));
  assert.equal((await (await officialsVoorkeurenTonen(await ctx(db, 'ann'))).json()).bond_naam_standaard, 'Anna Aerts');
  assert.equal((await zelf({ gsm_delen: false })).status, 200);
  assert.equal(rijen(db).length, 1, 'een ander vinkje wist niets');
  assert.equal((await zelf({ bond_naam: 'Aerts' })).status, 400);
  assert.equal((await zelf({ bond_naam: '  Annie   Aerts ' })).status, 200);
  assert.deepEqual(rijen(db), [], 'wat onder de vorige naam stond, is weg');
  const nu = await (await officialsVoorkeurenTonen(await ctx(db, 'ann'))).json();
  assert.deepEqual([nu.bond_naam, nu.gsm_delen, nu.bond_agenda], ['Annie Aerts', false, true]);
  const club = { BVBL1125: [wed('X', 'BVBL1125', 'BVBL1125', ['Annie Aerts']), wed('Y', 'BVBL1125', 'BVBL1125', ['Ann Aerts'])] };
  await synchroniseerBond(db, { fetcher: bond(club).fetcher });
  assert.deepEqual(rijen(db), ['X:ann']);
  const baas = async (body) => bondNaamZetten(await ctx(db, 'baas', { body }));
  assert.equal((await baas({ persoon_id: 'ouder', naam: 'Olga Kind' })).status, 404);
  assert.equal((await baas({ persoon_id: 'ann', naam: '' })).status, 200);
  assert.deepEqual(rijen(db), []);
  const t = await (await bondTonen(await ctx(db, 'baas'))).json();
  assert.deepEqual(t.clubs, { totaal: 1, vandaag: 1 });
  assert.deepEqual(t.officials[0], { id: 'ann', naam: 'Ann Aerts', standaard: 'Anna Aerts', bond_naam: null });
  assert.throws(() => leesBondNaam(`Ann ${'x'.repeat(80)}`));
});

test('de knop: een storing geeft een leesbare fout', async () => {
  const db = zetKlaar();
  const oud = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('plat'); };
  try { assert.equal((await bondSync(await ctx(db, 'baas'))).status, 502); } finally { globalThis.fetch = oud; }
});

test('een verwijderde persoon neemt zijn aanduidingen van de bond mee', async () => {
  const db = zetKlaar();
  zet(db);
  db._sqlite.exec(`UPDATE personen SET actief = 0, inactief_sinds = '2000-01-01' WHERE id = 'ann'`);
  assert.equal(await verwijderInactievePersonenOp(db), 1);
});

test('schermen: eigen label, geen knoppen, en namen ontsmet', () => {
  const html = bondKaart({ datum: dag(1), uur: '10:00', ploeg: '<b>A</b>', tegenstander: 'B', locatie: 'Zaal', wedstrijdblad: 'https://x/' });
  assert.match(html, /data-soort="bond"/);
  assert.match(html, /Fluiten voor de bond/);
  assert.doesNotMatch(html, /<button|<b>A/);
  const lijst = bondOfficialsHtml([{ id: 'a', naam: '<i>x</i>', standaard: '<i>x</i>', bond_naam: null }, { id: 'b', naam: 'Ann Aerts', standaard: 'Ann Aerts', bond_naam: 'Annie Aerts' }]);
  assert.doesNotMatch(lijst, /<i>/);
  assert.match(lijst, /bond: Annie Aerts/);
});
