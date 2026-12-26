// De agendalink met alles uit Mijn agenda, en het overzicht per speler (0.57.0).
//
// Het zwaartepunt: de feed is zonder aanmelden te lezen, dus wat erin staat, is
// het minimum; en een kind telt nooit als afwezig omdat de app iets niet weet.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { kalenderAlles, agendalinkAlles, afspraken } from '../src/routes/agendalink.js';
import { agenda } from '../src/routes/agenda.js';
import { kalender } from '../src/officials/extern.js';
import { aanwezigheidOverzicht, tel } from '../src/routes/admin/aanwezigheid-overzicht.js';
import { persoonTonen } from '../src/routes/admin/persoon.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { ics } from '../src/lib/ics.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import worker from '../src/index.js';
import { telling, spelersTabel } from '../public/js/schermen/ploeg-spelers.js';

const V = brusselDatum();
const dag = (n) => plusDagen(V, n);
const S = 'nu';

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'Nu', 1), ('oud', 'Vroeger', 0);
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('T1', '${S}', 'Club G14 A', 'U14 A'), ('T2', '${S}', 'Club G12 A', 'U12 A'), ('T1', 'oud', 'Club G14 A', 'U14 A');
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('mama', 'Mia', 'Mama', 'mia@x.be'), ('kim', 'Kim', 'Kind', NULL), ('lou', 'Lou', 'Kind', NULL),
      ('coach', 'Cas', 'Coach', 'cas@x.be'), ('ander', 'An', 'Ander', 'an@x.be'), ('baas', 'Bea', 'Baas', 'bea@x.be');
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', '${S}'), ('ander', 'COACH', 'T2', '${S}'), ('baas', 'ADMIN', NULL, NULL);
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kim'), ('mama', 'lou');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', '${S}'), ('lou', 'T1', '${S}'), ('proef', 'T1', '${S}');
    INSERT INTO zalen (id, naam) VALUES ('A', 'Zaal A, veld 2');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, zaal_id, status, opmerking, oorspronkelijke_datum) VALUES
      (1, 'T1', '${S}', '${dag(1)}', '18:30', '20:00', 'A', 'gepland', NULL, NULL),
      (2, 'T1', '${S}', '${dag(2)}', '18:30', '20:00', 'A', 'afgelast', 'coach ziek', NULL),
      (3, 'T1', '${S}', '${dag(4)}', '19:00', '20:30', 'A', 'verplaatst', NULL, '${dag(3)}'),
      (4, 'T2', '${S}', '${dag(1)}', '17:00', '18:00', 'A', 'gepland', NULL, NULL);
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_reden, uitgesloten, uitgesloten_reden) VALUES
      ('training', 1, 'T1', '${S}', 'kim', 'SPELER', 'afwezig', 'gekwetst', 1, 'gedrag');
  `);
  const ctx = async (wie, { body, url = 'https://x/' } = {}) => ({
    db, env: {}, persoon: db._sqlite.prepare(`SELECT * FROM personen WHERE id = ?`).get(wie), rechten: await rechtenVoor(db, wie, S), seizoen: { code: S },
    request: new Request(url, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
  const link = async (wie, body = {}) => (await agendalinkAlles(await ctx(wie, { body }))).json();
  const feed = async (pad) => { const r = await kalenderAlles({ db, request: new Request(`https://x${pad}`) }); return { status: r.status, tekst: await r.text() }; };
  return { db, sql: (q) => db._sqlite.exec(q), ctx, link, feed };
}
const events = (t) => t.split('BEGIN:VEVENT').slice(1);

test('een ouder: elke training één keer, met wie erbij hoort, het uur en de zaal', async () => {
  const { link, feed } = zetKlaar();
  const { tekst } = await feed((await link('mama')).pad);
  const e = events(tekst);
  assert.equal(e.length, 3, 'twee kinderen in dezelfde ploeg: geen dubbels, en niet de ploeg van een ander');
  assert.match(e[0], /SUMMARY:Training U14 A \(Kim\\, Lou\)/);
  assert.match(e[0], new RegExp(`DTSTART;TZID=Europe/Brussels:${dag(1).replace(/-/g, '')}T183000`));
  assert.match(e[0], new RegExp(`DTEND;TZID=Europe/Brussels:${dag(1).replace(/-/g, '')}T200000`), 'het echte einde, niet twee uur');
  assert.match(e[0], /LOCATION:Zaal A\\, veld 2/);
  assert.match(tekst, /BEGIN:VTIMEZONE/);
});

