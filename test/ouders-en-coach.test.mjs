// Voor ouders en coaches (0.93.0): twee kinderen tegelijk (S53), het hele seizoen (S54),
// de compacte aanwezigheden (S55), wie al een tijd wegblijft (S56) en wie wanneer weg is (C51).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { markeerTegelijk } from '../src/routes/agenda.js';
import { ploegSeizoen } from '../src/routes/ploeggenoten.js';
import { REEKS, reeksGemist, wieIsWeg } from '../src/routes/admin/aanwezigheid-overzicht.js';
import { trainingenTonen } from '../src/routes/admin/trainingsreeksen.js';
import { ROUTES } from '../src/index.js';
import { afloop, seizoenHtml } from '../public/js/schermen/mijn-ploegen.js';
import { stilHtml, wegHtml } from '../public/js/schermen/ploeg.js';
import { spelerRij } from '../public/js/schermen/aanwezigheid-beheer.js';

const dag = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const D = dag(5);
const MAX = { id: 'max', kort: 'Max', ik: false };
const LOU = { id: 'lou', kort: 'Lou', ik: false };
const IK = { id: 'ik', kort: 'Petra', ik: true };
const it = (voor, uur, over = {}) => ({ soort: 'training', voor, datum: D, uur, einde: null, ploeg: 'U12', acc: voor.id, locatie: `Zaal ${voor.id}`, status: 'gepland', opgave_status: null, ...over });
const samen = (...items) => markeerTegelijk(items).map((x) => x.tegelijk.map((t) => t.wie).join());

test('twee kinderen tegelijk op een andere plaats staat bij allebei; dezelfde zaal of na elkaar niet', () => {
  assert.deepEqual(samen(it(MAX, '18:00', { einde: '19:30' }), it(LOU, '19:00', { einde: '20:30' })), ['Lou', 'Max']);
  assert.deepEqual(samen(it(MAX, '18:00', { einde: '19:00' }), it(LOU, '19:00')), ['', ''], 'na elkaar kan');
  assert.deepEqual(samen(it(MAX, '14:00', { soort: 'wedstrijd' }), it(LOU, '15:30')), ['Lou', 'Max'], 'een wedstrijd zonder einduur duurt ook');
  assert.deepEqual(samen(it(MAX, '18:00', { acc: 'X' }), it(LOU, '18:00', { acc: 'X' })), ['', '']);
  assert.deepEqual(samen(it(MAX, '18:00', { acc: null, locatie: 'Hal' }), it(LOU, '18:00', { acc: null, locatie: 'Hal' })), ['', '']);
  assert.deepEqual(samen(it(MAX, '18:00'), it(LOU, '18:00', { datum: dag(6) })), ['', '']);
});

test('wie er niet hoeft te zijn, telt niet mee; en het gaat over kinderen, niet over de ouder zelf', () => {
  for (const over of [{ status: 'afgelast' }, { opgave_status: 'afwezig' }, { uitgesloten: true }, { geselecteerd: false }, { forfait: 'thuis' }, { tot: dag(9) }]) {
    assert.deepEqual(samen(it(MAX, '18:00'), it(LOU, '18:00', over)), ['', ''], JSON.stringify(over));
  }
  assert.deepEqual(samen(it(IK, '18:00'), it(LOU, '18:00')), ['', '']);
  assert.deepEqual(samen(it(MAX, '18:00'), it(MAX, '18:00', { acc: 'Y', locatie: 'Elders' })), ['', '']);
});

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club U12', 'U12', 1), ('T2', 'S', 'Club U14', 'U14', 1);
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('coach', 'Cas', 'C'), ('pv', 'Pia', 'P'), ('max', 'Max', 'M'), ('lou', 'Lou', 'L'), ('noa', 'Noa', 'N'), ('ander', 'An', 'A');
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES ('test', 'Test', 'T', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S'), ('pv', 'PLOEGV', 'T1', 'S');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('max', 'T1', 'S'), ('lou', 'T1', 'S'), ('noa', 'T1', 'S'), ('test', 'T1', 'S'), ('ander', 'T2', 'S');`);
  const roep = async (fn, wie, team = 'T1') => {
    const r = await fn({ db, rechten: await rechtenVoor(db, wie, 'S'), persoon: { id: wie }, seizoen: { code: 'S' }, request: new Request(`https://x/?team=${team}`) });
    return { status: r.status, body: await r.json() };
  };
  return { db, s, roep };
}

