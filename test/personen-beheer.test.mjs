// De beheerkant van 0.88.0: wie berichten mist (S11, S26), mededeling als melding (S28),
// lid bij een andere club (S23), fiches samenvoegen (S24), een ledenbestand terugdraaien
// (C38), aanduidingen van een maand vrijgeven (C19) en cijfers voor het bestuur (C31).

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { VERWIJZINGEN } from '../src/lib/samenvoegen.js';
import { maakLedenplan } from '../src/lib/ledensync.js';
import { mailGebeurtenis } from '../src/routes/mailgebeurtenis.js';
import { bereikTonen, wanbereik } from '../src/routes/admin/bereik.js';
import { samenvoegen, samenvoegenBekijken } from '../src/routes/admin/samenvoegen.js';
import { persoonAndereClub } from '../src/routes/admin/persoon.js';
import { ledenbestandLaatste, ledenbestandLezen, ledenbestandTerug } from '../src/routes/admin/ledenbestand.js';
import { mededelingPlaatsen, mededelingPush, PUSH_PER_RONDE } from '../src/routes/admin/mededeling.js';
import { vrijgevenPeriode } from '../src/officials/vrijgeven-periode.js';
import { cijfersTonen } from '../src/routes/admin/cijfers.js';
import { mailsTonen } from '../src/routes/admin/mails.js';
import { mailsHtml } from '../public/js/schermen/mails.js';
import { bereikHtml, toestelNaam } from '../public/js/schermen/bereik.js';
import { vergelijkHtml } from '../public/js/schermen/samenvoegen.js';
import { cijfersHtml, giveEnGoHtml } from '../public/js/schermen/cijfers.js';
import { laatsteHtml } from '../public/js/schermen/ledenbestand.js';
import { ploegenHtml } from '../public/js/schermen/persoon.js';

const S = '2026-27';
const dag = (n) => plusDagen(brusselDatum(), n);

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'Nu', 1), ('2025-26', 'Vorig', 0);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd, officials) VALUES ('T1', '${S}', 'Club G14 A', 'G14 A', 'G14', 1, 1), ('T2', '${S}', 'Club G8 A', 'G8 A', 'G08', 1, 1), ('T1', '2025-26', 'Club G12 A', 'G12 A', 'G12', 1, 1);
    INSERT INTO personen (id, voornaam, achternaam, email, tel_gsm, geboortedatum) VALUES
      ('baas', 'Bea', 'Baas', 'bea@x.be', NULL, '1980-01-01'), ('kim', 'Kim', 'Kind', 'kim@x.be', NULL, '2013-01-01'),
      ('kim2', 'Kimberly', 'Kind', 'kimberly@x.be', '+32 470 00 00 09', NULL), ('mia', 'Mia', 'Mama', 'mia@x.be', NULL, '1985-01-01');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', '${S}');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const uitgaand = [];
  const doe = async (fn, body = null, { vraag = '', env = {}, koppen = {}, wie = 'baas', tekst = null } = {}) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => { uitgaand.push({ url: String(u), body: o?.body }); return Response.json({ id: 'm', data: [] }, { status: String(u).includes('push') ? 201 : 200 }); };
    try {
      const r = await fn({
        db, env: { RESEND_API_KEY: 'x', ...env }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, S), seizoen: { code: S },
        request: new Request(`https://x/${vraag}`, body || tekst ? { method: 'POST', body: tekst ?? JSON.stringify(body), headers: koppen } : {}),
      });
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = echt; }
  };
  return { db, s, doe, uitgaand, een: (q) => ({ ...s.prepare(q).get() }), alle: (q) => s.prepare(q).all().map((r) => ({ ...r })) };
}

// --- Mails die niet aankomen ---------------------------------------------------

const GEHEIM = `whsec_${Buffer.from('een geheim van resend').toString('base64')}`;
const teken = (tekst, { id = 'msg_1', tijd = Math.floor(Date.now() / 1000), geheim = 'een geheim van resend' } = {}) => ({
  'svix-id': id, 'svix-timestamp': String(tijd), 'svix-signature': `v1,${createHmac('sha256', geheim).update(`${id}.${tijd}.${tekst}`).digest('base64')}`,
});
const gebeurtenis = (type, to, extra = {}) => JSON.stringify({ type, data: { to: [to], subject: 'Training vervalt', ...extra } });

