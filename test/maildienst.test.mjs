// De daggrens van de mails (0.69.0): tellen, voorrang, wachten en later versturen.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bouwRechten } from '../src/lib/rechten.js';
import { maakDb, schemaVoor093 } from './d1.mjs';
import { verwittig, verwittigVelen, verwittigExtern, verwittigTest } from '../src/lib/verwittigen.js';
import { mailstand, verstuurWachtrij, totActiviteit, alsTijd, GRENS_LOGREGEL } from '../src/lib/maildienst.js';
import { mailsTonen } from '../src/routes/admin/mails.js';
import { instellingBewaren } from '../src/routes/admin/instellingen.js';
import { takenVoorUur } from '../src/lib/planner.js';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';
import { ROUTES } from '../src/index.js';
import { mailsHtml } from '../public/js/schermen/mails.js';

const ADMINRECHTEN = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }] });

/** Grens 20: gewoon tot 12, dringend tot 18. */
function zetKlaar({ gebruikt = 0, grens = 20, modus = 'normaal' } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('baas', 'Bea', 'Baas', 'baas@x.be'), ('lid', 'Lin', 'Lid', 'lid@x.be'), ('tweede', 'Tom', 'Twee', 'tom@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    UPDATE instellingen SET waarde = '${modus}' WHERE sleutel = 'bericht_modus';
    UPDATE instellingen SET waarde = 'test@x.be' WHERE sleutel = 'bericht_omleidadres';
    INSERT INTO instellingen (sleutel, waarde) VALUES ('mail_daggrens', '${grens}');
    INSERT INTO mail_teller (uur, aantal) VALUES (strftime('%Y-%m-%dT%H', 'now', '-2 hours'), ${gebruikt});
  `);
  const oproepen = [];
  /** Voert iets uit met een nagebootst Resend. `antwoord(mails, hoeveelste)` mag een Response geven. */
  const met = async (fn, antwoord = () => null) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      const mails = [JSON.parse(o.body)].flat();
      oproepen.push(mails);
      return antwoord(mails, oproepen.length) ?? Response.json({ id: 'm' });
    };
    try { return await fn({ db, env: { RESEND_API_KEY: 'x' } }); } finally { globalThis.fetch = echt; }
  };
  const alles = (sql) => s.prepare(sql).all().map((r) => ({ ...r }));
  return { db, s, met, oproepen, alles, wacht: () => alles('SELECT * FROM mail_wachtrij ORDER BY id'), gebruikt: async () => (await mailstand(db)).gebruikt };
}
const bericht = (over = {}) => ({ persoon_id: 'lid', onderwerp: 'O', inhoud: 'I', soort: 'herinnering', ...over });
const weiger = (status, naam) => () => new Response(JSON.stringify({ name: naam }), { status });
const rij = (z, over = {}) => {
  const r = { persoon_id: 'lid', email: null, onderwerp: 'W', tekst: 'T', dringend: 0, geldig_tot: '2999-01-01 00:00:00', ...over };
  z.s.prepare('INSERT INTO mail_wachtrij (persoon_id, email, onderwerp, tekst, dringend, geldig_tot) VALUES (?, ?, ?, ?, ?, ?)').run(r.persoon_id, r.email, r.onderwerp, r.tekst, r.dringend, r.geldig_tot);
};

test('een gewoon bericht wacht vanaf 60 %, een dringend pas vanaf 90 %', async () => {
  const z = zetKlaar({ gebruikt: 11 });
  assert.deepEqual(await z.met((c) => verwittig(c, bericht())), { verstuurd: true, omgeleid: false, mail: true, push: 0, ouders: 0, uitgesteld: false });
  const later = await z.met((c) => verwittig(c, bericht()));
  assert.deepEqual([later.verstuurd, later.mail, later.uitgesteld], [true, false, true]);
  assert.equal(z.oproepen.length, 1);
  assert.equal(z.alles(`SELECT id FROM berichten WHERE persoon_id = 'lid'`).length, 2, 'in Mijn berichten staat het al');
  assert.deepEqual(z.wacht().map((r) => [r.persoon_id, r.email, r.tekst, r.dringend]), [['lid', null, 'I', 0]]);
  for (let i = 0; i < 6; i += 1) assert.equal((await z.met((c) => verwittig(c, bericht({ soort: 'training' })))).mail, true, `dringend ${i}`);
  assert.equal(await z.gebruikt(), 18);
  assert.equal((await z.met((c) => verwittig(c, bericht({ soort: 'training' })))).uitgesteld, true, 'de laatste 10 % is voor aanmeldcodes');
  assert.equal(z.wacht()[1].dringend, 1);
});

test('het alarm aan de beheerders kent geen grens', async () => {
  const z = zetKlaar({ gebruikt: 20 });
  assert.equal((await z.met((c) => verwittig(c, bericht({ soort: 'systeem', altijd: true })))).mail, true);
  assert.equal(await z.gebruikt(), 21, 'maar telt wel mee');
});

test('geteld over 24 uur, en een mislukte mail telt niet', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO mail_teller (uur, aantal) VALUES (strftime('%Y-%m-%dT%H', 'now', '-26 hours'), 50), (strftime('%Y-%m-%dT%H', 'now', '-23 hours'), 3)`);
  assert.equal(await z.gebruikt(), 3);
  const uit = await z.met((c) => verwittig(c, bericht()), weiger(500, 'stuk'));
  assert.equal(uit.verstuurd, false);
  assert.equal(await z.gebruikt(), 3);
  assert.equal(z.wacht().length, 0, 'een fout is geen daggrens');
});

