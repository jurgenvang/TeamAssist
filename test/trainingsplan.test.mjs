// Trainingen plannen (S96, 0.101.0): het ontwerp, toepassen, en volgend seizoen.

import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { ROUTES, maakWorker } from '../src/index.js';
import { planTonen, planToepassen, planWijzigen } from '../src/routes/admin/trainingsplan.js';
import { kuisRedenenOp } from '../src/lib/opkuis.js';
import { seizoenStarten, seizoenTonen } from '../src/routes/admin/seizoen.js';
import { seizoenHtml } from '../public/js/schermen/seizoen.js';
import { beginVolgend, eersteUur, geplaatst } from '../src/lib/trainingsplan.js';

// Maandag 7 september 2026: de klok staat stil, want een seizoen hangt aan vaste dagen.
mock.timers.enable({ apis: ['Date'], now: new Date('2026-09-07T10:00:00Z') });

const NU = { code: '2026-27', naam: '2026-2027' };
const STRAKS = '2027-28';

// Ter Bank: dinsdag 18-21 u met twee terreinen, donderdag 18-20 u met één. Kessel-Lo: woensdag 18-19 u.
// U12 A traint al op dinsdag, en antwoordde voor 15 september.
function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas', 'An', 'Baas'), ('kim', 'Kim', 'Kind');
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('A', '2026-27', 'A', 'U12 A', 1), ('B', '2026-27', 'B', 'U14 A', 1), ('C', '2026-27', 'C', 'U16 A', 1), ('N', '2026-27', 'N', 'Niet gevolgd', 0);
    INSERT INTO zalen (id, naam) VALUES ('z', 'Ter Bank'), ('y', 'Kessel-Lo');
    INSERT INTO zaal_blokken (id, zaal_id, seizoen, weekdag, begin, einde, terreinen) VALUES
      (1, 'z', '2026-27', 2, '18:00', '21:00', 2), (2, 'z', '2026-27', 4, '18:00', '20:00', 1), (3, 'y', '2026-27', 3, '18:00', '19:00', 1);
    INSERT INTO trainingsreeksen (id, team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot) VALUES (10, 'A', '2026-27', 2, '18:00', '19:30', 'z', '2026-09-01', '2027-06-30');
    INSERT INTO trainingen (id, team_guid, seizoen, reeks_id, datum, begin, einde, zaal_id) VALUES
      (100, 'A', '2026-27', 10, '2026-09-01', '18:00', '19:30', 'z'), (101, 'A', '2026-27', 10, '2026-09-08', '18:00', '19:30', 'z'),
      (102, 'A', '2026-27', 10, '2026-09-15', '18:00', '19:30', 'z'), (103, 'A', '2026-27', 10, '2026-09-22', '18:00', '19:30', 'z');
    INSERT INTO aanwezigheden (persoon_id, soort, activiteit_id, team_guid, seizoen, hoedanigheid, opgave_status) VALUES ('kim', 'training', 102, 'A', '2026-27', 'SPELER', 'aanwezig');
    INSERT INTO periodes (seizoen, soort, naam, van, tot, doelgroep) VALUES ('2026-27', 'vakantie', 'Herfst', '2026-11-02', '2026-11-08', 'iedereen');
    INSERT INTO zaal_sluitingen (zaal_id, van, tot, reden) VALUES ('z', '2026-10-01', '2026-10-01', 'verkiezingen');
  `);
  const alle = (sql, ...w) => db._sqlite.prepare(sql).all(...w).map((x) => ({ ...x }));
  const vraag = async (fn, body, pad = '/x') => {
    const res = await fn({ db, persoon: { id: 'baas' }, seizoen: NU, rechten: { mag: () => true }, request: new Request(`https://localhost${pad}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}) });
    return { status: res.status, body: await res.json() };
  };
  const toon = async (welk = 'nu') => (await vraag(planTonen, null, `/x?welk=${welk}`)).body;
  const doe = (wat, body = {}, seizoen = 'nu') => vraag(planWijzigen, { doe: wat, seizoen, ...body });
  const pasToe = async (body = {}) => vraag(planToepassen, { versie: (await toon()).versie, ...body });
  /** Wie waar staat, in één regel per training. */
  const raster = (b) => b.trainingen.map((t) => `${t.naam} ${t.zaal_id}${t.weekdag} ${t.begin}-${t.einde}${t.soort === 'vast' ? '' : ` ${t.soort}`}`);
  const nog = (b) => Object.fromEntries(b.ploegen.map((p) => [p.naam, p.aantal - p.geplaatst]));
  return { db, alle, vraag, toon, doe, pasToe, raster, nog };
}

