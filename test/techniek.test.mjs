// 0.88.0: de nachtelijke backup (S25), accounts bij Supabase wissen (S14), het
// gezondheidsadres (C35) en de kalender op de clubwebsite (C17).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { bouwRechten } from '../src/lib/rechten.js';
import { omgevingVan } from '../src/clubs.js';
import { DAGEN, maakVerder, nachtbackup, nachten } from '../src/lib/nachtbackup.js';
import { nachtNu, nachtSleutel, nachtStuk, nachtTonen } from '../src/routes/admin/nachtbackup.js';
import { wisAccounts } from '../src/lib/accountswissen.js';
import { privacyVan } from '../src/lib/privacy.js';
import { gezond } from '../src/routes/gezond.js';
import { websiteWedstrijden } from '../src/routes/website.js';
import { maakSleutel, openNacht, openSleutel } from '../public/js/nachtbackup.js';
import { ontleed } from '../public/js/backup.js';
import { nachtHtml } from '../public/js/schermen/nachtbackup.js';
import { kalenderHtml, websiteCode } from '../public/js/wedstrijden-tekst.js';

const VANDAAG = brusselDatum();
const dag = (n) => plusDagen(VANDAAG, n);

/** Wat R2 doet, in het geheugen; twee per lijst, zodat het bladeren ook getest is. */
function maakR2() {
  const o = new Map();
  return {
    o,
    put: async (k, v) => { o.set(k, v); },
    get: async (k) => (o.has(k) ? { body: o.get(k) } : null),
    head: async (k) => (o.has(k) ? { key: k } : null),
    delete: async (ks) => { for (const k of [ks].flat()) o.delete(k); },
    list: async ({ prefix, delimiter, cursor }) => {
      const van = Number(cursor ?? 0);
      const namen = [...o.keys()].filter((k) => k.startsWith(prefix)).sort();
      if (!delimiter) return { objects: namen.slice(0, 2).map((key) => ({ key })), truncated: namen.length > 2 };
      const mappen = [...new Set(namen.map((k) => `${prefix}${k.slice(prefix.length).split('/')[0]}/`))];
      return { objects: [], delimitedPrefixes: mappen.slice(van, van + 2), truncated: van + 2 < mappen.length, cursor: String(van + 2) };
    },
  };
}

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club U12', 'U12', 1), ('T2', 'S', 'Club U14', 'U14', 0);
    INSERT INTO personen (id, voornaam, achternaam, email, actief) VALUES ('baas', 'Bea', 'Baas', 'baas@x.be', 1), ('anna', 'Anna "Geheim"', 'É', NULL, 1);
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 1);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('anna', 'T1', 'S'), ('proef', 'T1', 'S');
    INSERT INTO instellingen (sleutel, waarde) VALUES ('antwoord_sleutel', 'zeer geheim') ON CONFLICT DO NOTHING;
    INSERT INTO gewiste_personen (id) VALUES ('weg');
    WITH RECURSIVE t(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM t WHERE n < 1203) INSERT INTO logboek (soort, wat) SELECT 'beheer', 'regel ' || n FROM t;`);
  const env = { NACHTBACKUP: maakR2(), CLUB: { code: 'bears' } };
  const ctx = (body, vraag = '', rol = ['ADMIN', 'BACKUP']) => ({
    db, env, persoon: { id: 'baas' }, rechten: bouwRechten({ rollen: rol.map((r) => ({ rol: r, team_guid: null })) }),
    request: new Request(`https://x/${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
  const doe = async (fn, ...a) => { const r = await fn(ctx(...a)); return { status: r.status, body: await r.json() }; };
  return { db, s: db._sqlite, env, ctx, doe, een: (q) => ({ ...db._sqlite.prepare(q).get() }) };
}

const WACHTWOORD = 'lang genoeg wachtwoord';
let sleutel; // één keer maken: dat duurt even
test.before(async () => { sleutel = await maakSleutel(WACHTWOORD); });