test('afgelast blijft staan en houdt de agenda vrij; verplaatst zegt van wanneer', async () => {
  const { link, feed } = zetKlaar();
  const e = events((await feed((await link('mama')).pad)).tekst);
  assert.match(e[1], /SUMMARY:AFGELAST: Training U14 A/);
  assert.match(e[1], /DESCRIPTION:coach ziek/);
  assert.match(e[1], /TRANSP:TRANSPARENT/);
  assert.doesNotMatch(e[1], /CANCELLED/);
  assert.doesNotMatch(e[0], /TRANSP/);
  assert.match(e[2], /DESCRIPTION:Verplaatst van /);
  assert.doesNotMatch(e[2], /AFGELAST|TRANSP/);
});

test('niets over afwezigheid, reden of uitsluiting in de feed', async () => {
  const { link, feed } = zetKlaar();
  const { tekst } = await feed((await link('mama')).pad);
  assert.doesNotMatch(tekst, /gekwetst|gedrag|afwezig|uitgesloten|Mama|mia@/i);
});

test('de coach ziet zijn eigen ploeg, en niets meer zodra hij geen coach meer is', async () => {
  const { sql, link, feed } = zetKlaar();
  const { pad } = await link('coach');
  const e = events((await feed(pad)).tekst);
  assert.equal(e.length, 3);
  assert.match(e[0], /SUMMARY:Training U14 A\r\n/, 'zonder namen');
  sql(`DELETE FROM rollen WHERE persoon_id = 'coach'`);
  assert.equal(events((await feed(pad)).tekst).length, 0);
});

test('dezelfde link tot je een nieuwe vraagt; dan stopt de oude, en een inactieve persoon heeft er geen', async () => {
  const { db, sql, link, feed } = zetKlaar();
  const een = await link('mama');
  assert.equal((await link('mama')).pad, een.pad);
  const twee = await link('mama', { vernieuw: true });
  assert.equal(twee.vernieuwd, true);
  assert.equal((await feed(een.pad)).status, 404);
  assert.equal((await feed(twee.pad)).status, 200);
  assert.doesNotMatch(JSON.stringify(db._sqlite.prepare(`SELECT * FROM logboek`).all()), new RegExp(twee.pad.split('/').pop().slice(0, 20)), 'de sleutel komt niet in het logboek');
  sql(`UPDATE personen SET actief = 0 WHERE id = 'mama'`);
  assert.equal((await feed(twee.pad)).status, 404);
  sql(`UPDATE personen SET agenda_sleutel_alles = 'kort' WHERE id = 'coach'`);
  assert.equal((await feed('/api/kalender/alles/kort.ics')).status, 404, 'een te korte sleutel werkt nooit');
});

test('de link van een official geeft de trainingen niet, en omgekeerd', async () => {
  const { db, sql, link, feed } = zetKlaar();
  const { pad } = await link('mama');
  sql(`UPDATE personen SET agenda_sleutel = 'officialsleutel-1234567890' WHERE id = 'mama'`);
  assert.equal((await feed('/api/kalender/alles/officialsleutel-1234567890.ics')).status, 404);
  assert.equal((await kalender({ db, request: new Request(`https://x${pad.replace('alles/', '')}`) })).status, 404);
  // Door de Worker heen: de langere prefix moet winnen van /api/kalender/.
  const r = await worker.fetch(new Request(`https://teamassist.clubassist.org${pad}`), { DB: db }, {});
  assert.equal(r.status, 200);
  assert.match(await r.text(), /PRODID:-\/\/TeamAssist\/\/agenda/);
});

test('een beheerder ziet de sleutels van een ander niet', async () => {
  const { sql, ctx, link } = zetKlaar();
  const { pad } = await link('mama');
  sql(`UPDATE personen SET agenda_sleutel = 'officialsleutel-1234567890' WHERE id = 'mama'`);
  const r = await persoonTonen(await ctx('baas', { url: 'https://x/?id=mama' }));
  const tekst = await r.text();
  assert.match(tekst, /mia@x\.be/, 'de fiche zelf komt er wel');
  assert.doesNotMatch(tekst, /agenda_sleutel|officialsleutel/);
  assert.ok(!tekst.includes(pad.split('/').pop().replace('.ics', '')));
});

test('aanduidingen van de bond: enkel voor wie ze in zijn agendalink wil, op het scherm altijd', async () => {
  const { sql, ctx, link, feed } = zetKlaar();
  sql(`INSERT INTO officials_vbl_aanduidingen (guid, persoon_id, datum, uur, thuis_naam, uit_naam, acc_naam) VALUES ('b1', 'mama', '${dag(5)}', '14:00', 'Gent', 'Aalst', 'Zaal G')`);
  const { pad } = await link('mama');
  assert.match((await feed(pad)).tekst, /SUMMARY:Fluiten: Gent - Aalst\r\n/);
  sql(`INSERT INTO officials_voorkeuren (persoon_id, bond_agenda) VALUES ('mama', 0)`);
  assert.doesNotMatch((await feed(pad)).tekst, /Aalst/);
  const scherm = await (await agenda(await ctx('mama'))).json();
  assert.equal(scherm.agenda.filter((x) => x.bond).length, 1);
});