test('een geweigerde mail: enkel met een juiste handtekening, en dan staat ze bij de persoon', async () => {
  const z = zetKlaar();
  const env = { RESEND_WEBHOOK_SECRET: GEHEIM };
  const tekst = gebeurtenis('email.bounced', 'Kim <Kim@X.be>', { bounce: { type: 'Permanent', message: 'bestaat niet' } });
  const stuur = (koppen, t = tekst, e = env) => z.doe(mailGebeurtenis, null, { tekst: t, koppen, env: e });
  assert.equal((await stuur(teken(tekst), tekst, {})).status, 404, 'zonder sleutel bestaat het adres niet');
  assert.equal((await stuur({})).status, 401);
  assert.equal((await stuur(teken(tekst, { geheim: 'verkeerd' }))).status, 401);
  assert.equal((await stuur(teken(tekst), `${tekst} `)).status, 401, 'de inhoud hoort bij de handtekening');
  assert.equal((await stuur(teken(tekst, { tijd: Math.floor(Date.now() / 1000) - 3600 }))).status, 401, 'een oud bericht niet opnieuw');
  assert.equal(z.een('SELECT count(*) AS n FROM mail_problemen').n, 0);
  assert.equal((await stuur(teken(tekst))).status, 200);
  assert.equal((await stuur(teken(tekst))).status, 200, 'twee keer hetzelfde is één keer');
  assert.deepEqual(z.alle('SELECT email, soort, uitleg FROM mail_problemen'), [{ email: 'kim@x.be', soort: 'geweigerd', uitleg: 'Permanent: bestaat niet' }]);
  const mis = (await z.doe(mailsTonen)).body.niet_aangekomen;
  assert.deepEqual([mis.mails, mis.adressen], [1, 1]);
  assert.match(mailsHtml((await z.doe(mailsTonen)).body), /1 mail kwam niet aan<\/strong>.*1 adres/);
  const { personen } = (await z.doe(bereikTonen)).body;
  assert.deepEqual(personen.find((p) => p.id === 'kim').mist, ['De laatste mail werd geweigerd.']);

  // Vertraagd en dan toch aangekomen: niets meer aan de hand.
  for (const [type, id] of [['email.delivery_delayed', 'm2'], ['email.delivered', 'm3']]) {
    const t = gebeurtenis(type, 'mia@x.be');
    assert.equal((await stuur(teken(t, { id }), t)).status, 200);
    assert.equal(z.een(`SELECT count(*) AS n FROM mail_problemen WHERE email = 'mia@x.be'`).n, type === 'email.delivered' ? 0 : 1);
  }
  const ander = gebeurtenis('email.opened', 'mia@x.be');
  await stuur(teken(ander, { id: 'm4' }), ander);
  assert.equal(z.een('SELECT count(*) AS n FROM mail_problemen').n, 1, 'wie een mail opent, bewaren we niet');
});

test('wie mist zijn berichten: per persoon wat er scheelt', async () => {
  const p = (o) => ({ email: 'a@x.be', kanaal: 'push', toestellen: [], mail_fout: null, ...o });
  assert.deepEqual(wanbereik(p({ kanaal: 'mail' })), []);
  assert.deepEqual(wanbereik(p({})), ['Wil meldingen, maar geen enkel toestel is ingeschreven.']);
  assert.deepEqual(wanbereik(p({ toestellen: [{ mislukt: 3 }] })), ['Wil meldingen, maar ze komen op geen enkel toestel aan.']);
  assert.deepEqual(wanbereik(p({ toestellen: [{ mislukt: 3 }, { mislukt: 0 }] })), []);
  assert.deepEqual(wanbereik(p({ email: null, kanaal: 'mail' })), ['Heeft geen e-mailadres en geen toestel.']);

  const z = zetKlaar();
  z.s.exec(`UPDATE personen SET email = NULL WHERE id = 'kim'`);
  const van = async () => (await z.doe(bereikTonen)).body.personen.find((x) => x.id === 'kim').mist;
  assert.equal((await van()).length, 1);
  z.s.exec(`INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim')`);
  assert.deepEqual(await van(), [], 'de ouders krijgen het');

  const lijst = [{ id: 'a', naam: '<b>', mist: ['Iets.'], kanaal: 'push', toestellen: [{ toestel: 'Mozilla/5.0 (iPhone; CPU)', laatst_ok: null, mislukt: 2 }] }, { id: 'b', naam: 'Goed', mist: [], kanaal: 'mail', toestellen: [] }];
  assert.match(bereikHtml(lijst), /&lt;b&gt;.*Iets\..*iPhone, nog nooit een melding gekregen, 2 keer mislukt/s);
  assert.ok(!bereikHtml(lijst).includes('Goed') && bereikHtml(lijst, { alles: true }).includes('Goed'));
  assert.equal(toestelNaam(null), 'toestel');
});

