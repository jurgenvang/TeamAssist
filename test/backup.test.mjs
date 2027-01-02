// De backup: wat erin mag, wie hem krijgt, en wat er terugkomt (T14, 0.64.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb, schemaVoor088 } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { bouwRechten } from '../src/lib/rechten.js';
import { INSTELBAAR } from '../src/routes/admin/instellingen.js';
import { alleTabellen, structuur, CLUBTABELLEN, ENKEL_VOLLEDIG, CLUBINSTELLINGEN, INSTELLING_BLIJFT, BIJWERKEN, NOOIT_TERUG } from '../src/lib/backup.js';
import * as backup from '../src/routes/admin/backup.js';
import { rolKoppelen } from '../src/routes/admin/persoon.js';
import { verwijderInactievePersonenOp } from '../src/lib/opkuis.js';
import { versleutel, isVersleuteld, leesBestand, ontleed, vergelijk, stukken } from '../public/js/backup.js';
import { vergelijkingHtml } from '../public/js/schermen/backup.js';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const rol = (...r) => bouwRechten({ rollen: r.map((x) => ({ rol: x, team_guid: null })) });
const PADEN = { club: [backup.clubInhoud, backup.clubBlad, backup.clubTerugzetten], volledig: [backup.volledigInhoud, backup.volledigBlad, backup.volledigTerugzetten] };

function vul(db) {
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', 'S', 'U12');
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES
      ('baas', 'Bea', 'Baas', 'baas@geheim.be'), ('anna', 'Anna', 'Geheim', 'anna@geheim.be'), ('oud', 'Oscar', 'Geheim', 'oud@geheim.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('anna', 'YO'), ('oud', 'FINADM');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('anna', 'T1', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('oud', 'anna');
    INSERT INTO zalen (id, naam) VALUES ('Z', 'Zaal');
    INSERT INTO zaal_blokken (id, zaal_id, seizoen, weekdag, begin, einde) VALUES (1, 'Z', 'S', 1, '18:00', '20:00'), (2, 'Z', 'S', 2, '18:00', '20:00');
    INSERT INTO trainingsreeksen (id, team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot) VALUES (1, 'T1', 'S', 1, '18:00', '19:00', 'Z', '2026-09-01', '2027-05-01');
    INSERT INTO trainingen (id, team_guid, seizoen, reeks_id, datum, begin, einde, zaal_id, opmerking) VALUES (1, 'T1', 'S', 1, '2026-10-05', '18:00', '19:00', 'Z', 'Anna Geheim is ziek');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES (1, 'W1', 'T1', 'S', '2026-11-07', '10:30', 1);
    INSERT INTO officials_wedstrijd (wedstrijd_id, off_namen, refs_bevestigd_door) VALUES (1, 'Ref Geheim', 'baas');
    INSERT INTO officials_volg_clubs (guid, naam, toegevoegd_door) VALUES ('C9', 'Diest', 'baas');
    INSERT INTO aanwezigheden (id, soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_door) VALUES
      (1, 'training', 1, 'T1', 'S', 'anna', 'SPELER', 'aanwezig', 'oud'), (2, 'training', 1, 'T1', 'S', 'oud', 'SPELER', 'aanwezig', 'oud');
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('facturatie_ontvangers', 'geld@geheim.be'), ('bericht_omleidadres', 'test@geheim.be'), ('bericht_modus', 'normaal'), ('clubnaam', 'Bears');`);
  return db;
}
const zetKlaar = () => vul(maakDb());

const maakCtx = (db, body, vraag = '') => ({
  db, env: {}, persoon: { id: 'baas', voornaam: 'Bea', achternaam: 'Baas' }, rechten: rol('ADMIN', 'BACKUP'), seizoen: { code: 'S' },
  request: new Request(`https://x/${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
});
const doe = async (fn, ctx) => { const r = await fn(ctx); return { status: r.status, body: await r.json() }; };