test('titels: thuis en uit, fluiten, een taak, een forfait, en wie', () => {
  const ik = { id: 'm', naam: 'Mia Mama', ik: true };
  const kim = { id: 'k', naam: 'Kim Kind', kort: 'Kim', ik: false };
  const basis = { datum: '2030-01-01', uur: '10:00', ploeg: 'U14 A', tegenstander: 'Gent', status: 'gepland' };
  const t = (...items) => afspraken({ agenda: items.map((x, i) => ({ id: i, voor: ik, ...basis, ...x })), begeleiding: [] }).map((a) => a.titel);
  assert.deepEqual(t({ soort: 'wedstrijd', thuis: true }), ['U14 A - Gent']);
  assert.deepEqual(t({ soort: 'wedstrijd', thuis: false, voor: kim }), ['Gent - U14 A (Kim)']);
  assert.deepEqual(t({ soort: 'wedstrijd', thuis: true, forfait: 'uit' }), ['FORFAIT: U14 A - Gent']);
  assert.deepEqual(t({ soort: 'training', status: 'zaal_niet_beschikbaar' }), ['GEEN ZAAL: Training U14 A']);
  assert.deepEqual(t({ soort: 'taak', taak_naam: 'Tafel' }), ['Tafel: U14 A - Gent']);
  assert.deepEqual(t({ soort: 'fluiten', id: 7 }, { soort: 'fluiten', id: 7, voor: kim }), ['Fluiten: U14 A - Gent (ik, Kim)']);
});

test('een regeleinde of komma kan geen eigen regel in de feed worden', () => {
  assert.equal(ics('a, b; c\r\nBEGIN:VEVENT\\'), 'a\\, b\\; c\\nBEGIN:VEVENT\\\\');
});

// --- overzicht per speler --------------------------------------------------------

const t0 = () => ({ gekend: 0, aanwezig: 0, te_laat: 0, verwittigd: 0, niet_verwittigd: 0, uitgesloten: 0, niet_geselecteerd: 0, onbekend: 0 });
const enkel = (rij, o) => Object.fromEntries(Object.entries(tel(t0(), rij, o)).filter(([, n]) => n));

test('één activiteit tellen: de vaststelling gaat voor, en niets weten is niet afwezig', () => {
  assert.deepEqual(enkel(undefined), { onbekend: 1 });
  assert.deepEqual(enkel({ opgave_status: 'aanwezig' }), { gekend: 1, aanwezig: 1 });
  assert.deepEqual(enkel({ opgave_status: 'afwezig' }), { gekend: 1, verwittigd: 1 });
  assert.deepEqual(enkel({ opgave_status: 'afwezig', vaststelling_status: 'aanwezig' }), { gekend: 1, aanwezig: 1 });
  assert.deepEqual(enkel({ opgave_status: 'aanwezig', vaststelling_status: 'afwezig' }), { gekend: 1, niet_verwittigd: 1 });
  assert.deepEqual(enkel({ vaststelling_status: 'te_laat' }), { gekend: 1, aanwezig: 1, te_laat: 1 });
  assert.deepEqual(enkel({ uitgesloten: 1, opgave_status: 'aanwezig' }), { uitgesloten: 1 });
  assert.deepEqual(enkel({ uitgesloten: 1, vaststelling_status: 'afwezig' }), { uitgesloten: 1 });
  assert.deepEqual(enkel({ opgave_status: 'afwezig' }, { geselecteerd: false }), { niet_geselecteerd: 1 });
  assert.deepEqual(enkel({ vaststelling_status: 'aanwezig' }, { geselecteerd: false }), { gekend: 1, aanwezig: 1 }, 'toch gekomen');
});

