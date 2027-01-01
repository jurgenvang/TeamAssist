// T23: ploeggenoten voor spelers en ouders, de ploeg van de begeleiding in
// Mijn agenda, en de rechtentabel enkel voor een beheerder.
//
// Tegen het echte schema en de echte routes. Datums relatief tegenover vandaag.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { beperkTot, bouwRechten, zietRechtentabel } from '../src/lib/rechten.js';
import { agenda } from '../src/routes/agenda.js';
import { mij } from '../src/routes/mij.js';
import { ploeggenoten } from '../src/routes/ploeggenoten.js';
import { problemenTonen } from '../src/officials/routes.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { momentTekst } from '../public/js/kaart.js';
import { lijst, ploegItem } from '../public/js/schermen/agenda.js';
import { namenHtml } from '../public/js/schermen/mijn-ploegen.js';

const seizoen = { code: '2026-27', naam: '2026-2027' };
const dag = (n) => plusDagen(brusselDatum(), n);
const U12 = 'BVBL1125G12  1';
const U14 = 'BVBL1125G14  1';
const U16 = 'BVBL1125J16  1';
const lees = (pad) => readFileSync(new URL(pad, import.meta.url), 'utf8');

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd) VALUES
      ('${U12}', '2026-27', 'Bears G12 A', 'U12 A', 'G12', 1), ('${U14}', '2026-27', 'Bears G14 A', 'U14 A', 'G14', 1),
      ('${U16}', '2026-27', 'Bears J16 A', 'U16 A', 'J16', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, tel_gsm, geboortedatum, actief) VALUES
      ('ouder', 'Olga', 'Kind', 'o@x.be', '0470111111', '1980-01-01', 1), ('max', 'Max', 'Kind', 'max@x.be', '0470222222', '2014-02-03', 1),
      ('bo', 'bo', 'Dekker', 'bo@x.be', NULL, '2014-05-06', 1), ('oud', 'Oscar', 'Vertrokken', NULL, NULL, '2014-01-01', 1),
      ('weg', 'Wim', 'Inactief', NULL, NULL, '2014-01-01', 0),
      ('carl', 'Carl', 'Coach', 'carl@x.be', '0470333333', '1985-01-01', 1), ('cora', 'Cora', 'Coord', 'cora@x.be', NULL, NULL, 1),
      ('admin', 'Ad', 'Min', 'a@x.be', NULL, NULL, 1);
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ouder', 'max');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bij_bond) VALUES
      ('max', '${U12}', '2026-27', 1), ('bo', '${U12}', '2026-27', 1), ('oud', '${U12}', '2026-27', 0), ('weg', '${U12}', '2026-27', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES
      ('admin', 'ADMIN', NULL, NULL), ('carl', 'COACH', '${U12}', '2026-27'),
      ('cora', 'COORD', '${U12}', '2026-27'), ('cora', 'COORD', '${U14}', '2026-27'), ('cora', 'COACH', '${U12}', '2026-27'), ('cora', 'PLOEGV', '${U14}', '2026-27');
    INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, locatie_tekst, status) VALUES
      ('${U12}', '2026-27', '${dag(2)}', '18:00', '19:30', 'Zaal', 'gepland'), ('${U14}', '2026-27', '${dag(1)}', '18:00', '19:30', 'Zaal', 'afgelast'),
      ('${U12}', '2026-27', '${dag(-1)}', '18:00', '19:30', 'Zaal', 'gepland'), ('${U16}', '2026-27', '${dag(1)}', '18:00', '19:30', 'Zaal', 'gepland');
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, bij_bond) VALUES
      ('W1', '${U12}', '2026-27', '${dag(3)}', '10:00', 0, 'Tienen', 1), ('W2', '${U12}', '2026-27', '${dag(4)}', '10:00', 1, 'Geschrapt', 0);
    INSERT INTO officials_problemen (wedstrijd_id, persoon_id, bericht) SELECT id, 'carl', 'ziek' FROM wedstrijden WHERE wedstrijd_guid = 'W1';
  `);
  return db;
}

async function ctx(db, id, { url = 'https://x/', rechten = null } = {}) {
  const persoon = db._sqlite.prepare('SELECT * FROM personen WHERE id = ?').get(id);
  return { db, env: {}, seizoen, persoon, rechten: rechten ?? (await rechtenVoor(db, id, seizoen.code)), request: new Request(url) };
}
const namenVan = async (db, id, team) => (await ploeggenoten(await ctx(db, id, { url: `https://x/api/ploeg/namen?team=${encodeURIComponent(team)}` }))).json();
const haalAgenda = async (db, id, rechten) => (await agenda(await ctx(db, id, { rechten }))).json();

