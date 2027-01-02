// Aanmelden in eigen beheer (M19, 0.96.0): de code, de link, de sessie en het overzetten van wie
// bij Supabase aangemeld was. Alles door de Worker.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { hash } from './aanmelden.mjs';
import { maakWorker } from '../src/index.js';
import { COOKIE, HOOGSTENS, toestelnaam } from '../src/lib/sessies.js';
import { MINUTEN, POGINGEN, nieuweCode } from '../src/lib/aanmeldcodes.js';
import { LINKS_PER_DAG, LINKS_PER_UUR, normaliseerEmail } from '../src/routes/aanmeldlink.js';
import { kuisSessiesOp } from '../src/lib/opkuis.js';
import { toestellenHtml } from '../public/js/schermen/toestellen.js';
import { TOESTELLEN } from '../src/routes/push.js';
import { HOOGSTENS_PER_UUR } from '../src/lib/logboek.js';
import { voerHartslagUit } from '../src/lib/hartslag.js';

const APP = 'https://teamassist.clubassist.org';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

function zetKlaar({ env: extra = {} } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, taal) VALUES ('mia', 'Mia', 'Mama', 'mia@x.be', 'nl'), ('fay', 'Fay', 'Frans', 'fay@x.be', 'fr'), ('baas', 'Bea', 'Baas', 'baas@x.be', 'nl');
    INSERT INTO personen (id, voornaam, achternaam, email, actief) VALUES ('weg', 'Weg', 'Gegaan', 'weg@x.be', 0);
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    UPDATE personen SET taal_gekozen = 1;
  `);
  const env = { DB: db, RESEND_API_KEY: 'x', ASSETS: { fetch: async () => new Response('') }, ...extra };
  const mails = [];
  const supa = [];
  const stand = { resend: 200, supa: async () => new Response('{}', { status: 500 }) };
  const worker = maakWorker();
  const wissel = async (doe) => {
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      if (String(url).includes('supabase')) { supa.push([String(url), JSON.parse(o.body)]); return stand.supa(); }
      if (stand.traag) await new Promise((r) => setTimeout(r, 5));
      if (stand.resend === 200) mails.push(JSON.parse(o.body));
      return new Response('{"id":"1"}', { status: stand.resend });
    };
    try { return await doe(); } finally { globalThis.fetch = oud; }
  };
  /** Een browser: onthoudt haar cookies zoals een echte. */
  const browser = (kop = {}) => {
    const potje = new Map();
    const vraag = async (pad, body = null, extraKop = {}) => {
      const r = await wissel(() => worker.fetch(new Request(`${APP}${pad}`, {
        method: body ? 'POST' : 'GET', ...(body ? { body: JSON.stringify(body) } : {}),
        headers: { ...(potje.size ? { cookie: [...potje].map(([k, v]) => `${k}=${v}`).join('; ') } : {}), ...kop, ...extraKop },
      }), env, {}));
      const koekjes = r.headers.getSetCookie();
      for (const c of koekjes) {
        const [, naam, waarde] = /^([^=]+)=([^;]*)/.exec(c);
        if (/Max-Age=0/.test(c)) potje.delete(naam); else potje.set(naam, waarde);
      }
      return { status: r.status, koekjes, body: await r.json().catch(() => null) };
    };
    const mail = async (email) => { s.exec(`UPDATE personen SET laatste_aanmeldlink = NULL`); return (await vraag('/api/aanmeldlink', { email })).body.poging; };
    return { potje, vraag, mail, aan: async () => (await vraag('/api/mij')).status === 200 };
  };
  const laatste = () => { const m = mails.at(-1); return { m, code: m.text.match(/^\d{6}$/m)?.[0], link: m.text.match(/#aanmelden=(\w+)/)?.[1] }; };
  const rijen = (tabel) => s.prepare(`SELECT * FROM ${tabel} ORDER BY rowid`).all();
  const log = (wat) => s.prepare(`SELECT * FROM logboek WHERE wat LIKE ? ORDER BY id`).all(wat);
  /** Meteen aangemeld, langs de gewone weg. */
  const binnen = async (email, kop) => {
    const b = browser(kop);
    const poging = await b.mail(email);
    assert.equal((await b.vraag('/api/sessie/start', { code: laatste().code, pogingen: [poging] })).status, 200, email);
    return b;
  };
  return { db, s, env, mails, supa, stand, worker, wissel, browser, laatste, rijen, log, binnen };
}

// --- de mail -------------------------------------------------------------------------

test('een gekend adres krijgt een code en een link, in zijn taal; het geheim van de browser staat er niet in', async () => {
  const z = zetKlaar();
  const poging = await z.browser().mail(' Mia@X.be ');
  const { m, code, link } = z.laatste();
  assert.deepEqual([m.to].flat(), ['mia@x.be']);
  assert.equal(m.subject, `${code} is je code voor TeamAssist`);
  assert.match(m.text, new RegExp(`^Aanmelden: ${APP}/#aanmelden=[0-9a-f]{64}$`, 'm'));
  assert.match(m.html, new RegExp(`font-size:32px[^>]*>${code}<`));
  assert.match(m.html, /href="[^"]*aanmelden[^"]*"[^>]*>Aanmelden</);
  assert.ok(!JSON.stringify(m).includes(poging));
  await z.browser().mail('fay@x.be');
  assert.match(z.laatste().m.subject, /^\d{6} est ton code pour TeamAssist$/);
  assert.doesNotMatch(z.laatste().m.text, /Typ ze|Vroeg je|Aanmelden/);
  // Wat er in de databank en het logboek staat, opent niets.
  const alles = JSON.stringify([z.rijen('aanmeldcodes'), z.rijen('logboek'), z.rijen('berichten')]);
  for (const geheim of [code, link, poging]) assert.ok(!alles.includes(geheim), geheim);
  assert.equal(normaliseerEmail('  A@B.C '), 'a@b.c');
});

