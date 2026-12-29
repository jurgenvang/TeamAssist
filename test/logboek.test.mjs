// Het logboekscherm (0.48.0): wat het toont, afvinken, en de geplande taken.
// Tegen het echte schema en de echte routes; tijdstippen relatief.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { bouwRechten } from '../src/lib/rechten.js';
import { SOORTEN, logboekTonen, logboekAfvinken, logboekAllesAfvinken, takenTonen } from '../src/routes/admin/logboek.js';
import { leesbareMelding, regelHtml, regelsHtml, takenHtml } from '../public/js/schermen/logboek.js';

const ADMINRECHTEN = bouwRechten({ rollen: [{ rol: 'ADMIN', team_guid: null }] });

const U12 = 'BVBL1125G12  1';
const U14 = 'BVBL1125G14  1';

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd) VALUES
      ('${U12}', '2026-27', 'Bears G12 A', 'U12 A', 'G12', 1), ('${U14}', '2026-27', 'Bears G14 A', 'U14 A', 'G14', 1);
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('admin', 'Ad', 'Min');
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES
      ('W1', '${U12}', '2026-27', date('now', '+3 days'), '10:00', 1, 'Tienen'),
      ('W1', '${U14}', '2026-27', date('now', '+3 days'), '10:00', 0, 'Derby');
    INSERT INTO logboek (id, tijdstip, soort, wie, wat, details, afgehandeld) VALUES
      (1, datetime('now', '-200 days'), 'taak', NULL, 'oud probleem', 'nooit bekeken', 0),
      (2, datetime('now', '-100 days'), 'beheer', 'admin', 'lang geleden', NULL, 1),
      (3, datetime('now', '-3 days'), 'beheer', 'admin', 'instelling gewijzigd', '100% korting', 1),
      (4, datetime('now', '-2 days'), 'sync', NULL, 'wedstrijd gewijzigd: W1', 'was vroeger', 0),
      (5, datetime('now', '-1 days'), 'fout', 'weg', 'leden ophalen mislukt', 'status 100', 0);
  `);
  return db;
}
const lees = async (db, vraag = '') => (await logboekTonen({ rechten: ADMINRECHTEN, db, request: new Request(`https://x/api/admin/logboek${vraag}`) })).json();
const post = (body) => new Request('https://x/', { method: 'POST', body: JSON.stringify(body) });
const ids = (uit) => uit.regels.map((r) => r.id);
const open = (db) => db._sqlite.prepare('SELECT id FROM logboek WHERE afgehandeld = 0 ORDER BY id').all().map((r) => r.id);

test('elke route van het logboek is enkel voor wie het systeem beheert', () => {
  const paden = ['/api/admin/logboek', '/api/admin/logboek/afvinken', '/api/admin/logboek/alles-afvinken', '/api/admin/taken'];
  assert.deepEqual(paden.map((pad) => ROUTES.find((r) => r.pad === pad)?.recht), ['logboek.bekijken', 'logboek.bekijken', 'logboek.bekijken', 'techniek.beheren']);
  const yoadm = bouwRechten({ rollen: [{ rol: 'YOADM', team_guid: null }] }).overzicht();
  for (const recht of ['logboek.bekijken', 'techniek.beheren']) assert.ok(!Object.hasOwn(yoadm, recht));
});

test('nieuwste eerst, dertig dagen, met namen in plaats van ids', async () => {
  const uit = await lees(zetKlaar());
  assert.deepEqual(ids(uit), [5, 4, 3]);
  assert.deepEqual(uit.regels.map((r) => r.wie), ['verwijderde persoon', null, 'Ad Min']);
  // Een derby staat twee keer in wedstrijden, maar geeft één regel.
  assert.equal(uit.regels[1].wedstrijd.ploeg, 'U12 A');
  assert.equal(uit.regels[1].wedstrijd.tegenstander, 'Tienen');
});

