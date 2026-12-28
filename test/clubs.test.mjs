// Een databank per club, gekozen op het adres (S32, 0.85.0).
//
// Het zwaartepunt: met twee clubs komt er nooit iets van de ene bij de andere, ook
// niet voor wie in beide zit, en een adres dat niemand kent komt nergens uit.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createHmac } from 'node:crypto';
import { maakDb } from './d1.mjs';
import standaard, { maakWorker } from '../src/index.js';
import { CLUBS, agendakenmerk, clubVoorAdres, clubVoorCron, clubVoorMail, omgevingVan } from '../src/clubs.js';
import { clubGuid, mailAfzender } from '../src/lib/club.js';
import { afspraken } from '../src/routes/agendalink.js';
import { teamsSync } from '../src/routes/admin/teams.js';
import { brandingVoorstel } from '../src/routes/admin/branding.js';
import { keur, maakSql } from '../tools/nieuwe-club.mjs';

const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), 'utf8');
const GEHEIM = 'een-geheim-voor-de-tests-van-lengte-32';
const token = (email) => {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const kop = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: `sub-${email}`, email, exp: 9e9 })}`;
  return `${kop}.${createHmac('sha256', GEHEIM).update(kop).digest('base64url')}`;
};

const TWEE = [
  { code: 'leuvenbears', binding: 'DB', cron: '0 * * * *', adressen: ['leuvenbears.clubassist.org', 'teamassist.clubassist.org'], uid: 'teamassist.clubassist.org' },
  { code: 'gent', binding: 'DB_GENT', cron: '1 * * * *', adressen: ['gent.clubassist.org'] },
];

/** Ann beheert Leuven en is in Gent enkel speler; Bob beheert Gent en is in Leuven niemand. */
function zetKlaar() {
  const club = (naam, sql) => {
    const db = maakDb();
    db._sqlite.exec(`UPDATE instellingen SET waarde = '${naam}' WHERE sleutel = 'clubnaam'; INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1); ${sql}`);
    return db;
  };
  const leuven = club('Leuven', `INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('p1', 'Ann', 'Aerts', 'ann@x.be'), ('p2', 'Lea', 'Leuven', 'lea@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('p1', 'ADMIN');`);
  const gent = club('Gent', `INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('p1', 'Bob', 'Baas', 'bob@x.be'), ('p2', 'Ann', 'Aerts', 'ann@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('p1', 'ADMIN');`);
  const env = {
    DB: leuven, DB_GENT: gent, SUPABASE_JWT_SECRET: GEHEIM, EXTERN_API_SLEUTEL: 'van-leuven',
    ASSETS: { fetch: async () => new Response('de app') },
  };
  const worker = maakWorker(TWEE);
  const vraag = async (host, pad, wie = null, kop = {}) => {
    const r = await worker.fetch(new Request(`https://${host}${pad}`, { headers: { ...(wie ? { authorization: `Bearer ${token(`${wie}@x.be`)}` } : {}), ...kop } }), env, {});
    const tekst = await r.text();
    let body = null;
    try { body = JSON.parse(tekst); } catch { /* geen JSON */ }
    return { status: r.status, tekst, body };
  };
  return { leuven, gent, env, worker, vraag };
}