// --- Mededeling als melding ----------------------------------------------------

test('belangrijk nieuws ook als melding, in rondes, enkel bij wie ze aanzette en in de doelgroep zit', async () => {
  const z = zetKlaar();
  const { subtle } = globalThis.crypto;
  const paar = async () => { const k = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']); return Buffer.from(await subtle.exportKey('raw', k.publicKey)).toString('base64url'); };
  const p256dh = await paar();
  const v = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const env = { VAPID_PUBLIEK: Buffer.from(await subtle.exportKey('raw', v.publicKey)).toString('base64url'), VAPID_PRIVE: (await subtle.exportKey('jwk', v.privateKey)).d, VAPID_CONTACT: 'x@x.be' };
  const auth = Buffer.alloc(16, 1).toString('base64url');
  const n = PUSH_PER_RONDE + 2;
  for (let i = 0; i < n + 1; i++) {
    const id = `s${String(i).padStart(2, '0')}`;
    z.s.exec(`INSERT INTO personen (id, voornaam, achternaam, email, kanaal_voorkeur) VALUES ('${id}', 'S', '${i}', '${id}@x.be', '${i === n ? 'mail' : 'push'}');
      INSERT INTO accounts (sub, persoon_id, email) VALUES ('${id}', '${id}', '${id}@x.be');
      INSERT INTO push_abonnementen (persoon_id, endpoint, p256dh, auth) VALUES ('${id}', 'https://push.example/${id}', '${p256dh}', '${auth}');
      ${i ? `INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('${id}', 'T1', '${S}');` : ''}`);
  }
  const m = (await z.doe(mededelingPlaatsen, { tekst: 'Zaal dicht', geldig_tot: `${dag(3)}T12:00:00Z`, doelgroep: 'ploeg', team_guid: 'T1', uitvoeren: true })).body;
  z.uitgaand.length = 0;
  const een = (await z.doe(mededelingPush, { id: m.id }, { env })).body;
  assert.equal(een.bereikt, PUSH_PER_RONDE);
  const twee = (await z.doe(mededelingPush, { id: m.id, na: een.na }, { env })).body;
  assert.deepEqual(twee, { bereikt: 1, na: null }, 's00 zit niet in de ploeg, en de laatste koos mail');
  assert.equal(new Set(z.uitgaand.map((u) => u.url)).size, PUSH_PER_RONDE + 1, 'niemand twee keer');
  z.s.exec(`UPDATE instellingen SET waarde = 'omleiden' WHERE sleutel = 'bericht_modus'`);
  z.uitgaand.length = 0;
  assert.deepEqual([(await z.doe(mededelingPush, { id: m.id }, { env })).body.bereikt, z.uitgaand.length], [0, 0]);
  assert.equal((await z.doe(mededelingPush, { id: 999 }, { env })).status, 404);
});

// --- Lid bij een andere club ---------------------------------------------------

test('lid bij een andere club: de bond laat dat nummer met rust', async () => {
  const z = zetKlaar();
  assert.equal((await z.doe(persoonAndereClub, { id: 'mia', lid_club: 'BBC Diest' })).status, 400, 'zonder nummer niet');
  assert.equal((await z.doe(persoonAndereClub, { id: 'mia', lid_club: 'BBC Diest', lid_nr: '123456' })).status, 200);
  assert.deepEqual(z.een(`SELECT lid_club, lid_nr FROM personen WHERE id = 'mia'`), { lid_club: 'BBC Diest', lid_nr: '123456' });
  const persoon = { ...z.een(`SELECT * FROM personen WHERE id = 'mia'`), rel_guid: 'R1' };
  const lid = { relGuid: 'R1', lidNr: '999', naam: 'Mama Mia', voornaam: 'Mia', achternaam: 'Mama', sGebDat: null };
  const plan = (p) => maakLedenplan({ spelers: [lid], staf: [], personen: [p], inPloeg: [], rollen: [] });
  const verschil = (p) => JSON.stringify(plan(p)).includes('"lidnummer"');
  assert.deepEqual([verschil(persoon), verschil({ ...persoon, lid_club: null })], [false, true]);
  z.s.exec(`UPDATE personen SET lid_club_bewezen_op = '2026-01-01' WHERE id = 'mia'`);
  await z.doe(persoonAndereClub, { id: 'mia', lid_club: 'BBC Diest', lid_nr: '777' });
  assert.equal(z.een(`SELECT lid_club_bewezen_op AS op FROM personen WHERE id = 'mia'`).op, null, 'een ander nummer is nog niet bewezen');
  await z.doe(persoonAndereClub, { id: 'mia', lid_club: '' });
  assert.deepEqual(z.een(`SELECT lid_club, lid_nr FROM personen WHERE id = 'mia'`), { lid_club: null, lid_nr: '777' });
  assert.match(ploegenHtml({ ploegen: [{ naam: 'G14 A', bron: 'vbl', bij_bond: 0, guid: 'T1' }], persoon: { lid_club: 'BBC Diest' } }), /lid bij BBC Diest/);
});

// --- Fiches samenvoegen --------------------------------------------------------

test('elke kolom die naar een persoon verwijst, verhuist mee', () => {
  const s = maakDb()._sqlite;
  const gevonden = [];
  for (const { name } of s.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`).all()) {
    for (const k of s.prepare(`SELECT "from" AS kolom FROM pragma_foreign_key_list(?) WHERE "table" = 'personen'`).all(name)) gevonden.push(`${name}.${k.kolom}`);
  }
  const gekend = new Set([...VERWIJZINGEN.map(([t, k]) => `${t}.${k}`), 'accounts.persoon_id', 'bond_accounts.persoon_id']);
  assert.deepEqual(gevonden.filter((g) => !gekend.has(g)), []);
  assert.ok(gevonden.length > 25);
});

test('samenvoegen: alles verhuist, dubbels vallen weg, en de aanmelding van het gekozen adres blijft', async () => {
  const z = zetKlaar();
  z.s.exec(`
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim2', 'T1', '${S}'), ('kim2', 'T2', '${S}');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim2');
    INSERT INTO accounts (sub, persoon_id, email) VALUES ('a1', 'kim', 'kim@x.be'), ('a2', 'kim2', 'kimberly@x.be');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (1, 'T1', '${S}', '${dag(1)}', '18:00', '19:00'), (2, 'T1', '${S}', '${dag(2)}', '18:00', '19:00');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_door) VALUES
      ('training', 1, 'T1', '${S}', 'kim', 'SPELER', NULL, NULL), ('training', 1, 'T1', '${S}', 'kim2', 'SPELER', 'afwezig', 'kim2'),
      ('training', 2, 'T1', '${S}', 'kim', 'SPELER', 'aanwezig', 'kim'), ('training', 2, 'T1', '${S}', 'kim2', 'SPELER', 'afwezig', 'kim2');
  `);
  const kijk = (await z.doe(samenvoegenBekijken, null, { vraag: '?houd=kim&weg=kim2' })).body;
  assert.deepEqual(kijk.velden.map((v) => [v.veld, v.keuze]), [['voornaam', 'houd'], ['email', 'houd'], ['tel_gsm', 'weg']]);
  assert.deepEqual(kijk.verhuist, { ploegen: 2, rollen: 0, familie: 1, aanwezigheden: 2, account: 1 });
  assert.match(vergelijkHtml(kijk), /<strong>Kimberly Kind<\/strong> gaat op in <strong>Kim Kind<\/strong>\. Dit verhuist mee: 2 ploegen, 1 familieband, 2 aanwezigheden, 1 aanmelding/);

  assert.equal((await z.doe(samenvoegen, { houd: 'kim', weg: 'kim2', uit_weg: ['actief'] })).status, 400);
  assert.equal((await z.doe(samenvoegen, { houd: 'kim', weg: 'kim2', uit_weg: ['email', 'tel_gsm'] })).status, 200);
  assert.deepEqual(z.een(`SELECT voornaam, email, tel_gsm FROM personen WHERE id = 'kim'`), { voornaam: 'Kim', email: 'kimberly@x.be', tel_gsm: '+32 470 00 00 09' });
  assert.equal(z.een(`SELECT count(*) AS n FROM personen WHERE id = 'kim2'`).n, 0);
  assert.deepEqual(z.alle(`SELECT sub, persoon_id FROM accounts`), [{ sub: 'a2', persoon_id: 'kim' }]);
  assert.deepEqual(z.alle(`SELECT sub FROM te_wissen_accounts`), [{ sub: 'a1' }]);
  assert.deepEqual(z.alle(`SELECT team_guid FROM team_spelers ORDER BY 1`).map((t) => t.team_guid), ['T1', 'T2']);
  assert.deepEqual(z.alle(`SELECT activiteit_id AS a, opgave_status AS s, persoon_id AS p, opgave_door AS d FROM aanwezigheden ORDER BY 1`),
    [{ a: 1, s: 'afwezig', p: 'kim', d: 'kim' }, { a: 2, s: 'aanwezig', p: 'kim', d: 'kim' }], 'een leeg antwoord verliest, een ingevuld niet');
  assert.deepEqual(z.alle('SELECT * FROM ouder_kind').map((o) => [o.ouder_id, o.kind_id]), [['mia', 'kim']]);
  assert.equal(z.een(`SELECT count(*) AS n FROM gewiste_personen WHERE id = 'kim2'`).n, 1);
});

test('niet samen te voegen: twee leden bij de bond, ouder en kind, jezelf laten verdwijnen, de testpersoon', async () => {
  const z = zetKlaar();
  const mis = async (houd, weg) => (await z.doe(samenvoegen, { houd, weg })).body.fout ?? null;
  assert.match(await mis('kim', 'kim'), /twee keer dezelfde/);
  assert.match(await mis('kim', 'niemand'), /bestaande/);
  assert.match(await mis('kim', 'baas'), /je eigen fiche/);
  z.s.exec(`INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim')`);
  assert.match(await mis('mia', 'kim'), /ouder en kind/);
  z.s.exec(`UPDATE personen SET rel_guid = id WHERE id IN ('kim', 'kim2')`);
  assert.match(await mis('kim', 'kim2'), /verschillende leden/);
  z.s.exec(`INSERT INTO personen (id, voornaam, is_testpersoon) VALUES ('proef', 'Test', 1)`);
  assert.match(await mis('kim', 'proef'), /testpersoon/);
  assert.equal(z.een('SELECT count(*) AS n FROM personen').n, 5);
});