test('Resend telt de aanmeldcodes mee: het hoogste getal telt', async () => {
  const z = zetKlaar();
  const zegt = (n) => () => Response.json({ id: 'm' }, { headers: { 'x-resend-daily-quota': String(n) } });
  await z.met((c) => verwittig(c, bericht()), zegt(9));
  assert.equal(await z.gebruikt(), 9);
  await z.met((c) => verwittig(c, bericht()), zegt(2));
  assert.equal(await z.gebruikt(), 10, 'een lager getal verlaagt niets');
});

test('zegt Resend toch dat het te veel is, dan wacht de mail', async () => {
  const z = zetKlaar();
  assert.equal((await z.met((c) => verwittig(c, bericht()), weiger(429, 'daily_quota_exceeded'))).uitgesteld, true);
  assert.equal(z.wacht().length, 1);
  assert.equal(await z.gebruikt(), 0);
  assert.equal(z.alles(`SELECT id FROM logboek WHERE soort = 'fout'`).length, 0);
});

test('heeft later geen zin, dan wacht er niets en zegt het antwoord dat', async () => {
  const z = zetKlaar({ gebruikt: 18 });
  const uit = await z.met((c) => verwittig(c, bericht({ soort: 'training', geldigTot: alsTijd(new Date(Date.now() - 60000)) })));
  assert.equal(uit.verstuurd, false);
  assert.match(uit.reden, /daggrens/);
  assert.equal(z.wacht().length, 0);
  assert.equal(z.alles(`SELECT id FROM berichten WHERE persoon_id = 'lid'`).length, 0);
});

test('de beheerders horen het één keer per dag, zonder mail', async () => {
  const z = zetKlaar({ gebruikt: 12 });
  await z.met((c) => verwittig(c, bericht()));
  await z.met((c) => verwittig(c, bericht({ persoon_id: 'tweede' })));
  assert.equal(z.alles(`SELECT id FROM berichten WHERE persoon_id = 'baas'`).length, 1);
  assert.equal(z.oproepen.length, 0);
  z.s.exec(`UPDATE logboek SET tijdstip = datetime('now', '-25 hours') WHERE wat = '${GRENS_LOGREGEL}'`);
  await z.met((c) => verwittig(c, bericht()));
  assert.equal(z.alles(`SELECT id FROM berichten WHERE persoon_id = 'baas'`).length, 2);
});

