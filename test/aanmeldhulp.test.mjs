// Wie raakt niet binnen? (0.68.0) Hulp vragen zonder aanmelding, en een beheerder
// die het adres koppelt. Door de Worker.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { maakSessie } from '../src/lib/sessies.js';
import worker from '../src/index.js';
import { VRAGEN_PER_DAG, VRAGEN_PER_PLEK } from '../src/routes/aanmeldhulp.js';
import { zelfdeNaam } from '../src/routes/admin/aanmeldingen.js';
import { aanmeldingenHtml } from '../public/js/schermen/aanmeldingen.js';


function zetKlaar(modus = 'normaal') {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be'), ('fin', 'Fin', 'Geld', 'fin@x.be'), ('eva', 'Éva', 'De Smet', 'oud@x.be'), ('bob', 'Bob', 'Zonder', NULL), ('lid', 'Lin', 'Lid', 'Lid@x.be');
    INSERT INTO personen (id, voornaam, achternaam, actief) VALUES ('weg', 'Bob', 'Zonder', 0);
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES ('proef', 'Bob', 'Zonder', 1);
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('fin', 'FINADM');
    INSERT INTO instellingen (sleutel, waarde) VALUES ('bericht_modus', '${modus}') ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde;
  `);
  const mails = [];
  const env = { DB: db, RESEND_API_KEY: 'x' };
  const vraag = async (pad, body, als = null, koppen = {}) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (url, opties) => { mails.push(JSON.parse(opties.body)); return Response.json({ id: 'm' }); };
    try {
      const r = await worker.fetch(new Request(`https://localhost${pad}`, {
        method: body ? 'POST' : 'GET',
        headers: { ...(als ? { cookie: koekje(db, als) } : {}), 'content-type': 'application/json', ...koppen },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }), env, { waitUntil() {} });
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = echt; }
  };
  const rijen = (sql) => db._sqlite.prepare(sql).all().map((r) => ({ ...r }));
  return { db, vraag, mails, rijen, hulp: (email, naam) => vraag('/api/aanmeldhulp', { email, naam }), koppel: (body, als = 'baas@x.be') => vraag('/api/admin/aanmeldingen/koppelen', body, als) };
}
const lijst = async (z) => (await z.vraag('/api/admin/aanmeldingen', null, 'baas@x.be')).body.aanmeldingen;

test('hulp vragen: bewaard met naam, en het antwoord verklapt niets', async () => {
  const z = zetKlaar();
  const onbekend = await z.hulp(' Nieuw@X.be ', ' Eva   de smet ');
  assert.deepEqual(onbekend, { status: 200, body: { ok: true } });
  assert.deepEqual(await z.hulp('lid@x.be', 'Lin Lid'), onbekend, 'een gekend adres geeft hetzelfde');
  assert.deepEqual(z.rijen('SELECT sub, email, naam FROM aanmeldingen_wachtrij ORDER BY email'), [
    { sub: 'vraag:lid@x.be', email: 'lid@x.be', naam: 'Lin Lid' }, { sub: 'vraag:nieuw@x.be', email: 'nieuw@x.be', naam: 'Eva de smet' }]);
  assert.equal(z.rijen(`SELECT * FROM personen WHERE email = 'nieuw@x.be'`).length, 0, 'vragen alleen geeft geen toegang');
  for (const [e, n] of [['geen adres', 'Jan'], ['a@x.be', ' '], ['a@x.be', 'x'.repeat(101)], [`${'a'.repeat(100)}@x.be`, 'Jan'], [undefined, undefined]]) {
    assert.equal((await z.hulp(e, n)).status, 400, `${e} ${n}`);
  }
  // Naam en adres horen niet in het logboek: dat blijft veel langer.
  assert.doesNotMatch(JSON.stringify(z.rijen(`SELECT * FROM logboek`)), /nieuw@x|smet/i);
});

test('de beheerders krijgen één bericht per dag, zonder wat de vreemde typte', async () => {
  const z = zetKlaar();
  await z.hulp('nieuw@x.be', 'Klik op evil.example');
  await z.hulp('nog@x.be', 'Tweede');
  assert.equal(z.mails.length, 1);
  assert.deepEqual([z.mails[0].to].flat(), ['baas@x.be']);
  assert.doesNotMatch(JSON.stringify(z.mails[0]), /evil|nieuw@x/);
});

test('een grens per dag, ook als de lijst intussen leeg is', async () => {
  const z = zetKlaar();
  for (let i = 0; i < VRAGEN_PER_DAG; i += 1) {
    assert.equal((await z.hulp(`a${i}@x.be`, 'Jan')).status, 200);
    z.db._sqlite.exec('DELETE FROM aanmeldingen_wachtrij');
  }
  assert.equal((await z.hulp('extra@x.be', 'Jan')).status, 429);
  assert.equal(z.rijen('SELECT * FROM aanmeldingen_wachtrij').length, 0);
  z.db._sqlite.exec(`UPDATE logboek SET tijdstip = datetime('now', '-25 hours')`);
  assert.equal((await z.hulp('extra@x.be', 'Jan')).status, 200);
});