// Door de echte Worker, met het adres dat het scherm zelf maakt: de andere tests roepen de route
// rechtstreeks op, en zagen niet dat `?seizoen=nu` als een seizoenscode gelezen werd (0.101.1).
test('het adres dat het scherm vraagt, komt door de Worker, voor nu en voor volgend seizoen', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`UPDATE personen SET email = 'baas@x.be' WHERE id = 'baas'; INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN')`);
  const scherm = readFileSync(new URL('../public/js/schermen/trainingsplan.js', import.meta.url), 'utf8');
  const pad = /const PAD = '([^']+)'/.exec(scherm)[1];
  const [, naam] = /\$\{PAD\}\?(\w+)=\$\{welk\}/.exec(scherm);
  const haal = (welk) => maakWorker().fetch(new Request(`https://localhost${pad}?${naam}=${welk}`, { headers: { cookie: koekje(k.db, 'baas@x.be') } }), { DB: k.db }, { waitUntil() {} });
  for (const [welk, seizoen] of [['nu', '2026-2027'], ['volgend', '2027-2028']]) {
    const res = await haal(welk);
    assert.equal(res.status, 200, welk);
    const b = await res.json();
    assert.deepEqual([b.welk, b.seizoen.naam], [welk, seizoen]);
  }
});

test('bij het openen staan de blokken en de trainingen van nu er al, en elke ploeg heeft er twee nodig', async () => {
  const k = zetKlaar();
  const b = await k.toon();
  assert.deepEqual(b.seizoen, NU);
  assert.deepEqual(b.seizoenen, [{ welk: 'nu', naam: '2026-2027' }, { welk: 'volgend', naam: '2027-2028' }]);
  assert.deepEqual(k.raster(b), ['U12 A z2 18:00-19:30']);
  assert.deepEqual(k.nog(b), { 'U12 A': 1, 'U14 A': 2, 'U16 A': 2 }, 'een ploeg die de club niet volgt, staat er niet bij');
  assert.deepEqual(b.blokken.map((x) => [x.id, x.terreinen, x.trainingen, x.te_vol]), [[1, 2, ['r10'], false], [3, 1, [], false], [2, 1, [], false]]);
  assert.deepEqual(b.blokken[0].vrij, [{ begin: '18:00', einde: '19:30', vrij: 1, terreinen: 2 }, { begin: '19:30', einde: '21:00', vrij: 2, terreinen: 2 }]);
  assert.equal(b.wijzigingen, 0);
  assert.equal(k.alle('SELECT * FROM trainingsplannen').length, 0, 'kijken bewaart niets');
});

test('een ploeg op een blok: het eerste vrije uur, even lang als ze wil, en anders het gat dat er is', async () => {
  const k = zetKlaar();
  const zet = (ploeg, blok) => k.doe('zet', { ploeg, blok_id: blok });
  // Donderdag 18-20 u, één terrein: de eerste 90 minuten, daarna blijft er een half uur.
  assert.deepEqual(k.raster((await zet('B', 2)).body).at(-1), 'U14 A z4 18:00-19:30 nieuw');
  const juist = (await zet('C', 2)).body;
  assert.deepEqual(k.raster(juist).at(-1), 'U16 A z4 19:30-20:00 nieuw');
  assert.equal(juist.blokken.find((b) => b.id === 2).te_vol, false, 'volzet is niet te vol');
  // Een blok van een uur: de training wordt een uur.
  assert.ok(k.raster((await zet('B', 3)).body).includes('U14 A y3 18:00-19:00 nieuw'));
  // Alles bezet: het mag, maar het blok staat te vol.
  const vol = (await zet('A', 2)).body;
  assert.ok(k.raster(vol).includes('U12 A z4 18:00-19:30 nieuw'));
  assert.equal(vol.blokken.find((b) => b.id === 2).te_vol, true);
  assert.equal(vol.blokken.find((b) => b.id === 1).te_vol, false);
  // Niets hiervan is al echt.
  assert.equal(k.alle('SELECT * FROM trainingsreeksen').length, 1);
  assert.equal((await zet('B', 99)).status, 404);
  assert.equal((await zet('N', 2)).status, 404);
});

