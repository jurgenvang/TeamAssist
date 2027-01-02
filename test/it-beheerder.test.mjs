// De IT-beheerder naast de clubbeheerder (T27, 0.75.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb, schemaVoor088 } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { beperkTot } from '../src/lib/rechten.js';
import { techniekbeheerders } from '../src/lib/techniek.js';
import { controleerBond } from '../src/lib/bondcontrole.js';
import { verwittig } from '../src/lib/verwittigen.js';
import { watJeDoet } from '../src/lib/welkom.js';
import { alarmeerBijHerhaling } from '../src/lib/taakalarm.js';
import { herinnerAanSeizoen } from '../src/lib/seizoenalarm.js';
import { INSTELBAAR, instellingenTonen, instellingBewaren } from '../src/routes/admin/instellingen.js';
import { logboekTonen, logboekAfvinken, logboekAllesAfvinken, takenTonen } from '../src/routes/admin/logboek.js';
import { mailsTonen } from '../src/routes/admin/mails.js';
import { rolKoppelen } from '../src/routes/admin/persoon.js';
import { clubTerugzetten, volledigInhoud } from '../src/routes/admin/backup.js';
import { zichtbareTabbladen } from '../public/js/navigatie.js';
import { leesbareMelding } from '../public/js/schermen/logboek.js';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const seizoen = { code: 'S', naam: 'Seizoen' };
const NU = `datetime('now', '-1 hours')`;

function zetKlaar({ it = true } = {}) {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be'), ('ivo', 'Ivo', 'Tee', 'ivo@x.be'), ('kim', 'Kim', 'Kind', NULL);
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN') ${it ? `, ('ivo', 'ITADM')` : ''};
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  return db;
}
const rechten = (db, id) => rechtenVoor(db, id, 'S');
const post = (body) => new Request('https://x', { method: 'POST', body: JSON.stringify(body) });
const van = async (r) => (await r).json();
const techniek = async (db, id = 'baas') => (await rechten(db, id)).mag('techniek.beheren');

test('zonder IT-beheerder houdt de clubbeheerder alles; met een gaat enkel de techniek weg', async () => {
  assert.equal(await techniek(zetKlaar({ it: false })), true);
  const db = zetKlaar();
  assert.equal(await techniek(db), false);
  assert.equal(await techniek(db, 'ivo'), true);
  const baas = await rechten(db, 'baas');
  for (const r of ['systeem.beheren', 'personen.beheren', 'logboek.bekijken', 'instellingen.wijzigen']) assert.equal(baas.mag(r), true, r);
  // Wie allebei is, heeft allebei, en ziet als ADMIN wat een gewone clubbeheerder ziet.
  db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ITADM')`);
  const allebei = await rechten(db, 'baas');
  assert.equal(allebei.mag('techniek.beheren'), true);
  assert.equal(beperkTot(allebei, 'ADMIN', null).mag('techniek.beheren'), false);
  assert.equal(beperkTot(await rechten(zetKlaar({ it: false }), 'baas'), 'ADMIN', null).mag('techniek.beheren'), true);
});

test('een IT-beheerder die niet kan aanmelden, telt niet: de techniek komt terug bij ADMIN', async () => {
  for (const [wat, sql] of [
    ['inactief', 'UPDATE personen SET actief = 0'], ['geen adres', 'UPDATE personen SET email = NULL'],
    ['leeg adres', `UPDATE personen SET email = ''`], ['testpersoon', 'UPDATE personen SET is_testpersoon = 1'],
  ]) {
    const db = zetKlaar();
    db._sqlite.exec(`${sql} WHERE id = 'ivo'`);
    assert.equal(await techniek(db), true, wat);
    assert.deepEqual(await techniekbeheerders(db), ['baas'], wat);
  }
});