/** Zoals de app: de vorm, en dan elke tabel blad per blad. */
async function neem(db, soort) {
  const [inhoud, blad] = PADEN[soort];
  const vorm = (await doe(inhoud, maakCtx(db))).body;
  const tabellen = {};
  for (const t of vorm.tabellen) {
    tabellen[t.naam] = [];
    let na = 0;
    do {
      const { body } = await doe(blad, maakCtx(db, null, `?tabel=${t.naam}&na=${na}`));
      tabellen[t.naam].push(...body.rijen);
      na = body.volgende;
    } while (na);
  }
  return { vorm, tabellen };
}
async function herstel(db, soort, b) {
  const nu = await neem(db, soort);
  const delen = vergelijk(nu.vorm, nu.tabellen, b.tabellen, b.vorm.gewist);
  for (const stuk of stukken(delen)) {
    const uit = await doe(PADEN[soort][2], maakCtx(db, stuk));
    assert.equal(uit.status, 200, JSON.stringify([stuk.tabel, uit.body]));
  }
  return delen;
}
const alles = (db, sql) => db._sqlite.prepare(sql).all().map((r) => ({ ...r }));
const PERSOON = /persoon|_door$|^wie$|email|_kind|ouder_|kind_id/;

test('over elke tabel en elke kolom is beslist of ze in een clubbackup mag', async () => {
  const db = maakDb();
  assert.deepEqual((await alleTabellen(db)).sort(), [...Object.keys(CLUBTABELLEN), ...Object.keys(ENKEL_VOLLEDIG)].sort());
  for (const t of await structuur(db, 'club')) {
    assert.deepEqual(t.kolommen.filter((k) => PERSOON.test(k)), [], `${t.naam} bevat iets van een persoon`);
    assert.ok(!t.ouders.some((o) => !Object.hasOwn(CLUBTABELLEN, o.tabel)), `${t.naam} verwijst naar een tabel die er niet in zit`);
  }
  // Een index met een voorwaarde geldt niet voor elke rij, en telt dus niet als uniek.
  db._sqlite.exec(`CREATE UNIQUE INDEX later ON zalen (vbl_acc_guid) WHERE actief = 1`);
  assert.deepEqual((await structuur(db, 'club')).find((t) => t.naam === 'zalen').uniek, []);
  for (const n of [...BIJWERKEN, ...NOOIT_TERUG]) assert.ok((await alleTabellen(db)).includes(n), n);
  // Het adres van de app niet: een oude backup zou elke mail naar het oude adres laten wijzen.
  // Een adres is van iemand; de rest van de instellingen mag mee.
  const nietMee = Object.keys(INSTELBAAR).filter((k) => !CLUBINSTELLINGEN.includes(k));
  assert.deepEqual(nietMee, ['app_adres', 'bericht_omleidadres', 'mail_afzender', 'privacy_contact', 'privacy_zetel', 'privacy_gepubliceerd']);
});

test('de clubbackup bevat geen enkele naam, geen adres en geen persoonsnummer', async () => {
  const tekst = JSON.stringify((await neem(zetKlaar(), 'club')).tabellen);
  assert.doesNotMatch(tekst, /geheim|"baas"|"anna"|"oud"/i);
  assert.match(tekst, /Bears/);
  assert.match(tekst, /2026-10-05/);
});

test('een clubroute geeft geen tabel met personen, ook niet als je erom vraagt', async () => {
  const db = zetKlaar();
  assert.equal((await doe(backup.clubBlad, maakCtx(db, null, '?tabel=personen'))).status, 403);
  assert.equal((await doe(backup.clubBlad, maakCtx(db, null, '?tabel=sqlite_master'))).status, 404);
  assert.equal((await doe(backup.clubTerugzetten, maakCtx(db, { tabel: 'rollen', nieuw: [{ id: 99, persoon_id: 'anna', rol: 'ADMIN' }] }))).status, 400);
  assert.equal(alles(db, `SELECT * FROM rollen WHERE rol = 'ADMIN'`).length, 1);
});