test('een ploeg traint nooit twee keer tegelijk, ook niet in een andere zaal', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`INSERT INTO zaal_blokken (id, zaal_id, seizoen, weekdag, begin, einde) VALUES (4, 'y', '2026-27', 2, '18:00', '19:30'), (5, 'y', '2026-27', 2, '19:30', '21:00')`);
  const mis = await k.doe('zet', { ploeg: 'A', blok_id: 4 });
  assert.deepEqual([mis.status, mis.body.fout], [409, 'U12 A traint dan al, van 18:00 tot 19:30']);
  assert.equal((await k.doe('zet', { ploeg: 'A', blok_id: 5 })).status, 200, 'na elkaar kan wel');
  assert.equal((await k.doe('zet', { training: 'r10', blok_id: 1, begin: '19:00', einde: '20:30' })).status, 409, 'ook niet met een uur dat je zelf kiest');
  // In hetzelfde blok komt ze na haar eigen training, ook al is er nog een terrein vrij.
  const k2 = zetKlaar();
  assert.ok(k2.raster((await k2.doe('zet', { ploeg: 'A', blok_id: 1 })).body).includes('U12 A z2 19:30-21:00 nieuw'));
});

test('verplaatsen, een ander uur, terugleggen: wat weer op zijn plaats staat, is geen wijziging', async () => {
  const k = zetKlaar();
  let b = (await k.doe('zet', { training: 'r10', blok_id: 2 })).body;
  assert.deepEqual(k.raster(b), ['U12 A z4 18:00-19:30 verplaatst']);
  assert.deepEqual(b.trainingen[0].was, { zaal_id: 'z', weekdag: 2, begin: '18:00', einde: '19:30' });
  assert.equal(b.wijzigingen, 1);
  const id = b.trainingen[0].id;
  b = (await k.doe('zet', { training: id, blok_id: 2, begin: '18:30', einde: '19:15' })).body;
  assert.deepEqual(k.raster(b), ['U12 A z4 18:30-19:15 verplaatst']);
  assert.equal((await k.doe('zet', { training: id, blok_id: 2, begin: '17:00', einde: '19:00' })).body.fout, 'kies een uur binnen het blok (18:00 tot 20:00)');
  assert.equal((await k.doe('zet', { training: id, blok_id: 2, begin: '19:00', einde: '19:00' })).status, 400);
  // Op haar eigen blok losgelaten: het gekozen uur blijft.
  assert.deepEqual(k.raster((await k.doe('zet', { training: id, blok_id: 2 })).body), ['U12 A z4 18:30-19:15 verplaatst']);
  b = (await k.doe('zet', { training: id, blok_id: 1, begin: '18:00', einde: '19:30' })).body;
  assert.deepEqual([k.raster(b), b.wijzigingen], [['U12 A z2 18:00-19:30'], 0]);
  // Van het raster, en dan opnieuw erop: het is weer dezelfde vaste training, geen nieuwe.
  b = (await k.doe('weg', { training: 'r10' })).body;
  assert.deepEqual([k.raster(b), k.nog(b)['U12 A'], b.wijzigingen], [[], 2, 1]);
  b = (await k.doe('zet', { ploeg: 'A', blok_id: 2 })).body;
  assert.deepEqual([k.raster(b), b.wijzigingen], [['U12 A z4 18:00-19:30 verplaatst'], 1]);
  b = (await k.doe('herbegin')).body;
  assert.deepEqual([k.raster(b), b.wijzigingen], [['U12 A z2 18:00-19:30'], 0]);
  b = (await k.doe('leeg')).body;
  assert.deepEqual([k.raster(b), b.wijzigingen], [[], 1]);
  assert.equal((await k.doe('van alles')).status, 400);
});

