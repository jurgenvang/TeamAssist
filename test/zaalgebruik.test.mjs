// Weekoverzicht (S9), botsingen (S10) en het bericht bij een zaalsluiting (S27), 0.88.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { botsingen, meldBotsingen, vrijeUren } from '../src/lib/zaalgebruik.js';
import { sluitingAanmaken, sluitingIntrekken, zaalweek } from '../src/routes/admin/zalen.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { isoWeekdag } from '../src/lib/trainingsgenerator.js';
import { sluitingTekst } from '../public/js/schermen/zaalbeheer.js';
import { weekHtml } from '../public/js/schermen/zaalweek.js';

const vandaag = brusselDatum();
const D = plusDagen(vandaag, 7);
const S = 'S';

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('T1', 'S', 'G14 A', 'U14 A'), ('T2', 'S', 'G12 A', 'U12 A');
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES ('c1', 'Cas', 'C', 'c1@x.be', '1980-01-01'), ('c2', 'Cor', 'C', 'c2@x.be', '1980-01-01'),
      ('zara', 'Zara', 'Z', 'zara@x.be', '1980-01-01'), ('speler', 'Sam', 'S', 'sam@x.be', '1990-01-01'), ('beide', 'Bo', 'B', 'bo@x.be', '1990-01-01');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('c1', 'COACH', 'T1', 'S'), ('c2', 'COACH', 'T2', 'S'), ('zara', 'ZAALADM', NULL, NULL);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('speler', 'T1', 'S'), ('beide', 'T1', 'S'), ('beide', 'T2', 'S');
    INSERT INTO zalen (id, naam, vbl_acc_guid) VALUES ('A', 'Zaal A', 'ACC-A'), ('B', 'Zaal B', NULL);
    INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde) VALUES ('A', 'S', ${isoWeekdag(D)}, '18:00', '22:00');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, zaal_id, status, oorspronkelijke_datum) VALUES
      (1, 'T1', 'S', '${D}', '18:00', '19:30', 'A', 'gepland', NULL), (2, 'T2', 'S', '${D}', '19:30', '21:00', 'A', 'verplaatst', '${vandaag}'),
      (3, 'T2', 'S', '${D}', '18:00', '19:00', 'B', 'gepland', NULL), (4, 'T1', 'S', '${plusDagen(vandaag, -2)}', '18:00', '19:00', 'A', 'gepland', NULL),
      (5, 'T1', 'S', '${D}', '10:00', '11:00', 'A', 'afgelast', NULL);
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, vbl_acc_guid) VALUES
      (1, 'W1', 'T2', 'S', '${D}', '17:00', 1, 'Diest', 'ACC-A'), (2, 'W2', 'T2', 'S', '${D}', '18:00', 0, 'Uit', 'ACC-A'), (3, 'W3', 'T1', 'S', '${D}', '15:00', 1, 'Ver', 'ONBEKEND');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const mails = [];
  const ctx = (body, pad = '/x') => ({
    db, env: { RESEND_API_KEY: 'x' }, persoon: { id: 'zara' }, seizoen: { code: S, naam: S },
    request: new Request(`https://x${pad}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
  const doe = async (fn) => {
    const oud = globalThis.fetch;
    mails.length = 0;
    globalThis.fetch = async (_u, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response('{"id":"1"}'); };
    try { return await fn(); } finally { globalThis.fetch = oud; }
  };
  const route = (r, body, pad) => doe(async () => { const a = await r(ctx(body, pad)); return { status: a.status, body: await a.json() }; });
  const status = () => Object.fromEntries(db._sqlite.prepare(`SELECT id, status FROM trainingen`).all().map((t) => [t.id, t.status]));
  return { db, ctx, doe, route, status, mails, aan: () => mails.map((m) => [m.to].flat()[0]).sort(), sql: (q) => db._sqlite.exec(q) };
}

test('wat vrij is, is wat de training en de wedstrijd overlaten', () => {
  const blok = [{ begin: '18:00', einde: '22:00' }];
  const b = (begin, einde) => ({ begin, einde });
  assert.deepEqual(vrijeUren(blok, []), blok);
  assert.deepEqual(vrijeUren(blok, [b('19:00', '20:00'), b('19:30', '20:30')]), [b('18:00', '19:00'), b('20:30', '22:00')]);
  assert.deepEqual(vrijeUren(blok, [b('17:00', '18:40'), b('19:00', '21:45')]), [], 'een kwartier of twintig minuten is geen vrij uur');
  assert.deepEqual(vrijeUren(blok, [b('16:00', '23:00')]), []);
});

test('de week begint op maandag en toont elke zaal, met wat erin staat', async () => {
  const { route, sql } = zetKlaar();
  sql(`INSERT INTO zaal_sluitingen (zaal_id, van, tot, reden) VALUES ('B', '${D}', '${D}', 'vloer')`);
  const { body } = await route(zaalweek, null, `/x?van=${D}`);
  assert.equal(isoWeekdag(body.van), 1);
  const dag = body.dagen.find((d) => d.datum === D);
  const [a, b] = dag.zalen;
  assert.deepEqual(a.items.map((i) => [i.soort, i.begin, i.einde, i.wie ?? '']), [
    ['wedstrijd', '17:00', '19:00', 'U12 A – Diest'], ['training', '18:00', '19:30', 'U14 A'], ['training', '19:30', '21:00', 'U12 A'], ['vrij', '21:00', '22:00', ''],
  ]);
  assert.equal(a.items[0].botst, true);
  assert.equal(b.gesloten, 'vloer');
  assert.deepEqual(body.elders.map((w) => w.wie), ['U14 A – Ver']);
  const html = weekHtml({ ...body, zalen: [{ id: 'A', naam: '<b>A' }, body.zalen[1]] });
  assert.doesNotMatch(html, /<b>/);
  assert.match(html, /botst met een training/);
});

test('een onbekende dag geeft gewoon deze week', async () => {
  const { route } = zetKlaar();
  const { body } = await route(zaalweek, null, '/x?van=iets');
  assert.ok(body.van <= vandaag && body.tot >= vandaag);
});

test('een thuiswedstrijd op het uur van een training: de coach van die ploeg en de zaalbeheerder horen het één keer', async () => {
  const { db, ctx, doe, aan, mails, sql } = zetKlaar();
  assert.deepEqual((await botsingen(db, vandaag, plusDagen(vandaag, 21))).map((x) => [x.training.id, x.wedstrijd.guid]), [[1, 'W1']]);
  const een = await doe(() => meldBotsingen(ctx()));
  assert.deepEqual([een.nieuw, een.verwittigd], [1, 2]);
  assert.deepEqual(aan(), ['c1@x.be', 'zara@x.be'], 'niet de coach van de ploeg die speelt');
  assert.match(mails[0].text ?? mails[0].html, /U14 A traint van 18:00 tot 19:30, en U12 A speelt er om 17:00 tegen Diest/);
  assert.equal((await doe(() => meldBotsingen(ctx()))).nieuw, 0);
  assert.equal(mails.length, 0);
  // Opgelost en daarna opnieuw: dan is het weer nieuws.
  sql(`UPDATE wedstrijden SET begin = '14:00' WHERE id = 1`);
  await doe(() => meldBotsingen(ctx()));
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM zaal_botsingen').get().n, 0);
  sql(`UPDATE wedstrijden SET begin = '17:00' WHERE id = 1`);
  assert.equal((await doe(() => meldBotsingen(ctx()))).nieuw, 1);
});

test('wat niet doorgaat of te ver weg is, botst niet', async () => {
  for (const q of [`UPDATE wedstrijden SET status = 'afgelast' WHERE id = 1`, `UPDATE wedstrijden SET bij_bond = 0 WHERE id = 1`, `UPDATE trainingen SET status = 'afgelast' WHERE id = 1`,
    `INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code, forfait) VALUES (1, 'G12', 'uit')`, `UPDATE trainingen SET datum = '${plusDagen(vandaag, 30)}'; UPDATE wedstrijden SET datum = '${plusDagen(vandaag, 30)}'`]) {
    const { ctx, doe, sql } = zetKlaar();
    sql(q);
    assert.equal((await doe(() => meldBotsingen(ctx()))).botsingen, 0, q);
  }
});

const DICHT = { zaal_id: 'A', van: plusDagen(vandaag, -3), tot: D, reden: 'lek' };

test('een zaal sluiten: eerst een droogloop, dan gaan de trainingen niet door en hoort elke ploeg het', async () => {
  const { route, status, aan, mails, db } = zetKlaar();
  const proef = await route(sluitingAanmaken, DICHT);
  assert.deepEqual([proef.status, proef.body.droogloop, proef.body.trainingen.length, proef.body.mensen], [200, true, 2, 4]);
  assert.deepEqual(proef.body.wedstrijden.map((w) => w.ploeg), ['U12 A']);
  assert.equal(mails.length, 0);
  assert.equal(status()[1], 'gepland');
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM zaal_sluitingen').get().n, 0);

  const echt = await route(sluitingAanmaken, { ...DICHT, uitvoeren: true });
  assert.deepEqual(status(), { 1: 'zaal_niet_beschikbaar', 2: 'zaal_niet_beschikbaar', 3: 'gepland', 4: 'gepland', 5: 'afgelast' }, 'niet wat voorbij, elders of al afgelast is');
  assert.deepEqual(aan(), ['bo@x.be', 'c1@x.be', 'c2@x.be', 'sam@x.be']);
  const bo = mails.find((m) => [m.to].flat()[0] === 'bo@x.be');
  assert.match(bo.subject, /2 trainingen in Zaal A/);
  assert.match(bo.text ?? bo.html, /\(lek\)/);

  const terug = await route(sluitingIntrekken, { id: echt.body.id, uitvoeren: true });
  assert.equal(terug.status, 200);
  assert.deepEqual([status()[1], status()[2], status()[5]], ['gepland', 'verplaatst', 'afgelast']);
  assert.match(mails[0].subject, /gaat toch door/);
  assert.equal((await route(sluitingIntrekken, { id: echt.body.id })).status, 404);
});

test('is de zaal ook om een andere reden dicht, dan blijft de training weg', async () => {
  const { route, status } = zetKlaar();
  const { body } = await route(sluitingAanmaken, { ...DICHT, uitvoeren: true });
  await route(sluitingAanmaken, { ...DICHT, uitvoeren: true, reden: 'stroom' });
  const uit = await route(sluitingIntrekken, { id: body.id, uitvoeren: true });
  assert.equal(uit.body.trainingen.length, 0);
  assert.equal(status()[1], 'zaal_niet_beschikbaar');
});

test('een sluiting met onzin wordt geweigerd', async () => {
  const { route } = zetKlaar();
  for (const [over, code] of [[{ van: 'morgen' }, 400], [{ tot: plusDagen(vandaag, -9) }, 400], [{ reden: 'x'.repeat(201) }, 400], [{ zaal_id: 'Z' }, 404]]) {
    assert.equal((await route(sluitingAanmaken, { ...DICHT, ...over, uitvoeren: true })).status, code, JSON.stringify(over));
  }
});

test('het bevestigen zegt wat er gebeurt', () => {
  const plan = { trainingen: [{ ploeg: 'U14 A', datum: '2026-10-06', begin: '18:00' }], wedstrijden: [{ ploeg: 'U12 A', tegenstander: 'Diest', datum: '2026-10-06', begin: '17:00' }], mensen: 1 };
  const t = sluitingTekst(plan, true);
  assert.match(t, /Gaat niet door:\ndi 6 oktober 18:00, U14 A/);
  assert.match(t, /1 persoon krijgt bericht/);
  assert.match(t, /thuiswedstrijden\. Die verplaats je bij de bond/);
  assert.match(sluitingTekst({ trainingen: [], wedstrijden: [], mensen: 0 }, false), /Geen enkele training verandert/);
});