test('een groep: zoveel als er bij kunnen, de rest wacht, en iedereen ziet het in de app', async () => {
  const z = zetKlaar({ gebruikt: 5 });
  const leden = Array.from({ length: 10 }, (_, i) => ({ id: `g${i}`, email: `g${i}@x.be` }));
  for (const l of leden) z.s.prepare(`INSERT INTO personen (id, voornaam, achternaam, email) VALUES (?, 'G', 'G', ?)`).run(l.id, l.email);
  const uit = await z.met((c) => verwittigVelen(c, leden, { onderwerp: 'Nieuws', inhoud: (o) => `voor ${o.id}`, soort: 'nieuws', geldigTot: '2999-05-05 00:00:00' }));
  assert.deepEqual([uit.verstuurd, uit.uitgesteld, uit.mislukt], [7, 3, 0]);
  assert.equal(z.oproepen[0].length, 7);
  assert.deepEqual(z.wacht().map((r) => [r.persoon_id, r.tekst, r.geldig_tot]), [7, 8, 9].map((i) => [`g${i}`, `voor g${i}`, '2999-05-05 00:00:00']));
  assert.equal(z.alles(`SELECT id FROM berichten WHERE soort = 'nieuws'`).length, 10);
  // Mislukt wat nu moest vertrekken, dan blijft enkel de rest staan.
  const y = zetKlaar({ gebruikt: 5 });
  for (const l of leden) y.s.prepare(`INSERT INTO personen (id, voornaam, achternaam, email) VALUES (?, 'G', 'G', ?)`).run(l.id, l.email);
  const mis = await y.met((c) => verwittigVelen(c, leden, { onderwerp: 'Nieuws', inhoud: 'x', soort: 'nieuws' }), weiger(500, 'stuk'));
  assert.deepEqual([mis.verstuurd, mis.uitgesteld, mis.mislukt], [0, 3, 7]);
  assert.deepEqual(y.alles(`SELECT persoon_id FROM berichten WHERE soort = 'nieuws'`).map((r) => r.persoon_id), ['g7', 'g8', 'g9']);
  assert.equal(await y.gebruikt(), 5);
  // Zegt Resend dat het te veel is, dan wacht iedereen.
  y.s.exec('DELETE FROM mail_wachtrij');
  const vol = await y.met((c) => verwittigVelen(c, leden, { onderwerp: 'Nieuws', inhoud: 'x', soort: 'nieuws' }), weiger(429, 'daily_quota_exceeded'));
  assert.deepEqual([vol.verstuurd, vol.uitgesteld, vol.mislukt], [0, 10, 0]);
  assert.equal(y.wacht().length, 10);
});

test('de wachtrij: dringend eerst, dan wat het eerst vervalt, naar het adres van nu', async () => {
  const z = zetKlaar({ gebruikt: 10 });
  rij(z, { onderwerp: 'later', geldig_tot: '2999-02-01 00:00:00' });
  rij(z, { onderwerp: 'eerst', geldig_tot: '2998-01-01 00:00:00' });
  rij(z, { onderwerp: 'gewoon3', geldig_tot: '2999-03-01 00:00:00' });
  rij(z, { onderwerp: 'dringend', dringend: 1 });
  z.s.exec(`UPDATE personen SET email = 'nieuw@x.be' WHERE id = 'lid'`);
  assert.deepEqual(await z.met(verstuurWachtrij), { verstuurd: 2, vervallen: 0 });
  assert.deepEqual(z.oproepen[0].map((m) => [m.subject, m.to]), [['dringend', 'nieuw@x.be'], ['eerst', 'nieuw@x.be']]);
  assert.deepEqual(z.wacht().map((r) => r.onderwerp), ['later', 'gewoon3']);
  assert.equal(await z.gebruikt(), 12);
  assert.equal((await z.met(verstuurWachtrij)).verstuurd, 0, 'geen plaats meer');
  z.s.exec('DELETE FROM mail_teller');
  assert.equal((await z.met(verstuurWachtrij)).verstuurd, 2);
  assert.equal(z.wacht().length, 0);
});