test('hoeveel keer en hoelang: per ploeg of voor allemaal, en het bepaalt wat nog moet', async () => {
  const k = zetKlaar();
  let b = (await k.doe('nodig', { ploeg: 'A', aantal: 3 })).body;
  assert.equal(k.nog(b)['U12 A'], 2);
  b = (await k.doe('nodig', { ploeg: '*', minuten: 60 })).body;
  assert.deepEqual(b.ploegen.map((p) => [p.aantal, p.minuten]), [[3, 60], [2, 60], [2, 60]]);
  assert.deepEqual(k.alle('SELECT trainingen_per_week AS n, training_minuten AS m FROM teams ORDER BY guid').map((r) => [r.n, r.m]), [[3, 60], [2, 60], [2, 60], [2, 90]], 'enkel wie gevolgd wordt');
  assert.ok(k.raster((await k.doe('zet', { ploeg: 'B', blok_id: 2 })).body).includes('U14 A z4 18:00-19:00 nieuw'));
  for (const fout of [{ aantal: 8 }, { aantal: '2' }, { minuten: 20 }, {}]) assert.equal((await k.doe('nodig', { ploeg: 'A', ...fout })).status, 400, JSON.stringify(fout));
  assert.equal((await k.doe('nodig', { ploeg: 'X', aantal: 1 })).status, 404);
});

test('de ploegen staan op leeftijd: U8 voor U10', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`UPDATE teams SET naam_kort = 'U8 A' WHERE guid = 'C'`);
  assert.deepEqual((await k.toon()).ploegen.map((p) => p.naam), ['U8 A', 'U12 A', 'U14 A']);
});

test('een training op een andere plaats dan een zaal telt mee, en een van januari samen met die van september niet dubbel', () => {
  const van = (a, b) => ({ ploeg: 'A', van: a, tot: b });
  assert.equal(geplaatst('A', [van('2026-09-01', '2026-12-31'), van('2027-01-01', '2027-06-30')]), 1);
  assert.equal(geplaatst('A', [van('2026-09-01', '2027-06-30')], [{ team_guid: 'A', van: '2026-09-01', tot: '2027-06-30' }, { team_guid: 'B', van: '2026-09-01', tot: '2027-06-30' }]), 2);
});

test('het eerste vrije uur kijkt naar alle terreinen van de zaal op die dag', () => {
  const blok = { id: 1, zaal_id: 'z', weekdag: 1, begin: '17:00', einde: '20:00', terreinen: 1 };
  const t = (ploeg, begin, einde) => ({ ploeg, zaal_id: 'z', weekdag: 1, begin, einde });
  const uur = (anderen, duur = 60) => { const u = eersteUur(blok, [blok], anderen, duur, 'A'); return u && `${u.begin}-${u.einde}`; };
  assert.equal(uur([]), '17:00-18:00');
  assert.equal(uur([t('B', '17:00', '18:00'), t('C', '19:00', '20:00')]), '18:00-19:00');
  assert.equal(uur([t('B', '17:00', '18:00'), t('C', '19:00', '20:00')], 90), '18:00-19:00', 'liever een kort gat dan bovenop een ander');
  assert.equal(uur([t('B', '17:00', '20:00')], 90), '17:00-18:30');
  assert.equal(uur([t('A', '17:00', '20:00')]), null, 'de ploeg staat er zelf al het hele blok');
});

