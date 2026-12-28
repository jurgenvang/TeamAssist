// De beveiligingsronde van 0.55.0.
//
// Zoveel mogelijk via de Worker zelf, met een echt ondertekend token: elk gat
// zat tussen twee stukken die elk op zich klopten.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import worker from '../src/index.js';
import { KOPREGELS, beveilig } from '../src/lib/kopregels.js';
import { HOOGSTENS_PER_UUR, logBegrensd } from '../src/lib/logboek.js';
import { pasPersoonAan } from '../src/lib/persoonwijzigen.js';
import { adresUit } from '../src/officials/mime.js';
import { herkenMail, AFZENDER } from '../src/officials/woensdaglijst.js';

const GEHEIM = 'geheim-voor-de-test-minstens-32-tekens-lang';
const T1 = 'BVBL1125J16  2';
const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), 'utf8');

function token(email, sub, exp = Math.floor(Date.now() / 1000) + 3600) {
  const deel = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const kop = `${deel({ alg: 'HS256' })}.${deel({ sub, email, exp })}`;
  return `${kop}.${createHmac('sha256', GEHEIM).update(kop).digest('base64url')}`;
}

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2025-26', 'vorig', 0), ('2026-27', 'dit', 1);
    INSERT INTO teams (guid, seizoen, naam, selectie_aan) VALUES ('${T1}', '2025-26', 'J16', 1), ('${T1}', '2026-27', 'J16', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES
      ('p-oud', 'Oude', 'Coach', 'oud@x.be'), ('p-nu', 'Nieuwe', 'Coach', 'nu@x.be'),
      ('p-baas', 'De', 'Baas', 'baas@x.be'), ('p-speler', 'Speler', 'Een', 'speler@x.be'),
      ('p-ander', 'Ander', 'Lid', 'ander@x.be');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen, bron) VALUES
      ('p-oud', 'COACH', '${T1}', '2025-26', 'club'), ('p-nu', 'COACH', '${T1}', '2026-27', 'club'),
      ('p-baas', 'ADMIN', NULL, NULL, 'club');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('p-speler', '${T1}', '2026-27');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, locatie_tekst)
         VALUES (1, '${T1}', '2026-27', '2026-09-10', '18:30', '20:00', 'A');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis)
         VALUES (1, 'W1', '${T1}', '2026-27', '2026-09-12', '10:30', 1);
    INSERT INTO wedstrijdtaken (id, wedstrijd_id, taak, persoon_id) VALUES (1, 1, 'klok', 'p-ander');
  `);
  return db;
}

const envVan = (db, extra) => ({ DB: db, SUPABASE_JWT_SECRET: GEHEIM, SUPABASE_URL: 'https://x.supabase.co', ...extra });

function roep(db, email, pad, body, sub = `sub-${email}`) {
  return worker.fetch(new Request(`https://teamassist.clubassist.org${pad}`, {
    method: body ? 'POST' : 'GET',
    headers: email ? { authorization: `Bearer ${token(email, sub)}` } : {},
    body: body ? JSON.stringify(body) : undefined,
  }), envVan(db), {});
}
const status = async (...a) => (await roep(...a)).status;

// --- 1. rechten van een ander seizoen ---------------------------------------------

const ACTIVITEIT_ROUTES = [
  ['/api/admin/aanwezigheid?soort=training&activiteit=1'],
  ['/api/admin/aanwezigheid/vaststellen', { soort: 'training', activiteit_id: 1, persoon_id: 'p-speler', status: 'aanwezig' }],
  ['/api/admin/aanwezigheid/uitsluiten', { soort: 'training', activiteit_id: 1, persoon_id: 'p-speler', uitgesloten: true, reden: 'x' }],
  ['/api/admin/selectie', { wedstrijd_id: 1, persoon_ids: ['p-speler'] }],
  ['/api/admin/selectie/publiceren', { wedstrijd_id: 1 }],
  ['/api/admin/wedstrijdtaken?wedstrijd_id=1'],
  ['/api/admin/wedstrijdtaken/kandidaten?wedstrijd_id=1'],
  ['/api/admin/wedstrijdtaken/toewijzen', { wedstrijdtaak_id: 1, persoon_id: 'p-ander' }],
];

test('een coach van vorig seizoen komt met ?seizoen= niet aan dit seizoen', async () => {
  for (const [pad, body] of ACTIVITEIT_ROUTES) {
    const db = zetKlaar();
    const oud = `${pad}${pad.includes('?') ? '&' : '?'}seizoen=2025-26`;
    assert.equal(await status(db, 'oud@x.be', oud, body), 403, `${pad}: de oude coach`);
    assert.equal(await status(db, 'nu@x.be', pad, body), 200, `${pad}: de coach van nu`);
    assert.equal(await status(db, 'ander@x.be', pad, body), 403, `${pad}: een lid zonder rol`);
    assert.equal(await status(db, 'baas@x.be', oud, body), 200, `${pad}: een beheerder in elk seizoen`);
  }
});