test('de wachtrij: vervallen, inactief, en niets naar leden als de app niet meer op normaal staat', async () => {
  const z = zetKlaar();
  rij(z, { onderwerp: 'te laat', geldig_tot: '2001-01-01 00:00:00' });
  rij(z);
  rij(z, { persoon_id: 'tweede' });
  rij(z, { persoon_id: null, email: 'kas@x.be' });
  z.s.exec(`UPDATE personen SET actief = 0 WHERE id = 'tweede'; UPDATE instellingen SET waarde = 'uit' WHERE sleutel = 'bericht_modus'`);
  assert.deepEqual(await z.met(verstuurWachtrij), { verstuurd: 0, vervallen: 1 });
  assert.equal(z.alles(`SELECT afgehandeld FROM logboek WHERE details = 'te laat'`)[0].afgehandeld, 0);
  z.s.exec(`UPDATE instellingen SET waarde = 'omleiden' WHERE sleutel = 'bericht_modus'`);
  await z.met(verstuurWachtrij);
  assert.deepEqual(z.oproepen.flat().map((m) => m.to), ['kas@x.be']);
  z.s.exec(`UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus'`);
  await z.met(verstuurWachtrij);
  assert.deepEqual(z.oproepen.flat().map((m) => m.to), ['kas@x.be', 'lid@x.be']);
  assert.deepEqual(z.wacht().map((r) => r.persoon_id), ['tweede']);
});

test('de wachtrij: één slecht adres houdt de rest niet tegen; een storing wist niets', async () => {
  const z = zetKlaar();
  rij(z, { persoon_id: null, email: 'slecht' });
  rij(z);
  const strikt = (mails) => (mails.some((m) => m.to === 'slecht') ? weiger(422, 'validation_error')() : null);
  assert.deepEqual(await z.met(verstuurWachtrij, strikt), { verstuurd: 1, vervallen: 0 });
  assert.equal(z.wacht().length, 0);
  assert.equal(z.alles(`SELECT details FROM logboek WHERE wat = 'bericht versturen mislukt'`).length, 1);
  assert.equal(await z.gebruikt(), 1);

  rij(z);
  assert.equal((await z.met(verstuurWachtrij, weiger(429, 'daily_quota_exceeded'))).verstuurd, 0);
  await assert.rejects(z.met(verstuurWachtrij, weiger(500, 'stuk')));
  assert.equal(z.wacht().length, 1);
  assert.equal(await z.gebruikt(), 1);
});

test('omleiden: een wachtende mail blijft voor het testadres, ook als de app daarna op normaal gaat', async () => {
  const z = zetKlaar({ gebruikt: 12, modus: 'omleiden' });
  assert.equal((await z.met((c) => verwittig(c, bericht()))).uitgesteld, true);
  assert.equal(z.alles(`SELECT id FROM berichten WHERE persoon_id = 'lid'`).length, 0);
  z.s.exec(`DELETE FROM mail_teller; UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus'`);
  await z.met(verstuurWachtrij);
  assert.deepEqual(z.oproepen.flat().map((m) => m.to), ['test@x.be']);
});

test('de penningmeester gaat voor; een testbericht niet', async () => {
  const z = zetKlaar({ gebruikt: 12 });
  assert.equal((await z.met((c) => verwittigTest(c, 'lid'))).mail, 'uitgesteld');
  await z.met((c) => verwittigExtern(c, ['kas@x.be'], { onderwerp: 'Staat', inhoud: 'x' }));
  assert.deepEqual(z.oproepen.flat().map((m) => m.to), ['kas@x.be']);
});

test('totActiviteit: tot kort voor het begin, en hoogstens drie dagen', () => {
  const over = (u) => new Date(Date.now() + u * 3600000);
  const d = over(20);
  const uit = totActiviteit(d.toISOString().slice(0, 10), d.toISOString().slice(11, 16));
  assert.ok(uit > alsTijd(over(17)) && uit <= alsTijd(over(18)), uit);
  assert.ok(totActiviteit('2999-01-01', '10:00') <= alsTijd(over(72.1)));
});