test('een nacht: in stukken, enkel te openen met het sleutelbestand, en alles zit erin', async () => {
  const z = zetKlaar();
  assert.match((await maakVerder({ db: z.db, env: {} })).wacht, /geen opslag/);
  assert.match((await maakVerder(z)).wacht, /sleutelbestand/);
  assert.equal((await z.doe(nachtNu, { begin: true })).status, 409);
  assert.equal((await z.doe(nachtSleutel, { publiek: 'AAAA' })).status, 400);
  const { kenmerk } = (await z.doe(nachtSleutel, { publiek: sleutel.publiek })).body;

  // Een klein budget: het stopt tussenin en gaat verder waar het was.
  let uit = await maakVerder(z, { budget: 2000 });
  assert.equal(uit.klaar, false);
  assert.equal((await z.doe(nachtTonen)).body.dagen[0].klaar, false);
  let ronden = 1;
  while (!uit.klaar) { uit = await maakVerder(z, { budget: 2000 }); ronden += 1; }
  assert.ok(ronden > 2 && ronden < 40, String(ronden));
  const aantal = z.env.NACHTBACKUP.o.size;
  const { inhoud: laatste } = Object.fromEntries([...z.env.NACHTBACKUP.o].map(([k, v]) => [k.split('/').at(-1), v]));
  await maakVerder(z);
  assert.deepEqual([z.env.NACHTBACKUP.o.size, z.env.NACHTBACKUP.o.get(`bears/${VANDAAG}/inhoud`) === laatste], [aantal, true], 'klaar is klaar: niets wordt opnieuw geschreven');
  const toon = (await z.doe(nachtTonen)).body;
  assert.deepEqual(toon, { opslag: true, kenmerk, dagen: [{ dag: VANDAAG, klaar: true, bezig: false }] });

  const alles = [...z.env.NACHTBACKUP.o.values()].map((b) => new TextDecoder().decode(b)).join('');
  assert.ok(!alles.includes('Geheim') && !alles.includes('baas@x.be'));

  const haal = async (deel) => { const r = await nachtStuk(z.ctx(null, `?dag=${VANDAAG}&deel=${deel}`)); assert.equal(r.status, 200, deel); return new Uint8Array(await r.arrayBuffer()); };
  await assert.rejects(openSleutel(sleutel.bestand, 'een ander wachtwoord'), /wachtwoord/);
  const backup = ontleed(JSON.stringify(await openNacht(haal, await openSleutel(sleutel.bestand, WACHTWOORD))));
  assert.equal(backup.tabellen.logboek.filter((r) => r.wat.startsWith('regel ')).length, 1203, 'drie bladen');
  const { ...anna } = z.een(`SELECT * FROM personen WHERE id = 'anna'`);
  assert.deepEqual(backup.tabellen.personen.find((p) => p.id === 'anna'), anna, 'elke kolom, met elke waarde');
  assert.deepEqual(backup.tabellen.team_spelers.map((r) => r.persoon_id), ['anna'], 'niets van de testpersoon');
  assert.deepEqual(backup.gewist, ['weg']);
  const namen = backup.tabellen.instellingen.map((i) => i.sleutel);
  assert.ok(!namen.includes('antwoord_sleutel') && namen.includes('bericht_modus'));
  assert.ok(!('bond_accounts' in backup.tabellen));

  const ander = await maakSleutel(WACHTWOORD);
  await assert.rejects(openNacht(haal, await openSleutel(ander.bestand, WACHTWOORD)), /hoort niet bij deze backup/);
  // Een andere sleutel: de nacht begint opnieuw, anders past geen enkel bestand op het geheel.
  await z.doe(nachtSleutel, { publiek: ander.publiek });
  assert.equal((await z.doe(nachtNu, {})).body.klaar, true);
  assert.equal((await openNacht(haal, await openSleutel(ander.bestand, WACHTWOORD))).tabellen.personen.length, 2);
});

