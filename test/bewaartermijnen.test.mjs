// Minder en korter bewaren (0.63.0): de opkuisdag van het vorige seizoen, de
// wachtrij, en wie nergens meer bij hoort.

import test from 'node:test';
import assert from 'node:assert/strict';
import { bouwRechten } from '../src/lib/rechten.js';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { isDagMaand, dagMaandTekst, grensVorigSeizoen } from '../src/lib/seizoensgrens.js';
import { kuisRedenenOp, kuisWachtrijOp } from '../src/lib/opkuis.js';
import { inzageVan } from '../src/lib/inzage.js';
import { instellingenTonen, instellingBewaren } from '../src/routes/admin/instellingen.js';
import { zonderPloeg, ZONDER_PLOEG_MAXIMUM } from '../src/routes/admin/bekijken.js';
import { zonderPloegHtml } from '../public/js/schermen/personen.js';
import { instellingenHtml } from '../public/js/schermen/instellingen.js';

const ADMINRECHTEN = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }] });

const S = { code: '2026-27', naam: 'x' };
function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2025-26', 'x', 0), ('2026-27', 'x', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', '2025-26', 'U14'), ('T1', '2026-27', 'U14');
    INSERT INTO personen (id, voornaam, achternaam, aangemaakt) VALUES ('p', 'Pia', 'P', '2020-01-01 00:00:00');`);
  return db;
}

test('de grens: pas vanaf de opkuisdag, en nooit iets van het lopende seizoen', () => {
  for (const [vandaag, dag, grens] of [
    ['2027-07-31', '08-01', '2026-07-01'], ['2027-08-01', '08-01', '2027-07-01'], ['2026-12-26', '08-01', '2026-07-01'],
    ['2028-01-15', '08-01', '2027-07-01'], ['2027-07-01', '07-01', '2027-07-01'], ['2027-06-30', '07-01', '2026-07-01'],
    ['2027-08-01', '03-15', '2026-07-01'], ['2027-03-14', '03-15', '2025-07-01'], ['2027-08-01', 'onzin', '2027-07-01'],
  ]) assert.equal(grensVorigSeizoen(vandaag, dag), grens, `${vandaag} met ${dag}`);
});

test('een dag die niet elk jaar bestaat, telt niet', () => {
  for (const w of ['08-01', '02-28', '12-31', '04-30']) assert.ok(isDagMaand(w), w);
  for (const w of ['02-29', '04-31', '13-01', '00-10', '08-00', '8-1', '2026-08-01', '', null]) assert.ok(!isDagMaand(w), String(w));
  assert.equal(dagMaandTekst('08-01'), '1 augustus');
});

function metAfwezigheden() {
  const db = zetKlaar();
  db._sqlite.exec(`
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES
      (1, 'T1', '2025-26', '2026-06-30', '18:00', '19:00'), (2, 'T1', '2026-27', '2026-07-01', '18:00', '19:00');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES
      (1, 'W1', 'T1', '2026-27', '2026-10-01', '10:00', 1), (2, 'W2', 'T1', '2025-26', '2026-02-01', '10:00', 1);
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_reden, opgave_toelichting, opgave_tijdstip) VALUES
      ('training', 1, 'T1', '2025-26', 'p', 'SPELER', 'afwezig', 'ziek', NULL, '2026-06-29 10:00:00'),
      ('training', 2, 'T1', '2026-27', 'p', 'SPELER', 'afwezig', 'gekwetst', NULL, '2026-06-29 10:00:00'),
      ('wedstrijd', 1, 'T1', '2026-27', 'p', 'SPELER', 'afwezig', 'ziek', NULL, '2026-06-01 10:00:00'),
      ('wedstrijd', 2, 'T1', '2025-26', 'p', 'SPELER', 'afwezig', 'ander', 'operatie', '2026-01-30 10:00:00'),
      ('training', 99, 'T1', '2025-26', 'p', 'SPELER', 'afwezig', 'ziek', NULL, '2026-03-01 10:00:00');`);
  const met = () => db._sqlite.prepare(`SELECT soort || activiteit_id AS a FROM aanwezigheden WHERE opgave_reden IS NOT NULL OR opgave_toelichting IS NOT NULL ORDER BY 1`).all().map((r) => r.a);
  return { db, met };
}

test('de reden verdwijnt van het vorige seizoen, de afwezigheid blijft', async () => {
  const { db, met } = metAfwezigheden();
  assert.equal(await kuisRedenenOp(db, '2026-07-31'), 0);
  assert.equal(met().length, 5, 'een dag te vroeg gebeurt er niets');
  assert.equal(await kuisRedenenOp(db, '2026-08-01'), 3);
  assert.deepEqual(met(), ['training2', 'wedstrijd1']);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM aanwezigheden WHERE opgave_status = 'afwezig'`).get().n, 5);
  assert.equal(await kuisRedenenOp(db, '2026-08-02'), 0, 'een tweede keer is er niets meer');
});