// --- Ledenbestand terugdraaien -------------------------------------------------

test('een opgeladen bestand terugdraaien: wat er stond komt terug, behalve wat daarna nog wijzigde', async () => {
  const z = zetKlaar();
  z.s.exec(`UPDATE personen SET geboortedatum_bron = 'vbl', naam_bron = 'afgeleid' WHERE id = 'kim'`);
  const csv = 'id;voornaam;achternaam;gsm;geboortedatum;gemeente;email_ouder;ploegen\nkim;Kimmie;Kind;+32 470 11 22 33;2012-02-02;Leuven;nieuw@x.be;G8 A\n;Nora;Nieuw;;;;;G14 A\n';
  const tekst = (fn, vraag) => z.doe(fn, null, { tekst: csv, vraag });
  assert.equal((await z.doe(ledenbestandLaatste)).body.laatste, null);
  await tekst(ledenbestandLezen, '');
  assert.equal((await z.doe(ledenbestandLaatste)).body.laatste, null, 'een droogloop laat niets na');
  assert.equal((await tekst(ledenbestandLezen, '?uitvoeren=1')).status, 200);
  const { laatste } = (await z.doe(ledenbestandLaatste)).body;
  assert.deepEqual([laatste.nieuw, laatste.gewijzigd, laatste.ouders, laatste.ploegen, laatste.door], [2, 1, 1, 2, 'Bea Baas']);
  assert.match(laatsteHtml(laatste), /2 nieuwe personen, 1 aangepast, 1 ouder gekoppeld, 2 in een ploeg gezet/);

  z.s.exec(`UPDATE personen SET gemeente = 'Gent' WHERE id = 'kim'`);
  assert.equal((await z.doe(ledenbestandTerug, { id: laatste.id + 1 })).status, 409);
  assert.equal((await z.doe(ledenbestandTerug, { id: laatste.id })).status, 200);
  assert.deepEqual(z.een(`SELECT voornaam, tel_gsm, geboortedatum, geboortedatum_bron, naam_bron, gemeente FROM personen WHERE id = 'kim'`),
    { voornaam: 'Kim', tel_gsm: null, geboortedatum: '2013-01-01', geboortedatum_bron: 'vbl', naam_bron: 'afgeleid', gemeente: 'Gent' });
  assert.deepEqual(z.alle(`SELECT team_guid FROM team_spelers`), [{ team_guid: 'T1' }]);
  assert.equal(z.een('SELECT count(*) AS n FROM ouder_kind').n, 0);
  assert.deepEqual(z.een(`SELECT actief, inactief_sinds IS NOT NULL AS sinds FROM personen WHERE voornaam = 'Nora'`), { actief: 0, sinds: 1 }, 'niet wissen, wel op te verwijderen');
  assert.deepEqual([(await z.doe(ledenbestandLaatste)).body.laatste, z.een('SELECT wijziging AS w FROM ledenbestand_invoer').w], [null, '{}']);
});

