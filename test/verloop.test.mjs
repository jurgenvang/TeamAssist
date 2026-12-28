// Het wedstrijdverloop (T25 stap 2, 0.94.0), door de Worker en met een nagebootste bond.
// De vorm van het verslag is die van de echte (nagekeken op 28 december 2026).

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { maakDb } from './d1.mjs';
import worker from '../src/index.js';
import { vergrendel } from '../src/lib/kluis.js';
import { VERLOOP_PER_DAG } from '../src/routes/bondaccount.js';
import { bondSessie, haalVerslag, heeftVerloop, isOpenbaar, leesVerloop, verslagVoorControle } from '../src/lib/bondverloop.js';
import { bewaarTijdelijk, leesTijdelijk } from '../src/lib/tijdelijk.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { programmaHtml } from '../public/js/schermen/ploeg.js';
import { seizoenHtml } from '../public/js/schermen/mijn-ploegen.js';
import { verloopHtml, verloopKnop } from '../public/js/schermen/verloop.js';

const GEHEIM = 'een-geheim-voor-de-tests-van-lengte-32';
const SLEUTEL = Buffer.alloc(32, 7).toString('base64url');
const SITE = 'sleutel-van-de-site';
const CLUB = 'BVBL1125';
const JEUGD = `${CLUB}J16  1`;
const HEREN = `${CLUB}HSE  1`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(email) {
  const kop = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: `sub-${email}`, email, exp: 9e9 })}`;
  return `${kop}.${createHmac('sha256', GEHEIM).update(kop).digest('base64url')}`;
}

let index = 0;
const g = (type, periode, kant, nr, tekst, o = {}) => ({ GebType: type, Index: (index += 1), GebStatus: 10, Periode: periode, Minuut: 3, TofU: kant, RelGUID: `REL-${kant}-${nr}`, RugNr: nr, Text: tekst, FoutCategorie: '', Omcirkeld: '0', ...o });
// Thuis 7, uit 5. Een rechtgezette korf (30), een wissel en wat na de wedstrijd komt, tellen niet.
const VERSLAG = () => ({
  userList: 'tafel@geheim.be', Key: 'k', Type: 't', GUID: 'g',
  GebNis: [
    g(40, 1, 'X', '', 'Periode 1'), g(50, 1, 'T', '7', 'in'), g(10, 1, 'T', '7', '2 (2-0)'), g(10, 1, 'U', '12', '3 (2-3)'), g(30, 1, 'U', '12', 'P2'),
    g(10, 1, 'T', '4', '1 (3-3)', { GebStatus: 20 }), g(10, 1, 'T', '4', '-1 (2-3)', { GebStatus: 30 }),
    g(10, 2, 'T', '7', '3 (5-3)'), g(30, 2, 'T', '4', 'P'), g(30, 2, 'T', '4', 'P', { GebStatus: 20 }), g(30, 2, 'T', '4', 'P', { GebStatus: 30 }), g(30, 2, 'T', 'HC', '(C1)'), g(20, 2, 'U', '', 'TO'), g(10, 5, 'T', '4', '2 (7-3)'), g(10, 5, 'U', '9', '2 (7-5)'),
    g(60, 99, 'X', '', 'Uitslag:  7- 5'), g(30, 99, 'U', '9', 'D'),
  ],
});

const PAGINA = `<script>var SETTINGS = ${JSON.stringify({ csrf: 'c', transId: 't', api: 'Combined', hosts: { tenant: '/huurder.be/B2C', policy: 'p' } })};</script>`;
const LID = () => ({ Id: 5, RelationGuid: 'REL-MIJ', ExtraAccounts: [{ Description: JSON.stringify({ curOrgGuids: [CLUB] }) }] });

/** De bond, met alles wat deze versie nodig heeft. `o` wijzigt één stap. */
function bond(o, gezien) {
  return async (url, opties = {}) => {
    const u = new URL(url);
    const stap = u.pathname.split('/').pop();
    gezien.push({ stap, ...opties });
    if (o.weg === stap) throw new TypeError('geen net');
    if (stap === 'authorize') return new Response(PAGINA);
    if (stap === 'SelfAsserted') return new Response(JSON.stringify(o.code ? { status: '400', errorCode: o.code } : { status: '200' }));
    if (stap === 'confirmed') return o.extra ? new Response('<html>voorwaarden</html>') : new Response(null, { status: 302, headers: { location: 'https://vblweb.wisseq.eu/Home/login?code=x' } });
    if (stap === 'token') return new Response(JSON.stringify({ access_token: 'a', id_token: `a.${b64(o.bewijs ?? { userName: 'mía', memberId: '123', sub: 'oid' })}.c` }));
    if (stap === 'Login') return new Response(o.site ?? `<script>var sboAccountToken = "${SITE}";</script>`);
    if (stap === 'GetSboUser') return o.lid instanceof Function ? o.lid(opties) : new Response(JSON.stringify(o.lid ?? LID()), { status: 200 });
    if (stap === 'DwfVgngByWedGuid') return new Response(o.verslag === undefined ? JSON.stringify(VERSLAG()) : o.verslag, { status: o.verslagstatus ?? 200 });
    throw new Error(`onverwacht adres ${url}`);
  };
}

async function zetKlaar({ wie = 'iedereen' } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  const vroeger = plusDagen(brusselDatum(new Date()), -9);
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('${JEUGD}', 'S', 'U16 A'), ('${HEREN}', 'S', 'Heren A'), ('${CLUB}G10  1', 'S', 'U10 A');
    INSERT INTO personen (id, voornaam, achternaam, email, rel_guid) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be', NULL), ('coach', 'Cas', 'Coach', 'coach@x.be', NULL), ('ander', 'An', 'Ander', 'ander@x.be', NULL),
      ('noor', 'Noor', 'Zeven', 'noor@x.be', 'REL-T-7'), ('gast', 'Geheim', 'Tegenstander', 'gast@x.be', 'REL-U-12');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', '${JEUGD}', 'S'), ('coach', 'COACH', '${HEREN}', 'S'), ('coach', 'COACH', '${CLUB}G10  1', 'S');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, uitslag, bron, bij_bond) VALUES
      (1, 'W-JEUGD', '${JEUGD}', 'S', '${vroeger}', '10:00', 1, 'Diest', ' 7- 5', 'vbl', 1), (2, 'W-HEREN', '${HEREN}', 'S', '${vroeger}', '20:00', 1, 'Aarschot', ' 7- 5', 'vbl', 1),
      (3, 'W-LATER', '${JEUGD}', 'S', '${plusDagen(vroeger, 30)}', '10:00', 1, 'Lier', NULL, 'vbl', 1), (4, 'HAND-1', '${JEUGD}', 'S', '${vroeger}', '12:00', 1, 'Tienen', '5-3', 'handmatig', 1),
      (5, 'W-KLEIN', '${CLUB}G10  1', 'S', '${vroeger}', '09:00', 1, 'Gent', '12-4', 'vbl', 1), (6, 'W-WEG', '${JEUGD}', 'S', '${vroeger}', '15:00', 1, 'Gent', '12-4', 'vbl', 0);
    INSERT INTO instellingen (sleutel, waarde) VALUES ('bond_account', '${wie}');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const env = { DB: db, SUPABASE_JWT_SECRET: GEHEIM, RESEND_API_KEY: 'x', BOND_SLEUTEL: SLEUTEL };
  const account = async (p = 'coach') => s.prepare(`INSERT OR REPLACE INTO bond_accounts (persoon_id, versleuteld) VALUES (?, ?)`).run(p, await vergrendel(env, p, { gebruiker: 'mía', wachtwoord: 'zeer-geheim' }));
  const mails = [];
  const gezien = [];
  const vraag = async (pad, { wie: p = 'coach', o = {}, als, body } = {}) => {
    const oud = globalThis.fetch;
    const bij = bond(o, gezien);
    globalThis.fetch = async (url, opties) => {
      if (!String(url).includes('resend')) return bij(url, opties);
      mails.push(...[JSON.parse(opties.body)].flat());
      return new Response('{"id":"1"}');
    };
    try {
      const r = await worker.fetch(new Request(`https://x${pad}`, { ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}), headers: { authorization: `Bearer ${token(`${p}@x.be`)}`, ...(als ? { 'x-teamassist-als': als } : {}) } }), env, {});
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = oud; }
  };
  const verloop = (id = 1, team = JEUGD, opties) => vraag(`/api/ploeg/verloop?team=${encodeURIComponent(team)}&wedstrijd=${id}`, opties);
  return { db, s, env, account, vraag, verloop, mails, gezien, stappen: () => gezien.map((x) => x.stap) };
}

