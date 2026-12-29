// Vrije zaaluren om uit te kiezen (C60) en de uren van een maand (C59), 0.98.0.

import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { trainingVrij } from '../src/routes/admin/trainingtoevoegen.js';
import { zaalmaand } from '../src/routes/admin/zalen.js';
import { pasIn, vrijHtml } from '../public/js/schermen/training-wijzigen.js';
import { maandHtml } from '../public/js/schermen/zaalweek.js';

// Maandag 7 september 2026, 12 uur bij ons: een maand hangt aan vaste dagen.
mock.timers.enable({ apis: ['Date'], now: new Date('2026-09-07T10:00:00Z') });

const S = '2026-27';
function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'x', 1);
    INSERT INTO personen (id, voornaam) VALUES ('coach', 'Cas'), ('ander', 'An'), ('baas', 'Bea');
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('A', '${S}', 'A', 'U12'), ('B', '${S}', 'B', 'U14');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'A', '${S}'), ('ander', 'COACH', 'B', '${S}'), ('baas', 'ADMIN', NULL, NULL);
    INSERT INTO zalen (id, naam, vbl_acc_guid) VALUES ('z', 'Ter Bank', 'acc-z'), ('y', 'Kessel-Lo', NULL);
    -- Dinsdag: Ter Bank twee terreinen van 18 tot 20, Kessel-Lo een van 18 tot 22.
    INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde, terreinen) VALUES ('z', '${S}', 2, '18:00', '20:00', 2), ('y', '${S}', 2, '18:00', '22:00', 1), ('z', '${S}', 1, '10:00', '11:00', 1), ('z', '${S}', 1, '20:00', '21:00', 1);
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, zaal_id, status) VALUES
      (1, 'A', '${S}', '2026-09-08', '18:00', '19:30', 'y', 'gepland'), (2, 'B', '${S}', '2026-09-08', '18:00', '20:00', 'z', 'gepland'), (3, 'B', '${S}', '2026-09-08', '18:00', '20:00', 'z', 'afgelast');`);
  const doe = async (fn, wie, vraag) => {
    const r = await fn({ db, persoon: { id: wie }, rechten: await rechtenVoor(db, wie, S), seizoen: { code: S }, request: new Request(`https://x/a${vraag}`) });
    const tekst = await r.text();
    return { status: r.status, tekst, body: r.headers.get('content-type').includes('json') ? JSON.parse(tekst) : null };
  };
  return { s, vrij: (vraag, wie = 'coach') => doe(trainingVrij, wie, `?${vraag}`), maand: (vraag) => doe(zaalmaand, 'baas', `?${vraag}`) };
}
const kort = (d) => d.vrij.map((v) => `${v.zaal} ${v.begin}-${v.einde}${v.terreinen ? ` ${v.vrij}/${v.terreinen}` : ''}`);

test('de vrije uren van een week, zonder te zeggen wie de andere heeft', async () => {
  const z = zetKlaar();
  const { body, tekst } = await z.vrij('team=A&van=2026-09-08');
  assert.equal(body.dagen.length, 7);
  assert.deepEqual([body.dagen[0].datum, kort(body.dagen[0])], ['2026-09-08', ['Ter Bank 18:00-20:00 1/2', 'Kessel-Lo 19:30-22:00']]);
  assert.doesNotMatch(tekst, /U14|U12/);
});

test('bij verplaatsen telt de training zelf niet mee', async () => {
  const z = zetKlaar();
  assert.deepEqual(kort((await z.vrij('training=1&van=2026-09-08')).body.dagen[0]), ['Kessel-Lo 18:00-22:00', 'Ter Bank 18:00-20:00 1/2']);
});

test('niets van gisteren of van vanochtend, en een zaal die dicht is, staat er niet', async () => {
  const z = zetKlaar();
  const { dagen } = (await z.vrij('team=A&van=2026-09-01')).body;
  assert.deepEqual([dagen[0].datum, kort(dagen[0])], ['2026-09-07', ['Ter Bank 20:00-21:00']]);
  z.s.exec(`INSERT INTO zaal_sluitingen (zaal_id, van, tot) VALUES ('z', '2026-09-01', '2026-09-30')`);
  assert.deepEqual(kort((await z.vrij('team=A&van=2026-09-08')).body.dagen[0]), ['Kessel-Lo 19:30-22:00']);
});

test('enkel voor een ploeg die je begeleidt', async () => {
  const z = zetKlaar();
  assert.equal((await z.vrij('team=B&van=2026-09-08')).status, 403);
  assert.equal((await z.vrij('training=1&van=2026-09-08', 'ander')).status, 403);
  assert.equal((await z.vrij('van=2026-09-08')).status, 403);
  assert.equal((await z.vrij('training=99&van=2026-09-08')).status, 404);
  assert.equal((await z.vrij('team=A&van=x')).status, 400);
  assert.equal((await z.vrij('team=B&van=2026-09-08', 'baas')).status, 200);
});