test('het overzicht: enkel wat voorbij is, doorging en van deze ploeg en dit seizoen is', async () => {
  const { sql, ctx } = zetKlaar();
  sql(`
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES
      (11, 'T1', '${S}', '${dag(-3)}', '18:30', '20:00', 'gepland'), (12, 'T1', '${S}', '${dag(-2)}', '18:30', '20:00', 'afgelast'),
      (13, 'T1', '${S}', '${dag(-1)}', '18:30', '20:00', 'verplaatst'), (14, 'T2', '${S}', '${dag(-1)}', '18:30', '20:00', 'gepland'),
      (15, 'T1', 'oud', '${dag(-400)}', '18:30', '20:00', 'gepland'), (16, 'T1', '${S}', '${V}', '10:00', '11:00', 'gepland'), (17, 'T1', '${S}', '${V}', '21:00', '22:00', 'gepland');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_reden, vaststelling_status) VALUES
      ('training', 11, 'T1', '${S}', 'kim', 'SPELER', 'aanwezig', NULL, NULL), ('training', 13, 'T1', '${S}', 'kim', 'SPELER', 'afwezig', 'ziek', NULL),
      ('training', 16, 'T1', '${S}', 'kim', 'SPELER', NULL, NULL, 'te_laat');
    UPDATE teams SET selectie_aan = 1 WHERE guid = 'T1';
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, selectie_gepubliceerd, bij_bond) VALUES
      (1, 'g1', 'T1', '${S}', '${dag(-5)}', '10:00', 1, 'Gent', 1, 1), (2, 'g2', 'T1', '${S}', '${dag(-6)}', '10:00', 1, 'Gent', 0, 1), (3, 'g3', 'T1', '${S}', '${dag(-7)}', '10:00', 1, 'Gent', 0, 0);
    INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (1, 'kim');
  `);
  sql(`INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, bij_bond) VALUES (4, 'g4', 'T1', '${S}', '${dag(-8)}', '10:00', 1, 'Gent', 1);
    INSERT INTO officials_wedstrijd (wedstrijd_id, forfait) VALUES (4, 'uit')`);
  const vraag = async (wie, team = 'T1') => {
    const r = await aanwezigheidOverzicht(await ctx(wie, { url: `https://x/?team=${team}` }), { nu: new Date(`${V}T12:00:00Z`) });
    return { status: r.status, body: await r.json() };
  };
  const { body } = await vraag('coach');
  assert.deepEqual(body.spelers.map((s) => s.naam), ['Kim Kind', 'Lou Kind'], 'geen testpersoon');
  const [kim, lou] = body.spelers;
  assert.deepEqual(kim.training, { ...t0(), gekend: 3, aanwezig: 2, te_laat: 1, verwittigd: 1 });
  assert.deepEqual(lou.training, { ...t0(), onbekend: 3 });
  assert.deepEqual(kim.wedstrijd, { ...t0(), onbekend: 2 }, 'een wedstrijd die de bond schrapte, telt niet');
  assert.deepEqual(lou.wedstrijd, { ...t0(), niet_geselecteerd: 1, onbekend: 1 }, 'een selectie die niet gepubliceerd is, telt niet');
  assert.doesNotMatch(JSON.stringify(body), /ziek/, 'geen redenen');
  assert.equal((await vraag('ander')).status, 403, 'de coach van een andere ploeg');
  assert.equal((await vraag('mama')).status, 403);
  assert.equal((await vraag('baas')).status, 200);
  sql(`UPDATE teams SET selectie_aan = 0`);
  assert.deepEqual((await vraag('coach')).body.spelers[1].wedstrijd, { ...t0(), onbekend: 2 }, 'een ploeg die niet meer met selecties werkt');
});

test('de telling in woorden, en namen ontsmet', () => {
  assert.equal(telling(t0()), '<span class="klein">nog geen</span>');
  assert.match(telling({ ...t0(), gekend: 5, aanwezig: 3, te_laat: 1, niet_verwittigd: 2 }), /<b>3 van 5<\/b>.*1 te laat, 2 afwezig zonder verwittigen/);
  assert.match(telling({ ...t0(), onbekend: 4 }), /<b>—<\/b>.*4 niets ingevuld/);
  const lid = { id: 'p', voornaam: '<img>', achternaam: 'X', naam_vbl: '<u> X', geboortedatum: '2013-05-07', bij_bond: 0 };
  const h = spelersTabel([lid], [{ id: 'p', training: { ...t0(), gekend: 2, aanwezig: 1 }, wedstrijd: t0() }], false);
  assert.match(h, /&lt;img&gt; X<span[^>]*>7\/5\/2013 · niet meer bij de bond</);
  assert.match(h, /1 van 2/);
  assert.doesNotMatch(h, /<button|bij de bond: /, 'een coach krijgt geen knop naar een scherm dat hij niet mag');
  assert.match(spelersTabel([lid], [], true), /data-persoon="p"[\s\S]*bij de bond: &lt;u&gt; X/);
});

test('de migratie geeft hetzelfde als het schema', () => {
  const mig = readFileSync(new URL('../migratie-0.57.0.sql', import.meta.url), 'utf8');
  assert.match(mig, /ADD COLUMN agenda_sleutel_alles TEXT;/);
  assert.match(mig, /CREATE UNIQUE INDEX idx_personen_agenda_alles ON personen \(agenda_sleutel_alles\);/);
});
