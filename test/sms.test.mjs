// Aanmelden met een code per sms, en een gsm-nummer bevestigen (S123 en S104, 0.108.0).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { maakWorker } from '../src/index.js';
import { hash, koekje } from './aanmelden.mjs';
import { SMS_PER_DAG, SMS_PER_UUR } from '../src/routes/aanmeldsms.js';
import { kuisSessiesOp } from '../src/lib/opkuis.js';
import { gsmNummer, gsmTekst, schrijfwijzen } from '../src/lib/gsm.js';
import { gewoneTekens, stuurSms } from '../src/lib/smsdienst.js';
import { smsTekst } from '../src/lib/drietalig.js';
import { aanvulHtml } from '../public/js/schermen/aanvullen.js';
import { smsHtml } from '../public/js/schermen/sms.js';
import { wieHtml } from '../public/js/schermen/aanmelden.js';
import { bevestigHtml } from '../public/js/schermen/mijn-gegevens.js';

const APP = 'https://teamassist.clubassist.org';
const GSM = '+32 470 11 22 33';
const KAAL = '+32470112233';

function zetKlaar({ aan = true } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  const jaar = new Date().getUTCFullYear();
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, tel_gsm, geboortedatum) VALUES
      ('mia', 'Mia', 'Mama', NULL, '${GSM}', '1985-01-01'), ('kim', 'Kim', 'Kind', NULL, '${GSM}', '${jaar - 12}-01-01'),
      ('baas', 'Bea', 'Baas', 'baas@x.be', '+32 470 99 99 99', '1980-01-01'), ('lin', 'Lin', 'Lid', 'lin@x.be', '+32 470 55 55 55', '1990-01-01');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim');
    INSERT INTO instellingen (sleutel, waarde) VALUES ('clubnaam', 'BC Test') ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde;
    ${aan ? `INSERT INTO instellingen (sleutel, waarde) VALUES ('sms_dienst', 'spryng'), ('sms_account', 'SPNL1');` : ''}
  `);
  const env = { DB: db, RESEND_API_KEY: 'x', SMS_SLEUTEL: 'geheime-sleutel', ASSETS: { fetch: async () => new Response('') } };
  const sms = [];
  const mails = [];
  const stand = { status: 202 };
  const worker = maakWorker();
  const browser = (begin = null) => {
    const potje = new Map(begin ? [begin.split('=')] : []);
    const vraag = async (pad, body = null, kop = {}) => {
      const oud = globalThis.fetch;
      globalThis.fetch = async (url, o) => {
        if (new URL(url).hostname === 'api.spryng.nl') { sms.push({ url: String(url), sleutel: o.headers['x-api-key'], ...JSON.parse(o.body) }); return Response.json(stand.status === 202 ? { data: {} } : { errors: [{ errorCode: 'X1', errorMessage: `no credit for ${KAAL}` }] }, { status: stand.status }); }
        mails.push(JSON.parse(o.body));
        return new Response('{"id":"1"}');
      };
      try {
        const r = await worker.fetch(new Request(`${APP}${pad}`, {
          method: body ? 'POST' : 'GET', ...(body ? { body: JSON.stringify(body) } : {}),
          headers: { ...(potje.size ? { cookie: [...potje].map(([k, v]) => `${k}=${v}`).join('; ') } : {}), ...kop },
        }), env, {});
        for (const c of r.headers.getSetCookie()) {
          const [, naam, waarde] = /^([^=]+)=([^;]*)/.exec(c);
          if (/Max-Age=0/.test(c)) potje.delete(naam); else potje.set(naam, waarde);
        }
        return { status: r.status, body: await r.json().catch(() => null) };
      } finally { globalThis.fetch = oud; }
    };
    return { vraag, aan: async () => (await vraag('/api/mij')).body?.persoon?.id ?? null };
  };
  /** Wacht een uur: dan mag er weer een. */
  const later = () => s.exec(`UPDATE gsmcodes SET gemaakt = datetime('now', '-2 hours'); UPDATE logboek SET tijdstip = datetime('now', '-2 days')`);
  const code = () => sms.at(-1).body.text.match(/\d{6}/)[0];
  /** Vraagt een code en typt ze in. */
  const meld = async (gsm = GSM, extra = {}) => {
    later();
    const b = browser();
    const poging = (await b.vraag('/api/aanmeldsms', { gsm })).body.poging;
    return { b, poging, uit: sms.length ? await b.vraag('/api/sessie/start', { sms: true, code: code(), pogingen: [poging], ...extra }) : null };
  };
  const log = (wat) => s.prepare('SELECT * FROM logboek WHERE wat LIKE ? ORDER BY id').all(wat);
  return { db, s, env, sms, mails, stand, browser, later, code, meld, log };
}

test('de eerste keer aanmelden met een sms: de volwassene met dat nummer, en het nummer is meteen bevestigd', async () => {
  const z = zetKlaar();
  const { b, uit } = await z.meld('0470/11.22.33');
  assert.deepEqual([uit.status, uit.body], [200, { ok: true }]);
  assert.equal(await b.aan(), 'mia', 'niet het kind met hetzelfde nummer');
  const [m] = z.sms;
  assert.deepEqual([m.url, m.sleutel, m.accountReference, m.recipients, m.characterSet], ['https://api.spryng.nl/v2/messages', 'geheime-sleutel', 'SPNL1', [{ msisdn: KAAL }], 'GSM']);
  assert.match(m.body.text, /BC Test/);
  assert.doesNotMatch(m.body.text, /https?:|Mia/, 'geen link en geen naam');
  assert.deepEqual({ ...z.s.prepare(`SELECT waarde, stand FROM contactbewijzen WHERE persoon_id = 'mia' AND soort = 'gsm'`).get() }, { waarde: KAAL, stand: 'ja' });
  assert.equal((await b.vraag('/api/mij/aanvullen')).body.email, true, 'stelt voor om een adres in te vullen');
  // De code en de sleutel staan nergens leesbaar.
  const alles = JSON.stringify([z.s.prepare('SELECT * FROM gsmcodes').all(), z.log('%')]);
  assert.ok(!alles.includes(z.code()) && !alles.includes('geheime-sleutel'));
});

test('het antwoord is voor elk nummer hetzelfde, en enkel wie mag krijgt een sms', async () => {
  const z = zetKlaar();
  const vraag = (gsm) => z.browser().vraag('/api/aanmeldsms', { gsm });
  const goed = await vraag(GSM);
  for (const gsm of ['+32 470 00 00 00', '+32 470 99 99 99']) {
    const uit = await vraag(gsm);
    assert.deepEqual([uit.status, uit.body.boodschap, uit.body.poging.length], [goed.status, goed.body.boodschap, goed.body.poging.length], gsm);
  }
  assert.equal(z.sms.length, 1);
  assert.equal((await vraag('geen nummer')).status, 400);
  assert.equal((await vraag('016 12 34 56')).status, 400, 'een vast nummer krijgt geen sms');
  assert.equal((await z.browser().vraag('/api/aanmeldsms', { gsm: GSM }, { origin: 'https://kwaad.example' })).status, 403);
});

test('wie iets beheert, een bevestigd e-mailadres of Face ID heeft, krijgt geen sms', async () => {
  for (const [wat, sql] of [
    ['rol', `INSERT INTO rollen (persoon_id, rol) VALUES ('mia', 'YOADM')`],
    ['e-mail', `UPDATE personen SET email = 'mia@x.be' WHERE id = 'mia'; INSERT INTO contactbewijzen (persoon_id, soort, waarde, stand) VALUES ('mia', 'email', 'mia@x.be', 'ja')`],
    ['Face ID', `INSERT INTO passkeys (id, persoon_id, email, sleutel, alg) VALUES ('k', 'mia', 'gsm:${KAAL}', 'x', -7)`],
    ['weg', `UPDATE personen SET actief = 0 WHERE id = 'mia'; UPDATE personen SET actief = 0 WHERE id = 'kim'`],
    ['testpersoon', `UPDATE personen SET is_testpersoon = 1 WHERE id = 'mia'; UPDATE personen SET tel_gsm = NULL WHERE id = 'kim'`],
  ]) {
    const z = zetKlaar();
    z.s.exec(sql);
    await z.browser().vraag('/api/aanmeldsms', { gsm: GSM });
    assert.equal(z.sms.length, 0, wat);
  }
  // Een adres dat nog niemand bevestigde, houdt niets tegen: misschien kan hij er niet aan.
  const z = zetKlaar();
  await z.browser().vraag('/api/aanmeldsms', { gsm: '+32 470 55 55 55' });
  assert.equal(z.sms.length, 1);
});

test('delen volwassenen een nummer, dan kiest hij na de code wie hij is', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO personen (id, voornaam, achternaam, tel_gsm) VALUES ('pol', 'Pol', 'Papa', '0470112233')`);
  const { b, poging, uit } = await z.meld();
  assert.deepEqual(uit.body, { kies: [{ id: 'mia', naam: 'Mia Mama' }, { id: 'pol', naam: 'Pol Papa' }] });
  assert.equal(await b.aan(), null, 'nog niet binnen');
  const bewijs = { sms: true, code: z.code(), pogingen: [poging] };
  for (let i = 0; i < 6; i += 1) assert.ok((await b.vraag('/api/sessie/start', bewijs)).body.kies, 'vragen telt niet als een poging');
  assert.equal((await b.vraag('/api/sessie/start', { ...bewijs, wie: 'baas' })).status, 401, 'niemand anders');
  assert.equal((await b.vraag('/api/sessie/start', { ...bewijs, wie: 'kim' })).status, 401, 'ook het kind niet');
  assert.equal((await b.vraag('/api/sessie/start', { ...bewijs, wie: 'pol' })).status, 200);
  assert.equal(await b.aan(), 'pol');
  assert.equal(z.s.prepare(`SELECT tel_gsm FROM personen WHERE id = 'pol'`).get().tel_gsm, GSM, 'het nummer staat nu in de vaste vorm');
  // Mag maar één van de twee, dan kiest hij toch: anders komt de andere in zijn plaats binnen.
  z.s.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('pol', 'FINADM')`);
  assert.deepEqual((await z.meld()).uit.body, { kies: [{ id: 'mia', naam: 'Mia Mama' }] });
});

test('een kind komt binnen met zijn eigen nummer, maar niet als er meer kinderen hetzelfde hebben', async () => {
  const z = zetKlaar();
  z.s.exec(`UPDATE personen SET tel_gsm = '+32 470 77 77 77' WHERE id = 'kim'`);
  const eigen = await z.meld('+32 470 77 77 77');
  assert.equal(await eigen.b.aan(), 'kim');
  z.s.exec(`INSERT INTO personen (id, voornaam, tel_gsm) VALUES ('jo', 'Jo', '+32 470 77 77 77'); INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'jo')`);
  const n = z.sms.length;
  await z.meld('+32 470 77 77 77');
  assert.equal(z.sms.length, n);
});

test('een code werkt één keer, een half uur, vijf pogingen, en enkel in de browser die ze vroeg', async () => {
  const z = zetKlaar();
  const { b, poging } = await z.meld();
  const start = (over = {}, wie = b) => wie.vraag('/api/sessie/start', { sms: true, code: z.code(), pogingen: [poging], ...over });
  assert.equal((await start()).status, 401, 'ze is op');
  z.later();
  const twee = (await b.vraag('/api/aanmeldsms', { gsm: GSM })).body.poging;
  const mis = z.code() === '111111' ? '222222' : '111111';
  assert.equal((await start({ pogingen: ['ander'] }, z.browser())).status, 401);
  for (let i = 0; i < 5; i += 1) assert.equal((await start({ code: mis, pogingen: [twee] })).status, 401);
  assert.equal((await start({ pogingen: [twee] })).status, 401, 'na vijf foute ook de juiste niet');
  z.later();
  const drie = (await b.vraag('/api/aanmeldsms', { gsm: GSM })).body.poging;
  z.s.exec(`UPDATE gsmcodes SET geldig_tot = datetime('now', '-1 minute')`);
  assert.equal((await start({ pogingen: [drie] })).status, 401, 'te oud');
  // Een code om je nummer te bevestigen, meldt niemand aan.
  z.later();
  z.s.exec(`INSERT INTO gsmcodes (gsm, doel, persoon_id, poging_hash, code_hash, geldig_tot) VALUES ('${KAAL}', 'bevestigen', 'mia', '${hash('p')}', '${hash('p:123456')}', datetime('now', '+5 minutes'))`);
  assert.equal((await start({ code: '123456', pogingen: ['p'] })).status, 401);
});

test('één sms per minuut, en grenzen per persoon en per club, want elke sms kost geld', async () => {
  const z = zetKlaar();
  const vraag = () => z.browser().vraag('/api/aanmeldsms', { gsm: GSM });
  await vraag(); await vraag();
  assert.equal(z.sms.length, 1, 'één per minuut');
  for (let i = 0; i < SMS_PER_DAG + 2; i += 1) { z.s.exec(`UPDATE gsmcodes SET gemaakt = datetime('now', '-5 minutes')`); await vraag(); }
  assert.equal(z.sms.length, SMS_PER_UUR, 'per uur');
  for (let i = 0; i < SMS_PER_DAG + 2; i += 1) { z.s.exec(`UPDATE gsmcodes SET gemaakt = datetime('now', '-2 hours'); UPDATE logboek SET tijdstip = datetime('now', '-2 hours')`); await vraag(); }
  assert.equal(z.sms.length, SMS_PER_DAG, 'per dag');
  // De club: ook voor een ander nummer.
  z.s.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('sms_per_dag', '${SMS_PER_DAG}')`);
  await z.browser().vraag('/api/aanmeldsms', { gsm: '+32 470 55 55 55' });
  assert.equal(z.sms.length, SMS_PER_DAG);
  assert.equal(z.log("het aantal sms%").length, 1);
  // Zonder logregel telt de grens niet: dan vertrekt er niets.
  const y = zetKlaar();
  y.s.exec(`CREATE TRIGGER vol BEFORE INSERT ON logboek BEGIN SELECT RAISE(ABORT, 'vol'); END`);
  await y.browser().vraag('/api/aanmeldsms', { gsm: GSM });
  assert.equal(y.sms.length, 0);
});