test('de instelling verschuift de dag, en een onmogelijke wordt geweigerd', async () => {
  const { db, met } = metAfwezigheden();
  const bewaar = (waarde) => instellingBewaren({ db, rechten: ADMINRECHTEN, persoon: { id: 'p' }, request: new Request('https://x', { method: 'POST', body: JSON.stringify({ sleutel: 'opkuis_vorig_seizoen', waarde }) }) });
  const tonen = async () => (await (await instellingenTonen({ db, rechten: ADMINRECHTEN })).json()).instellingen;
  assert.equal((await tonen()).opkuis_vorig_seizoen.waarde, '08-01', 'de standaard staat er zonder SQL');
  for (const w of ['02-30', '', 'morgen']) assert.equal((await bewaar(w)).status, 400, w);
  assert.equal((await bewaar('09-15')).status, 200);
  await kuisRedenenOp(db, '2026-09-14');
  assert.equal(met().length, 5);
  const groep = (await inzageVan(db, { id: 'p' })).find((g) => g.naam === 'Aanwezigheden');
  assert.match(groep.hoelang, /tot 15 september na het seizoen/);
  await kuisRedenenOp(db, '2026-09-15');
  assert.equal(met().length, 2);
  const html = instellingenHtml(await tonen());
  assert.match(html, /<option value="15" selected>15</);
  assert.match(html, /<option value="09" selected>september</);
});

test('een onbekend adres verdwijnt een maand na de laatste poging', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO aanmeldingen_wachtrij (sub, email, eerste_poging, laatste_poging) VALUES
    ('a', 'a@x.be', datetime('now', '-90 days'), datetime('now', '-31 days')), ('b', 'b@x.be', datetime('now', '-90 days'), datetime('now', '-29 days'))`);
  assert.equal(await kuisWachtrijOp(db), 1);
  assert.equal(db._sqlite.prepare('SELECT sub FROM aanmeldingen_wachtrij').get().sub, 'b');
});

test('wie nergens meer bij hoort: niemand die nog een band heeft', async () => {
  const db = zetKlaar();
  const s = db._sqlite;
  const vraag = async () => (await zonderPloeg({ db, seizoen: S })).json();
  assert.deepEqual(await vraag(), { wacht: true, personen: [], meer: false }, 'zonder spelers dit seizoen geen voorstel');
  s.exec(`INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond) VALUES ('p', 'T1', '2026-27', 'vbl', 0)`);
  assert.equal((await vraag()).wacht, true, 'enkel gestopte spelers tellen niet als opgehaald');
  const oud = '2020-01-01 00:00:00';
  for (const id of ['speler', 'club', 'gestopt', 'coach', 'oudcoach', 'admin', 'ouder', 'ouderweg', 'kindweg']) {
    s.prepare(`INSERT INTO personen (id, voornaam, achternaam, aangemaakt) VALUES (?, ?, 'X', ?)`).run(id, id, oud);
  }
  s.exec(`
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('nieuw', 'nieuw', 'X');
    INSERT INTO personen (id, voornaam, achternaam, actief, aangemaakt) VALUES ('inactief', 'i', 'X', 0, '${oud}');
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon, aangemaakt) VALUES ('test', 't', 'X', 1, '${oud}');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond) VALUES
      ('speler', 'T1', '2026-27', 'vbl', 1), ('club', 'T1', '2026-27', 'club', 0), ('gestopt', 'T1', '2026-27', 'vbl', 0), ('gestopt', 'T1', '2025-26', 'vbl', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', '2026-27'), ('oudcoach', 'COACH', 'T1', '2025-26');
    INSERT INTO rollen (persoon_id, rol) VALUES ('admin', 'ADMIN');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ouder', 'speler'), ('ouder', 'kindweg'), ('ouderweg', 'kindweg');
    INSERT INTO accounts (sub, persoon_id, email, laatste_aanmelding) VALUES ('s', 'gestopt', 'g@x.be', '2026-05-01 10:00:00');`);
  const uit = await vraag();
  assert.deepEqual(uit.personen.map((p) => p.id).sort(), ['gestopt', 'kindweg', 'oudcoach', 'ouderweg', 'p']);
  assert.deepEqual(uit.personen.find((p) => p.id === 'gestopt'), { id: 'gestopt', voornaam: 'gestopt', achternaam: 'X', laatst: '2026-05-01', vorig_seizoen: '2025-26' });
  s.exec(`UPDATE personen SET actief = 0 WHERE id = 'speler'`);
  assert.ok((await vraag()).personen.some((p) => p.id === 'ouder'), 'is het kind weg, dan de ouder ook');
  for (let i = 0; i < ZONDER_PLOEG_MAXIMUM; i += 1) s.prepare(`INSERT INTO personen (id, voornaam, achternaam, aangemaakt) VALUES (?, 'v', 'Y', ?)`).run(`v${i}`, oud);
  const vol = await vraag();
  assert.deepEqual([vol.personen.length, vol.meer], [ZONDER_PLOEG_MAXIMUM, true]);
});

test('het voorstel is enkel voor wie personen beheert, en het scherm ontsmet', () => {
  assert.equal(ROUTES.find((r) => r.pad === '/api/admin/personen/zonder-ploeg').recht, 'personen.beheren');
  const html = zonderPloegHtml({ personen: [{ id: '1', voornaam: '<b>x', achternaam: 'y', laatst: null, vorig_seizoen: null }], meer: true });
  assert.ok(!html.includes('<b>x'));
  assert.match(html, /nooit in een ploeg, nooit aangemeld/);
  assert.match(html, /nog meer/);
  assert.match(zonderPloegHtml({ wacht: true, personen: [] }), /nog geen spelers/);
});