test('een gemeld probleem gaat enkel naar de begeleiding van dit seizoen', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('bericht_modus', 'normaal')
                     ON CONFLICT (sleutel) DO UPDATE SET waarde = 'normaal'`);
  const aan = [];
  const oud = globalThis.fetch;
  globalThis.fetch = async (url, opties) => {
    aan.push(JSON.parse(opties.body).to);
    return new Response('{"id":"1"}');
  };
  try {
    const r = await worker.fetch(new Request('https://x/api/admin/wedstrijdtaken/probleem', {
      method: 'POST', headers: { authorization: `Bearer ${token('ander@x.be', 'sub-a')}` },
      body: JSON.stringify({ wedstrijdtaak_id: 1, reden: 'ziek' }),
    }), envVan(db, { RESEND_API_KEY: 'x' }), {});
    assert.equal(r.status, 200);
  } finally {
    globalThis.fetch = oud;
  }
  assert.deepEqual(aan.flat(), ['nu@x.be']);
});

// --- 2. een ander e-mailadres -------------------------------------------------------

test('een nieuw adres sluit het oude meteen af en laat het nieuwe binnen', async () => {
  const db = zetKlaar();
  assert.equal(await status(db, 'speler@x.be', '/api/mij'), 200);
  assert.equal(await status(db, 'baas@x.be', '/api/admin/persoon', { id: 'p-speler', email: 'Nieuw@X.be' }), 200);

  assert.equal(await status(db, 'speler@x.be', '/api/mij'), 403, 'de oude mailbox');
  assert.equal(await status(db, 'nieuw@x.be', '/api/mij'), 200, 'de nieuwe, ook met een hoofdletter ingevuld');
  assert.deepEqual(
    db._sqlite.prepare(`SELECT sub, email FROM accounts WHERE persoon_id = 'p-speler'`).all().map((r) => ({ ...r })),
    [{ sub: 'sub-nieuw@x.be', email: 'nieuw@x.be' }]
  );
});

test('een adres dat van persoon wisselt, brengt het account mee naar de nieuwe', async () => {
  const db = zetKlaar();
  await roep(db, 'speler@x.be', '/api/mij');
  await roep(db, 'ander@x.be', '/api/mij');
  db._sqlite.exec(`UPDATE personen SET email = NULL WHERE id = 'p-speler';
                   UPDATE personen SET email = 'speler@x.be' WHERE id = 'p-ander';`);
  const r = await roep(db, 'speler@x.be', '/api/mij');
  assert.equal(r.status, 200);
  assert.equal((await r.json()).persoon.id, 'p-ander');
});

test('wie bij Supabase opnieuw werd aangemaakt, raakt gewoon binnen', async () => {
  const db = zetKlaar();
  await roep(db, 'speler@x.be', '/api/mij', null, 'sub-1');
  assert.equal(await status(db, 'speler@x.be', '/api/mij', null, 'sub-2'), 200);
});

test('het adres van de enige beheerder kan niet wijzigen, van een van twee wel', async () => {
  const db = zetKlaar();
  assert.match((await pasPersoonAan(db, 'p-baas', { email: 'tikfuot@x.be' })).fout, /enige beheerder/);
  assert.equal((await pasPersoonAan(db, 'p-baas', { email: null })).fout?.includes('enige beheerder'), true, 'ook niet wissen');
  assert.deepEqual((await pasPersoonAan(db, 'p-baas', { email: 'BAAS@x.be', voornaam: 'Den' })).gewijzigd, ['voornaam'], 'de rest wel');
  assert.deepEqual((await pasPersoonAan(db, 'p-nu', { email: 'n@x.be' })).gewijzigd, ['email']);

  const tweede = (id) => db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol, bron) VALUES ('${id}', 'ADMIN', 'club')`);
  tweede('p-oud');
  db._sqlite.exec(`UPDATE personen SET actief = 0 WHERE id = 'p-oud'`);
  assert.ok((await pasPersoonAan(db, 'p-baas', { email: 'b@x.be' })).fout, 'een inactieve telt niet');
  db._sqlite.exec(`UPDATE personen SET actief = 1 WHERE id = 'p-oud'`);
  assert.deepEqual((await pasPersoonAan(db, 'p-baas', { email: 'b@x.be' })).gewijzigd, ['email']);
});