test('na dertig dagen weg, ook zonder sleutel; en een nacht die niet afraakt is een fout', async () => {
  const z = zetKlaar();
  for (const n of [-DAGEN - 40, -DAGEN - 1, -DAGEN, -1]) for (const d of ['0000-a', '0001-b', 'inhoud']) await z.env.NACHTBACKUP.put(`bears/${dag(n)}/${d}`, 'x');
  await z.env.NACHTBACKUP.put(`anderen/${dag(-90)}/inhoud`, 'x');
  await maakVerder(z);
  assert.deepEqual(await nachten(z.env), [dag(-1), dag(-DAGEN)]);
  assert.ok(z.env.NACHTBACKUP.o.has(`anderen/${dag(-90)}/inhoud`), 'enkel van de eigen club');

  await z.doe(nachtSleutel, { publiek: sleutel.publiek });
  const winter = (uur) => new Date(`2027-01-15T0${uur - 1}:00:00Z`);
  z.s.exec(`WITH RECURSIVE t(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM t WHERE n < 2500) INSERT INTO logboek (soort, wat, details) SELECT 'beheer', 'groot', printf('%.2000c', 'x') FROM t`);
  assert.equal((await nachtbackup(z, winter(1))).klaar, false);
  await assert.rejects(nachtbackup(z, winter(5)).then(() => { z.s.exec(`UPDATE instellingen SET waarde = json_set(waarde, '$.klaar', json('false'), '$.i', 0) WHERE sleutel = 'nachtbackup_stand'`); return nachtbackup(z, winter(5)); }), /niet volledig/);
});

test('enkel een beheerder met de rol BACKUP, en elke opening staat in het logboek', async () => {
  const z = zetKlaar();
  for (const fn of [nachtTonen, nachtSleutel, nachtNu, nachtStuk]) assert.equal((await z.doe(fn, null, '', ['BACKUP'])).status, 403);
  for (const deel of ['../anderen/x', 'a', '', '0000-A']) assert.equal((await z.doe(nachtStuk, null, `?dag=${VANDAAG}&deel=${encodeURIComponent(deel)}`)).status, 400, deel);
  assert.equal((await z.doe(nachtStuk, null, `?dag=${VANDAAG}&deel=inhoud`)).status, 404);
  assert.equal(z.een(`SELECT count(*) AS n FROM logboek WHERE wat = 'nachtelijke backup geopend'`).n, 1);
  assert.match(nachtHtml({ opslag: false }), /README/);
  assert.match(nachtHtml({ opslag: true, kenmerk: null }), /geen sleutelbestand/);
  assert.match(nachtHtml({ opslag: true, kenmerk: 'ab', dagen: [{ dag: '2027-01-02', klaar: false }, { dag: '2027-01-01', klaar: true }] }), /1 januari<\/strong>.*staan er 2/s);
});

// --- Accounts bij Supabase ------------------------------------------------------

test('een account bij Supabase wissen: niet als het nog van iemand is, en een storing blijft wachten', async () => {
  const z = zetKlaar();
  const gent = maakDb();
  gent._sqlite.exec(`INSERT INTO personen (id, voornaam) VALUES ('g', 'G'); INSERT INTO accounts (sub, persoon_id, email) VALUES ('elders', 'g', 'g@x.be')`);
  z.s.exec(`INSERT INTO accounts (sub, persoon_id, email) VALUES ('terug', 'anna', 'a@x.be');
    INSERT INTO te_wissen_accounts (sub) VALUES ('weg'), ('al-weg'), ('terug'), ('elders'), ('stuk')`);
  const clubs = [{ code: 'bears', binding: 'DB' }, { code: 'gent', binding: 'DB2' }];
  const env = omgevingVan({ DB: z.db, DB2: gent, SUPABASE_URL: 'https://s.co/', SUPABASE_SECRET_KEY: 'sb_secret_x' }, clubs[0], clubs);
  const oproepen = [];
  const fetcher = async (u, o) => { oproepen.push([u.split('/').at(-1), o.method, o.headers.apikey]); return new Response('', { status: u.endsWith('stuk') ? 500 : u.endsWith('al-weg') ? 404 : 200 }); };
  assert.match((await wisAccounts({ db: z.db, env: {} }, fetcher)).wacht, /SUPABASE_SECRET_KEY/);
  await assert.rejects(wisAccounts({ db: z.db, env }, fetcher), /1 account bij Supabase niet gewist: Supabase antwoordt 500/);
  assert.deepEqual(oproepen.map((o) => o[0]).sort(), ['al-weg', 'stuk', 'weg']);
  assert.deepEqual(oproepen[0].slice(1), ['DELETE', 'sb_secret_x']);
  assert.deepEqual(z.s.prepare('SELECT sub, pogingen FROM te_wissen_accounts').all().map((r) => ({ ...r })), [{ sub: 'stuk', pogingen: 1 }]);
  assert.ok(!('DB2' in env), 'de databank van de andere club blijft weg');
});