/** Het geheugen van Cloudflare, zoals het zich gedraagt: per naam apart. */
function metGeheugen() {
  const inhoud = new Map();
  globalThis.caches = { open: async (naam) => ({ match: async (k) => inhoud.get(`${naam} ${k}`)?.clone(), put: async (k, r) => { inhoud.set(`${naam} ${k}`, r); } }) };
  return { inhoud, weg: () => { delete globalThis.caches; } };
}

test('het verslag lezen: enkel geldige punten en fouten, per periode en per speler', () => {
  const v = leesVerloop(VERSLAG().GebNis, true);
  assert.deepEqual(v.perioden, [
    { nr: 1, thuis: 2, uit: 3, fouten_eigen: 0, fouten_tegen: 1 }, { nr: 2, thuis: 3, uit: 0, fouten_eigen: 2, fouten_tegen: 0 }, { nr: 5, thuis: 2, uit: 2, fouten_eigen: 0, fouten_tegen: 0 },
  ]);
  assert.deepEqual(v.eigen.map((x) => [x.nr, x.punten, x.fouten]), [['7', 5, 0], ['4', 2, 1], ['coach', 0, 1]]);
  assert.deepEqual(v.tegen, [{ nr: '12', punten: 3, fouten: 1 }, { nr: '9', punten: 2, fouten: 0 }], 'van de tegenstander nooit een sleutel');
  assert.deepEqual(v.lijnen.at(-1), { periode: 5, minuut: 3, kant: 'tegen', nr: '9', punten: 2, stand: [7, 5] });
  // Uit gespeeld: de eigen ploeg is dan de andere kant.
  const uit = leesVerloop(VERSLAG().GebNis, false);
  assert.deepEqual(uit.eigen.map((x) => x.nr), ['12', '9']);
  assert.ok(uit.tegen.every((x) => !('rel' in x)));
  // De volgorde van de bond telt, niet die van de lijst.
  assert.deepEqual(leesVerloop(VERSLAG().GebNis.reverse(), true).lijnen, v.lijnen);
  for (const leeg of [[], null, [g(50, 1, 'T', '7', 'in')]]) assert.equal(leesVerloop(leeg, true), null);
  // Vrije tekst van de tafel komt er niet door.
  const raar = leesVerloop([g(30, 1, 'U', 'Jan Peeters', 'fout van Jan Peeters'), g(10, 1, 'T', '7', '2')], true);
  assert.ok(!JSON.stringify(raar).includes('Peeters'));
});