test('toepassen: eerst wat er gebeurt, dan alles samen, en enkel wat verandert', async () => {
  const k = zetKlaar();
  await k.doe('zet', { training: 'r10', blok_id: 2 });
  await k.doe('zet', { ploeg: 'B', blok_id: 1 });
  const proef = (await k.pasToe()).body;
  assert.equal(proef.droogloop, true);
  assert.deepEqual(proef.regels.map((r) => [r.ploeg, r.wat, r.was, r.naar]), [
    ['U12 A', 'verplaatst', 'dinsdag 18:00-19:30, Ter Bank', 'donderdag 18:00-19:30, Ter Bank'], ['U14 A', 'nieuw', null, 'dinsdag 18:00-19:30, Ter Bank'],
  ]);
  assert.deepEqual([proef.van, proef.vervallen, proef.afgelast, proef.gesloten], ['2026-09-07', 2, 1, 1]);
  assert.deepEqual(proef.te_weinig, [{ ploeg: 'U12 A', nog: 1 }, { ploeg: 'U14 A', nog: 1 }, { ploeg: 'U16 A', nog: 2 }]);
  assert.equal(k.alle('SELECT * FROM trainingsreeksen').length, 1, 'een droogloop schrijft niets');

  const uit = await k.pasToe({ uitvoeren: true });
  assert.equal(uit.status, 200, JSON.stringify(uit.body));
  assert.deepEqual(k.alle('SELECT team_guid AS t, weekdag AS d, begin, zaal_id AS z, van, tot, actief FROM trainingsreeksen ORDER BY team_guid, id'), [
    { t: 'A', d: 2, begin: '18:00', z: 'z', van: '2026-09-01', tot: '2026-09-06', actief: 1 },
    { t: 'A', d: 4, begin: '18:00', z: 'z', van: '2026-09-07', tot: '2027-06-30', actief: 1 },
    { t: 'B', d: 2, begin: '18:00', z: 'z', van: '2026-09-07', tot: '2027-06-30', actief: 1 },
  ]);
  const dagen = (g, tot) => k.alle('SELECT t.datum, t.begin, t.status, t.reeks_id = (SELECT max(id) FROM trainingsreeksen r WHERE r.team_guid = t.team_guid) AS nieuw FROM trainingen t WHERE team_guid = ? AND datum <= ? ORDER BY datum', g, tot).map((r) => `${r.datum.slice(5)} ${r.begin} ${r.status}${r.nieuw ? '' : ' oud'}`);
  assert.deepEqual(dagen('A', '2026-10-01'), ['09-01 18:00 gepland oud', '09-10 18:00 gepland', '09-15 18:00 afgelast oud', '09-17 18:00 gepland', '09-24 18:00 gepland', '10-01 18:00 zaal_niet_beschikbaar'],
    'wie al antwoordde ziet ze afgelast, de rest verdwijnt, en wat geweest is blijft');
  assert.deepEqual(dagen('B', '2026-09-15'), ['09-08 18:00 gepland', '09-15 18:00 gepland']);
  assert.equal(k.alle(`SELECT * FROM trainingen WHERE datum = '2026-11-03' OR datum = '2026-11-05'`).length, 0, 'herfstvakantie');
  assert.equal(k.alle('SELECT opmerking FROM trainingen WHERE id = 102')[0].opmerking, 'U12 A traint vanaf maandag 7 september op een ander uur.');
  assert.equal(k.alle('SELECT * FROM trainingsplannen').length, 0);
  assert.equal(k.alle('SELECT * FROM berichten').length, 0, 'er vertrekt geen bericht');
  const na = await k.toon();
  assert.deepEqual([k.raster(na), na.wijzigingen], [['U12 A z4 18:00-19:30', 'U14 A z2 18:00-19:30'].sort((a, b) => (a.includes('z2') ? -1 : 1)), 0]);
  assert.match(k.alle(`SELECT details FROM logboek WHERE wat LIKE 'planning van de trainingen%'`)[0].details, /U12 A: dinsdag 18:00-19:30, Ter Bank → donderdag/);
});

test('een ander uur op dezelfde dag: de trainingen en de antwoorden verhuizen mee', async () => {
  const k = zetKlaar();
  await k.doe('zet', { training: 'r10', blok_id: 1, begin: '19:00', einde: '20:30' });
  const uit = (await k.pasToe({ uitvoeren: true, van: '2026-09-14' })).body;
  assert.deepEqual([uit.vervallen, uit.afgelast], [0, 0]);
  assert.deepEqual(k.alle('SELECT id, begin, einde, status FROM trainingen WHERE id IN (101, 102, 103)'), [
    { id: 101, begin: '18:00', einde: '19:30', status: 'gepland' }, { id: 102, begin: '19:00', einde: '20:30', status: 'gepland' }, { id: 103, begin: '19:00', einde: '20:30', status: 'gepland' },
  ]);
  assert.equal(k.alle('SELECT opgave_status AS s FROM aanwezigheden WHERE activiteit_id = 102')[0].s, 'aanwezig');
  assert.equal(k.alle('SELECT count(*) AS n, count(DISTINCT datum) AS d FROM trainingen').map((r) => r.n === r.d)[0], true, 'geen dag dubbel');
});