test('de volledige backup vraagt de rol BACKUP en ook ADMIN', async () => {
  for (const r of ROUTES.filter((x) => x.pad.startsWith('/api/admin/backup'))) {
    const volledig = /\/(volledig|nacht)/.test(r.pad);
    assert.equal(r.recht, volledig ? 'persoonsgegevens.backup' : 'techniek.beheren', r.pad);
    if (volledig || r.methode === 'POST') assert.equal(r.enkelZelf, true, r.pad);
  }
  assert.equal(rol('ADMIN').mag('persoonsgegevens.backup'), false);
  const db = zetKlaar();
  for (const fn of PADEN.volledig) assert.equal((await doe(fn, { ...maakCtx(db, {}), rechten: rol('BACKUP') })).status, 403);
});

test('elke backup laat een spoor na, en zonder spoor geen persoonsgegevens', async () => {
  const db = zetKlaar();
  await doe(backup.volledigInhoud, maakCtx(db));
  await doe(backup.volledigInhoud, maakCtx(db, null, '?doel=terugzetten'));
  await doe(backup.clubInhoud, maakCtx(db));
  assert.deepEqual(alles(db, 'SELECT wie, wat FROM logboek ORDER BY id').map((r) => `${r.wie} ${r.wat}`), [
    'baas volledige backup, met persoonsgegevens: gedownload', 'baas volledige backup, met persoonsgegevens: vergeleken', 'baas backup zonder persoonsgegevens: gedownload',
  ]);
  db._sqlite.exec(`CREATE TRIGGER stuk BEFORE INSERT ON logboek BEGIN SELECT RAISE(ABORT, 'stuk'); END`);
  assert.equal((await doe(backup.volledigInhoud, maakCtx(db))).status, 503);
  assert.equal((await doe(backup.volledigTerugzetten, maakCtx(db, { tabel: 'zalen', nieuw: [{ id: 'Q', naam: 'q' }] }))).status, 503);
  assert.equal(alles(db, `SELECT * FROM zalen WHERE id = 'Q'`).length, 0);
});

test('ook wie een blad rechtstreeks vraagt, laat een spoor na: één regel per kwartier (0.95.1)', async () => {
  const db = zetKlaar();
  const regels = () => alles(db, 'SELECT wat FROM logboek ORDER BY id').map((r) => r.wat);
  for (const tabel of ['personen', 'berichten']) assert.equal((await doe(backup.volledigBlad, maakCtx(db, null, `?tabel=${tabel}`))).status, 200);
  assert.deepEqual(regels(), ['volledige backup, met persoonsgegevens: gelezen']);
  db._sqlite.exec(`UPDATE logboek SET tijdstip = datetime('now', '-16 minutes')`);
  await doe(backup.volledigInhoud, maakCtx(db));
  await doe(backup.volledigBlad, maakCtx(db, null, '?tabel=personen'));
  assert.deepEqual(regels().slice(1), ['volledige backup, met persoonsgegevens: gedownload'], 'langs de app staat het er al');
  await doe(backup.clubBlad, maakCtx(db, null, '?tabel=zalen'));
  assert.equal(regels().length, 2, 'zonder persoonsgegevens volstaat de regel van de inhoud');
  db._sqlite.exec(`DELETE FROM logboek; CREATE TRIGGER stuk BEFORE INSERT ON logboek BEGIN SELECT RAISE(ABORT, 'stuk'); END`);
  const zonder = await doe(backup.volledigBlad, maakCtx(db, null, '?tabel=personen'));
  assert.deepEqual([zonder.status, zonder.body?.rijen], [503, undefined]);
});

test('een nieuwe tabel zit vanzelf in de volledige backup, en niet in de andere', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`CREATE TABLE later (id INTEGER PRIMARY KEY, x TEXT); INSERT INTO later (x) VALUES ('y')`);
  assert.deepEqual((await neem(db, 'volledig')).tabellen.later, [{ id: 1, x: 'y' }]);
  assert.ok(!('later' in (await neem(db, 'club')).tabellen));
});

test('de interne tabel van D1 blijft erbuiten', async () => {
  const db = zetKlaar();
  db._sqlite.exec('CREATE TABLE _cf_KV (key TEXT PRIMARY KEY, value BLOB)');
  assert.ok(!(await alleTabellen(db)).includes('_cf_KV'));
});