test('een IT-beheerder komt aan geen enkele route met personen, ploegen of rollen', async () => {
  const ivo = await rechten(zetKlaar(), 'ivo');
  const open = ROUTES.filter((r) => r.recht && ivo.mag(r.recht)).map((r) => `${r.methode} ${r.pad}`).sort();
  assert.deepEqual(open, [
    'GET /api/admin/backup', 'GET /api/admin/backup/tabel', 'GET /api/admin/instellingen', 'GET /api/admin/logboek', 'GET /api/admin/mails', 'GET /api/admin/meldingen',
    'GET /api/admin/modules', 'GET /api/admin/sms', 'GET /api/admin/taken', 'POST /api/admin/backup/terugzetten', 'POST /api/admin/instellingen', 'POST /api/admin/logboek/afvinken', 'POST /api/admin/logboek/alles-afvinken', 'POST /api/admin/meldingen',
    'POST /api/admin/modules', 'POST /api/admin/sms/test',
  ]);
  const beheer = zichtbareTabbladen(ivo.overzicht()).filter((t) => t.groep === 'beheer').map((t) => t.id);
  assert.deepEqual(beheer, ['aandacht', 'logboek', 'configuratie', 'techniek']);
});

test('technische instellingen zijn van de IT-beheerder, de rest van de club', async () => {
  const db = zetKlaar();
  const TECHNISCH = ['app_adres', 'club_guid', 'mail_afzender', 'mail_daggrens', 'mail_dienst', 'sms_account', 'sms_dienst', 'sms_per_dag'];
  const sleutels = async (id) => Object.keys((await van(instellingenTonen({ db, rechten: await rechten(db, id) }))).instellingen).sort();
  assert.deepEqual(await sleutels('ivo'), TECHNISCH);
  assert.deepEqual(await sleutels('baas'), Object.keys(INSTELBAAR).filter((k) => !TECHNISCH.includes(k)).sort());
  const zet = async (id, sleutel, waarde) => (await instellingBewaren({ db, persoon: { id }, rechten: await rechten(db, id), request: post({ sleutel, waarde }) })).status;
  assert.equal(await zet('ivo', 'mail_daggrens', '200'), 200);
  assert.equal(await zet('baas', 'mail_daggrens', '300'), 403);
  // Met die twee samen zou hij alle mails van de leden naar zichzelf sturen.
  assert.equal(await zet('ivo', 'bericht_modus', 'omleiden'), 403);
  assert.equal(await zet('ivo', 'bericht_omleidadres', 'ivo@x.be'), 403);
  assert.equal((await clubTerugzetten({ db, persoon: { id: 'ivo' }, rechten: await rechten(db, 'ivo'), request: post({ tabel: 'instellingen', nieuw: [{ sleutel: 'bericht_omleidadres', waarde: 'ivo@x.be' }] }) })).status, 400);
  assert.equal(await zet('baas', 'bericht_modus', 'omleiden'), 200);
});

test('in het logboek ziet een IT-beheerder enkel de techniek, zonder namen', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO logboek (id, tijdstip, soort, wie, wat, details, afgehandeld) VALUES
    (1, ${NU}, 'beheer', 'baas', 'rol handmatig gekoppeld', 'Kim Kind', 0), (2, ${NU}, 'officials', 'baas', 'aangeduid', 'Kim Kind', 0), (3, ${NU}, 'aanmelding', 'baas', 'x', 'y', 0),
    (4, ${NU}, 'sync', 'baas', 'leden gesynchroniseerd', '3 ploegen', 0), (5, ${NU}, 'taak', NULL, 'leden-sync mislukt', 'status 502', 0),
    (6, ${NU}, 'fout', NULL, 'bericht versturen mislukt', 'kim@x.be: Voor Kim: selectie — U14 — 422 voor kim@x.be', 0),
    (7, ${NU}, 'fout', 'baas', 'sjabloonrij niet toegepast', 'Kim Kind (kim): dubbel', 0),
    (8, ${NU}, 'fout', 'kim', 'onverwachte fout op /api/mij', 'TypeError: stuk', 0)`);
  const ivo = await rechten(db, 'ivo');
  const toon = (vraag = '', r = ivo) => logboekTonen({ db, rechten: r, request: new Request(`https://x/${vraag}`) });
  const uit = await van(toon());
  assert.deepEqual(uit.regels.map((r) => [r.id, r.wie, r.details]), [
    [8, 'iemand van de club', 'TypeError: stuk'], [7, 'iemand van de club', null], [6, null, '422 voor (adres)'], [5, null, 'status 502'], [4, 'iemand van de club', '3 ploegen'],
  ]);
  assert.deepEqual(Object.keys(uit.tellers).sort(), ['fout', 'sync', 'taak']);
  assert.ok(!/kim|bea/i.test(JSON.stringify(uit)));
  // Zoeken mag niet verklappen wat er verborgen is.
  for (const z of ['Kind', 'Bea', 'kim@']) assert.deepEqual((await van(toon(`?zoek=${encodeURIComponent(z)}`))).regels, [], z);
  assert.equal((await toon('?soort=beheer')).status, 400);
  assert.equal((await van(toon('', await rechten(db, 'baas')))).regels.length, 8, 'de clubbeheerder ziet nog altijd alles');

  const open = () => db._sqlite.prepare('SELECT id FROM logboek WHERE afgehandeld = 0 ORDER BY id').all().map((r) => r.id);
  assert.equal((await logboekAfvinken({ db, rechten: ivo, request: post({ id: 1 }) })).status, 404);
  assert.equal((await logboekAllesAfvinken({ db, rechten: ivo, persoon: { id: 'ivo' }, request: post({ tot: 99, soort: 'beheer' }) })).status, 400);
  await logboekAllesAfvinken({ db, rechten: ivo, persoon: { id: 'ivo' }, request: post({ tot: 99 }) });
  assert.deepEqual(open(), [1, 2, 3]);
});