test('één verbinding kan het voor de anderen niet opgebruiken, en we bewaren geen IP-adres (0.96.0)', async () => {
  const z = zetKlaar();
  const van = (ip, i) => z.vraag('/api/aanmeldhulp', { email: `a${i}@x.be`, naam: 'Jan' }, null, { 'cf-connecting-ip': ip });
  for (let i = 0; i < VRAGEN_PER_PLEK; i += 1) assert.equal((await van('203.0.113.7', i)).status, 200);
  assert.equal((await van('203.0.113.7', 90)).status, 429);
  assert.equal((await van('203.0.113.8', 91)).status, 200, 'een ander kan wel');
  // Eén huis heeft bij IPv6 eindeloos veel adressen, maar één netwerk.
  for (const [i, ip] of ['2a02:1810::1', '2a02:1810:0:0:9::2', '2A02:1810:0:0:ab:cd:ef:1', '2a02:1810:0000:0000::9'].entries()) assert.equal((await van(ip, 100 + i)).status, 200);
  assert.equal((await van('2a02:1810::ffff', 110)).status, 429);
  assert.equal((await van('2a02:1810:0:1::1', 111)).status, 200, 'het huis ernaast');
  assert.doesNotMatch(JSON.stringify([z.rijen('SELECT * FROM logboek'), z.rijen('SELECT * FROM instellingen'), z.rijen('SELECT * FROM aanmeldingen_wachtrij')]), /203\.0\.113|2a02/i);
  // Morgen is het geheim een ander, en zegt een kenmerk van gisteren niets meer.
  const zout = () => z.rijen(`SELECT waarde FROM instellingen WHERE sleutel = 'aanmeldhulp_zout'`)[0].waarde;
  const nu = zout();
  await van('203.0.113.9', 120);
  assert.equal(zout(), nu, 'dezelfde dag hetzelfde');
  z.db._sqlite.exec(`UPDATE instellingen SET waarde = '2000-01-01:oud' WHERE sleutel = 'aanmeldhulp_zout'`);
  await van('203.0.113.9', 121);
  assert.notEqual(zout(), '2000-01-01:oud');
});

test('de lijst: één rij per adres, met een voorstel op naam', async () => {
  const z = zetKlaar();
  await z.hulp('nieuw@x.be', 'de smet EVA');
  await z.hulp('nieuw@x.be', 'de smet EVA');
  await z.hulp('bob@x.be', 'Bob Zonder');
  await z.hulp('lid@x.be', 'Lin Lid');
  z.db._sqlite.exec(`INSERT INTO aanmeldingen_wachtrij (sub, email) VALUES ('van-voor-0.96', 'stil@x.be')`);
  const l = Object.fromEntries((await lijst(z)).map((a) => [a.email, a]));
  assert.equal(Object.keys(l).length, 4);
  assert.deepEqual(l['nieuw@x.be'].voorstellen, [{ id: 'eva', naam: 'Éva De Smet', email: 'oud@x.be' }]);
  assert.equal(l['nieuw@x.be'].pogingen, 2);
  assert.equal(l['stil@x.be'].bevestigd, true, 'die had zijn adres bij Supabase bewezen');
  assert.equal(l['bob@x.be'].bevestigd, false);
  assert.deepEqual(l['bob@x.be'].voorstellen.map((p) => p.id), ['bob'], 'niet wie weg is, en niet de testpersoon');
  assert.equal(l['lid@x.be'].gekend.naam, 'Lin Lid', 'ook met een hoofdletter op de fiche');
  assert.equal(l['stil@x.be'].naam, null);
  assert.equal((await z.vraag('/api/admin/aanmeldingen', null, 'oud@x.be')).status, 403);
  assert.ok(!zelfdeNaam('', '') && !zelfdeNaam('Eva', 'Eva Smet'));
});

test('koppelen: aanmelden lukt, het oude adres niet meer, en beide krijgen bericht', async () => {
  const z = zetKlaar();
  assert.equal((await z.vraag('/api/mij', null, 'oud@x.be')).status, 200);
  await z.hulp('nieuw@x.be', 'Eva De Smet');
  z.mails.length = 0;
  const uit = await z.koppel({ email: 'nieuw@x.be', persoon_id: 'eva', vorig: 'oud@x.be' });
  assert.deepEqual(uit, { status: 200, body: { ok: true, bericht: true, later: false } });
  assert.deepEqual(z.mails.map((m) => [m.to].flat()[0]), ['oud@x.be', 'nieuw@x.be']);
  assert.match(JSON.stringify(z.mails[0]), /Laat het meteen weten/);
  assert.match(JSON.stringify(z.mails[1]), /https:\/\/localhost/);
  assert.equal((await lijst(z)).length, 0);
  const mij = await z.vraag('/api/mij', null, 'nieuw@x.be');
  assert.equal(mij.body.persoon.id, 'eva');
  assert.equal((await z.vraag('/api/mij', null, 'oud@x.be')).status, 401);
  assert.equal(z.rijen(`SELECT wie FROM logboek WHERE wat = 'adres gekoppeld na een mislukte aanmelding'`)[0].wie, 'baas');
});