test('stoppen, de begindag van een ploeg, en een dag die niet kan', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`UPDATE teams SET trainingen_vanaf = '2026-09-20' WHERE guid = 'B'`);
  await k.doe('weg', { training: 'r10' });
  await k.doe('zet', { ploeg: 'B', blok_id: 1 });
  assert.equal((await k.pasToe({ van: '2026-09-01' })).status, 400, 'niet in het verleden');
  assert.equal((await k.pasToe({ van: '2027-07-01' })).status, 400);
  const uit = (await k.pasToe({ uitvoeren: true, van: '2026-09-10' })).body;
  assert.deepEqual(uit.regels.map((r) => [r.ploeg, r.wat, r.van]), [['U12 A', 'stopt', '2026-09-10'], ['U14 A', 'nieuw', '2026-09-20']]);
  assert.deepEqual(k.alle('SELECT id, status FROM trainingen WHERE team_guid = ? ORDER BY id', 'A').map((r) => `${r.id} ${r.status}`), ['100 gepland', '101 gepland', '102 afgelast']);
  assert.equal(k.alle(`SELECT min(datum) AS d FROM trainingen WHERE team_guid = 'B'`)[0].d, '2026-09-22');
});

test('niets gewijzigd, of een ander wijzigde intussen iets: niet toepassen', async () => {
  const k = zetKlaar();
  assert.equal((await k.pasToe()).body.fout, 'er is niets gewijzigd');
  await k.doe('zet', { ploeg: 'B', blok_id: 1 });
  const { versie } = await k.toon();
  await k.doe('zet', { ploeg: 'C', blok_id: 2 });
  const uit = await k.vraag(planToepassen, { versie, uitvoeren: true });
  assert.deepEqual([uit.status, k.alle('SELECT * FROM trainingsreeksen').length], [409, 1]);
});

test('twee keer tegelijk toepassen: enkel de eerste telt', async () => {
  const k = zetKlaar();
  await k.doe('zet', { ploeg: 'B', blok_id: 1 });
  const { versie } = await k.toon();
  const uit = await Promise.all([1, 2].map(() => k.vraag(planToepassen, { versie, uitvoeren: true })));
  assert.deepEqual([uit.map((r) => r.status).sort(), k.alle(`SELECT * FROM trainingsreeksen WHERE team_guid = 'B'`).length], [[200, 409], 1]);
});

test('twee beheerders tegelijk: geen van beide verliest zijn werk', async () => {
  const k = zetKlaar();
  const uit = await Promise.all(['A', 'B', 'C'].map((ploeg) => k.doe('zet', { ploeg, blok_id: 1 })));
  assert.deepEqual(uit.map((r) => r.status), [200, 200, 200]);
  assert.equal((await k.toon()).trainingen.length, 4);
});

test('verhuisde een vaste training intussen elders, dan komt ze er geen tweede keer bij', async () => {
  const k = zetKlaar();
  await k.doe('zet', { training: 'r10', blok_id: 2 });
  k.db._sqlite.exec(`UPDATE trainingsreeksen SET actief = 0 WHERE id = 10;
    INSERT INTO trainingsreeksen (id, team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot) VALUES (11, 'A', '2026-27', 3, '18:00', '19:00', 'y', '2026-09-07', '2027-06-30')`);
  assert.deepEqual(k.raster(await k.toon()), ['U12 A y3 18:00-19:00']);
});

test('een ploeg die de club niet meer volgt, blijft zichtbaar en wordt niet toegepast', async () => {
  const k = zetKlaar();
  await k.doe('zet', { ploeg: 'B', blok_id: 1 });
  await k.doe('zet', { ploeg: 'C', blok_id: 2 });
  k.db._sqlite.exec(`UPDATE teams SET gevolgd = 0 WHERE guid = 'C'`);
  assert.equal((await k.toon()).trainingen.find((t) => t.ploeg === 'C').onbekend, true);
  const uit = (await k.pasToe({ uitvoeren: true })).body;
  assert.deepEqual([uit.regels.map((r) => r.ploeg), uit.over.length], [['U14 A'], 1]);
  assert.equal((await k.toon()).wijzigingen, 1, 'ze staat er nog, voor als ze terugkomt');
});