// --- Aanduidingen van een maand ------------------------------------------------

test('een maand vrijgeven: eerst tonen, enkel wat nog komt, en één bericht per official', async () => {
  const z = zetKlaar();
  z.s.exec(`
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES
      (1, 'W1', 'T1', '${S}', '${dag(-1)}', '10:00', 1, 'Voorbij'), (2, 'W2', 'T1', '${S}', '${dag(1)}', '10:00', 1, 'Diest'), (3, 'W3', 'T1', '${S}', '${dag(60)}', '10:00', 1, 'Gent');
    INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id, status) VALUES (1, 'kim', 'toegewezen'), (2, 'kim', 'toegewezen'), (3, 'kim', 'toegewezen'), (2, 'mia', 'toegewezen'), (3, 'mia', 'vrijgegeven');
  `);
  const stand = () => z.alle(`SELECT wedstrijd_id AS w, persoon_id AS p FROM officials_aanduidingen WHERE status = 'toegewezen' ORDER BY 1, 2`).map((r) => `${r.w}${r.p}`);
  const proef = (await z.doe(vrijgevenPeriode, {})).body;
  assert.deepEqual([proef.uitgevoerd, proef.aanduidingen, proef.wedstrijden, proef.officials], [false, 3, 2, 2]);
  assert.equal(stand().length, 4, 'nog niets gewijzigd');
  assert.equal((await z.doe(vrijgevenPeriode, { maand: 'juni' })).status, 400);
  const maand = dag(60).slice(0, 7);
  assert.equal((await z.doe(vrijgevenPeriode, { maand, uitvoeren: true, verwittigen: false })).body.verwittigd, 0);
  assert.deepEqual([stand(), z.uitgaand.length], [['1kim', '2kim', '2mia'], 0]);
  assert.equal((await z.doe(vrijgevenPeriode, { uitvoeren: true })).body.verwittigd, 2);
  assert.deepEqual(stand(), ['1kim'], 'wat gefloten is, blijft voor de vergoeding');
  assert.equal(z.een(`SELECT count(*) AS n FROM berichten WHERE soort = 'vrijgave'`).n, 2);
});