// --- 1. Ploeggenoten -----------------------------------------------------------

test('ploeggenoten: een speler en een ouder mogen hun ploeg zien, geen andere; een vreemde niets', async () => {
  const db = zetKlaar();
  const route = ROUTES.find((r) => r.pad === '/api/ploeg/namen');
  assert.equal(route.recht, 'team.spelers.namen');
  assert.notEqual(route.publiek, true);
  const team = route.team(new Request(`https://x/api/ploeg/namen?team=${encodeURIComponent(U12)}`));
  assert.equal(team, U12, 'de ploeg uit het verzoek, met haar spaties');
  for (const [wie, ploeg, mag] of [['max', U12, true], ['ouder', U12, true], ['carl', U12, true], ['max', U14, false], ['ouder', U14, false], ['admin', U14, true]]) {
    assert.equal((await rechtenVoor(db, wie, seizoen.code)).mag(route.recht, ploeg), mag, `${wie} ${ploeg}`);
  }
  assert.equal(bouwRechten().mag(route.recht, U12), false);
});

test('ploeggenoten: enkel namen en rugnummers — geen id, geboortedatum, adres of nummer', async () => {
  const r = await namenVan(zetKlaar(), 'max', U12);
  assert.deepEqual(r, {
    ploeg: 'Bears G12 A',
    // Zonder Oscar (niet meer bij de bond) en Wim (inactief).
    spelers: ['bo Dekker', 'Max Kind'].map((naam) => ({ naam, rugnummer: null, nummers: [] })),
    begeleiding: [{ naam: 'Carl Coach', functies: ['COACH'], nummers: [] }, { naam: 'Cora Coord', functies: ['COACH', 'COORD'], nummers: [] }],
  });
});

test('ploeggenoten: een onbekende of ontbrekende ploeg is een nette fout', async () => {
  const db = zetKlaar();
  assert.equal((await ploeggenoten(await ctx(db, 'max', { url: 'https://x/api/ploeg/namen' }))).status, 400);
  assert.equal((await ploeggenoten(await ctx(db, 'max', { url: 'https://x/api/ploeg/namen?team=BVBL9' }))).status, 404);
});

test('het scherm ontsmet de namen, en schrijft de functies voluit', () => {
  const h = namenHtml({ spelers: [{ naam: '<img src=x>' }], begeleiding: [{ naam: '<b>C</b>', functies: ['COACH', 'PLOEGV'] }] });
  assert.ok(!h.includes('<img') && !h.includes('<b>C'));
  assert.match(h, /coach, ploegverantwoordelijke/);
  assert.match(namenHtml({ spelers: [], begeleiding: [] }), /Nog niemand/);
});

// --- 2. De begeleiding in Mijn agenda --------------------------------------------

const kort = (b) => [b.functie, b.agenda.map((i) => `${i.soort} ${i.ploeg}`)];