test('een grote tabel komt volledig mee, blad per blad', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${backup.PER_BLAD * 2}) INSERT INTO logboek (soort, wat) SELECT 'x', 'r' || i FROM n`);
  const { tabellen } = await neem(db, 'volledig');
  assert.equal(new Set(tabellen.logboek.map((r) => r.id)).size, backup.PER_BLAD * 2 + 1);
});

test('verwijzingen komen eerst, ook van een tabel die later heropgebouwd werd', async () => {
  // Zoals migratie-0.30.1.sql deed: wedstrijden staat daarna achteraan.
  const db = zetKlaar();
  const maak = alles(db, `SELECT sql FROM sqlite_master WHERE name = 'wedstrijden'`)[0].sql;
  db._sqlite.exec(`PRAGMA foreign_keys = OFF; PRAGMA legacy_alter_table = ON; DROP TABLE wedstrijden; ${maak.replace('wedstrijden', 'w2')}; ALTER TABLE w2 RENAME TO wedstrijden`);
  assert.equal((await alleTabellen(db)).at(-1), 'wedstrijden');
  for (const d of [db, maakDb()]) {
    const namen = (await structuur(d, 'volledig')).map((t) => t.naam);
    for (const t of await structuur(d, 'volledig')) for (const o of t.ouders) assert.ok(namen.indexOf(o.tabel) < namen.indexOf(t.naam), `${o.tabel} voor ${t.naam}`);
  }
});

test('alles weg: de volledige backup brengt alles terug', async () => {
  const bron = zetKlaar();
  bron._sqlite.exec(`INSERT INTO aanmeldingen_wachtrij (sub, email) VALUES ('s', 'x@geheim.be')`);
  const b = await neem(bron, 'volledig');
  const leeg = maakDb();
  await herstel(leeg, 'volledig', b);
  const na = await neem(leeg, 'volledig');
  assert.equal(na.tabellen.aanmeldingen_wachtrij.length, 0);
  const van = zetKlaar();
  for (const n of ['personen', 'rollen', 'team_spelers', 'ouder_kind', 'aanwezigheden', 'trainingen', 'wedstrijden', 'officials_wedstrijd', 'zaal_blokken', 'officials_volg_clubs']) {
    assert.equal(na.tabellen[n].length, alles(van, `SELECT * FROM ${n}`).length, n);
    assert.deepEqual(na.tabellen[n], b.tabellen[n], n);
  }
  assert.ok(leeg._sqlite.prepare('PRAGMA foreign_key_check').all().length === 0);
});

test('de clubbackup zet terug wat de club instelt, en blijft van de rest af', async () => {
  const db = zetKlaar();
  const b = await neem(db, 'club');
  db._sqlite.exec(`
    DELETE FROM zaal_blokken WHERE id = 1; UPDATE zaal_blokken SET begin = '17:00' WHERE id = 2;
    INSERT INTO zaal_blokken (id, zaal_id, seizoen, weekdag, begin, einde) VALUES (3, 'Z', 'S', 3, '18:00', '20:00');
    UPDATE instellingen SET waarde = 'Fout' WHERE sleutel = 'clubnaam'; UPDATE instellingen SET waarde = 'uit' WHERE sleutel = 'bericht_modus';
    UPDATE wedstrijden SET datum = '2026-11-08'; UPDATE trainingen SET begin = '17:30', opmerking = 'nieuw'; DELETE FROM officials_volg_clubs;`);
  const delen = await herstel(db, 'club', b);
  assert.deepEqual(alles(db, 'SELECT id, begin FROM zaal_blokken ORDER BY id'), [{ id: 1, begin: '18:00' }, { id: 2, begin: '18:00' }, { id: 3, begin: '18:00' }], 'wat er na de backup bijkwam, blijft');
  const inst = Object.fromEntries(alles(db, 'SELECT sleutel, waarde FROM instellingen').map((r) => [r.sleutel, r.waarde]));
  assert.equal(inst.clubnaam, 'Bears');
  assert.equal(inst.bericht_modus, 'uit', 'berichten gaan niet ongemerkt weer aan');
  assert.equal(inst.facturatie_ontvangers, 'geld@geheim.be');
  assert.equal(alles(db, 'SELECT datum FROM wedstrijden')[0].datum, '2026-11-08', 'de bond weet het beter');
  assert.deepEqual(alles(db, 'SELECT begin, opmerking FROM trainingen')[0], { begin: '18:00', opmerking: 'nieuw' });
  assert.equal(alles(db, 'SELECT toegevoegd_door FROM officials_volg_clubs')[0].toegevoegd_door, 'baas');
  assert.equal(delen.find((d) => d.naam === 'zaal_blokken').gewijzigd.length, 1);
  db._sqlite.exec(`UPDATE instellingen SET gewijzigd = '2030-01-01 00:00:00'; UPDATE teams SET laatst_gezien = '2030-01-01'`);
  assert.deepEqual(await herstel(db, 'club', b), [], 'een tweede keer is er niets meer te doen');
  assert.equal(alles(db, `SELECT * FROM logboek WHERE wat LIKE '%teruggezet'`).length, 1, 'één regel voor alle stukken');
});

test('wie zijn rol verloor of zijn adres verbeterde, krijgt het oude niet terug', async () => {
  const db = zetKlaar();
  const b = await neem(db, 'volledig');
  db._sqlite.exec(`DELETE FROM rollen WHERE persoon_id = 'oud'; DELETE FROM ouder_kind; UPDATE personen SET email = 'nieuw@x.be' WHERE id = 'anna'`);
  await herstel(db, 'volledig', b);
  assert.equal(alles(db, `SELECT * FROM rollen WHERE persoon_id = 'oud'`).length, 0);
  assert.equal(alles(db, 'SELECT * FROM ouder_kind').length, 0);
  assert.equal(alles(db, `SELECT email FROM personen WHERE id = 'anna'`)[0].email, 'nieuw@x.be');
});

test('wie gewist is, blijft gewist', async () => {
  const db = zetKlaar();
  const b = await neem(db, 'volledig');
  db._sqlite.exec(`UPDATE personen SET actief = 0, inactief_sinds = datetime('now', '-200 days') WHERE id = 'oud'`);
  assert.equal(await verwijderInactievePersonenOp(db), 1);
  await herstel(db, 'volledig', b);
  assert.equal(alles(db, `SELECT * FROM personen WHERE id = 'oud'`).length, 0);
  const rij = b.tabellen.personen.find((p) => p.id === 'oud');
  assert.equal((await doe(backup.volledigTerugzetten, maakCtx(db, { tabel: 'personen', nieuw: [rij] }))).status, 409, 'ook niet als de app het toch zou vragen');

  // In een lege databank: zijn aanwezigheden blijven zonder naam, net als na het wissen.
  const later = await neem(db, 'volledig');
  assert.deepEqual(later.vorm.gewist, ['oud']);
  const leeg = maakDb();
  await herstel(leeg, 'volledig', { ...b, vorm: later.vorm });
  assert.deepEqual(alles(leeg, 'SELECT persoon_id, opgave_door FROM aanwezigheden ORDER BY id'), [{ persoon_id: 'anna', opgave_door: null }, { persoon_id: null, opgave_door: null }]);
  assert.equal(alles(leeg, 'SELECT * FROM rollen').length, 2);
});

test('een adres of wedstrijd die er onder een ander nummer al is, komt er niet dubbel bij', async () => {
  const db = zetKlaar();
  const b = await neem(db, 'volledig');
  db._sqlite.exec(`
    DELETE FROM ouder_kind; DELETE FROM team_spelers; DELETE FROM aanwezigheden; DELETE FROM rollen WHERE persoon_id = 'anna'; DELETE FROM personen WHERE id = 'anna';
    INSERT INTO personen (id, email) VALUES ('anna2', 'anna@geheim.be');`);
  await herstel(db, 'volledig', b);
  assert.equal(alles(db, `SELECT * FROM personen WHERE id = 'anna'`).length, 0);
  assert.equal(alles(db, `SELECT * FROM team_spelers`).length, 0, 'en wat van hem was, ook niet');
});

test('een seizoen dat terugkomt, wordt niet het actieve', async () => {
  const b = await neem(zetKlaar(), 'club');
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('N', 'Nieuw', 1); INSERT INTO personen (id) VALUES ('baas')`);
  await herstel(db, 'club', b);
  assert.deepEqual(alles(db, 'SELECT code, actief FROM seizoenen ORDER BY code'), [{ code: 'N', actief: 1 }, { code: 'S', actief: 0 }]);
});