test('welke ploegen: openbaar bij de senioren, en niet voor de kleinsten', () => {
  assert.ok(isOpenbaar(HEREN) && isOpenbaar(`${CLUB}DSE  1`) && !isOpenbaar(JEUGD));
  assert.ok(heeftVerloop(HEREN) && heeftVerloop(JEUGD) && heeftVerloop(`${CLUB}G12  1`));
  for (const t of [`${CLUB}G10  1`, `${CLUB}M08  1`, 'HAND-1', null]) assert.ok(!heeftVerloop(t), String(t));
});

test('jeugd: aanmelden als de kijker, zijn club nakijken, en dan pas opvragen', async () => {
  const { s, account, verloop, stappen, gezien, mails } = await zetKlaar();
  await account();
  const r = await verloop();
  assert.equal(r.status, 200);
  assert.deepEqual(stappen(), ['authorize', 'SelfAsserted', 'confirmed', 'token', 'Login', 'GetSboUser', 'DwfVgngByWedGuid']);
  const kop = `Basic ${Buffer.from(`mía:123:${SITE}`).toString('base64')}`;
  assert.equal(gezien.at(-2).headers.authorization, kop, 'zoals de site van de bond het doet');
  assert.deepEqual(JSON.parse(gezien.at(-1).body), { AuthHeader: kop, WQVer: 'sso:ddc1.1', WedGUID: 'W-JEUGD', CRUD: 'R' });
  assert.deepEqual([r.body.ploeg, r.body.tegenstander, r.body.thuis], ['U16 A', 'Diest', true]);
  assert.equal(r.body.verloop.eigen[0].naam, 'Noor Zeven');
  assert.equal(r.body.verloop.eigen[1].naam, null, 'niet gekend: enkel het nummer');
  const tekst = JSON.stringify(r.body);
  // Ook wie bij ons in de databank staat: van de tegenstander nooit een naam.
  for (const niet of ['REL-', 'Geheim', 'geheim', SITE, 'mía']) assert.ok(!tekst.includes(niet), niet);
  assert.ok(!JSON.stringify(s.prepare('SELECT * FROM logboek').all()).includes(SITE));
  assert.equal(mails.length, 0);
});