test('volgend seizoen: vertrekt van de blokken en trainingen van nu, en raakt niets van dit seizoen', async () => {
  const k = zetKlaar();
  let b = await k.toon('volgend');
  assert.deepEqual([b.seizoen.code, b.welk, k.raster(b), b.blokken.length], [STRAKS, 'volgend', ['U12 A z2 18:00-19:30 nieuw'], 3]);
  b = (await k.doe('zet', { ploeg: 'B', blok_id: 1 }, 'volgend')).body;
  assert.deepEqual(k.raster(b), ['U12 A z2 18:00-19:30 nieuw', 'U14 A z2 18:00-19:30 nieuw']);
  b = (await k.doe('nodig', { ploeg: 'A', aantal: 3 }, 'volgend')).body;
  assert.equal(b.ploegen.find((p) => p.naam === 'U12 A').aantal, 3);
  // Zaaluren van volgend seizoen: wijzigen, erbij en weg.
  b = (await k.doe('blok', { blok: { id: 2, weekdag: 5, begin: '17:00', einde: '19:00' } }, 'volgend')).body;
  b = (await k.doe('blok', { blok: { zaal_id: 'y', weekdag: 1, begin: '18:00', einde: '20:00', terreinen: 2 } }, 'volgend')).body;
  b = (await k.doe('blok', { blok: { id: 3, weg: true } }, 'volgend')).body;
  assert.deepEqual(b.blokken.map((x) => `${x.id} ${x.zaal_id}${x.weekdag} ${x.begin} ${x.terreinen}`).sort(), ['1 z2 18:00 2', '2 z5 17:00 1', '4 y1 18:00 2']);
  for (const fout of [{ zaal_id: 'y', weekdag: 8, begin: '18:00', einde: '20:00' }, { zaal_id: 'y', weekdag: 1, begin: '20:00', einde: '18:00' }, { zaal_id: 'y', weekdag: 1, begin: '18:00', einde: '20:00', terreinen: 9 }]) {
    assert.equal((await k.doe('blok', { blok: fout }, 'volgend')).status, 400);
  }
  assert.equal((await k.doe('blok', { blok: { id: 1, weg: true } })).status, 400, 'die van dit seizoen staan bij Zaalbeheer');
  const nu = await k.toon();
  assert.deepEqual([k.raster(nu), nu.blokken.length, k.nog(nu)['U12 A'], k.alle('SELECT * FROM trainingsreeksen').length], [['U12 A z2 18:00-19:30'], 3, 1, 1]);
  assert.deepEqual(k.raster((await k.doe('leeg', {}, 'volgend')).body), []);
  assert.deepEqual(k.raster((await k.doe('herbegin', {}, 'volgend')).body), ['U12 A z2 18:00-19:30 nieuw'], 'opnieuw zoals dit jaar');
});

test('wie op het einde van het seizoen traint, komt mee; een training die in december stopte niet', () => {
  const r = (id, tot, over = {}) => ({ id, team_guid: 'A', zaal_id: 'z', weekdag: 2, begin: '18:00', einde: '19:00', van: '2026-09-01', tot, ...over });
  const uit = beginVolgend({ blokken: [], reeksen: [r(1, '2026-12-31'), r(2, '2027-06-30'), r(3, '2027-06-30', { weekdag: 4 }), r(4, '2027-05-31', { team_guid: 'B' }), r(5, '2027-05-31', { team_guid: 'B', zaal_id: null })] });
  assert.deepEqual(uit.trainingen.map((t) => t.id), ['n2', 'n3', 'n4']);
});

test('staat de ploegindeling van volgend seizoen er al, dan zijn dat de ploegen', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`INSERT INTO indeling_ploegen (seizoen, naam) VALUES ('2027-28', 'U12 A'), ('2027-28', 'U14 D')`);
  let b = await k.toon('volgend');
  assert.deepEqual(b.ploegen.map((p) => [p.naam, p.sleutel, p.aantal]), [['U12 A', 'A', 2], ['U14 D', 'naam:u14 d', 2]]);
  b = (await k.doe('zet', { ploeg: 'naam:u14 d', blok_id: 2 }, 'volgend')).body;
  assert.ok(k.raster(b).includes('U14 D z4 18:00-19:30 nieuw'));
});