test('een backup van een andere databank wordt geweigerd', async () => {
  const b = await neem(zetKlaar(), 'club');
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE trainingen SET aangemaakt = '2020-01-01 00:00:00'`);
  const nu = await neem(db, 'club');
  assert.throws(() => vergelijk(nu.vorm, nu.tabellen, b.tabellen), /andere databank/);
});

test('de server kijkt elk stuk zelf na', async () => {
  const db = zetKlaar();
  const zet = async (body, soort = 'club') => (await doe(PADEN[soort][2], maakCtx(db, body))).status;
  assert.equal(await zet({ tabel: 'zalen', nieuw: [] }), 400);
  assert.equal(await zet({ tabel: 'zalen', nieuw: Array.from({ length: 101 }, (_, i) => ({ id: `z${i}`, naam: 'x' })) }), 400);
  assert.equal(await zet({ tabel: 'zalen', nieuw: [{ id: 'A', naam: 'x', 'naam" , "x': 1 }] }), 400);
  assert.equal(await zet({ tabel: 'zalen', nieuw: [{ id: 'A', naam: { x: 1 } }] }), 400);
  assert.equal(await zet({ tabel: 'zalen', nieuw: [{ naam: 'x' }] }), 400);
  assert.equal(await zet({ tabel: 'trainingen', gewijzigd: [{ id: 1, opmerking: 'x' }] }), 400, 'geen kolom die niet in de clubbackup zit');
  assert.equal(await zet({ tabel: 'wedstrijden', gewijzigd: [{ id: 1, datum: '2020-01-01' }] }), 400);
  assert.equal(await zet({ tabel: 'personen', gewijzigd: [{ id: 'anna', email: 'x@x.be' }] }, 'volledig'), 400);
  assert.equal(await zet({ tabel: 'taak_runs', nieuw: [{ id: 1, taak: 'x' }] }, 'volledig'), 400);
  assert.equal(await zet({ tabel: 'instellingen', nieuw: [{ sleutel: 'facturatie_ontvangers', waarde: 'x' }] }), 400);
  assert.equal(await zet({ tabel: 'instellingen', gewijzigd: [{ sleutel: 'bericht_modus', waarde: 'normaal' }] }), 400);
  // Een bundel is alles of niets.
  assert.equal(await zet({ tabel: 'zaal_blokken', nieuw: [{ id: 8, zaal_id: 'Z', seizoen: 'S', weekdag: 5, begin: '18:00', einde: '19:00' }, { id: 9, zaal_id: 'weg', seizoen: 'S', weekdag: 5, begin: '18:00', einde: '19:00' }] }), 409);
  assert.equal(alles(db, 'SELECT * FROM zaal_blokken').length, 2);
  assert.ok(INSTELLING_BLIJFT.every((k) => CLUBINSTELLINGEN.includes(k) || k.startsWith('nachtbackup_') || k.startsWith('lidgeld_')));
  assert.ok(!CLUBINSTELLINGEN.some((k) => k.startsWith('lidgeld_')), 'wie enkel de techniek beheert, zet er geen andere rekening mee terug');
});

test('versleuteld: leesbaar met het wachtwoord, en met geen ander', async () => {
  const bytes = await versleutel('{"naam":"Anna Geheim"}', 'een lang wachtwoord');
  assert.ok(isVersleuteld(bytes));
  assert.doesNotMatch(Buffer.from(bytes).toString('latin1'), /Geheim/);
  assert.equal(await leesBestand(bytes, 'een lang wachtwoord'), '{"naam":"Anna Geheim"}');
  await assert.rejects(leesBestand(bytes, 'een ander wachtwoord'), /wachtwoord klopt niet/);
  const stuk = bytes.slice();
  stuk[stuk.length - 1] ^= 1;
  await assert.rejects(leesBestand(stuk, 'een lang wachtwoord'), /beschadigd/);
  assert.notDeepEqual(await versleutel('x', 'een lang wachtwoord'), await versleutel('x', 'een lang wachtwoord'));
  assert.match(new TextDecoder().decode(bytes.subarray(0, 200)), /"rondes":600000/);
  const gewoon = new TextEncoder().encode('{"formaat":2}');
  assert.equal(isVersleuteld(gewoon), false);
  assert.equal(await leesBestand(gewoon), '{"formaat":2}');
});

test('een vreemd bestand en een backup van vroeger worden geweigerd', () => {
  assert.throws(() => ontleed('hallo'), /geen backup/);
  assert.throws(() => ontleed('{"formaat":2,"soort":"iets","tabellen":{}}'), /geen backup/);
  assert.throws(() => ontleed('{"gemaakt":"x","tabellen":{}}'), /voor 0\.64\.0/);
});

test('het scherm zegt wat er verandert en ontsmet', () => {
  const html = vergelijkingHtml({ gemaakt: '<b>', soort: 'club' }, [{ naam: 'instellingen', nieuw: [], gewijzigd: [{ sleutel: 'club<naam' }], over: 2 }]);
  assert.match(html, /club&lt;naam/);
  assert.doesNotMatch(html, /<b>/);
  assert.match(vergelijkingHtml({ soort: 'club' }, [{ naam: 'personen', nieuw: [], gewijzigd: [], over: 1 }]), /niets om terug te zetten/);
});

test('BACKUP enkel naast ADMIN, en elke beheerder krijgt een bericht', async (t) => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('mede', 'Mo', 'Mede', 'mede@x.be'); INSERT INTO rollen (persoon_id, rol) VALUES ('mede', 'ADMIN')`);
  t.mock.method(globalThis, 'fetch', async () => new Response('{"id":"x"}'));
  const geef = (persoon_id) => doe(rolKoppelen, { ...maakCtx(db, { persoon_id, rol: 'BACKUP' }), env: { DB: db, RESEND_API_KEY: 'x' } });
  assert.equal((await geef('anna')).status, 400);
  assert.equal((await geef('mede')).status, 200);
  assert.equal((await geef('mede')).status, 200);
  const b = alles(db, `SELECT persoon_id, inhoud FROM berichten ORDER BY persoon_id`);
  assert.deepEqual(b.map((x) => x.persoon_id), ['baas', 'mede'], 'één keer, ook als je het twee keer geeft');
  assert.match(b[0].inhoud, /Bea Baas gaf Mo Mede de rol BACKUP/);
});