test('senioren: openbaar bij de bond, dus zonder account en zonder aan te melden', async () => {
  const { account, verloop, stappen, gezien } = await zetKlaar({ wie: 'niemand' });
  assert.equal((await verloop(2, HEREN)).body.verloop.eigen[0].punten, 5);
  assert.deepEqual(stappen(), ['DwfVgngByWedGuid']);
  assert.equal(gezien[0].headers.authorization, 'na');
  // Wel nog altijd enkel voor wie bij de ploeg hoort.
  await account('ander');
  assert.equal((await verloop(2, HEREN, { wie: 'ander' })).status, 403);
});

test('niet aangesloten bij de club: het verslag wordt niet eens gevraagd', async () => {
  const { account, verloop, stappen } = await zetKlaar();
  await account();
  for (const lid of [{ ExtraAccounts: [{ Description: JSON.stringify({ curOrgGuids: ['BVBL9999'] }) }] }, { ExtraAccounts: [] }, { ExtraAccounts: null }]) {
    const r = await verloop(1, JEUGD, { o: { lid } });
    assert.equal(r.status, 403);
    assert.match(r.body.fout, /niet aangesloten bij deze club/);
  }
  assert.equal((await verloop(1, JEUGD, { o: { bewijs: { userName: 'x' } } })).status, 403, 'geen lidnummer bij de bond');
  assert.equal((await verloop(1, JEUGD, { o: { lid: () => new Response('', { status: 401 }) } })).status, 403);
  assert.equal((await verloop(1, JEUGD, { o: { lid: { ExtraAccounts: [{ Description: 'iets' }] } } })).status, 502);
  assert.ok(!stappen().includes('DwfVgngByWedGuid'));
});

test('de ledendienst kent de gebruikersnaam niet: nog één keer met het nummer van het account', async () => {
  const koppen = [];
  const lid = ({ headers }) => {
    koppen.push(Buffer.from(headers.authorization.slice(6), 'base64').toString());
    return koppen.length === 1 ? new Response('', { status: 400 }) : new Response(JSON.stringify(LID()));
  };
  assert.deepEqual((await bondSessie({ gebruiker: 'mia', lid_nr: '1', sub: 'oid' }, bond({ lid }, []))).clubs, [CLUB]);
  assert.deepEqual(koppen, [`mia:1:${SITE}`, `oid:1:${SITE}`]);
  await assert.rejects(bondSessie({ gebruiker: 'mia', lid_nr: '1', sub: null }, bond({ lid: () => new Response('', { status: 400 }) }, [])), /koppeling/);
  await assert.rejects(bondSessie({ gebruiker: 'mia', lid_nr: '1' }, bond({ site: '<html>' }, [])), /onverwacht/);
});