test('geplande taken en mails: getallen, geen namen', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`
    INSERT INTO taak_runs (taak, geeindigd, status, melding) VALUES ('leden-sync', ${NU}, 'ok', '{"seizoen":"S","nieuw":2,"ploegen":[{"nieuw":["Kim Kind"]}]}'), ('teams-sync', ${NU}, 'fout', 'mislukt voor kim@x.be');
    INSERT INTO mail_wachtrij (persoon_id, onderwerp, tekst, dringend, geldig_tot) VALUES ('kim', 'Voor Kim: training', 'x', 0, '2999-01-01 00:00:00')`);
  const ivo = await rechten(db, 'ivo');
  const t = await van(takenTonen({ db, rechten: ivo }));
  const melding = (naam) => t.taken.find((x) => x.taak === naam).runs[0].melding;
  assert.equal(leesbareMelding(melding('leden-sync')), 'nieuw: 2');
  assert.equal(melding('teams-sync'), 'mislukt voor (adres)');
  assert.ok(!JSON.stringify(t).includes('Kim'));
  const m = await van(mailsTonen({ db, rechten: ivo }));
  assert.deepEqual([m.wacht, m.onderwerpen], [1, []]);
});

test('een technisch bericht gaat naar de IT-beheerder, een clubbericht niet', async () => {
  const ontvangers = (db) => db._sqlite.prepare(`SELECT DISTINCT persoon_id FROM berichten`).all().map((r) => r.persoon_id);
  const echt = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ id: 'm' });
  try {
    for (const [it, wie] of [[true, ['ivo']], [false, ['baas']]]) {
      const db = zetKlaar({ it });
      db._sqlite.exec(`INSERT INTO taak_runs (taak, status) VALUES ('t', 'fout'), ('t', 'fout')`);
      await alarmeerBijHerhaling({ db, env: { RESEND_API_KEY: 'x' } }, 't', 'stuk');
      assert.deepEqual(ontvangers(db), wie);
    }
    // Bijna aan de daggrens: enkel in Mijn berichten.
    const vol = zetKlaar();
    vol._sqlite.exec(`INSERT INTO mail_teller (uur, aantal) VALUES (strftime('%Y-%m-%dT%H', 'now', '-2 hours'), 99)`);
    await verwittig({ db: vol, env: { RESEND_API_KEY: 'x' } }, { persoon_id: 'baas', onderwerp: 'O', inhoud: 'I', soort: 'herinnering' });
    assert.deepEqual(vol._sqlite.prepare(`SELECT persoon_id FROM berichten WHERE onderwerp LIKE 'Een deel van de mails%'`).all().map((r) => r.persoon_id), ['ivo']);
    // De bond geeft niets bruikbaars meer.
    const bond = zetKlaar();
    for (let i = 0; i < 2; i += 1) await controleerBond({ db: bond, env: { RESEND_API_KEY: 'x' }, seizoen }, async () => { throw new TypeError('geen net'); });
    assert.deepEqual(ontvangers(bond), ['ivo']);

    const db = zetKlaar();
    await herinnerAanSeizoen({ db, env: { RESEND_API_KEY: 'x' }, seizoen: { code: '2025-26', naam: 'x' } }, '2026-08-03');
    assert.deepEqual(ontvangers(db), ['baas']);
  } finally { globalThis.fetch = echt; }
});