test('de taak loopt overdag, ook zonder seizoen, en ruimt de teller op', async () => {
  for (const dag of [1, 3, 7]) assert.deepEqual(Array.from({ length: 24 }, (_, u) => u).filter((u) => takenVoorUur(u, dag).includes('mails')), [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  const z = zetKlaar();
  rij(z);
  z.s.exec(`INSERT INTO mail_teller (uur, aantal) VALUES ('2001-01-01T00', 5)`);
  await z.met(({ db, env }) => voerGeplandeTakenUit(['mails'], db, env));
  assert.equal(z.oproepen.length, 1);
  assert.equal(z.alles(`SELECT status FROM taak_runs WHERE taak = 'mails'`)[0].status, 'ok');
  assert.equal(z.alles(`SELECT * FROM mail_teller WHERE uur LIKE '2001%'`).length, 0);
});

test('het scherm: de stand, wat wacht zonder namen, en geen opmaak uit een onderwerp', async () => {
  const z = zetKlaar({ gebruikt: 12 });
  rij(z, { onderwerp: '<img src=x>' });
  rij(z, { onderwerp: '<img src=x>', persoon_id: 'tweede' });
  const b = await (await mailsTonen({ db: z.db, rechten: ADMINRECHTEN })).json();
  assert.deepEqual([b.grens, b.gebruikt, b.gewoon, b.dringend, b.wacht], [20, 12, 12, 18, 2]);
  assert.deepEqual(b.onderwerpen, [{ onderwerp: '<img src=x>', aantal: 2, dringend: false, geldig_tot: '2999-01-01 00:00:00' }]);
  const html = mailsHtml(b);
  assert.match(html, /12 van 20/);
  assert.match(html, /Er wachten 2 mails/);
  assert.doesNotMatch(html, /<img/);
  assert.match(mailsHtml({ ...b, wacht: 0, onderwerpen: [] }), /Er wacht niets/);
  assert.equal(ROUTES.find((r) => r.pad === '/api/admin/mails').recht, 'techniek.beheren');
});

test('de grens is een getal tussen 20 en 50000', async () => {
  const z = zetKlaar();
  const bewaar = (waarde) => instellingBewaren({ db: z.db, rechten: ADMINRECHTEN, persoon: { id: 'baas' }, request: new Request('https://x', { method: 'POST', body: JSON.stringify({ sleutel: 'mail_daggrens', waarde }) }) });
  for (const w of ['', '0', '19', '50001', 'veel', '1e3', '-100', '30.5']) assert.equal((await bewaar(w)).status, 400, w);
  assert.equal((await bewaar('500')).status, 200);
  assert.equal((await mailstand(z.db)).gewoon, 300);
  z.s.exec(`DELETE FROM instellingen WHERE sleutel = 'mail_daggrens'`);
  assert.equal((await mailstand(z.db)).grens, 100);
});

test('migratie-0.69.0.sql geeft de tabellen van nu, en een tweede keer faalt', () => {
  const lees = (f) => { const t = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); return f === 'schema.sql' ? schemaVoor093(t) : t; };
  const oud = lees('schema.sql').replace(/CREATE TABLE mail_teller \([\s\S]*?\n\);/, '').replace(/CREATE TABLE mail_wachtrij \([\s\S]*?\n\);/, '');
  const maak = (sql) => { const db = maakDb({ metSchema: false }); db._sqlite.exec(sql); return db._sqlite; };
  const vorm = (s) => s.prepare(`SELECT name, sql FROM sqlite_master WHERE name IN ('mail_teller', 'mail_wachtrij') ORDER BY name`).all().map((r) => ({ ...r }));
  const na = maak(oud);
  assert.equal(vorm(na).length, 0);
  na.exec(lees('migratie-0.69.0.sql'));
  assert.deepEqual(vorm(na), vorm(maak(lees('schema.sql'))));
  assert.throws(() => na.exec(lees('migratie-0.69.0.sql')), /already exists/);
});