test('het hele seizoen: voorbij en nog te spelen, met de uitslag, enkel van die ploeg', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, uitslag, bij_bond) VALUES
    (1, 'W1', 'T1', 'S', '${dag(-40)}', '14:00', 0, 'Lier', ' 62- 58', 1), (2, 'HAND-1', 'T1', 'S', '${dag(9)}', '14:00', 1, 'Mol', NULL, 1),
    (3, 'W3', 'T1', 'S', '${dag(12)}', '14:00', 1, 'Weg', NULL, 0), (4, 'W4', 'T2', 'S', '${dag(12)}', '14:00', 1, 'Ander', NULL, 1);`);
  const { wedstrijden } = (await z.roep(ploegSeizoen, 'max')).body;
  assert.deepEqual(wedstrijden.map((w) => [w.tegenstander, w.thuis, afloop(w)]), [['Lier', false, 'verloren'], ['Mol', true, null]]);
  assert.equal(wedstrijden[1].blad, null, 'een eigen wedstrijd heeft geen blad bij de bond');
  const route = ROUTES.find((r) => r.pad === '/api/ploeg/seizoen');
  assert.equal(route.recht, 'team.spelers.namen');
  assert.equal(route.team(new Request('https://x/?team=T9')), 'T9');
});

test('gewonnen of verloren hangt af van thuis of uit; een forfait telt niet als uitslag', () => {
  assert.deepEqual([afloop({ uitslag: '62-58', thuis: true }), afloop({ uitslag: '62-58', thuis: false }), afloop({ uitslag: '50-50', thuis: true }), afloop({ uitslag: '20-0', thuis: true, forfait: 'uit' }), afloop({ uitslag: 'x' })],
    ['gewonnen', 'verloren', 'gelijk', null, null]);
  const html = seizoenHtml([{ datum: '2026-10-03', begin: '14:00', ploeg: '<b>', tegenstander: '<i>', thuis: true, uitslag: '62-58' }]);
  assert.match(html, /<b>1<\/b> gewonnen · <b>0<\/b> verloren/);
  assert.ok(!/class="ploeg"><b>|<i>/.test(html));
});

const train = (n, uit) => ({ a: { soort: 'training', id: n, datum: dag(-n), begin: '18:00', selectie: 0 }, r: uit });
const reeks = (...uitkomsten) => {
  const lijst = uitkomsten.map((u, i) => train(i + 1, u));
  return reeksGemist(lijst.map((x) => x.a), (a) => lijst.find((x) => x.a === a).r);
};
const WEG = { vaststelling_status: 'afwezig' };
const ZEI = { vaststelling_status: 'afwezig', opgave_status: 'afwezig' };
const ER = { vaststelling_status: 'aanwezig' };

test('de reeks: van nu terug, tot iemand er was of iets liet weten; niets ingevuld telt niet', () => {
  assert.equal(reeks(WEG, WEG, WEG, ER, WEG), 3);
  assert.equal(reeks(ER, WEG, WEG, WEG), 0, 'wie terug is, is niet weg');
  assert.equal(reeks(WEG, ZEI, WEG, WEG), 1, 'verwittigen breekt de reeks');
  assert.equal(reeks(WEG, undefined, WEG, { uitgesloten: 1 }, WEG), 3);
  assert.equal(reeks(undefined, undefined, undefined), 0);
});

test('het teken staat bij de ploeg, enkel voor coach en coördinator', async () => {
  const z = zetKlaar();
  for (let n = 1; n <= REEKS; n += 1) {
    z.s.exec(`INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (${n}, 'T1', 'S', '${dag(-n)}', '18:00', '19:00');
      INSERT INTO aanwezigheden (hoedanigheid, soort, activiteit_id, team_guid, seizoen, persoon_id, vaststelling_status) VALUES ('SPELER', 'training', ${n}, 'T1', 'S', 'max', 'afwezig'), ('SPELER', 'training', ${n}, 'T1', 'S', 'lou', 'aanwezig'), ('SPELER', 'training', ${n}, 'T1', 'S', 'test', 'afwezig');`);
  }
  assert.deepEqual((await z.roep(trainingenTonen, 'coach')).body.stil, [{ naam: 'Max M', keer: REEKS }]);
  assert.deepEqual((await z.roep(trainingenTonen, 'pv')).body.stil, []);
  assert.equal(stilHtml([]) + stilHtml(), '');
  assert.ok(!stilHtml([{ naam: '<b>x', keer: 3 }]).includes('<b>x'));
});

test('wie is er wanneer weg: periodes en losse afmeldingen, zonder reden en zonder andere ploegen', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES (1, 'T1', 'S', '${dag(3)}', '18:00', '19:00', 'gepland'), (2, 'T1', 'S', '${dag(4)}', '18:00', '19:00', 'afgelast'), (3, 'T1', 'S', '${dag(-4)}', '18:00', '19:00', 'gepland');
    INSERT INTO afwezigheden (id, persoon_id, van, tot, reden, toelichting) VALUES (1, 'max', '${dag(-2)}', '${dag(6)}', 'gekwetst', 'knie'), (2, 'lou', '${dag(-9)}', '${dag(-1)}', 'ziek', NULL), (3, 'ander', '${dag(1)}', '${dag(2)}', 'ziek', NULL), (4, 'test', '${dag(1)}', '${dag(2)}', 'ziek', NULL);
    INSERT INTO aanwezigheden (hoedanigheid, soort, activiteit_id, team_guid, seizoen, persoon_id, opgave_status, opgave_reden, afwezigheid_id) VALUES
      ('SPELER', 'training', 1, 'T1', 'S', 'max', 'afwezig', 'gekwetst', 1), ('SPELER', 'training', 1, 'T1', 'S', 'noa', 'afwezig', 'ziek', NULL), ('SPELER', 'training', 2, 'T1', 'S', 'noa', 'afwezig', 'ziek', NULL), ('SPELER', 'training', 3, 'T1', 'S', 'noa', 'afwezig', 'ziek', NULL), ('SPELER', 'training', 1, 'T1', 'S', 'lou', 'aanwezig', NULL, NULL);`);
  const { status, body } = await z.roep(wieIsWeg, 'pv');
  assert.equal(status, 200);
  assert.deepEqual(body, { periodes: [{ naam: 'Max M', van: dag(-2), tot: dag(6) }], los: [{ naam: 'Noa N', soort: 'training', datum: dag(3), begin: '18:00' }] });
  assert.ok(!/ziek|gekwetst|knie/.test(JSON.stringify(body)));
  for (const wie of ['max', 'ander']) assert.equal((await z.roep(wieIsWeg, wie)).status, 403, wie);
  // Met ?seizoen= van vorig jaar: dat recht bestaat nog om na te lezen, niet om te zien wie er straks weg is.
  z.s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('OUD', 'Oud', 0); INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', 'OUD', 'Toen');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('ander', 'COACH', 'T1', 'OUD'); INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('max', 'T1', 'OUD'), ('noa', 'T1', 'OUD');`);
  const toen = await wieIsWeg({ db: z.db, rechten: await rechtenVoor(z.db, 'ander', 'OUD'), persoon: { id: 'ander' }, seizoen: { code: 'OUD' }, request: new Request('https://x/?team=T1') });
  assert.deepEqual([toen.status, await toen.json()], [200, { periodes: [], los: [] }]);
  assert.ok(!wegHtml({ periodes: [{ naam: '<i>', van: D, tot: D }], los: [] }).includes('<i>'));
});

test('aanwezigheden op één regel: uitsluiten zit achter de naam, elke knop zegt voluit wat ze doet', () => {
  const h = spelerRij({ id: 'p', voornaam: 'Max', achternaam: 'M' }, { vaststellen: true, uitsluiten: true });
  assert.match(h, /class="aanwezig-meer" hidden>/);
  assert.match(h, /data-speler-meer aria-expanded="false"/);
  assert.deepEqual([...h.matchAll(/data-stand="\w+" aria-label="([^"]+)"/g)].map((m) => m[1]), ['Aanwezig', 'Te laat', 'Afwezig']);
});