test('zonder zaaluren in de app zegt ze niets', async () => {
  const z = zetKlaar();
  z.s.exec('DELETE FROM zaal_blokken');
  const { body } = await z.vrij('team=A&van=2026-09-08');
  assert.equal(body.ingevuld, false);
  assert.equal(vrijHtml(body), '');
});

test('een tik vult het uur in, even lang als het was', () => {
  const vrij = { begin: '19:30', einde: '22:00' };
  assert.deepEqual(pasIn(vrij, { begin: '18:00', einde: '19:00' }), { begin: '19:30', einde: '20:30' });
  assert.deepEqual(pasIn(vrij, { begin: '10:00', einde: '14:00' }), { begin: '19:30', einde: '22:00' });
  assert.deepEqual(pasIn(vrij, { begin: '', einde: '' }), { begin: '19:30', einde: '21:00' });
  const html = vrijHtml({ ingevuld: true, dagen: [{ datum: '2026-09-08', vrij: [] }, { datum: '2026-09-09', vrij: [] }, { datum: '2026-09-10', vrij: [{ ...vrij, zaal_id: '"', zaal: '<b>', vrij: 1, terreinen: 2 }] }] });
  assert.match(html, /Geen enkele zaal is dan nog vrij[\s\S]*De dagen erna[\s\S]*nog 1 van 2 vrij/);
  assert.doesNotMatch(html, /<b><\/span>|9 september/);
});

test('een maand: per terrein, met wat leeg bleef en wat erbuiten viel', async () => {
  const z = zetKlaar();
  // Vijf dinsdagen en vier maandagen in september 2026. Een wedstrijd op dinsdag 15 neemt beide terreinen in, en loopt een uur te lang.
  z.s.exec(`INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, vbl_acc_guid) VALUES ('W', 'A', '${S}', '2026-09-15', '19:00', 1, 'acc-z');
    INSERT INTO zaal_sluitingen (zaal_id, van, tot, reden) VALUES ('z', '2026-09-22', '2026-09-22', 'werken');
    INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, zaal_id) VALUES ('A', '${S}', '2026-09-30', '18:00', '18:20', 'y'), ('A', '${S}', '2026-09-24', '18:00', '18:20', 'y'), ('A', '${S}', '2026-09-23', '18:00', '18:20', 'y')`);
  const { zalen } = (await z.maand('maand=2026-09')).body;
  assert.deepEqual(zalen, [
    // 5 dinsdagen × 4 uur, plus elders niets binnen de uren; drie keer twintig minuten erbuiten is een uur.
    { id: 'y', naam: 'Kessel-Lo', zaaluren: 20, gehuurd: 20, gebruikt: 1.5, leeg: 18.5, buiten: 1 },
    // 4 maandagen × 2 uur, en 4 open dinsdagen × 2 uur × 2 terreinen.
    { id: 'z', naam: 'Ter Bank', zaaluren: 16, gehuurd: 24, gebruikt: 4, leeg: 20, buiten: 1 },
  ]);
  const { tekst } = await z.maand('maand=2026-09&bestand=1');
  const regels = tekst.replace('\uFEFF', '').trim().split('\r\n');
  assert.equal(regels[0], 'Zaal;Datum;Zaal open (uren);Gehuurd (uren per terrein);Gebruikt;Leeg;Buiten de zaaluren;Gesloten');
  assert.ok(regels.includes('Kessel-Lo;2026-09-08;4;4;1,5;2,5;0;'), tekst);
  assert.ok(regels.includes('Ter Bank;2026-09-22;0;0;0;0;0;werken'));
  assert.ok(regels.includes('Ter Bank;Totaal;16;24;4;20;1;'));
  assert.ok(!regels.some((x) => x.startsWith('Ter Bank;2026-09-23')), 'een dag zonder iets staat er niet');
});

test('een maand: enkel binnen het seizoen, en enkel een maand', async () => {
  const z = zetKlaar();
  assert.deepEqual((await z.maand('maand=2027-07')).body.zalen, []);
  for (const m of ['2026-13', 'x', '2026-9']) assert.equal((await z.maand(`maand=${m}`)).status, 400);
  assert.equal(ROUTES.find((r) => r.pad === '/api/admin/zalen/maand').recht, 'zalen.beheren');
  assert.match(maandHtml({ zalen: [] }), /geen zaaluren/);
  const html = maandHtml({ zalen: [{ naam: '<b>', zaaluren: 1, gehuurd: 2, gebruikt: 0.5, leeg: 1.5, buiten: 0 }] });
  assert.match(html, /&lt;b&gt;.*1 uur open.*<td>0,5<\/td>/);
  assert.doesNotMatch(html, /Erbuiten/);
});