test('de rol geven: enkel aan wie een adres heeft, en een volledige backup blijft voor ADMIN met BACKUP', async () => {
  const db = zetKlaar({ it: false });
  const geef = async (persoon_id) => (await rolKoppelen({ db, env: {}, seizoen, persoon: { id: 'baas' }, request: post({ persoon_id, rol: 'ITADM' }) })).status;
  assert.equal(await geef('kim'), 400);
  assert.equal(await geef('ivo'), 200);
  assert.equal(await techniek(db, 'ivo'), true);
  db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('ivo', 'BACKUP')`);
  assert.equal((await volledigInhoud({ db, persoon: { id: 'ivo' }, rechten: await rechten(db, 'ivo'), request: new Request('https://x') })).status, 403);
});

test('de welkomstmail zegt een IT-beheerder waar hij moet zijn', () => {
  assert.match(watJeDoet({ itadm: 1 }).join(' '), /Als IT Admin: in het tabblad "Beheer"/);
});

test('de backup met persoonsgegevens blijft op het scherm bij wie de clubbackup niet meer heeft', () => {
  const html = lees('public/index.html');
  const blok = html.slice(html.indexOf('<summary>Backup</summary>') - 100, html.indexOf('id="backupterugmelding"'));
  assert.match(blok, /<details data-recht="techniek\.beheren persoonsgegevens\.backup">/);
  assert.match(blok, /id="backupdownload" data-recht="techniek\.beheren"/);
  // Zelfde recht als de route erachter, anders vraagt het scherm iets wat geweigerd wordt.
  const app = lees('public/js/werk.js');
  assert.match(app, /laadLogboek\(Object\.hasOwn\(rechten \?\? \{\}, 'techniek\.beheren'\)\)/);
  assert.match(app, /if \(mag\('techniek\.beheren'\)\) laadMails\(\);/);
});

test('migratie-0.75.0.sql geeft het schema van nu, met alle rollen, en een tweede keer verliest niets', () => {
  // Zonder ZAALADM, dat pas in 0.83.0 kwam (zaalbeheerder.test.mjs).
  const nieuw = schemaVoor088(lees('schema.sql')).replaceAll("'ITADM', 'ZAALADM'", "'ITADM'").replaceAll("'YOPLUS', 'MENTOR'", "'YOPLUS'");
  const oud = nieuw.replaceAll("'ADMIN', 'ITADM'", "'ADMIN'");
  const maak = (sql) => { const db = maakDb({ metSchema: false }); db._sqlite.exec(sql); return db; };
  const alles = (db, sql) => db._sqlite.prepare(sql).all().map((r) => ({ ...r }));
  const na = maak(oud);
  na._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas', 'B', 'B'); INSERT INTO rollen (id, persoon_id, rol, bron, aangemaakt) VALUES (7, 'baas', 'ADMIN', 'club', '2026-01-01')`);
  assert.throws(() => na._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ITADM')`), /CHECK/);
  const voor = alles(na, 'SELECT * FROM rollen');
  na._sqlite.exec(lees('migratie-0.75.0.sql'));
  assert.deepEqual(alles(na, 'SELECT * FROM rollen'), voor);
  na._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ITADM')`);
  const vorm = (db) => alles(db, `SELECT type, name, sql FROM sqlite_master WHERE tbl_name = 'rollen' ORDER BY name`)
    .map((r) => ({ ...r, sql: r.sql?.replace(/--[^\n]*/g, '').replace(/["\s]+/g, '') }));
  assert.deepEqual(vorm(na), vorm(maak(nieuw)));
  na._sqlite.exec(lees('migratie-0.75.0.sql'));
  assert.equal(alles(na, 'SELECT * FROM rollen').length, 2);
});