test('het antwoord is voor elk adres hetzelfde, en enkel een actief lid krijgt een mail', async () => {
  const z = zetKlaar();
  for (const email of ['mia@x.be', 'vreemd@x.be', 'weg@x.be', 'geen adres', undefined]) {
    const { status, body, koekjes } = await z.browser().vraag('/api/aanmeldlink', { email });
    assert.deepEqual([status, Object.keys(body), body.poging.length, koekjes], [200, ['boodschap', 'poging'], 32, []], String(email));
  }
  assert.equal(z.mails.length, 1);
  assert.equal(z.rijen('aanmeldcodes').length, 1, 'ook in de databank komt er niets van een vreemde');
  assert.ok(!JSON.stringify(z.rijen('logboek')).includes('vreemd@x.be'));
});

test('de mail vertrekt ook als de berichten uit staan of omgeleid worden', async () => {
  for (const modus of ['uit', 'omleiden']) {
    const z = zetKlaar();
    z.s.exec(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('bericht_modus', '${modus}'), ('bericht_omleidadres', 'test@x.be'), ('mail_daggrens', '0')`);
    await z.browser().mail('mia@x.be');
    assert.deepEqual([z.laatste().m.to].flat(), ['mia@x.be'], modus);
  }
});

test('één mail per minuut, vijf per uur en twaalf per dag; drie tikken tegelijk geven er één', async () => {
  const z = zetKlaar();
  z.stand.traag = true;
  const b = z.browser();
  await Promise.all([1, 2, 3].map(() => b.vraag('/api/aanmeldlink', { email: 'mia@x.be' })));
  assert.equal(z.mails.length, 1);
  z.stand.traag = false;
  await b.vraag('/api/aanmeldlink', { email: 'mia@x.be' });
  assert.equal(z.mails.length, 1);
  for (let i = 0; i < LINKS_PER_UUR + 1; i += 1) await b.mail('mia@x.be');
  assert.equal(z.mails.length, LINKS_PER_UUR);
  assert.equal(z.log('te veel aanmeldmails%').length, 2, 'een beheerder ziet het');
  for (let ronde = 0; ronde < 3; ronde += 1) {
    z.s.exec(`UPDATE logboek SET tijdstip = datetime(tijdstip, '-2 hours')`);
    for (let i = 0; i < LINKS_PER_UUR; i += 1) await b.mail('mia@x.be');
  }
  assert.equal(z.mails.length, LINKS_PER_DAG);
});

test('vertrekt de mail niet, dan zegt het logboek dat en krijgt IT één melding; opnieuw proberen kan meteen', async () => {
  const z = zetKlaar();
  z.stand.resend = 500;
  const eerst = await z.browser().vraag('/api/aanmeldlink', { email: 'mia@x.be' });
  assert.equal(eerst.status, 200, 'naar buiten blijft het antwoord gelijk');
  await z.browser().vraag('/api/aanmeldlink', { email: 'mia@x.be' });
  assert.deepEqual(z.log('aanmeldlink niet verstuurd').map((r) => [r.wie, r.afgehandeld]), [['mia', 0], ['mia', 0]]);
  assert.equal(z.log('aanmeldmail stuk%').length, 1);
  z.stand.resend = 200;
  await z.browser().vraag('/api/aanmeldlink', { email: 'mia@x.be' });
  assert.equal(z.mails.length, 1);
});

// --- de code -------------------------------------------------------------------------

test('een code is zes cijfers, ook met nullen vooraan', () => {
  for (let i = 0; i < 300; i += 1) assert.match(nieuweCode(), /^\d{6}$/);
  const echt = crypto.getRandomValues;
  const reeks = [4294967295, 4294000000, 42];
  crypto.getRandomValues = (a) => { a[0] = reeks.shift(); return a; };
  try { assert.equal(nieuweCode(), '000042', 'wat boven de grens valt, zou sommige codes bevoordelen'); } finally { crypto.getRandomValues = echt; }
});

test('de code werkt één keer, en enkel in de browser die ze vroeg', async () => {
  const z = zetKlaar();
  const b = z.browser({ 'user-agent': IPHONE });
  const poging = await b.mail('mia@x.be');
  const { code } = z.laatste();
  const dief = z.browser();
  const andere = await dief.mail('vreemd@x.be');
  for (const pogingen of [[], [andere], undefined, 'x', [null]]) assert.equal((await dief.vraag('/api/sessie/start', { code, pogingen })).status, 401);
  const uit = await b.vraag('/api/sessie/start', { code, pogingen: [andere, poging] });
  assert.deepEqual([uit.status, uit.body], [200, { ok: true }]);
  assert.equal((await b.vraag('/api/mij')).body.persoon.id, 'mia');
  assert.equal((await z.browser().vraag('/api/sessie/start', { code, pogingen: [poging] })).status, 401, 'op');
  assert.equal(z.rijen('aanmeldcodes').length, 0);
  assert.deepEqual(z.log('aangemeld').map((r) => [r.wie, r.details]), [['mia', 'iPhone, Safari']]);
});

test('na vijf foute pogingen werkt de code niet meer, ook niet als er honderd tegelijk komen', async () => {
  const z = zetKlaar();
  const b = z.browser();
  const poging = await b.mail('mia@x.be');
  const { code } = z.laatste();
  const mis = code === '111111' ? '222222' : '111111';
  for (let i = 0; i < POGINGEN - 1; i += 1) assert.equal((await b.vraag('/api/sessie/start', { code: mis, pogingen: [poging] })).status, 401);
  assert.equal(z.rijen('aanmeldcodes')[0].pogingen, POGINGEN - 1);
  assert.equal((await b.vraag('/api/sessie/start', { code: 'abc', pogingen: [poging] })).status, 401);
  assert.equal(z.rijen('aanmeldcodes')[0].pogingen, POGINGEN - 1, 'geen zes cijfers is geen poging');
  await Promise.all(Array.from({ length: 20 }, () => b.vraag('/api/sessie/start', { code: mis, pogingen: [poging] })));
  assert.equal(z.rijen('aanmeldcodes')[0].pogingen, POGINGEN);
  assert.equal((await b.vraag('/api/sessie/start', { code, pogingen: [poging] })).status, 401);
  assert.equal(z.log('foute of te oude code%').length, HOOGSTENS_PER_UUR, 'een beheerder ziet het, en het logboek loopt niet vol');
});

test('de code uit een vorige mail werkt nog, en een te oude niet', async () => {
  const z = zetKlaar();
  const b = z.browser();
  const p1 = await b.mail('mia@x.be');
  const eerste = z.laatste().code;
  const p2 = await b.mail('mia@x.be');
  assert.equal((await b.vraag('/api/sessie/start', { code: eerste, pogingen: [p1, p2] })).status, 200);
  z.s.exec(`UPDATE aanmeldcodes SET geldig_tot = datetime(geldig_tot, '-${MINUTEN} minutes')`);
  assert.equal((await z.browser().vraag('/api/sessie/start', { code: z.laatste().code, pogingen: [p2] })).status, 401);
});

test('wie intussen geen lid meer is, raakt met zijn code niet binnen', async () => {
  const z = zetKlaar();
  const b = z.browser();
  const poging = await b.mail('mia@x.be');
  z.s.exec(`UPDATE personen SET actief = 0 WHERE id = 'mia'`);
  assert.equal((await b.vraag('/api/sessie/start', { code: z.laatste().code, pogingen: [poging] })).status, 401);
  assert.equal(z.rijen('sessies').length, 0);
});

// --- de link -------------------------------------------------------------------------

test('de link: meteen binnen in dezelfde browser, elders pas na een klik, met het adres erbij', async () => {
  const z = zetKlaar();
  const app = z.browser();
  const poging = await app.mail('mia@x.be');
  const { code, link } = z.laatste();
  const safari = z.browser();
  const vraag = await safari.vraag('/api/sessie/start', { link, pogingen: [] });
  assert.deepEqual([vraag.status, vraag.body, vraag.koekjes], [200, { bevestig: 'mia@x.be' }, []]);
  assert.equal(await safari.aan(), false, 'een mailprogramma dat links opent, meldt niemand aan');
  assert.equal((await safari.vraag('/api/sessie/start', { link, bevestigd: true })).status, 200);
  assert.equal(await safari.aan(), true);
  assert.equal((await z.browser().vraag('/api/sessie/start', { link, bevestigd: true })).status, 401, 'één keer');
  assert.equal((await app.vraag('/api/sessie/start', { code, pogingen: [poging] })).status, 200, 'op een iPhone dient de code nog in de app');

  const b = z.browser();
  const p = await b.mail('mia@x.be');
  assert.deepEqual((await b.vraag('/api/sessie/start', { link: z.laatste().link, pogingen: [p] })).body, { ok: true });
  assert.equal((await b.vraag('/api/sessie/start', { code: z.laatste().code, pogingen: [p] })).status, 401, 'hier is ook de code op');
  await b.mail('mia@x.be');
  z.s.exec(`UPDATE aanmeldcodes SET geldig_tot = datetime('now', '-1 minute')`);
  assert.equal((await b.vraag('/api/sessie/start', { link: z.laatste().link, bevestigd: true })).status, 401, 'te oud');
  for (const stuk of ['x', 7, { a: 1 }]) assert.equal((await z.browser().vraag('/api/sessie/start', { link: stuk, bevestigd: true })).status, 401);
});

// --- de sessie -----------------------------------------------------------------------

test('de cookie: niet te lezen door een script, enkel van dit adres, en in de databank enkel haar afdruk', async () => {
  const z = zetKlaar();
  const b = z.browser();
  const poging = await b.mail('mia@x.be');
  const { koekjes } = await b.vraag('/api/sessie/start', { code: z.laatste().code, pogingen: [poging] });
  const c = koekjes.find((k) => k.startsWith(COOKIE));
  assert.match(c, /^__Host-ta=[0-9a-f]{64}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=34560000$/);
  assert.ok(koekjes.some((k) => /^ta_sessie=; Path=\/api\/sessie\/;.*Max-Age=0$/.test(k)), 'die van vroeger gaat weg');
  const geheim = b.potje.get(COOKIE);
  const [rij] = z.rijen('sessies');
  assert.equal(rij.sleutel_hash, hash(geheim));
  assert.ok(!JSON.stringify(rij).includes(geheim));
  assert.match(z.rijen('accounts')[0].sub, /^eigen:/);
});

test('zonder geldige sessie komt niemand binnen, ook niet met een token van vroeger', async () => {
  const z = zetKlaar();
  const kaal = await z.browser().vraag('/api/mij');
  assert.deepEqual([kaal.status, kaal.body], [401, { fout: 'aanmelden vereist' }]);
  assert.equal((await z.browser({ authorization: `Bearer a.${b64({ sub: 's', email: 'mia@x.be' })}.c` }).vraag('/api/mij')).status, 401);
  const vals = await z.browser({ cookie: `${COOKIE}=${'0'.repeat(64)}` }).vraag('/api/mij');
  assert.deepEqual([vals.status, vals.body.reden], [401, 'verlopen']);
  const b = await z.binnen('mia@x.be');
  const id = z.rijen('sessies')[0].id;
  for (const waarde of [id, z.rijen('sessies')[0].sleutel_hash]) assert.equal((await z.browser({ cookie: `${COOKIE}=${waarde}` }).vraag('/api/mij')).status, 401, 'wat in de databank staat, opent niets');
  z.s.exec(`UPDATE sessies SET geldig_tot = datetime('now', '-1 minute')`);
  assert.equal(await b.aan(), false);
});

test('een ander adres of geen lid meer: de sessie is meteen voorbij, en de opkuis ruimt ze op', async () => {
  for (const sql of [`UPDATE personen SET email = 'nieuw@x.be' WHERE id = 'mia'`, `UPDATE personen SET actief = 0 WHERE id = 'mia'`]) {
    const z = zetKlaar();
    const [b, ander] = [await z.binnen('mia@x.be'), await z.binnen('fay@x.be')];
    z.s.exec(sql);
    assert.equal(await b.aan(), false, sql);
    assert.equal((await b.vraag('/api/sessie/vernieuw', {})).status, 401);
    // Het adres is nu van iemand anders: de oude sessie opent die fiche niet.
    if (sql.includes('nieuw@')) { z.s.exec(`UPDATE personen SET email = 'mia@x.be' WHERE id = 'baas'`); assert.equal(await b.aan(), false); }
    z.s.exec(`INSERT INTO aanmeldcodes (email, doel, poging_hash, code_hash, geldig_tot) VALUES ('a', 'aanmelden', 'p', 'c', datetime('now', '-1 minute')), ('b', 'aanmelden', 'q', 'd', datetime('now', '+1 minute'))`);
    assert.equal(await kuisSessiesOp(z.db), 2);
    assert.deepEqual([z.rijen('sessies').map((r) => r.persoon_id), z.rijen('aanmeldcodes').map((r) => r.email)], [['fay'], ['b']]);
    assert.equal(await ander.aan(), true);
  }
});

test('de termijn schuift op, hoogstens één keer per uur, en ook op een antwoord dat weigert', async () => {
  const z = zetKlaar();
  const b = await z.binnen('mia@x.be');
  assert.deepEqual((await b.vraag('/api/mij')).koekjes, []);
  const terug = () => z.s.exec(`UPDATE sessies SET laatst_gezien = datetime('now', '-2 hours'), geldig_tot = datetime('now', '+3 days'); UPDATE accounts SET laatste_aanmelding = '2020-01-01 00:00:00'`);
  terug();
  const geheim = b.potje.get(COOKIE);
  const { koekjes } = await b.vraag('/api/mij');
  assert.equal(koekjes.length, 1);
  assert.ok(koekjes[0].startsWith(`${COOKIE}=${geheim};`));
  assert.ok(z.s.prepare(`SELECT geldig_tot > datetime('now', '+399 days') AS ja FROM sessies`).get().ja);
  assert.ok(z.rijen('accounts')[0].laatste_aanmelding > '2020-01-02');
  assert.deepEqual((await b.vraag('/api/mij')).koekjes, []);
  terug();
  const geweigerd = await b.vraag('/api/admin/logboek');
  assert.deepEqual([geweigerd.status, geweigerd.koekjes.length], [403, 1]);
});

test('afmelden wist enkel dit toestel, ook in de databank', async () => {
  const z = zetKlaar();
  const [gsm, pc] = [await z.binnen('mia@x.be'), await z.binnen('mia@x.be')];
  const oud = gsm.potje.get(COOKIE);
  assert.equal((await gsm.vraag('/api/sessie/stop', {})).status, 200);
  assert.equal(gsm.potje.has(COOKIE), false);
  assert.equal((await z.browser({ cookie: `${COOKIE}=${oud}` }).vraag('/api/mij')).status, 401, 'een kopie van de cookie dient ook niet meer');
  assert.equal(await pc.aan(), true);
});

test('hoogstens twintig aanmeldingen per persoon: de langst ongebruikte gaat weg', async () => {
  const z = zetKlaar();
  await z.binnen('fay@x.be');
  for (let i = 0; i < HOOGSTENS; i += 1) z.s.exec(`INSERT INTO sessies (id, sleutel_hash, email, persoon_id, laatst_gezien, geldig_tot) VALUES ('o${i}', 'h${i}', 'mia@x.be', 'mia', datetime('now', '-${i + 1} days'), datetime('now', '+1 day'))`);
  const b = await z.binnen('mia@x.be');
  const van = z.rijen('sessies').filter((r) => r.persoon_id === 'mia').map((r) => r.id);
  assert.deepEqual([van.length, van.includes('o19'), van.includes('o18'), await b.aan()], [HOOGSTENS, false, true, true]);
  assert.equal(z.rijen('sessies').filter((r) => r.persoon_id === 'fay').length, 1);
});

test('een verzoek van een andere pagina wijzigt niets, ook niet van een ander adres onder clubassist.org', async () => {
  const z = zetKlaar();
  const b = await z.binnen('mia@x.be');
  const poging = await b.mail('mia@x.be');
  const start = { code: z.laatste().code, pogingen: [poging] };
  for (const kop of [{ 'sec-fetch-site': 'same-site' }, { 'sec-fetch-site': 'cross-site' }, { origin: 'https://ander.clubassist.org' }, { origin: 'null' }]) {
    for (const [pad, body] of [['/api/mij/voorkeuren', { taal: 'fr' }], ['/api/sessie/start', start], ['/api/sessie/vernieuw', {}], ['/api/sessie/stop', {}], ['/api/aanmeldlink', { email: 'mia@x.be' }]]) {
      assert.equal((await b.vraag(pad, body, kop)).status, 403, `${pad} ${JSON.stringify(kop)}`);
    }
  }
  assert.equal(z.s.prepare(`SELECT taal FROM personen WHERE id = 'mia'`).get().taal, 'nl');
  assert.equal((await b.vraag('/api/mij/voorkeuren', { taal: 'fr' }, { 'sec-fetch-site': 'same-origin', origin: APP })).status, 200);
});

test('de naam van een toestel: genoeg om het te herkennen', () => {
  const chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0';
  for (const [ua, naam] of [
    [IPHONE, 'iPhone, Safari'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1', 'iPhone, Chrome'],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chrome} Safari/537.36 Edg/140.0`, 'Windows, Edge'],
    [`Mozilla/5.0 (Linux; Android 10; K) ${chrome} Mobile Safari/537.36`, 'Android, Chrome'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 'Mac, Safari'],
    ['iets raars', null], [null, null],
  ]) assert.equal(toestelnaam(ua), naam, String(ua));
});