test('migratie-0.64.0.sql geeft het schema van nu, met alle rollen, en een tweede keer faalt', () => {
  // Zonder ITADM en ZAALADM, die later kwamen (it-beheerder, zaalbeheerder).
  const nieuw = schemaVoor088(lees('schema.sql')).replaceAll("'ADMIN', 'ITADM', 'ZAALADM'", "'ADMIN'").replaceAll("'YOPLUS', 'MENTOR'", "'YOPLUS'");
  const oud = nieuw.replaceAll("'YOPLUS', 'BACKUP'", "'YOPLUS'").replace(/CREATE TABLE gewiste_personen \([\s\S]*?\n\);/, '');
  assert.doesNotMatch(oud, /BACKUP'|CREATE TABLE gewiste/);
  const maak = (sql) => { const db = maakDb({ metSchema: false }); db._sqlite.exec(sql); return db; };
  const na = maak(oud);
  assert.throws(() => na._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('x', 'BACKUP')`));
  vul(na);
  const voor = alles(na, 'SELECT * FROM rollen');
  na._sqlite.exec(lees('migratie-0.64.0.sql'));
  assert.deepEqual(alles(na, 'SELECT * FROM rollen'), voor);
  na._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'BACKUP')`);
  const vorm = (db) => alles(db, `SELECT type, name, tbl_name, sql FROM sqlite_master WHERE tbl_name IN ('rollen', 'gewiste_personen') ORDER BY name`)
    .map((r) => ({ ...r, sql: r.sql?.replace(/--[^\n]*/g, '').replace(/["\s]+/g, '') }));
  assert.deepEqual(vorm(na), vorm(maak(nieuw)));
  assert.throws(() => na._sqlite.exec(lees('migratie-0.64.0.sql')), /already exists/);
});