test('weigert de dienst, dan staat de reden in het logboek zonder het nummer, en kan het meteen opnieuw', async () => {
  const z = zetKlaar();
  z.stand.status = 402;
  await z.browser().vraag('/api/aanmeldsms', { gsm: GSM });
  const [r] = z.log('sms niet verstuurd');
  assert.match(r.details, /status 402 \(X1: no credit/);
  assert.ok(!r.details.includes('470112233'));
  assert.equal(r.afgehandeld, 0);
  z.stand.status = 202;
  await z.browser().vraag('/api/aanmeldsms', { gsm: GSM });
  assert.equal(z.sms.length, 2);
});

test('zonder sleutel of zonder gekozen dienst staat er nergens iets over sms', async () => {
  for (const [wat, opzet] of [['dienst', () => zetKlaar({ aan: false })], ['sleutel', () => { const z = zetKlaar(); delete z.env.SMS_SLEUTEL; return z; }]]) {
    const z = opzet();
    const b = z.browser(koekje(z.db, 'lin@x.be'));
    assert.equal((await b.vraag('/api/branding')).body.sms, false, wat);
    assert.equal((await b.vraag('/api/aanmeldsms', { gsm: GSM })).status, 404, wat);
    assert.equal((await b.vraag('/api/mij/gsm/code', {})).status, 404, wat);
    assert.equal((await b.vraag('/api/mij/gegevens')).body.gsm_kan, false, wat);
    assert.equal(z.sms.length, 0);
  }
  const z = zetKlaar();
  assert.equal((await z.browser().vraag('/api/branding')).body.sms, true);
  // Zonder sleutel kan je ook geen dienst kiezen.
  const y = zetKlaar({ aan: false });
  const baas = y.browser(koekje(y.db, 'baas@x.be'));
  const kies = () => baas.vraag('/api/admin/instellingen', { sleutel: 'sms_dienst', waarde: 'spryng' });
  assert.equal((await kies()).status, 200);
  delete y.env.SMS_SLEUTEL;
  assert.match((await kies()).body.fout, /sleutel van de sms-dienst/);
});

test('een aanmelding met een sms stopt als het nummer wijzigt of iemand iets gaat beheren', async () => {
  for (const sql of [`UPDATE personen SET tel_gsm = '+32 470 00 00 01' WHERE id = 'mia'`, `INSERT INTO rollen (persoon_id, rol) VALUES ('mia', 'ITADM')`, `UPDATE personen SET actief = 0 WHERE id = 'mia'`]) {
    const z = zetKlaar();
    const { b } = await z.meld();
    assert.equal(await b.aan(), 'mia');
    await kuisSessiesOp(z.db);
    assert.equal(await b.aan(), 'mia', 'de opkuis laat ze staan');
    z.s.exec(sql);
    assert.equal(await b.aan(), null, sql);
    await kuisSessiesOp(z.db);
    assert.equal(z.s.prepare('SELECT count(*) AS n FROM sessies').get().n, 0, 'en dan ruimt ze op');
  }
});

test('na een sms: een e-mailadres invullen, en daarna meldt hij zich daarmee aan', async () => {
  const z = zetKlaar();
  const { b } = await z.meld();
  const gevraagd = await b.vraag('/api/mij/email/code', { email: 'mia@x.be' });
  assert.equal(gevraagd.status, 200);
  const code = z.mails.at(-1).text.match(/^\d{6}$/m)[0];
  assert.equal((await b.vraag('/api/mij/email', { code, pogingen: [gevraagd.body.poging] })).status, 200);
  assert.equal(await b.aan(), 'mia', 'dit toestel blijft aangemeld');
  assert.equal((await b.vraag('/api/mij/aanvullen')).body.email, false);
  const n = z.sms.length;
  await z.meld();
  assert.equal(z.sms.length, n, 'en krijgt geen sms meer');
});

test('Face ID instellen kan ook zonder e-mailadres', async () => {
  const z = zetKlaar();
  const { b } = await z.meld();
  const uit = await b.vraag('/api/mij/sleutels/begin', {});
  assert.equal(uit.status, 200);
  assert.equal(uit.body.gebruiker.adres, GSM);
});

test('je eigen nummer bevestigen: de code gaat naar het nummer op je fiche, en enkel jij kan ze gebruiken', async () => {
  const z = zetKlaar();
  const lin = z.browser(koekje(z.db, 'lin@x.be'));
  const mij = async () => (await lin.vraag('/api/mij/gegevens')).body;
  assert.deepEqual([(await mij()).bevestigd, (await mij()).gsm_kan], [{ email: null, gsm: null }, true]);
  const uit = await lin.vraag('/api/mij/gsm/code', { gsm: GSM });
  assert.deepEqual([uit.status, z.sms.at(-1).recipients], [200, [{ msisdn: '+32470555555' }]], 'nooit naar een nummer uit het verzoek');
  assert.equal((await lin.vraag('/api/mij/gsm/code', {})).status, 429);
  const bewijs = { code: z.code(), pogingen: [uit.body.poging] };
  assert.equal((await z.browser(koekje(z.db, 'baas@x.be')).vraag('/api/mij/gsm', bewijs)).status, 400);
  assert.equal((await z.browser().vraag('/api/sessie/start', { ...bewijs, sms: true })).status, 401);
  assert.equal((await lin.vraag('/api/mij/gsm', bewijs)).status, 200);
  assert.equal((await mij()).bevestigd.gsm, 'ja');
  assert.equal((await lin.vraag('/api/mij/gsm/code', {})).status, 409);
  // Een ander nummer begint opnieuw, en een code voor het oude zegt niets over het nieuwe.
  z.later();
  await lin.vraag('/api/mij/gegevens', { tel_gsm: '0470 66 66 66' });
  assert.equal((await mij()).bevestigd.gsm, null);
  const nieuw = await lin.vraag('/api/mij/gsm/code', {});
  await lin.vraag('/api/mij/gegevens', { tel_gsm: '0470 66 66 67' });
  assert.equal((await lin.vraag('/api/mij/gsm', { code: z.code(), pogingen: [nieuw.body.poging] })).status, 400);
});

test('een test-sms gaat enkel naar jezelf, telt mee, en toont wat de dienst zegt', async () => {
  const z = zetKlaar();
  const baas = z.browser(koekje(z.db, 'baas@x.be'));
  assert.deepEqual((await baas.vraag('/api/admin/sms/test', { naar: GSM })).body, { ok: true, naar: '+32 470 99 99 99' });
  assert.deepEqual(z.sms.at(-1).recipients, [{ msisdn: '+32470999999' }]);
  const stand = (await baas.vraag('/api/admin/sms')).body;
  assert.deepEqual([stand.aan, stand.dienst, stand.per_dag, stand.dag, stand.maand, stand.cent], [true, 'spryng', 50, 1, 1, 7]);
  z.stand.status = 401;
  const mis = await baas.vraag('/api/admin/sms/test', {});
  assert.equal(mis.status, 502);
  assert.match(mis.body.fout, /status 401/);
  z.s.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('sms_per_dag', '2')`);
  assert.equal((await baas.vraag('/api/admin/sms/test', {})).status, 429);
  assert.equal((await z.browser(koekje(z.db, 'lin@x.be')).vraag('/api/admin/sms/test', {})).status, 403);
});

test('Brevo krijgt dezelfde sms in zijn eigen vorm', async () => {
  const gekregen = [];
  await stuurSms({ SMS_SLEUTEL: 'k' }, { dienst: 'brevo' }, { naar: KAAL, tekst: 'x' }, async (url, o) => { gekregen.push([url, o.headers['api-key'], JSON.parse(o.body)]); return new Response('{}', { status: 201 }); });
  assert.deepEqual(gekregen, [['https://api.brevo.com/v3/transactionalSMS/send', 'k', { recipient: '32470112233', sender: 'TeamAssist', content: 'x', type: 'transactional', unicodeEnabled: false }]]);
});

test('een sms past altijd in één bericht van gewone tekens, in elke taal', () => {
  const club = 'Basketbalclub Jeugd Overal Verenigd en Nog Langer';
  for (const taal of [null, 'nl', 'fr', 'en']) {
    const t = smsTekst('012345', club, taal);
    assert.ok(t.startsWith('012345') && t.length <= 160, `${taal}: ${t.length}`);
    assert.equal(gewoneTekens(t), t, taal);
  }
  assert.match(smsTekst('012345', club, null), /niemand.*personne.*Do not share/, 'zonder gekende taal alle drie');
  assert.equal(gewoneTekens('’Zoë ★ ê'), "'Zoe  e");
});

test('een nummer lezen: enkel waar een sms naartoe kan, hoe het ook geschreven is', () => {
  for (const t of ['0470 11 22 33', '+32470112233', '0032 470/11.22.33']) assert.equal(gsmNummer(t), KAAL, t);
  for (const t of ['016 12 34 56', '', null, 'x', '12']) assert.equal(gsmNummer(t), null, String(t));
  assert.equal(gsmTekst(KAAL), GSM);
  assert.deepEqual(schrijfwijzen(KAAL), [KAAL, '0032470112233', '0470112233', '32470112233', '470112233']);
});

test('de schermen ontsmetten, en vragen niets wat niet nodig is', () => {
  assert.equal(wieHtml([{ id: 'a"b', naam: '<b>Pol' }]), '<button type="button" class="stil" data-wie="a&quot;b" translate="no">&lt;b&gt;Pol</button>');
  assert.ok(!aanvulHtml({ gsm: true }).includes('data-aanvul="email"'));
  assert.ok(aanvulHtml({ email: true }).includes('data-aanvul="email"'));
  const ik = { email: '<x>@x.be', velden: { tel_gsm: GSM }, bevestigd: { email: 'ja', gsm: null }, gsm_kan: true };
  const html = bevestigHtml(ik);
  assert.ok(html.includes('&lt;x&gt;@x.be') && html.includes('data-bevestig="gsm"') && !html.includes('data-bevestig="email"'));
  assert.ok(!bevestigHtml({ ...ik, gsm_kan: false }).includes(GSM));
  assert.equal(bevestigHtml({ ...ik, bevestigd: null }), '', 'niet voor je kind');
  assert.match(smsHtml({ aan: false, sleutel: false }), /codes-per-sms-sinds-01080/);
  assert.match(smsHtml({ aan: true, dienst: 'spryng', dag: 2, per_dag: 50, maand: 10, cent: 70 }), /via Spryng\..*2 van hoogstens 50.*0,70 euro/);
});