test('een coach die niet speelt of fluit, krijgt een agenda met enkel zijn ploeg', async () => {
  const r = await haalAgenda(zetKlaar(), 'carl');
  assert.equal(r.tonen, true);
  assert.equal(r.eigen, false, 'geen lege eigen lijst erboven');
  assert.deepEqual(r.agenda, []);
  // Niets van gisteren, niets wat de bond schrapte, niets van een andere ploeg.
  assert.deepEqual(r.begeleiding.map(kort), [['COACH', ['training U12 A', 'wedstrijd U12 A']]]);
  const [training, wedstrijd] = r.begeleiding[0].agenda;
  assert.equal(training.team, U12);
  assert.ok(!('opgave_status' in training), 'een coach geeft hier niets op');
  assert.deepEqual([wedstrijd.thuis, wedstrijd.tegenstander], [false, 'Tienen']);
});

test('meerdere functies: elk een volledige sectie, in de vaste volgorde', async () => {
  const r = await haalAgenda(zetKlaar(), 'cora');
  assert.deepEqual(r.begeleiding.map(kort), [
    ['COACH', ['training U12 A', 'wedstrijd U12 A']],
    ['COORD', ['training U14 A', 'training U12 A', 'wedstrijd U12 A']],
    ['PLOEGV', ['training U14 A']],
  ]);
});

test('een beheerder die geen coach is, krijgt geen sectie; een ouder houdt enkel de eigen agenda', async () => {
  const db = zetKlaar();
  const admin = await haalAgenda(db, 'admin');
  assert.deepEqual([admin.tonen, admin.begeleiding], [false, []]);
  const ouder = await haalAgenda(db, 'ouder');
  assert.deepEqual([ouder.tonen, ouder.eigen, ouder.begeleiding], [true, true, []]);
});

test('Kijken als coach toont de sectie van die ploeg; kijken als speler verbergt de eigen functies', async () => {
  const db = zetKlaar();
  const echt = await rechtenVoor(db, 'admin', seizoen.code);
  const als = await haalAgenda(db, 'admin', beperkTot(echt, 'COACH', U16));
  assert.deepEqual(als.begeleiding.map(kort), [['COACH', ['training U16 A']]]);
  assert.deepEqual((await haalAgenda(db, 'admin', beperkTot(echt, 'SPELER', U16))).begeleiding, []);
  // De doorsnede blijft: wie de ploeg zelf niet mag zien, krijgt ze niet via de rol.
  assert.deepEqual(beperkTot(await rechtenVoor(db, 'carl', seizoen.code), 'COACH', U16).ploegenAls('COACH'), []);
});

test('een coördinator van meer dan honderd ploegen blijft onder de parametergrens van D1', async () => {
  const db = zetKlaar();
  const veel = Array.from({ length: 120 }, (_, i) => ({ rol: 'COORD', team_guid: `X${i}` }));
  const rechten = bouwRechten({ rollen: [...veel, { rol: 'COORD', team_guid: U12 }] });
  let meeste = 0;
  const teller = { ...db, prepare: (sql) => { const p = db.prepare(sql); return { all: () => p.all(), bind: (...a) => { meeste = Math.max(meeste, a.length); return p.bind(...a); } }; } };
  const c = await ctx(db, 'carl', { rechten });
  const r = await (await agenda({ ...c, db: teller })).json();
  assert.equal(r.begeleiding[0].agenda.length, 2);
  assert.ok(meeste > 0 && meeste <= 100, `${meeste} parameters`);
});

test('de kaart van de begeleiding: een link naar de aanwezigheid, geen knoppen om op te geven', () => {
  const h = ploegItem({ soort: 'wedstrijd', id: 7, team: U12, datum: '2026-11-21', uur: '10:00', ploeg: 'U12 A', tegenstander: 'Tienen', thuis: false, status: 'gepland' });
  assert.ok(h.includes(`data-naar-aanwezigheid="wedstrijd" data-id="7" data-team="${U12}"`));
  assert.ok(!h.includes('data-opgave'));
  assert.match(ploegItem({ soort: 'training', id: 1, team: U12, datum: '2026-11-21', uur: '18:00', ploeg: 'U12 A', status: 'afgelast' }), /data-toestand="weg"[\s\S]*afgelast/);
});