test('de lijst van de clubs klopt met wrangler.toml', () => {
  const toml = lees('wrangler.toml').replace(/^\s*#.*$/gm, '');
  const bindings = [...toml.matchAll(/^binding = "([^"]+)"\s*\ndatabase_name/gm)].map((m) => m[1]);
  for (const c of CLUBS) {
    assert.match(c.code, /^[a-z][a-z0-9]+$/, 'ook een subdomein en een stuk van een secret');
    assert.ok(bindings.includes(c.binding), `${c.code}: ${c.binding} staat niet in wrangler.toml`);
    assert.ok(c.adressen.length && c.adressen.every((a) => a === a.toLowerCase()));
  }
  const crons = JSON.parse(/^crons = (\[.*\])/m.exec(toml)[1]);
  assert.deepEqual(crons.sort(), CLUBS.map((c) => c.cron).sort(), 'elke club haar eigen uurwerk');
  assert.ok(crons.length <= 5, 'het gratis plan van Cloudflare kent er vijf');
  for (const veld of ['code', 'binding', 'cron']) assert.equal(new Set(CLUBS.map((c) => c[veld])).size, CLUBS.length, veld);
  const adressen = CLUBS.flatMap((c) => c.adressen);
  assert.equal(new Set(adressen).size, adressen.length);
  assert.equal(CLUBS[0].uid, 'teamassist.clubassist.org', 'verandert dit, dan staat elke afspraak dubbel in iemands agenda');
});

test('het adres kiest de club; een onbekend adres geen enkele zodra er twee zijn', () => {
  const code = (host, clubs = TWEE) => clubVoorAdres(host, clubs)?.code ?? null;
  assert.equal(code('gent.clubassist.org'), 'gent');
  assert.equal(code('GENT.clubassist.org'), 'gent');
  for (const h of ['leuvenbears.clubassist.org', 'teamassist.clubassist.org', 'yoassist.org', 'www.yoassist.org', 'teamassist.iemand.workers.dev', 'localhost']) assert.equal(code(h), 'leuvenbears', h);
  for (const h of ['mechelen.clubassist.org', 'clubassist.org', 'gent.clubassist.org.kwaad.be', 'x', '']) assert.equal(code(h), null, h);
  assert.equal(code('mechelen.clubassist.org', TWEE.slice(0, 1)), 'leuvenbears', 'met één club valt er niets te verwisselen');
});

test('elke club ziet enkel haar eigen personen en rechten', async () => {
  const { vraag } = zetKlaar();
  const mij = async (host, wie) => (await vraag(host, '/api/mij', wie));
  const inLeuven = await mij('teamassist.clubassist.org', 'ann');
  const inGent = await mij('gent.clubassist.org', 'ann');
  assert.match(inLeuven.tekst, /systeem\.beheren/);
  assert.equal(inGent.status, 200);
  assert.doesNotMatch(inGent.tekst, /systeem\.beheren/, 'beheerder in de ene club is dat niet in de andere');
  assert.equal((await vraag('gent.clubassist.org', '/api/admin/personen?zoek=e', 'ann')).status, 403);

  // Zelfde persoon-id in beide databanken: de lijst is toch die van de eigen club.
  const zoek = async (q) => {
    const r = await vraag('gent.clubassist.org', `/api/admin/personen?zoek=${q}`, 'bob');
    assert.equal(r.status, 200);
    return r.tekst;
  };
  assert.match(await zoek('Aerts'), /"Ann"/);
  assert.doesNotMatch(await zoek('Leuven'), /Lea/);
  assert.equal((await mij('teamassist.clubassist.org', 'bob')).status, 403);
  assert.equal((await vraag('gent.clubassist.org', '/api/branding')).body.clubnaam, 'Gent');
  assert.equal((await vraag('leuvenbears.clubassist.org', '/api/branding')).body.clubnaam, 'Leuven');
});

test('een adres zonder club, of een club zonder databank, toont niets', async () => {
  const { vraag, env } = zetKlaar();
  for (const pad of ['/', '/api/branding', '/api/config', '/api/mij']) {
    const r = await vraag('mechelen.clubassist.org', pad, 'ann');
    assert.equal(r.status, 404, pad);
    assert.match(r.tekst, /geen club/);
  }
  delete env.DB_GENT;
  for (const pad of ['/', '/api/mij']) assert.equal((await vraag('gent.clubassist.org', pad, 'bob')).status, 503, pad);
  assert.equal((await vraag('leuvenbears.clubassist.org', '/')).tekst, 'de app', 'de andere club merkt er niets van');
});

test('de pagina zegt dat er geen club is: Cloudflare geeft de bestanden zelf, zonder de Worker', () => {
  assert.match(lees('public/js/app.js'), /toon\('aanmeldmelding', config\.fout \|\|/);
});

test('de omgeving van een club bevat geen databank of sleutel van een andere', async () => {
  const { env, vraag, leuven, gent } = zetKlaar();
  const bijGent = omgevingVan(env, TWEE[1], TWEE);
  assert.equal(bijGent.DB, gent);
  assert.ok(!Object.values(bijGent).includes(leuven));
  assert.equal(bijGent.EXTERN_API_SLEUTEL, undefined);
  const bijLeuven = omgevingVan(env, TWEE[0], TWEE);
  assert.equal(bijLeuven.DB, leuven);
  assert.ok(!Object.values(bijLeuven).includes(gent));
  assert.equal(env.DB_GENT, gent, 'de omgeving zelf blijft wat ze was');

  const extern = (host, sleutel) => vraag(host, '/api/extern/aanduidingen', null, { authorization: `Bearer ${sleutel}` });
  assert.equal((await extern('leuvenbears.clubassist.org', 'van-leuven')).status, 200);
  assert.equal((await extern('gent.clubassist.org', 'van-leuven')).status, 401);
  env.EXTERN_API_SLEUTEL_GENT = 'van-gent';
  assert.equal((await extern('gent.clubassist.org', 'van-gent')).status, 200);
});

test('elk uurwerk doet de taken van één club; een onbekend uurwerk doet niets', async () => {
  const { leuven, gent, env, worker } = zetKlaar();
  const runs = (db) => db._sqlite.prepare('SELECT count(*) AS n FROM taak_runs').get().n;
  const wacht = [];
  const loop = async (cron) => {
    // 5 uur in Brussel: de opkuis, zonder iets van buitenaf nodig te hebben.
    for (let u = 0; u < 24; u += 1) await worker.scheduled({ cron, scheduledTime: Date.UTC(2027, 0, 12, u) }, env, { waitUntil: (p) => wacht.push(p) });
    await Promise.allSettled(wacht);
  };
  const echt = globalThis.fetch;
  globalThis.fetch = async () => new Response('{}', { status: 500 });
  try {
    await loop('7 * * * *');
    assert.deepEqual([runs(leuven), runs(gent)], [0, 0]);
    await loop('1 * * * *');
    assert.equal(runs(leuven), 0);
    assert.ok(runs(gent) > 0);
  } finally {
    globalThis.fetch = echt;
  }
  assert.equal(clubVoorCron(undefined, TWEE), null);
  assert.equal(clubVoorCron('iets', TWEE.slice(0, 1)).code, 'leuvenbears');
});

test('de woensdaglijst komt bij de club waarvoor het adres is', async () => {
  const code = (naar) => clubVoorMail(naar, TWEE).code;
  assert.equal(code('vbl@clubassist.org'), 'leuvenbears', 'het adres dat al ingeschreven is');
  assert.equal(code('vbl-gent@clubassist.org'), 'gent');
  assert.equal(code('VBL+Gent@clubassist.org'), 'gent');
  assert.equal(code('argent@clubassist.org'), 'leuvenbears');
  const { leuven, gent, env, worker } = zetKlaar();
  await worker.email({ from: 'x@y.z', to: 'vbl-gent@clubassist.org', raw: new Blob(['From: x@y.z\r\nSubject: hallo\r\n\r\nx']).stream() }, env, {});
  const regels = (db) => db._sqlite.prepare('SELECT count(*) AS n FROM logboek').get().n;
  assert.equal(regels(leuven), 0);
  assert.equal(regels(gent), 1);
});

test('dezelfde training in twee clubs is in de agenda niet dezelfde afspraak', () => {
  const lijst = { agenda: [{ soort: 'training', id: 12, datum: '2027-01-12', uur: '18:00', voor: { ik: true } }], begeleiding: [] };
  assert.equal(afspraken(lijst)[0].uid, 'training-12@teamassist.clubassist.org');
  assert.equal(afspraken(lijst, agendakenmerk(TWEE[0]))[0].uid, 'training-12@teamassist.clubassist.org');
  assert.equal(afspraken(lijst, agendakenmerk(TWEE[1]))[0].uid, 'training-12@gent.clubassist.org');
});

test('zonder clubnummer haalt de app niets op, en zeker niet van een andere club', async () => {
  const db = maakDb();
  db._sqlite.exec(`UPDATE instellingen SET waarde = '' WHERE sleutel = 'club_guid'`);
  await assert.rejects(clubGuid(db), /clubnummer/);
  let gevraagd = 0;
  const echt = globalThis.fetch;
  globalThis.fetch = async () => { gevraagd += 1; return new Response('{}'); };
  try {
    const ctx = { db, persoon: { id: null }, seizoen: { code: 'S' }, request: new Request('https://x/api', { method: 'POST' }) };
    for (const r of [await teamsSync(ctx), await brandingVoorstel(ctx)]) {
      assert.ok(r.status >= 400 && r.status !== 500);
      assert.match((await r.json()).fout, /clubnummer/);
    }
  } finally {
    globalThis.fetch = echt;
  }
  assert.equal(gevraagd, 0);

  // Commentaar mag de club noemen, de code niet.
  for (const f of readdirSync(new URL('../src', import.meta.url), { recursive: true }).filter((x) => x.endsWith('.js'))) {
    const code = lees(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replaceAll('bijvoorbeeld BVBL1053', '');
    assert.doesNotMatch(code, /BVBL\d{4}|Leuven Bears/, f);
  }
  assert.doesNotMatch(lees('public/index.html'), /Leuven Bears/);
});

test('de afzender is wat ingesteld is, en anders de naam van de club', async () => {
  const db = maakDb();
  assert.equal(await mailAfzender(db), 'TeamAssist <noreply@clubassist.org>');
  const zet = (sleutel, waarde) => db._sqlite.prepare('UPDATE instellingen SET waarde = ? WHERE sleutel = ?').run(waarde, sleutel);
  zet('mail_afzender', '');
  zet('clubnaam', 'Basket "De Ster" <vzw>, Gent');
  assert.equal(await mailAfzender(db), 'Basket De Ster vzw Gent <noreply@clubassist.org>');
  zet('clubnaam', '');
  assert.equal(await mailAfzender(db), 'TeamAssist <noreply@clubassist.org>');
});

test('de SQL voor een nieuwe club: volledig, en ongevaarlijk in een bestaande databank', async () => {
  const gegevens = { code: 'gent', naam: "Basket 't Gent", bond: 'BVBL1234', seizoen: '2026-27', email: 'eva@x.be', voornaam: 'Eva', achternaam: "D'Hondt" };
  assert.deepEqual(keur(gegevens), []);
  const mis = { code: 'Gent!', naam: ' ', bond: '1234', seizoen: '2026-28', email: 'Eva', voornaam: '', achternaam: 'x' };
  assert.equal(keur(mis).length, 6);
  assert.ok(keur({}).length >= 6, 'zonder gegevens geen SQL met undefined');

  const sql = maakSql(lees('schema-kaal.sql'), gegevens);
  assert.doesNotMatch(sql, /^\s*DROP/im);
  const db = maakDb({ metSchema: false });
  db._sqlite.exec(sql);
  assert.equal(db._sqlite.prepare(lees('schema-controle.sql')).all()[0].soort, 'ALLES OK');

  const env = { DB: maakDb(), DB_GENT: db, SUPABASE_JWT_SECRET: GEHEIM };
  const r = await maakWorker(TWEE).fetch(new Request('https://gent.clubassist.org/api/mij', { headers: { authorization: `Bearer ${token('eva@x.be')}` } }), env, {});
  assert.equal(r.status, 200, 'de eerste beheerder kan meteen binnen');
  assert.match(await r.text(), /systeem\.beheren/);
  assert.equal(await clubGuid(db), 'BVBL1234');
  assert.equal(await mailAfzender(db), "Basket 't Gent <noreply@clubassist.org>");
  assert.equal(db._sqlite.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'app_adres'`).get().waarde, 'https://gent.clubassist.org');

  // Per ongeluk in de databank van een bestaande club geplakt.
  const bestaand = new DatabaseSync(':memory:');
  bestaand.exec(lees('schema.sql'));
  bestaand.exec(`INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('p', 'P', 'P', 'p@x.be')`);
  assert.throws(() => bestaand.exec(sql), /already exists/);
  assert.equal(bestaand.prepare('SELECT count(*) AS n FROM personen').get().n, 1);
  assert.equal(bestaand.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'club_guid'`).get().waarde, 'BVBL1125');
});

test('de Worker zelf gebruikt de echte lijst', async () => {
  const r = await standaard.fetch(new Request('https://gent.clubassist.org/api/config'), { DB: maakDb() }, {});
  assert.equal(r.status, 200);
});
