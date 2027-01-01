// De rangschikking per ploeg (S8, 0.88.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';
import { haalStanden, heeftStand, leesStand, PER_RONDE, pouleUrl } from '../src/lib/standen.js';
import { mijnclubStanden } from '../src/routes/mijnclub.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { standenHtml } from '../public/js/schermen/mijnclub.js';

const vandaag = brusselDatum();
const P = 'BVBL26279170ING14'; // de reeks; een wedstrijd is die code met twee tekens erbij
// Zo geeft de bond het door: alles als tekst, met spaties.
const team = (guid, rang, naam, over = {}) => ({ guid, naam: ` ${naam} `, rangNr: rang, wedAant: '13', wedPunt: '31', wedWinst: '9', wedVerloren: '4', wedGelijk: '0', ptVoor: '633', ptTegen: '467', ...over });
const REEKS = [{ guid: P, naam: 'U14 Niveau 1', teams: [team('T1', '  2', 'Bears'), team('X', '  1', 'Diest'), team('Y', ' 10', 'Aarschot', { ptVoor: '400' })] }];

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'G14 A', 'U14 A', 1), ('T2', 'S', 'G12 A', 'U12 A', 1), ('T3', 'S', 'G10', 'U10', 0);
    INSERT INTO personen (id, voornaam) VALUES ('sam', 'Sam');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('sam', 'T1', 'S');
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, bron) VALUES
      ('${P}AB', 'T1', 'S', '${plusDagen(vandaag, -1)}', '10:00', 1, 'vbl'), ('${P}AC', 'T1', 'S', '${plusDagen(vandaag, 9)}', '10:00', 1, 'vbl'),
      ('BVBL2627OEFENAB', 'T2', 'S', '${vandaag}', '10:00', 1, 'vbl'), ('BVBL2627NIETVOLGAA', 'T3', 'S', '${vandaag}', '10:00', 1, 'vbl'), ('HAND-123456789', 'T1', 'S', '${vandaag}', '10:00', 1, 'handmatig');
  `);
  const gevraagd = [];
  const fetcher = (antwoord = (u) => (u.includes('OEFEN') ? [{ guid: 'o', naam: 'OEFEN', teams: [] }] : REEKS)) => async (u) => {
    gevraagd.push(u);
    const a = antwoord(u);
    return a instanceof Response ? a : new Response(JSON.stringify(a));
  };
  const ctx = { db, seizoen: { code: 'S' }, persoon: { id: 'sam' } };
  return { db, ctx, fetcher, gevraagd, sql: (q) => db._sqlite.exec(q), scherm: async () => (await mijnclubStanden(ctx)).json() };
}

test('de cijfers van de bond worden getallen, op volgorde van de rang', () => {
  const { naam, rijen } = leesStand(REEKS);
  assert.equal(naam, 'U14 Niveau 1');
  assert.deepEqual(rijen.map((r) => [r.rang, r.naam]), [[1, 'Diest'], [2, 'Bears'], [10, 'Aarschot']]);
  assert.deepEqual(rijen[1], { guid: 'T1', naam: 'Bears', rang: 2, gespeeld: 13, gewonnen: 9, gelijk: 0, verloren: 4, punten: 31, voor: 633, tegen: 467 });
  assert.equal(leesStand([{ naam: 'x', teams: [team('T', '-', 'Nog niets')] }]).rijen[0].rang, null);
  assert.throws(() => leesStand([]));
});

test('enkel de reeksen van gevolgde ploegen, één keer, en pas opnieuw als er weer gespeeld is', async () => {
  const { ctx, db, fetcher, gevraagd, sql } = zetKlaar();
  assert.deepEqual(await haalStanden(ctx, fetcher()), { opgehaald: 2, fouten: [] });
  assert.deepEqual([...gevraagd].sort(), [pouleUrl(P), pouleUrl('BVBL2627OEFEN')]);
  assert.equal((await haalStanden(ctx, fetcher())).opgehaald, 0, 'net opgehaald');
  sql(`UPDATE standen SET opgehaald = datetime('now', '-1 day')`);
  assert.equal((await haalStanden(ctx, fetcher())).opgehaald, 2);
  // Tien dagen niets gespeeld: dan verandert er ook niets.
  sql(`UPDATE standen SET opgehaald = datetime('now', '-6 hours'); UPDATE wedstrijden SET datum = '${plusDagen(vandaag, -10)}'`);
  assert.equal((await haalStanden(ctx, fetcher())).opgehaald, 0);
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM standen').get().n, 2);
});

test('een korte reekscode met spaties erachter vragen we zonder die spaties', async () => {
  const { ctx, fetcher, gevraagd, sql, db } = zetKlaar();
  sql(`DELETE FROM wedstrijden; INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, bron) VALUES ('BVBL26279160ORXXX  GF', 'T1', 'S', '${vandaag}', '10:00', 1, 'vbl')`);
  // Zo antwoordt de bond: met spaties een lege lijst.
  assert.deepEqual(await haalStanden(ctx, fetcher((u) => (u.endsWith('=BVBL26279160ORXXX') ? REEKS : []))), { opgehaald: 1, fouten: [] });
  assert.equal(gevraagd.length, 1);
  assert.equal(db._sqlite.prepare('SELECT poule_guid FROM standen').get().poule_guid, 'BVBL26279160ORXXX');
});

test('mislukt het, dan staat de reden in de melding', async (t) => {
  const { db } = zetKlaar();
  t.mock.method(globalThis, 'fetch', async () => new Response('stuk', { status: 500 }));
  await voerGeplandeTakenUit(['standen'], db, {});
  const r = db._sqlite.prepare(`SELECT status, melding FROM taak_runs WHERE taak = 'standen'`).get();
  assert.equal(r.status, 'fout');
  assert.match(r.melding, /^status 502: .*VBL gaf status 500/);
});

test('nooit meer oproepen dan een Worker mag, en een storing laat staan wat er was', async () => {
  const { ctx, db, fetcher, gevraagd, sql } = zetKlaar();
  await haalStanden(ctx, fetcher());
  sql(`UPDATE standen SET opgehaald = datetime('now', '-1 day')`);
  const r = await haalStanden(ctx, fetcher((u) => (u.includes('OEFEN') ? [{ teams: [] }] : new Response('stuk', { status: 500 }))));
  assert.deepEqual([r.opgehaald, r.fouten.length], [1, 1]);
  assert.equal(JSON.parse(db._sqlite.prepare('SELECT rijen FROM standen WHERE poule_guid = ?').get(P).rijen).length, 3);
  for (let i = 0; i < 40; i += 1) sql(`INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES ('BVBL2627VEEL${100 + i}AA', 'T1', 'S', '${vandaag}', '10:00', 1)`);
  gevraagd.length = 0;
  await haalStanden(ctx, fetcher());
  assert.equal(gevraagd.length, PER_RONDE);
  assert.ok(gevraagd.every((u) => u.includes('VEEL')), 'wat er nog nooit was, gaat voor');
});

test('je ziet de stand van je eigen ploegen, zonder oefenreeksen', async () => {
  const { ctx, fetcher, scherm, sql } = zetKlaar();
  await haalStanden(ctx, fetcher());
  let r = await scherm();
  assert.deepEqual(r.ploegen.map((p) => [p.naam, p.standen.length]), [['U14 A', 1]]);
  const html = standenHtml(r);
  assert.match(html, /U14 A: 2e van 3/);
  assert.match(html, /class="wij"><td>2<\/td><td>Bears/);
  assert.match(html, />\+166</);
  sql(`INSERT INTO mijnclub_ploegen (persoon_id, team_guid, tonen, op_de_hoogte) VALUES ('sam', 'T1', 0, 0), ('sam', 'T2', 1, 0)`);
  r = await scherm();
  assert.deepEqual(r, { ploegen: [], getoond: 1 });
  assert.match(standenHtml(r), /nog geen rangschikking/);
});

test('de tweede ronde van de jeugd staat erbij voor ze begint, boven de eerste', async () => {
  const { ctx, fetcher, scherm, sql } = zetKlaar();
  const R2 = 'BVBL26279170ING1422H'; // zo noemt de bond de nieuwe reeks na de herindeling
  const nul = { wedAant: '0', wedPunt: '0', wedWinst: '0', wedVerloren: '0', ptVoor: '0', ptTegen: '0' };
  sql(`INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, bron) VALUES ('${R2}AB', 'T1', 'S', '${plusDagen(vandaag, 20)}', '10:00', 1, 'vbl')`);
  const tweede = [{ guid: R2, naam: 'U14 Niveau 2 R2 H', teams: [team('Z', ' -', 'Zonhoven', nul), team('T1', ' -', 'Bears', nul), team('A', ' -', 'Aarschot', nul)] }];
  await haalStanden(ctx, fetcher((u) => (u.endsWith(R2) ? tweede : u.includes('OEFEN') ? [{ guid: 'o', naam: 'OEFEN', teams: [] }] : REEKS)));
  const r = await scherm();
  assert.deepEqual(r.ploegen[0].standen.map((s) => s.naam), ['U14 Niveau 2 R2 H', 'U14 Niveau 1']);
  assert.deepEqual(r.ploegen[0].standen[0].rijen.map((x) => x.naam), ['Zonhoven', 'Bears', 'Aarschot'], 'de volgorde van de bond');
  const html = standenHtml(r);
  assert.match(html, /U14 A: nog niet begonnen/);
  assert.match(html, /U14 A: 2e van 3/);
  assert.equal(html.match(/<details class="stand" open>/g).length, 2, 'één ploeg: beide rondes open');
});

test('geen lege stand bij de U8 tot U12, een beker, een oefenreeks of een peanuts-event', () => {
  for (const g of ['BVBL26279170INJ1622E', 'BVBL26279170INM1912F', 'BVBL26279120VBHSE21A', 'BVBL26279100NAHSE21B']) assert.equal(heeftStand(g), true, g);
  for (const g of ['BVBL26279170ING1222A', 'BVBL26279170ING0842V', 'BVBL26279170ING08PE3', 'BVBL26279140BVBJ1604', 'BVBL26271125OR001210', '', null]) assert.equal(heeftStand(g), false, String(g));
});

test('een naam van de bond komt nooit als HTML op het scherm', () => {
  const html = standenHtml({ getoond: 1, ploegen: [{ guid: 'T', naam: '<b>', standen: [{ naam: '<i>', opgehaald: '2026-10-01 10:00:00', rijen: [{ ...leesStand(REEKS).rijen[0], naam: '<u>' }] }] }] });
  assert.doesNotMatch(html, /<[biu]>/);
});