// --- 3. de mailbox van de app --------------------------------------------------------

test('enkel de bond en Gmail kunnen een bevestiging laten doorsturen', () => {
  const soort = (van) => herkenMail({ van, onderwerp: 'Bevestig je account', tekstdelen: [] }).soort;
  assert.equal(soort('Boef <boef@elders.be>'), 'onbekend');
  assert.equal(soort(`"<${AFZENDER}>" <boef@elders.be>`), 'onbekend', 'een adres in de naam telt niet');
  assert.equal(soort(`Bond <${AFZENDER}>`), 'bevestiging');
  assert.equal(soort('Gmail Team <forwarding-noreply@google.com>'), 'bevestiging');
  assert.equal(adresUit('kaal@x.be'), 'kaal@x.be');
});

// --- 4. het logboek --------------------------------------------------------------------

test('wie niet aangemeld is, kan het logboek niet vullen', async () => {
  const db = zetKlaar();
  const env = envVan(db);
  const vraag = (pad, opties) => worker.fetch(new Request(`https://x${pad}`, opties), env, {});
  for (let i = 0; i < 20; i += 1) {
    await vraag('/api/mij', { headers: { authorization: 'Bearer a.b.c' } });
    await vraag('/api/aanmeldlink', { method: 'POST', body: '{"email":"x@y.z"}' });
    await worker.email({ from: 'x@y.z', to: 'a@b.c', raw: new Blob(['From: x@y.z\r\nSubject: hallo\r\n\r\nx']).stream() }, env, {});
  }
  const per = db._sqlite.prepare(`SELECT wat, count(*) AS n FROM logboek GROUP BY wat ORDER BY wat`).all();
  assert.deepEqual(per.map((r) => r.wat), ['aanvraag voor een onbekend adres', 'token geweigerd', 'woensdaglijst: mail genegeerd']);
  assert.ok(per.every((r) => r.n === HOOGSTENS_PER_UUR), JSON.stringify(per));
});

test('een vervallen token: 401 zodat de app vernieuwt, en geen fout in het logboek', async () => {
  const db = zetKlaar();
  const vraag = (t) => worker.fetch(new Request('https://x/api/mij', { headers: { authorization: `Bearer ${t}` } }), envVan(db), {});
  const oud = token('baas@x.be', 'sub-baas', Math.floor(Date.now() / 1000) - 60);
  const fouten = () => db._sqlite.prepare(`SELECT details FROM logboek WHERE wat = 'token geweigerd'`).all().map((r) => r.details);
  assert.equal((await vraag(oud)).status, 401);
  assert.deepEqual(fouten(), []);
  // Vervallen én vervalst blijft wel een fout: de handtekening gaat voor.
  const plek = oud.lastIndexOf('.') + 1;
  assert.equal((await vraag(`${oud.slice(0, plek)}${oud[plek] === 'A' ? 'B' : 'A'}${oud.slice(plek + 1)}`)).status, 401);
  assert.deepEqual(fouten(), ['handtekening klopt niet']);
});

test('de grens geldt per soort regel en per uur, en de laatste zegt het', async () => {
  const db = zetKlaar();
  for (let i = 0; i < 9; i += 1) await logBegrensd(db, { soort: 'fout', wat: 'a', details: 'd' });
  assert.equal(await logBegrensd(db, { soort: 'fout', wat: 'b' }), true);
  const details = db._sqlite.prepare(`SELECT details FROM logboek WHERE wat = 'a' ORDER BY id`).all().map((r) => r.details);
  assert.deepEqual(details.slice(0, 4), ['d', 'd', 'd', 'd']);
  assert.match(details[4], /^d — .*staan er niet bij$/);
  db._sqlite.exec(`UPDATE logboek SET tijdstip = datetime('now', '-61 minutes')`);
  assert.equal(await logBegrensd(db, { soort: 'fout', wat: 'a' }), true, 'na een uur weer wel');
});

// --- 5. de headers ----------------------------------------------------------------------