test('het seizoen starten neemt de geplande zaaluren mee; de trainingen blijven klaarstaan en vinden hun ploeg op naam', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`INSERT INTO indeling_ploegen (seizoen, naam) VALUES ('2027-28', 'U12 A'), ('2027-28', 'U14 D')`);
  await k.doe('zet', { ploeg: 'naam:u14 d', blok_id: 2 }, 'volgend');
  await k.doe('blok', { blok: { id: 3, weg: true } }, 'volgend');
  await k.doe('nodig', { ploeg: 'A', aantal: 3, minuten: 75 }, 'volgend');
  mock.timers.setTime(new Date('2027-06-01T10:00:00Z').getTime());
  try {
    // Een training op school hoort niet op het raster, en komt gewoon mee.
    k.db._sqlite.exec(`INSERT INTO trainingsreeksen (id, team_guid, seizoen, weekdag, begin, einde, locatie_tekst, van, tot) VALUES (12, 'B', '2026-27', 1, '16:00', '17:00', 'School', '2026-09-01', '2027-06-30')`);
    const { planning } = (await k.vraag(seizoenTonen)).body;
    assert.deepEqual(planning, { zaaluren: 2, trainingen: 2, elders: 1 });
    const html = seizoenHtml((await k.vraag(seizoenTonen)).body);
    assert.match(html, /Zaaluren \(2\)/);
    assert.match(html, /Je plande al 2 trainingen voor 2027-2028/);
    assert.match(html, /Trainingsuren buiten de zalen \(1\)/);
    const uit = await k.vraag(seizoenStarten, { seizoen: STRAKS, zaaluren: true, trainingsuren: true });
    assert.deepEqual(uit.body.mee, ['ploegen', 'zaaluren uit de planning', 'trainingsuren']);
    assert.deepEqual(k.alle(`SELECT zaal_id, weekdag FROM zaal_blokken WHERE seizoen = '2027-28' ORDER BY weekdag`), [{ zaal_id: 'z', weekdag: 2 }, { zaal_id: 'z', weekdag: 4 }]);
    assert.deepEqual(k.alle(`SELECT locatie_tekst AS l FROM trainingsreeksen WHERE seizoen = '2027-28'`), [{ l: 'School' }], 'die van de planning stonden er anders dubbel');
    assert.deepEqual(k.alle(`SELECT trainingen_per_week AS n, training_minuten AS m FROM teams WHERE seizoen = '2027-28' AND guid = 'A'`), [{ n: 3, m: 75 }]);
    // De bond kent de nieuwe ploeg pas later. Dan heeft ze een nummer, en staat ze op haar plaats.
    k.db._sqlite.exec(`INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('D', '2027-28', 'D', 'U14 D', 1)`);
    const straks = { code: STRAKS, naam: '2027-2028' };
    const roep = async (fn, body) => (await fn({ db: k.db, persoon: { id: 'baas' }, seizoen: straks, rechten: { mag: () => true }, request: new Request('https://localhost/x', body ? { method: 'POST', body: JSON.stringify(body) } : {}) })).json();
    const b = await roep(planTonen);
    assert.deepEqual(b.trainingen.map((t) => [t.naam, t.ploeg, t.onbekend]), [['U12 A', 'A', false], ['U14 D', 'D', false]]);
    const klaar = await roep(planToepassen, { versie: b.versie, uitvoeren: true });
    assert.deepEqual([klaar.van, klaar.regels.length], ['2027-08-01', 2]);
    assert.equal(k.alle(`SELECT count(*) AS n FROM trainingen WHERE seizoen = '2027-28' AND team_guid = 'D'`)[0].n > 40, true);
    // Teruggeschakeld naar het oude seizoen: dan is er van het nieuwe al een echt seizoen.
    assert.equal((await k.vraag(planTonen, null, '/x?welk=volgend')).status, 409);
  } finally {
    mock.timers.setTime(new Date('2026-09-07T10:00:00Z').getTime());
  }
});

test('enkel wie de trainingen plant', () => {
  const routes = ROUTES.filter((r) => r.pad?.startsWith('/api/admin/trainingsplan'));
  assert.deepEqual(routes.map((r) => [r.methode, r.recht]), [['GET', 'trainingen.plannen'], ['POST', 'trainingen.plannen'], ['POST', 'trainingen.plannen']]);
});

test('een planning van een voorbij seizoen gaat mee met de opkuis, die van nu en straks blijven', async () => {
  const k = zetKlaar();
  k.db._sqlite.exec(`INSERT INTO trainingsplannen (seizoen, inhoud) VALUES ('2025-26', '{}'), ('2026-27', '{}'), ('2027-28', '{}')`);
  await kuisRedenenOp(k.db, '2027-03-01');
  assert.deepEqual(k.alle('SELECT seizoen AS s FROM trainingsplannen ORDER BY seizoen').map((r) => r.s), ['2026-27', '2027-28']);
});