// --- Cijfers -------------------------------------------------------------------

test('cijfers voor het bestuur: aantallen, geen enkele naam of testpersoon', async () => {
  const z = zetKlaar();
  z.s.exec(`
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 1);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim2', 'T2', '${S}'), ('proef', 'T1', '${S}'), ('kim', 'T1', '2025-26'), ('mia', 'T1', '2025-26');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES (1, 'T1', '${S}', '${dag(0)}', '18:00', '19:00', 'gepland'), (2, 'T1', '${S}', '${dag(0)}', '18:00', '19:00', 'afgelast');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, vaststelling_status) VALUES ('training', 1, 'T1', '${S}', 'kim', 'SPELER', 'aanwezig'), ('training', 1, 'T1', '${S}', 'kim2', 'SPELER', 'afwezig');
  `);
  const c = (await z.doe(cijfersTonen)).body;
  assert.deepEqual([c.spelers, c.ploegen, c.vergelijk], [2, 2, { vorig: 2, bleven: 1, nieuw: 1 }]);
  assert.deepEqual(c.categorieen, [{ categorie: 'G08', ploegen: 1, spelers: 1 }, { categorie: 'G14', ploegen: 1, spelers: 1 }]);
  assert.deepEqual(c.maanden, [{ maand: dag(0).slice(0, 7), trainingen: 1, opkomst: 50 }]);
  assert.ok(!/Kim|Mia|Bea|@/.test(JSON.stringify(c)));
  assert.match(cijfersHtml(c), /value="50"/);
  assert.match(cijfersHtml({ ...c, vergelijk: null, categorieen: [], maanden: [] }), /vergelijken kan nog niet/);
});