test('elk antwoord van de Worker draagt de headers', async () => {
  const db = zetKlaar();
  const ASSETS = { fetch: async () => new Response('x', { headers: { 'cache-control': 'public, max-age=0' } }) };
  const los = (pad, headers) => worker.fetch(new Request(`https://x${pad}`, { headers }), envVan(db, { ASSETS }), {});
  const antwoorden = {
    publiek: await los('/api/config'), onbekend: await los('/api/bestaat-niet'), geweigerd: await los('/api/mij'),
    gelukt: await roep(db, 'nu@x.be', '/api/mij'), bestand: await los('/iets'),
  };
  for (const [naam, a] of Object.entries(antwoorden)) {
    for (const [kop, waarde] of Object.entries(KOPREGELS)) assert.equal(a.headers.get(kop), waarde, `${naam}: ${kop}`);
    assert.equal(a.headers.get('cache-control'), naam === 'bestand' ? 'public, max-age=0' : 'no-store', naam);
  }
  const kaal = { fetch: async () => new Response('x') };
  const los2 = await worker.fetch(new Request('https://x/iets'), envVan(db, { ASSETS: kaal }), {});
  assert.equal(los2.headers.get('cache-control'), null, 'een bestand zonder regel krijgt er geen');
  // Een route die zelf over het bewaren beslist, houdt haar keuze.
  assert.equal(beveilig(new Response('', { headers: { 'cache-control': 'no-cache' } })).headers.get('cache-control'), 'no-cache');
  assert.equal(beveilig(new Response('', { status: 404 })).status, 404);

  // Ook een onverwachte fout.
  db._sqlite.exec('PRAGMA foreign_keys = OFF; DROP TABLE seizoenen');
  const stuk = await roep(db, 'nu@x.be', '/api/mij');
  assert.equal(stuk.status, 500);
  assert.equal(stuk.headers.get('x-frame-options'), 'DENY');
});

test('public/_headers zegt hetzelfde als kopregels.js', () => {
  const regels = lees('public/_headers').split('\n').filter((r) => r.trim() && !r.startsWith('#'));
  assert.equal(regels[0], '/*');
  const alsObject = (lijst) => Object.fromEntries(lijst.map((r) => [r.trim().split(': ')[0], r.trim().split(': ').slice(1).join(': ')]));
  const eind = regels.findIndex((r, i) => i && r.startsWith('/'));
  assert.deepEqual(alsObject(regels.slice(1, eind)), KOPREGELS);

  // Enkel de kalender voor de clubwebsite mag in een kader op een andere site (0.88.0).
  const rest = regels.slice(eind);
  assert.deepEqual(rest.filter((r) => r.startsWith('/')), ['/wedstrijden', '/wedstrijden.html']);
  const eigen = rest.filter((r) => !r.startsWith('/')).map((r) => r.trim());
  assert.deepEqual([...new Set(eigen)].map((r) => r.split(':')[0]), ['! x-frame-options', '! content-security-policy', 'content-security-policy']);
  assert.equal(eigen.at(-1), `content-security-policy: ${KOPREGELS['content-security-policy'].replace(' https://*.supabase.co', '').replace("frame-ancestors 'none'", 'frame-ancestors *')}`);
});

test('geen code of stijl in de pagina zelf: de CSP zou ze blokkeren', () => {
  const csp = KOPREGELS['content-security-policy'];
  assert.ok(!csp.includes('unsafe'), 'geen unsafe-inline of unsafe-eval');
  const bestanden = ['index.html', 'handleiding.html', 'privacy.html', 'antwoord.html', 'wedstrijden.html'].map((f) => `public/${f}`);
  for (const f of readdirSync(new URL('../public/js', import.meta.url), { recursive: true })) {
    if (String(f).endsWith('.js')) bestanden.push(`public/js/${f}`);
  }
  for (const f of bestanden) {
    const tekst = lees(f);
    assert.doesNotMatch(tekst, /<script(?![^>]*\ssrc=)[^>]*>/, `${f}: script in de pagina`);
    assert.doesNotMatch(tekst, /<style|<[a-z][^>]*\sstyle=["']/, `${f}: stijl in de pagina`);
    assert.doesNotMatch(tekst, /<[a-z][^>]*\son[a-z]+=["']/, `${f}: een handler in de pagina`);
  }
});

// --- 6. enkel de eigen ploeg ---------------------------------------------------------------

test('een coach noteert niets bij wie niet in zijn ploeg speelt', async () => {
  const db = zetKlaar();
  for (const [pad, extra] of [['vaststellen', { status: 'aanwezig' }], ['uitsluiten', { uitgesloten: true, reden: 'x' }]]) {
    const body = { soort: 'training', activiteit_id: 1, persoon_id: 'p-ander', ...extra };
    assert.equal(await status(db, 'nu@x.be', `/api/admin/aanwezigheid/${pad}`, body), 400, pad);
  }
  // Ook niet als hij er vorig jaar in speelde.
  db._sqlite.exec(`INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('p-ander', '${T1}', '2025-26')`);
  assert.equal(await status(db, 'nu@x.be', '/api/admin/aanwezigheid/vaststellen',
    { soort: 'training', activiteit_id: 1, persoon_id: 'p-ander', status: 'aanwezig' }), 400);
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM aanwezigheden').get().n, 0);
});