test('enkel een gespeelde wedstrijd van een ploeg waar je bij hoort, en met ons eigen nummer', async () => {
  const { account, verloop, vraag, gezien } = await zetKlaar();
  await account();
  await account('ander');
  await account('baas');
  assert.equal((await verloop(1, JEUGD, { wie: 'ander' })).status, 403, 'geen recht op de ploeg');
  assert.equal((await verloop(2, JEUGD)).status, 404, 'een wedstrijd van een andere ploeg');
  assert.equal((await verloop(1, `${CLUB}J18  9`, { wie: 'baas' })).status, 404);
  for (const id of [3, 4, 6, 99]) assert.equal((await verloop(id)).status, 404, `wedstrijd ${id}`);
  assert.equal((await verloop(5, `${CLUB}G10  1`)).status, 404, 'U10');
  for (const id of ['W-JEUGD', '', '1.5']) assert.ok([400, 404].includes((await verloop(id)).status), id);
  assert.equal((await vraag('/api/ploeg/verloop')).status, 403);
  assert.equal(gezien.length, 0, 'de bond hoort van niets hiervan');
});

test('weigert de bond het account: één bericht, en daarna geen enkele poging meer', async () => {
  for (const [o, tekst] of [[{ code: 'AADB2C90053' }, /gebruikersnaam of het wachtwoord niet meer/], [{ code: 'AADB2C90114' }, /laat je account nu niet toe/], [{ extra: true }, /nieuwe voorwaarden/]]) {
    const { s, account, verloop, vraag, mails, gezien } = await zetKlaar();
    await account();
    assert.equal((await verloop(1, JEUGD, { o })).status, 400);
    assert.ok(s.prepare('SELECT geweigerd_op FROM bond_accounts').get().geweigerd_op);
    assert.equal(mails.length, 1);
    assert.match(mails[0].text ?? JSON.stringify(mails[0]), tekst);
    const al = gezien.length;
    for (const keer of [1, 2]) assert.equal((await verloop(1, JEUGD, { o })).status, 409, String(keer));
    assert.equal(gezien.length, al, 'er vertrekt niets meer');
    assert.equal((await verloop(2, HEREN)).status, 200, 'de senioren hangen daar niet van af');
    assert.equal(gezien.slice(al).map((x) => x.stap).join(), 'DwfVgngByWedGuid');
    assert.equal(mails.length, 1);
    assert.equal((await vraag(`/api/ploeg/seizoen?team=${encodeURIComponent(JEUGD)}`)).body.verloop, 'geweigerd');
  }
});

test('een storing is geen weigering', async () => {
  const { s, account, verloop, mails } = await zetKlaar();
  await account();
  assert.equal((await verloop(1, JEUGD, { o: { weg: 'authorize' } })).status, 503);
  assert.equal((await verloop(1, JEUGD, { o: { weg: 'DwfVgngByWedGuid' } })).status, 503);
  assert.equal((await verloop(1, JEUGD, { o: { verslag: '<html>' } })).status, 502);
  assert.equal((await verloop(1, JEUGD, { o: { verslag: '{"iets":1}' } })).status, 502);
  assert.equal(s.prepare('SELECT geweigerd_op FROM bond_accounts').get().geweigerd_op, null);
  assert.equal(mails.length, 0);
  // Enkel wat de beheerder moet weten, blijft openstaan.
  assert.deepEqual(s.prepare(`SELECT afgehandeld FROM logboek WHERE wat = 'wedstrijdverloop ophalen mislukt' ORDER BY id`).all().map((r) => r.afgehandeld), [1, 0, 0]);
  assert.equal((await verloop(1, JEUGD, { o: { verslag: 'null' } })).body.verloop, null);
  assert.equal((await verloop(1, JEUGD, { o: { verslag: '{"GebNis":[]}' } })).body.verloop, null);
});

test('niet eindeloos aanmelden, en de vijf tests per dag blijven daar los van', async () => {
  const { s, account, verloop, gezien } = await zetKlaar();
  await account();
  await verloop();
  const wat = s.prepare(`SELECT wat FROM logboek WHERE wie = 'coach' AND wat LIKE '%Basketbal Vlaanderen'`).get().wat;
  assert.doesNotMatch(wat, /getest/);
  for (let i = 1; i < VERLOOP_PER_DAG; i++) s.prepare(`INSERT INTO logboek (soort, wie, wat) VALUES ('beheer', 'coach', ?)`).run(wat);
  const al = gezien.length;
  assert.equal((await verloop()).status, 429);
  assert.equal(gezien.length, al);
});