test('cijfers voor Give & Go: trainingen per week, meisjes, diploma’s en nieuwe spelers vanaf U14', async () => {
  const z = zetKlaar();
  z.s.exec(`
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd) VALUES ('M', '${S}', 'Club M12 A', 'M12 A', 'M12', 1), ('D', '${S}', 'Club DSE A', 'Dames', 'DSE', 1), ('X', '${S}', 'Weg', 'Weg', 'M16', 0);
    INSERT INTO personen (id, voornaam) VALUES ('dana', 'Dana');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', '2025-26'), ('kim2', 'T1', '${S}'), ('kim2', 'D', '${S}'), ('dana', 'D', '${S}'), ('mia', 'M', '${S}');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('mia', 'COACH', 'T1', '${S}'), ('mia', 'COACH', 'M', '${S}'), ('baas', 'COACH', 'M', '${S}'), ('kim', 'COACH', 'M', '2025-26');
    UPDATE personen SET diploma = 'initiator' WHERE id = 'mia';
    -- Een week met drie (maandag, dinsdag, zondag) en een met twee; de afgelaste telt niet, en haar week ook niet.
    INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, status) VALUES ('T1', '${S}', '2026-09-07', '18:00', '19:00', 'gepland'), ('T1', '${S}', '2026-09-08', '18:00', '19:00', 'gepland'), ('T1', '${S}', '2026-09-13', '18:00', '19:00', 'gepland'),
      ('T1', '${S}', '2026-09-14', '18:00', '19:00', 'gepland'), ('T1', '${S}', '2026-09-16', '18:00', '19:00', 'verplaatst'), ('T1', '${S}', '2026-09-23', '18:00', '19:00', 'afgelast'), ('M', '${S}', '2026-09-08', '18:00', '19:00', 'gepland');
  `);
  const { giveengo: g } = (await z.doe(cijfersTonen)).body;
  assert.deepEqual(g.ploegen, [{ ploeg: 'G8 A', perWeek: null }, { ploeg: 'M12 A', perWeek: 1 }, { ploeg: 'G14 A', perWeek: 2.5 }, { ploeg: 'Dames', perWeek: null }]);
  assert.deepEqual(g.meisjes, [{ categorie: 'M12', ploegen: 1 }, { categorie: 'DSE', ploegen: 1 }]);
  assert.deepEqual(g.diplomas, { initiator: 1, onbekend: 1 });
  assert.equal(g.nieuwVanaf14, 2, 'Kimberly telt een keer, ook in twee ploegen; Dana speelt enkel bij de dames; Mia speelt bij U12');
  assert.match(giveEnGoHtml(g), /M12 A<\/td><td>1 \(minder dan 2\)[\s\S]*G14 A<\/td><td>2,5<[\s\S]*Initiator<\/td><td>1<[\s\S]*Nieuwe spelers vanaf U14: <strong>2</);
  z.s.exec(`DELETE FROM team_spelers WHERE seizoen = '2025-26'`);
  const later = (await z.doe(cijfersTonen)).body.giveengo;
  assert.equal(later.nieuwVanaf14, null);
  assert.match(giveEnGoHtml(later), /pas als er twee seizoenen/);
});