test('de privacyverklaring zegt wat er werkelijk gebeurt', async () => {
  const { db } = zetKlaar();
  const tekst = async (env) => JSON.stringify(await privacyVan(db, env));
  assert.match(await tekst({}), /wissen we apart, met de hand/);
  assert.doesNotMatch(await tekst({}), /Elke nacht/);
  assert.match(await tekst({ SUPABASE_SECRET_KEY: 'x', NACHTBACKUP: {} }), /Elke nacht maakt de app een versleutelde reservekopie.*dan wist ze ook dat account/);
});

// --- Gezondheid en website -------------------------------------------------------

test('het gezondheidsadres: 503 als de databank of de geplande taken stilliggen', async () => {
  const { db, s } = zetKlaar();
  const status = async (d = db) => (await gezond({ db: d })).status;
  assert.equal(await status(), 200, 'een verse installatie');
  s.exec(`INSERT INTO taak_runs (taak, gestart, status) VALUES ('supabase-ping', datetime('now', '-3 hours'), 'ok')`);
  assert.equal(await status(), 503);
  s.exec(`INSERT INTO taak_runs (taak, gestart, status) VALUES ('supabase-ping', datetime('now', '-70 minutes'), 'fout')`);
  assert.equal(await status(), 200, 'de taak liep; dat Supabase niet antwoordt, is iets anders');
  assert.equal(await status({ prepare: () => { throw new Error('plat'); } }), 503);
});

test('de kalender op de clubwebsite: uit tot iemand ze aanzet, en zonder één persoon', async () => {
  const { db, s } = zetKlaar();
  s.exec(`INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst, uitslag, bij_bond, bron, status) VALUES
    ('W1', 'T1', 'S', '${dag(-2)}', '10:00', 0, '<b>Gent</b>', 'Zaal', ' 63- 92', 1, 'vbl', 'gepland'), ('W2', 'T1', 'S', '${dag(3)}', '10:00', 1, 'Diest', 'Zaal', NULL, 1, 'vbl', 'gepland'),
    ('W3', 'T1', 'S', '${dag(60)}', '10:00', 1, 'Later', NULL, NULL, 1, 'vbl', 'gepland'), ('W4', 'T1', 'S', '${dag(4)}', '10:00', 1, 'Weg', NULL, NULL, 0, 'vbl', 'gepland'),
    ('W5', 'T2', 'S', '${dag(4)}', '10:00', 1, 'Niet gevolgd', NULL, NULL, 1, 'vbl', 'gepland'), ('W6', 'T1', 'S', '${dag(4)}', '10:00', 1, 'Oefenmatch', NULL, NULL, 1, 'handmatig', 'gepland');`);
  const haal = (vraag = '') => websiteWedstrijden({ db, request: new Request(`https://x/${vraag}`) });
  assert.equal((await haal()).status, 404);
  s.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('website_kalender', '1')`);
  const r = await haal();
  const b = await r.json();
  assert.match(r.headers.get('cache-control'), /max-age/);
  assert.deepEqual(b.wedstrijden.map((w) => w.tegenstander), ['<b>Gent</b>', 'Diest']);
  assert.deepEqual((await (await haal('?ploeg=T2')).json()).wedstrijden, []);
  assert.ok(!/Anna|Baas/.test(JSON.stringify(b)));
  const html = kalenderHtml(b);
  assert.match(html, /U12 - Diest.*Vorige week.*&lt;b&gt;Gent&lt;\/b&gt; - U12<\/strong> <span class="website-uitslag">63 - 92/s);
  assert.match(kalenderHtml({ vandaag: VANDAAG, wedstrijden: [] }), /geen wedstrijden/);
  assert.match(websiteCode('https://club.x', 'BVBL1125G12  1'), /src="https:\/\/club\.x\/wedstrijden\.html\?ploeg=BVBL1125G12%20%201"/);
});