test('de instelling van de club telt, en een ander kan het niet in jouw naam', async () => {
  const dicht = await zetKlaar({ wie: 'niemand' });
  await dicht.account();
  assert.equal((await dicht.verloop()).status, 403);
  assert.equal((await dicht.vraag(`/api/ploeg/seizoen?team=${encodeURIComponent(JEUGD)}`)).body.verloop, null);

  const { s, account, vraag, verloop, gezien } = await zetKlaar();
  await account();
  s.exec(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('testrol_toegelaten', '1'); UPDATE personen SET aanmelden_als = 1 WHERE id = 'baas'`);
  assert.equal((await vraag('/api/mij/als', { wie: 'baas', body: { persoon_id: 'coach' } })).status, 200);
  assert.equal((await vraag('/api/mij', { wie: 'baas', als: 'coach' })).body.persoon.id, 'coach', 'het werken als coach zelf lukt');
  assert.equal((await verloop(1, JEUGD, { wie: 'baas', als: 'coach' })).status, 403);
  assert.equal((await vraag(`/api/ploeg/seizoen?team=${encodeURIComponent(JEUGD)}`, { wie: 'baas', als: 'coach' })).body.verloop, null);
  assert.equal(gezien.length, 0);
  // Wat de bond aan iedereen toont, mag wel: zo kan een beheerder nakijken wat een coach ziet.
  assert.equal((await verloop(2, HEREN, { wie: 'baas', als: 'coach' })).status, 200);
});

test('kort onthouden: de jeugd enkel voor wie keek, de senioren voor iedereen', async () => {
  const geheugen = metGeheugen();
  try {
    const { s, account, verloop, gezien } = await zetKlaar();
    await account();
    await account('baas');
    await verloop();
    const na = gezien.length;
    assert.equal((await verloop()).body.verloop.eigen[0].naam, 'Noor Zeven');
    assert.equal(gezien.length, na, 'dezelfde kijker: geen nieuwe oproep');
    await verloop(1, JEUGD, { wie: 'baas' });
    assert.ok(gezien.length > na, 'een andere kijker meldt zelf aan');
    const voor = gezien.length;
    await verloop(2, HEREN);
    await verloop(2, HEREN, { wie: 'baas' });
    assert.equal(gezien.length, voor + 1);
    // Een ander account ingevuld: opnieuw beginnen.
    s.exec(`UPDATE bond_accounts SET getest_op = '2026-01-01 00:00:00' WHERE persoon_id = 'coach'`);
    await verloop();
    assert.ok(gezien.length > voor + 1);
    const bewaard = (await Promise.all([...geheugen.inhoud.values()].map((r) => r.clone().text()))).join();
    for (const niet of ['Noor', 'REL-U', 'geheim', SITE]) assert.ok(!bewaard.includes(niet), niet);
    for (const r of geheugen.inhoud.values()) assert.match(r.headers.get('cache-control'), /^max-age=(3600|86400)$/);
  } finally { geheugen.weg(); }
  await bewaarTijdelijk('x', 1, 5);
  assert.equal(await leesTijdelijk('x'), undefined, 'zonder geheugen gewoon niets');
});

test('de lijsten zeggen of er een verloop is, en verklappen geen GUID', async () => {
  const { account, vraag } = await zetKlaar();
  const seizoen = async () => (await vraag(`/api/ploeg/seizoen?team=${encodeURIComponent(JEUGD)}`)).body;
  const eerst = await seizoen();
  assert.equal(eerst.verloop, 'geen_account');
  assert.deepEqual(eerst.wedstrijden.map((w) => [w.id, w.verloop]), [[1, 'account'], [4, null], [3, null]]);
  assert.ok(eerst.wedstrijden.every((w) => !('team_guid' in w) && !('wedstrijd_guid' in w) && !('bron' in w)));
  await account();
  assert.equal((await seizoen()).verloop, 'klaar');
  assert.equal((await vraag(`/api/ploeg/seizoen?team=${encodeURIComponent(HEREN)}`)).body.wedstrijden[0].verloop, 'open');
  const coach = (await vraag(`/api/admin/wedstrijden?team=${encodeURIComponent(JEUGD)}`)).body;
  assert.equal(coach.verloop, 'klaar');
  assert.deepEqual(coach.wedstrijden.filter((w) => w.verloop).map((w) => w.id), [1, 6]);
});

test('de dagelijkse controle zoekt een wedstrijd met een verslag, en merkt het als alles dicht is', async () => {
  const antwoorden = { A: 'null', B: '{"GebNis":[]}', C: JSON.stringify(VERSLAG()) };
  const fetcher = async (_u, o) => new Response(antwoorden[JSON.parse(o.body).WedGUID]);
  assert.equal((await verslagVoorControle(['A', 'B', 'C'], fetcher)).GebNis.length, VERSLAG().GebNis.length);
  assert.deepEqual(await verslagVoorControle(['A', 'B'], fetcher), { GebNis: [] });
  await assert.rejects(verslagVoorControle(['A', 'A'], fetcher), /\(null\)/);
  await assert.rejects(haalVerslag('A', 'na', async () => new Response('', { status: 503 })), /onbereikbaar/);
});

test('het scherm: scores, namen, verlenging en ontsmetten', () => {
  const verloop = leesVerloop(VERSLAG().GebNis, true);
  verloop.eigen[0].naam = '<i>Noor</i>';
  const html = verloopHtml({ ploeg: 'U16 A', tegenstander: '<b>Diest', thuis: true, uitslag: ' 7- 5', verloop });
  assert.match(html, /&lt;i&gt;Noor/);
  assert.ok(!html.includes('<b>Diest'));
  assert.match(html, /U16 A<\/th><td>2<\/td><td>3<\/td><td>2<\/td><td><b>7<\/b>/);
  assert.match(html, /Verlenging 1/);
  assert.match(html, /persoonlijke fout<\/span> <span class="klein">2 vrije worpen/);
  assert.ok(!html.includes('officiële uitslag'));
  assert.match(verloopHtml({ ploeg: 'A', tegenstander: 'B', thuis: true, uitslag: '9-5', verloop }), /komt uit op 7-5. De officiële uitslag is 9-5/);
  assert.match(verloopHtml({ verloop: null }), /geen verloop/);
  // Uit: de eigen ploeg staat onderaan, zoals de uitslag thuis–uit leest.
  assert.match(verloopHtml({ ploeg: 'Bears', tegenstander: 'Diest', thuis: false, uitslag: '7-5', verloop: leesVerloop(VERSLAG().GebNis, false) }), /Diest<\/th>.*<b>7<\/b>.*Bears<\/th>.*<b>5<\/b>/s);
});

test('de knop: enkel bij een verloop en een werkend account', () => {
  assert.equal(verloopKnop({ id: 1, verloop: null }, 'T', 'klaar'), '');
  assert.match(verloopKnop({ id: 1, verloop: 'account' }, 'T"', 'klaar'), /data-verloop="1" data-team="T&quot;"/);
  const w = { id: 1, datum: '2026-01-02', begin: '10:00', thuis: true, ploeg: 'A', tegenstander: 'B', uitslag: '7-5', verloop: 'account' };
  // Bij de senioren hangt de knop niet af van een account, en hoort de uitleg er niet.
  for (const stand of ['klaar', 'geen_account', 'geweigerd', null]) {
    const html = seizoenHtml([{ ...w, verloop: 'open' }], { team: 'T', verloop: stand });
    assert.ok(html.includes('data-verloop=') && !html.includes('Mijn gegevens'), String(stand));
  }
  for (const [stand, knop, uitleg] of [['klaar', true, null], ['geen_account', false, /Vul bij Mijn gegevens/], ['geweigerd', false, /aanvaardde je account niet meer/], [null, false, null]]) {
    for (const html of [seizoenHtml([w], { team: 'T', verloop: stand }), programmaHtml({ wedstrijden: [{ ...w, thuis: 1, team_guid: 'T' }], verloop: stand }, { vandaag: '2026-02-01' })]) {
      assert.equal(html.includes('data-verloop='), knop, String(stand));
      if (uitleg) assert.match(html, uitleg);
      else assert.ok(!html.includes('account'));
    }
  }
});