test('filters: soort, periode, en enkel open kent geen periode', async () => {
  const db = zetKlaar();
  assert.deepEqual(ids(await lees(db, '?soort=beheer')), [3]);
  assert.deepEqual(ids(await lees(db, '?dagen=150')), [5, 4, 3, 2]);
  assert.deepEqual(ids(await lees(db, '?open=1&dagen=7')), [5, 4, 1], 'een vergeten probleem blijft in beeld');
  assert.equal((await logboekTonen({ rechten: ADMINRECHTEN, db, request: new Request('https://x/?soort=quatsch') })).status, 400);
  const { tellers } = await lees(db, '?soort=beheer');
  assert.deepEqual(tellers.taak, { aantal: 0, open: 1 });
  assert.deepEqual(tellers.beheer, { aantal: 1, open: 0 });
});

test('zoeken: op tekst, persoon en ploeg, en % is gewoon een teken', async () => {
  const db = zetKlaar();
  assert.deepEqual(ids(await lees(db, '?zoek=ad%20min')), [3]);
  assert.deepEqual(ids(await lees(db, '?zoek=tienen')), [4]);
  assert.deepEqual(ids(await lees(db, '?zoek=100%25')), [3], 'niet ook "status 100"');
});

test('meer dan tweehonderd regels: ingekort, en dat staat erbij', async () => {
  const db = zetKlaar();
  for (let i = 0; i < 201; i += 1) db._sqlite.exec(`INSERT INTO logboek (soort, wat) VALUES ('beheer', 'x${i}')`);
  const uit = await lees(db);
  assert.equal(uit.regels.length, 200);
  assert.equal(uit.meer, true);
  assert.equal((await lees(zetKlaar())).meer, false);
});

test('afvinken: één regel, terugdraaien, en een onbekende regel', async () => {
  const db = zetKlaar();
  await logboekAfvinken({ rechten: ADMINRECHTEN, db, request: post({ id: 4 }) });
  assert.deepEqual(open(db), [1, 5]);
  await logboekAfvinken({ rechten: ADMINRECHTEN, db, request: post({ id: 4, open: true }) });
  assert.deepEqual(open(db), [1, 4, 5]);
  assert.equal((await logboekAfvinken({ rechten: ADMINRECHTEN, db, request: post({ id: 999 }) })).status, 404);
  assert.equal((await logboekAfvinken({ rechten: ADMINRECHTEN, db, request: post({ id: '4' }) })).status, 400);
});

test('alles afvinken: enkel wat op het scherm stond, en het wordt zelf gelogd', async () => {
  const db = zetKlaar();
  const persoon = { id: 'admin' };
  assert.equal((await logboekAllesAfvinken({ rechten: ADMINRECHTEN, db, persoon, request: post({}) })).status, 400);
  assert.deepEqual(open(db), [1, 4, 5]);
  await logboekAllesAfvinken({ rechten: ADMINRECHTEN, db, persoon, request: post({ tot: 5, soort: 'sync' }) });
  assert.deepEqual(open(db), [1, 5]);
  await logboekAllesAfvinken({ rechten: ADMINRECHTEN, db, persoon, request: post({ tot: 4 }) });
  assert.deepEqual(open(db), [5], 'regel 5 kwam er na het laden bij');
  const laatste = db._sqlite.prepare('SELECT wie, wat, details FROM logboek ORDER BY id DESC LIMIT 1').get();
  assert.deepEqual({ ...laatste }, { wie: 'admin', wat: 'logboek: alles afgevinkt', details: '1 regel' });
});

function run(db, taak, uren, status, melding = '') {
  db._sqlite.prepare(`INSERT INTO taak_runs (taak, geeindigd, status, melding) VALUES (?, datetime('now', ?), ?, ?)`)
    .run(taak, `-${uren} hours`, status, melding);
}
const taken = async (db) => (await takenTonen({ rechten: ADMINRECHTEN, db })).json();