test('elke lijst heeft haar eigen venster: deze en volgende maand, de rest op vraag', () => {
  const items = [{ datum: dag(0) }, { datum: dag(100) }];
  const teken = (it) => `<i>${it.datum}</i>`;
  const dicht = lijst('COACH', items, teken, false);
  assert.ok(dicht.includes(dag(0)) && !dicht.includes(dag(100)));
  assert.match(dicht, /data-meer="COACH">Toon ook wat later komt \(1\)/);
  assert.ok(lijst('COACH', items, teken, true).includes(`<i>${dag(100)}</i>`));
  assert.match(lijst('COACH', [], teken, false), /niets gepland/);
});

test('naar de aanwezigheid gaat via de navigatie, niet via een knop die verborgen kan zijn', () => {
  const app = lees('../public/js/app.js');
  assert.match(app, /vraagAanwezigheid\(doel\);[^\n]*\n[^\n]*\n\s*gaNaar\('ploegen'\)/);
  assert.match(app, /naarAanduidingen: \(\) => gaNaar\('aanduidingen'\)/);
  assert.match(lees('../public/js/schermen/agenda.js'), /kiesOfficial\([^\n]*\n\s*naarAanduidingen\(\);/);
  assert.equal((app.match(/gaNaar = bouwNavigatie\(/g) ?? []).length, 2, 'ook na een wijziging van de tabbladen');
});

// --- 3. De rechtentabel ------------------------------------------------------------

test('de rechtentabel: enkel voor een beheerder, ook terwijl hij met een andere rol kijkt', async () => {
  const db = zetKlaar();
  const toont = async (id, rechten) => (await (await mij(await ctx(db, id, { rechten }))).json()).rechten_tonen;
  assert.equal(await toont('admin'), true);
  assert.equal(await toont('max'), false);
  assert.equal(await toont('carl'), false);
  const alsSpeler = beperkTot(await rechtenVoor(db, 'admin', seizoen.code), 'SPELER', U12);
  assert.equal(alsSpeler.mag('systeem.beheren'), false, 'de versmalling zelf verandert niet');
  assert.equal(await toont('admin', alsSpeler), true);
  assert.equal(zietRechtentabel(beperkTot(await rechtenVoor(db, 'carl', seizoen.code), 'COACH', U12)), false);
});

test('de rechtentabel staat dichtgeklapt en verborgen tot de backend ja zegt', () => {
  assert.match(lees('../public/index.html'), /<details id="rechtenblok" hidden>/);
  assert.match(lees('../public/js/app.js'), /el\('rechtenblok'\)\.hidden = gegevens\.rechten_tonen !== true/);
});

// --- Datums --------------------------------------------------------------------------

test('gemelde problemen: de datum apart, zodat het scherm ze voluit schrijft', async () => {
  const db = zetKlaar();
  const [p] = (await (await problemenTonen(await ctx(db, 'admin'))).json()).problemen;
  assert.deepEqual([p.datum, p.wedstrijd], [dag(3), '10:00 U12 A — Tienen']);
  assert.match(lees('../public/js/schermen/cluboverzicht.js'), /dagTitel\(p\.datum\)/);
  assert.match(lees('../public/js/schermen/officials-beheer.js'), /dagTitel\(l\.van\)\} tot \$\{dagTitel\(l\.tot\)/);
});

test('een tijdstip uit de databank staat in Brusselse tijd, zomer en winter, ook over middernacht', () => {
  assert.equal(momentTekst('2026-11-18 13:36:00'), 'wo 18 november 14:36');
  assert.equal(momentTekst('2026-07-01 22:30:00'), 'do 2 juli 00:30');
  assert.equal(momentTekst('onzin'), 'onzin');
});