// --- waar ben je aangemeld? (S69) -----------------------------------------------------------

test('de lijst: enkel je eigen toestellen, dit vooraan, en zonder iets dat een sessie opent', async () => {
  const z = zetKlaar();
  const [gsm, pc] = [await z.binnen('mia@x.be', { 'user-agent': IPHONE }), await z.binnen('mia@x.be')];
  await z.binnen('fay@x.be');
  z.s.exec(`INSERT INTO sessies (id, sleutel_hash, email, persoon_id, geldig_tot) VALUES ('op', 'h', 'mia@x.be', 'mia', datetime('now', '-1 day'))`);
  const { toestellen } = (await gsm.vraag('/api/mij/toestellen')).body;
  assert.deepEqual(toestellen.map((t) => [t.toestel, t.dit, t.meldingen]), [['iPhone, Safari', true, false], [null, false, false]]);
  assert.deepEqual(Object.keys(toestellen[0]).sort(), ['dit', 'id', 'laatst', 'meldingen', 'sinds', 'toestel']);
  const hashes = z.rijen('sessies').map((r) => r.sleutel_hash).filter((h) => h !== 'h');
  assert.ok(!hashes.some((h) => JSON.stringify(toestellen).includes(h)));

  const html = toestellenHtml(toestellen);
  assert.equal((html.match(/data-toestel="/g) ?? []).length, 1, 'dit toestel meld je af in het menu');
  assert.doesNotMatch(html, /data-toestel-alle/);
  assert.match(toestellenHtml([...toestellen, { ...toestellen[1], id: 'x', toestel: '<img src=x>' }]), /&lt;img.*data-toestel-alle/s);

  // Van een ander kan je niets afmelden, ook niet met zijn nummer.
  const vanFay = z.rijen('sessies').find((r) => r.persoon_id === 'fay').id;
  assert.deepEqual((await gsm.vraag('/api/mij/toestellen/afmelden', { id: vanFay })).body, { afgemeld: 0 });
  for (const body of [{}, { id: 7 }, { andere: 'ja' }]) assert.equal((await gsm.vraag('/api/mij/toestellen/afmelden', body)).status, 400);
  assert.deepEqual((await gsm.vraag('/api/mij/toestellen/afmelden', { id: toestellen[1].id })).body, { afgemeld: 1 });
  assert.deepEqual([await gsm.aan(), await pc.aan(), z.rijen('sessies').filter((r) => r.persoon_id === 'fay').length], [true, false, 1]);
  await z.binnen('mia@x.be');
  await z.binnen('mia@x.be');
  await gsm.vraag('/api/mij/toestellen/afmelden', { andere: true });
  assert.deepEqual([await gsm.aan(), z.rijen('sessies').filter((r) => r.persoon_id === 'mia').length], [true, 1]);
  assert.deepEqual(z.log('toestel op afstand afgemeld').map((r) => [r.wie, r.soort]), [['mia', 'aanmelding'], ['mia', 'aanmelding']]);
});

test('met de sessie stoppen ook de meldingen op dat toestel, en na het aanmelden lopen ze weer', async () => {
  const z = zetKlaar();
  const [gsm, pc] = [await z.binnen('mia@x.be'), await z.binnen('mia@x.be')];
  const aan = (b, naam, extra = {}) => b.vraag('/api/push/abonneer', { endpoint: `https://fcm.googleapis.com/fcm/send/${naam}`, p256dh: 'a', auth: 'b', ...extra });
  const adressen = () => z.rijen('push_abonnementen').map((r) => [r.persoon_id, r.endpoint.split('/').at(-1)]);
  const gekoppeld = async (b) => (await b.vraag('/api/mij')).body.meldingen_gekoppeld;
  assert.equal(await gekoppeld(gsm), false);
  await aan(gsm, 'gsm');
  await aan(pc, 'pc');
  assert.equal(await gekoppeld(gsm), true);
  const vanGsm = (await pc.vraag('/api/mij/toestellen')).body.toestellen.find((t) => !t.dit);
  assert.equal(vanGsm.meldingen, true);
  await pc.vraag('/api/mij/toestellen/afmelden', { id: vanGsm.id });
  assert.deepEqual(adressen(), [['mia', 'pc']], 'een gsm die je kwijt bent, toont niets meer');

  // Opnieuw aangemeld: het toestel meldt zich vanzelf, en de voorkeur blijft zoals ze is.
  z.s.exec(`UPDATE personen SET kanaal_voorkeur = 'mail'`);
  const terug = await z.binnen('mia@x.be');
  await aan(terug, 'gsm', { stil: true });
  assert.deepEqual([adressen().length, z.s.prepare(`SELECT kanaal_voorkeur FROM personen WHERE id = 'mia'`).get().kanaal_voorkeur], [2, 'mail']);
  // Een ander op hetzelfde toestel: de meldingen zijn nu van hem, en Mia's sessie heeft er geen meer.
  const fay = await z.binnen('fay@x.be');
  await aan(fay, 'gsm');
  assert.deepEqual([await gekoppeld(terug), await gekoppeld(fay)], [false, true]);
  await terug.vraag('/api/sessie/stop', {});
  assert.deepEqual(adressen(), [['mia', 'pc'], ['fay', 'gsm']]);
  await fay.vraag('/api/push/afmelden', { endpoint: 'https://fcm.googleapis.com/fcm/send/gsm' });
  assert.equal(await gekoppeld(fay), false);
  // Geen lid meer: de opkuis neemt ook de meldingen mee.
  z.s.exec(`UPDATE personen SET actief = 0 WHERE id = 'mia'`);
  await kuisSessiesOp(z.db);
  assert.deepEqual(adressen(), []);
});

test('hoogstens tien toestellen met meldingen: het oudste gaat weg, en nooit dat van nu', async () => {
  const z = zetKlaar();
  const b = await z.binnen('mia@x.be');
  for (let i = 0; i < TOESTELLEN; i += 1) z.s.exec(`INSERT INTO push_abonnementen (persoon_id, endpoint, p256dh, auth, laatst_ok) VALUES ('mia', 'https://fcm.googleapis.com/${i}', 'a', 'b', datetime('now', '+${10 - i} hours'))`);
  await b.vraag('/api/push/abonneer', { endpoint: 'https://fcm.googleapis.com/nieuw', p256dh: 'a', auth: 'b' });
  const over = z.rijen('push_abonnementen').map((r) => r.endpoint.split('/').at(-1));
  assert.deepEqual([over.length, over.includes('nieuw'), over.includes('9'), over.includes('8')], [TOESTELLEN, true, false, true]);
});

// --- wie bij Supabase aangemeld was ------------------------------------------------------

const SUPA = { env: { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'pk' } };
const claims = (sub, email, amr) => async () => new Response(JSON.stringify({ access_token: `a.${b64({ sub, email, amr })}.c`, refresh_token: 'r2' }));

test('wie aangemeld was, blijft dat: de oude cookie wordt één keer omgeruild', async () => {
  const z = zetKlaar(SUPA);
  z.s.exec(`INSERT INTO accounts (sub, persoon_id, email, eerste_aanmelding) VALUES ('supa-1', 'mia', 'mia@x.be', '2026-09-01 10:00:00')`);
  z.stand.supa = claims('supa-1', 'Mia@x.be', [{ method: 'otp', timestamp: 1 }]);
  const b = z.browser();
  b.potje.set('ta_sessie', encodeURIComponent('a/b=c'));
  const uit = await b.vraag('/api/sessie/vernieuw', {});
  assert.deepEqual([uit.status, uit.body], [200, { ok: true, access_token: 'cookie' }], 'een app die nog in de oude versie openstaat, leest access_token');
  assert.deepEqual(z.supa, [['https://p.supabase.co/auth/v1/token?grant_type=refresh_token', { refresh_token: 'a/b=c' }]]);
  assert.deepEqual([[...b.potje.keys()], await b.aan()], [[COOKIE], true]);
  assert.deepEqual(z.rijen('accounts').map((a) => [a.sub, a.eerste_aanmelding]), [['supa-1', '2026-09-01 10:00:00']]);
  assert.equal((await b.vraag('/api/sessie/vernieuw', {})).status, 200);
  assert.equal(z.supa.length, 1, 'daarna komt Supabase er niet meer aan te pas');
});

test('omruilen kan enkel voor een account dat hier al bestond, met het adres van die persoon', async () => {
  const gevallen = {
    'onbekend account': ['vreemd', 'mia@x.be'],
    'ander adres': ['supa-1', 'baas@x.be'],
    'ander account': ['supa-2', 'mia@x.be'],
    'vorig adres': ['supa-3', 'oud@x.be'],
    leeg: [undefined, undefined],
    'met een wachtwoord': ['supa-1', 'mia@x.be', [{ method: 'otp' }, { method: 'password', timestamp: 1 }]],
  };
  for (const [wat, [sub, email, amr]] of Object.entries(gevallen)) {
    const z = zetKlaar(SUPA);
    z.s.exec(`INSERT INTO accounts (sub, persoon_id, email) VALUES ('supa-1', 'mia', 'mia@x.be'), ('supa-2', 'fay', 'fay@x.be'), ('supa-3', 'baas', 'oud@x.be')`);
    z.stand.supa = claims(sub, email, amr);
    const b = z.browser();
    b.potje.set('ta_sessie', 'r1');
    assert.equal((await b.vraag('/api/sessie/vernieuw', {})).status, 401, wat);
    assert.deepEqual([z.rijen('sessies').length, b.potje.size], [0, 0], wat);
  }
});

test('een storing bij Supabase meldt niemand af; een geweigerd token wel', async () => {
  const z = zetKlaar(SUPA);
  const b = z.browser();
  b.potje.set('ta_sessie', 'r1');
  for (const supa of [async () => new Response('', { status: 500 }), async () => new Response('', { status: 429 }), async () => { throw new TypeError('weg'); }, async () => new Response('{}')]) {
    z.stand.supa = supa;
    assert.equal((await b.vraag('/api/sessie/vernieuw', {})).status, 503);
    assert.equal(b.potje.has('ta_sessie'), true, 'dan lukt het een volgende keer');
  }
  z.stand.supa = async () => new Response('{}', { status: 400 });
  assert.deepEqual([(await b.vraag('/api/sessie/vernieuw', {})).status, b.potje.size], [401, 0]);
});

test('staat Supabase niet meer ingesteld, dan gaat er geen enkel verzoek heen', async () => {
  const z = zetKlaar();
  const b = z.browser();
  b.potje.set('ta_sessie', 'r1');
  assert.equal((await b.vraag('/api/sessie/vernieuw', {})).status, 401);
  assert.equal((await b.vraag('/api/sessie/start', { refresh_token: 'r1' })).status, 401);
  assert.equal(z.supa.length, 0);
});

test('het uurwerk schrijft elk uur één regel', async () => {
  const z = zetKlaar();
  await voerHartslagUit(z.db);
  assert.deepEqual(z.rijen('taak_runs').map((r) => [r.taak, r.status, Boolean(r.geeindigd)]), [['hartslag', 'ok', true]]);
  const wacht = [];
  await z.wissel(async () => { await z.worker.scheduled({ cron: '0 * * * *', scheduledTime: Date.UTC(2026, 11, 1, 3) }, z.env, { waitUntil: (p) => wacht.push(p) }); await Promise.all(wacht); });
  assert.equal(z.rijen('taak_runs').filter((r) => r.taak === 'hartslag').length, 2);
});