test('geplande taken: mislukt eerst, dan het uurwerk, met de laatste 24 runs', async () => {
  const db = maakDb();
  assert.deepEqual(await taken(db), { stil: false, taken: [] }, 'een verse installatie is geen storing');
  for (let u = 30; u >= 0; u -= 1) run(db, 'hartslag', u, 'ok', 'tik');
  run(db, 'supabase-ping', 40, 'fout', 'uit een vorige versie');
  run(db, 'leden-sync', 9, 'ok');
  run(db, 'teams-sync', 60, 'fout', 'eerste reeks');
  run(db, 'teams-sync', 50, 'ok');
  run(db, 'teams-sync', 40, 'fout', 'weer mis');
  run(db, 'teams-sync', 20, 'fout', 'nog altijd');
  const uit = await taken(db);
  assert.deepEqual(uit.taken.map((t) => t.taak), ['teams-sync', 'hartslag', 'leden-sync']);
  const [teams, uurwerk] = uit.taken;
  assert.equal(teams.mislukt.aantal, 2);
  assert.equal(teams.mislukt.sinds, teams.runs[1].tijdstip, 'sinds de eerste mislukking van deze reeks');
  assert.equal(uurwerk.runs.length, 24);
  assert.equal(uurwerk.runs[0].melding, 'tik');
  assert.equal(uurwerk.mislukt, null);
  assert.equal(uit.stil, false);
});

test('blijft het uurwerk uit, dan staat de cron stil', async () => {
  const db = maakDb();
  run(db, 'hartslag', 5, 'ok');
  const uit = await taken(db);
  assert.equal(uit.stil, true);
  assert.match(takenHtml(uit), /lopen niet meer/);
  assert.match(takenHtml(uit), /<details class="log-taken" open>/);
});

test('een dagelijkse taak die geen spoor meer nalaat, valt op, ook als haar laatste run lukte', async () => {
  const db = maakDb();
  run(db, 'hartslag', 0, 'ok');
  run(db, 'officials-sync', 300, 'ok');
  run(db, 'wedstrijden-sync', 7, 'ok');
  run(db, 'herinnering-avond', 300, 'ok'); // heeft een schakelaar
  run(db, 'vakanties-sync', 300, 'ok'); // enkel op maandag
  const uit = await taken(db);
  assert.deepEqual(uit.taken.filter((t) => t.stil).map((t) => t.taak), ['officials-sync']);
  assert.equal(uit.taken[0].taak, 'officials-sync', 'bovenaan');
  const html = takenHtml(uit);
  assert.match(html, /1 mislukt of stilgevallen/);
  assert.match(html, /data-status="stil">loopt niet meer<.*?laatst gelopen op/s);
});

test('een sync-antwoord wordt leesbaar, ook als het ingekort is', () => {
  assert.equal(leesbareMelding('tik'), 'tik');
  assert.equal(leesbareMelding('{"seizoen":"2026-27","nieuw_lid":2,"weg":0,"ploegen":[{"naam":"U12","n":7},{"na'), 'nieuw lid: 2');
  assert.equal(leesbareMelding('{"toegevoegd":3}'), 'toegevoegd: 3');
  assert.equal(leesbareMelding(null), '');
});

test('een regel ontsmet haar tekst, toont de ploegen en enkel bij open een knop', () => {
  const r = {
    id: 9, tijdstip: '2026-01-10 23:30:00', soort: 'fout', wat: 'wedstrijd gewijzigd: W1', details: '<img src=x>', open: true, wie: '<b>',
    wedstrijd: { datum: '2026-01-12', thuis: false, ploeg: 'U12 A', tegenstander: 'Tienen' },
  };
  const html = regelHtml(r);
  assert.match(html, /wedstrijd gewijzigd: Tienen – U12 A/);
  assert.ok(!html.includes('<img') && !html.includes('<b>'));
  assert.match(html, /data-vinkaf="9"/);
  assert.ok(!regelHtml({ ...r, open: false }).includes('data-vinkaf'));
  // 23:30 UTC is in Brussel al de volgende dag.
  assert.match(regelsHtml([r]), /class="dag-kop">\S+ 11 januari/);
});

test('elke soort die de code logt, heeft een filter', () => {
  const src = new URL('../src/', import.meta.url);
  const gelogd = new Set();
  for (const f of readdirSync(src, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    for (const m of readFileSync(new URL(f, src), 'utf8').matchAll(/logSchrijf\([^;]*?soort: '([a-z]+)'/g)) gelogd.add(m[1]);
  }
  assert.ok(gelogd.size >= 5);
  assert.deepEqual([...gelogd].filter((s) => !SOORTEN.includes(s)), []);
  const scherm = readFileSync(new URL('../public/js/schermen/logboek.js', import.meta.url), 'utf8');
  for (const s of SOORTEN) assert.match(scherm, new RegExp(`\\b${s}: '`), s);
});