test('koppelen wordt geweigerd als er iets niet klopt', async () => {
  const z = zetKlaar();
  for (const e of ['nieuw@x.be', 'lid@x.be']) await z.hulp(e, 'Iemand');
  z.mails.length = 0;
  const kan = { email: 'nieuw@x.be', persoon_id: 'bob', vorig: null };
  const gevallen = [
    ['een adres buiten de lijst', { ...kan, email: 'ander@x.be' }, 404],
    ['een onbekende persoon', { ...kan, persoon_id: 'nee' }, 404],
    ['de testpersoon', { ...kan, persoon_id: 'proef' }, 404],
    ['wie weg is', { ...kan, persoon_id: 'weg' }, 409],
    ['een intussen gewijzigd adres', { ...kan, persoon_id: 'eva', vorig: null }, 409],
    ['wie de financiën doet', { ...kan, persoon_id: 'fin', vorig: 'fin@x.be' }, 409],
    ['een beheerder', { ...kan, persoon_id: 'baas', vorig: 'baas@x.be' }, 409],
    ['een adres van een ander', { ...kan, email: 'lid@x.be', persoon_id: 'eva', vorig: 'oud@x.be' }, 409],
  ];
  const voor = z.rijen('SELECT id, email FROM personen');
  for (const [wat, body, status] of gevallen) assert.equal((await z.koppel(body)).status, status, wat);
  assert.equal((await z.koppel(kan, 'oud@x.be')).status, 403, 'geen beheerder');
  assert.deepEqual(z.rijen('SELECT id, email FROM personen'), voor);
  assert.equal(z.mails.length, 0, 'en niemand kreeg een bericht');
  assert.equal((await z.koppel(kan)).status, 200);
});

test('gaan de berichten niet naar de leden, dan zegt het antwoord dat', async () => {
  const z = zetKlaar('uit');
  await z.hulp('nieuw@x.be', 'Bob Zonder');
  assert.deepEqual((await z.koppel({ email: 'nieuw@x.be', persoon_id: 'bob', vorig: null })).body, { ok: true, bericht: false, later: false });
  assert.equal(z.mails.length, 0);
});

test('uit de lijst: met de hand, of vanzelf zodra iemand binnen is', async () => {
  const z = zetKlaar();
  await z.hulp('nieuw@x.be', 'Iemand');
  assert.equal((await z.vraag('/api/admin/aanmeldingen/weg', { email: 'nieuw@x.be' }, 'baas@x.be')).status, 200);
  assert.equal((await z.vraag('/api/admin/aanmeldingen/weg', { email: 'nieuw@x.be' }, 'baas@x.be')).status, 404);
  await z.hulp('oud@x.be', 'Eva');
  await z.hulp('blijft@x.be', 'Blijft');
  await maakSessie(z.db, { email: 'oud@x.be', persoon: { id: 'eva' }, request: new Request('https://localhost') });
  assert.deepEqual((await lijst(z)).map((a) => a.email), ['blijft@x.be']);
});

test('het scherm: wat een vreemde typte, wordt nooit opmaak', () => {
  const slecht = '"><img src=x onerror=alert(1)>';
  const rij = { email: `a${slecht}@x.be`, naam: slecht, laatst: '2026-01-02 10:00:00', bevestigd: false, gekend: null, voorstellen: [{ id: slecht, naam: slecht, email: slecht }] };
  const html = aanmeldingenHtml([rij]);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /data-koppel=/);
  assert.doesNotMatch(aanmeldingenHtml([{ ...rij, gekend: { naam: slecht, actief: true } }]), /<img|data-koppel/);
  assert.match(aanmeldingenHtml([{ ...rij, gekend: { naam: 'Jan', actief: false } }]), /op te verwijderen/);
  assert.match(aanmeldingenHtml([]), /Niemand/);
});

test('migratie-0.68.0.sql geeft de kolom van nu, en een tweede keer faalt', () => {
  const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const nieuw = lees('schema.sql');
  const oud = nieuw.replace(/INTEGER NOT NULL DEFAULT 1,\n  naam +TEXT[^\n]*\n\);/, 'INTEGER NOT NULL DEFAULT 1\n);');
  assert.notEqual(oud, nieuw);
  const kolommen = (db) => db._sqlite.prepare(`SELECT name, type, "notnull" FROM pragma_table_info('aanmeldingen_wachtrij')`).all().map((r) => ({ ...r }));
  const maak = (sql) => { const db = maakDb({ metSchema: false }); db._sqlite.exec(sql); return db; };
  const db = maak(oud);
  db._sqlite.exec(`INSERT INTO aanmeldingen_wachtrij (sub, email) VALUES ('s', 'a@x.be')`);
  db._sqlite.exec(lees('migratie-0.68.0.sql'));
  assert.deepEqual(kolommen(db), kolommen(maak(nieuw)));
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM aanmeldingen_wachtrij').get().n, 1);
  assert.throws(() => db._sqlite.exec(lees('migratie-0.68.0.sql')), /duplicate column/);
});
