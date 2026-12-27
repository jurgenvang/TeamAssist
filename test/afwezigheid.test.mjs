// Een langere afwezigheid, van datum tot datum (0.72.0).
//
// Het zwaartepunt: de periode vult gewone antwoorden in, ook voor wat er later
// bijkomt of verschuift, en haalt enkel weg wat ze zelf invulde. Wat iemand zelf
// antwoordde, wint altijd.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { maakDb } from './d1.mjs';
import { afwezigheidOpgeven, afwezigheidEinde, afwezigheidSchrappen } from '../src/routes/afwezigheid.js';
import { opgaveZetten, opgavenZetten } from '../src/routes/aanwezigheid-opgave.js';
import { trainingWijzigen } from '../src/routes/admin/trainingwijzigen.js';
import { reeksGenereren } from '../src/routes/admin/trainingsreeksen.js';
import { agenda } from '../src/routes/agenda.js';
import { werkAfwezighedenBij } from '../src/lib/afwezigheid.js';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';
import { kuisRedenenOp, verwijderInactievePersonenOp } from '../src/lib/opkuis.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { blokHtml, periodeHtml, proefHtml, vormHtml } from '../public/js/schermen/afwezig.js';

const S = 'nu';
const dag = (n) => plusDagen(brusselDatum(), n);
const lees = (n) => readFileSync(new URL(`../${n}`, import.meta.url), 'utf8');

// Trainingen van T1 op dag 3, 5, 7 (afgelast) en 20; T3 vraagt niets; wedstrijd op dag 6.
function zetKlaar() {
  const db = maakDb();
  const sql = (q) => db._sqlite.exec(q);
  sql(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', '${S}', 'G14 A'), ('T2', '${S}', 'G12 A');
    INSERT INTO teams (guid, seizoen, naam, opgave_toegelaten_training) VALUES ('T3', '${S}', 'G10 A', 0);
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('mama', 'Mia', 'Mama'), ('papa', 'Pol', 'Papa'), ('jan', 'Jan', 'Kind'), ('eva', 'Eva', 'Kind'), ('vreemd', 'Vic', 'Vreemd'), ('baas', 'Bo', 'Baas');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'jan'), ('mama', 'eva'), ('papa', 'jan');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('jan', 'T1', '${S}'), ('eva', 'T3', '${S}'), ('vreemd', 'T1', '${S}');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES
      (1, 'T1', '${S}', '${dag(3)}', '18:00', '19:00', 'gepland'), (2, 'T1', '${S}', '${dag(5)}', '18:00', '19:00', 'verplaatst'),
      (3, 'T1', '${S}', '${dag(7)}', '18:00', '19:00', 'afgelast'), (4, 'T1', '${S}', '${dag(20)}', '18:00', '19:00', 'gepland'),
      (5, 'T2', '${S}', '${dag(5)}', '18:00', '19:00', 'gepland'), (6, 'T3', '${S}', '${dag(5)}', '18:00', '19:00', 'gepland'), (7, 'T1', '${S}', '${dag(-1)}', '18:00', '19:00', 'gepland');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES (1, 'W1', 'T1', '${S}', '${dag(6)}', '10:00', 1);
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, bij_bond) VALUES (2, 'W2', 'T1', '${S}', '${dag(6)}', '12:00', 1, 0);
  `);
  const doe = async (route, wie, body) => {
    const r = await route({
      db, env: {}, persoon: db._sqlite.prepare(`SELECT * FROM personen WHERE id = ?`).get(wie), rechten: await rechtenVoor(db, wie, S), seizoen: { code: S, naam: S },
      request: new Request('https://x/x', body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, body: await r.json() };
  };
  const alle = (q) => db._sqlite.prepare(q).all().map((r) => ({ ...r }));
  const geef = (wie, over = {}) => doe(afwezigheidOpgeven, wie, { persoon_id: 'jan', van: dag(2), tot: dag(10), reden: 'ziek', uitvoeren: true, ...over });
  const stand = (p = 'jan') => alle(`SELECT soort AS s, activiteit_id AS i, opgave_status AS o FROM aanwezigheden WHERE persoon_id = '${p}' AND opgave_status IS NOT NULL ORDER BY 1, 2`).map((r) => `${r.s[0]}${r.i} ${r.o}`);
  const antwoord = (soort, id, status, wie = 'jan') => doe(opgaveZetten, wie, { soort, activiteit_id: id, persoon_id: 'jan', status, reden: status === 'afwezig' ? 'gekwetst' : undefined });
  return { db, sql, doe, alle, geef, stand, antwoord };
}

test('eerst enkel tonen, dan pas schrijven', async () => {
  const k = zetKlaar();
  const proef = await k.geef('mama', { uitvoeren: undefined });
  assert.deepEqual([proef.status, proef.body], [200, { droogloop: true, trainingen: 2, wedstrijden: 1, stond_aanwezig: 0, al_afwezig: 0, te_laat: 0, ook_nog: { fluiten: 0, taken: 0 } }]);
  assert.equal((await k.geef('mama', { uitvoeren: 'ja' })).body.droogloop, true, 'enkel true telt');
  assert.deepEqual([k.stand(), k.alle('SELECT * FROM afwezigheden')], [[], []]);

  const r = await k.geef('mama');
  assert.equal(r.body.gezet, 3);
  assert.deepEqual(k.stand(), ['t1 afwezig', 't2 afwezig', 'w1 afwezig'], 'niet de afgelaste, de voorbije, die erbuiten, of een wedstrijd die de bond schrapte');
  assert.deepEqual(k.alle(`SELECT hoedanigheid, opgave_reden, opgave_door, team_guid, seizoen, opgave_tijdstip IS NOT NULL AS t, afwezigheid_id FROM aanwezigheden WHERE soort = 'wedstrijd'`),
    [{ hoedanigheid: 'OUVO', opgave_reden: 'ziek', opgave_door: 'mama', team_guid: 'T1', seizoen: S, t: 1, afwezigheid_id: r.body.id }]);
  assert.deepEqual(k.stand('vreemd'), [], 'een ploeggenoot blijft buiten schot');
  const log = k.alle(`SELECT wie, wat, details FROM logboek`);
  assert.deepEqual(log, [{ wie: 'mama', wat: 'langere afwezigheid opgegeven', details: `jan: ${dag(2)} tot ${dag(10)}, 3 keer op afwezig` }]);
});

test('de eerste en de laatste dag horen erbij, en wie het zelf opgeeft is SPELER', async () => {
  const k = zetKlaar();
  await k.geef('jan', { persoon_id: undefined, van: dag(3), tot: dag(5), reden: 'ander', toelichting: 'op reis' });
  assert.deepEqual(k.stand(), ['t1 afwezig', 't2 afwezig']);
  assert.deepEqual(k.alle(`SELECT DISTINCT hoedanigheid AS h, opgave_toelichting AS t FROM aanwezigheden`), [{ h: 'SPELER', t: 'op reis' }]);
});

test('wat op aanwezig stond, wordt getoond en verandert; wat al afwezig was, houdt zijn reden', async () => {
  const k = zetKlaar();
  await k.antwoord('training', 1, 'aanwezig');
  await k.antwoord('wedstrijd', 1, 'afwezig');
  const { body } = await k.geef('mama', { uitvoeren: false });
  assert.deepEqual([body.trainingen, body.wedstrijden, body.stond_aanwezig, body.al_afwezig], [2, 0, 1, 1]);
  assert.equal((await k.geef('mama')).body.gezet, 2);
  assert.deepEqual(k.alle(`SELECT soort AS s, activiteit_id AS i, opgave_reden AS r, afwezigheid_id AS a FROM aanwezigheden ORDER BY 1, 2`),
    [{ s: 'training', i: 1, r: 'ziek', a: 1 }, { s: 'training', i: 2, r: 'ziek', a: 1 }, { s: 'wedstrijd', i: 1, r: 'gekwetst', a: null }]);
});

test('te laat, niet gevraagd of uitgesloten: blijft zoals het is', async () => {
  const k = zetKlaar();
  k.sql(`UPDATE teams SET opgave_termijn_wedstrijd_uren = 300;
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, uitgesloten, uitgesloten_reden) VALUES ('training', 1, 'T1', '${S}', 'jan', 'SPELER', 1, 'geschorst')`);
  const { body } = await k.geef('mama');
  assert.deepEqual([body.gezet, body.trainingen, body.wedstrijden, body.te_laat], [1, 1, 0, 1]);
  assert.deepEqual(k.stand(), ['t2 afwezig']);
  const eva = await k.geef('mama', { persoon_id: 'eva' });
  assert.deepEqual([eva.body.gezet, eva.body.te_laat], [0, 1], 'haar ploeg vraagt het niet in de app');
});

test('wat er later bijkomt of in de periode schuift, komt vanzelf op afwezig', async () => {
  const k = zetKlaar();
  await k.geef('mama');
  k.sql(`INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES (8, 'T1', '${S}', '${dag(8)}', '18:00', '19:00', 'gepland');
    UPDATE trainingen SET datum = '${dag(9)}' WHERE id = 4`);
  await voerGeplandeTakenUit(['afwezigheden'], k.db, {});
  assert.deepEqual(k.stand(), ['t1 afwezig', 't2 afwezig', 't4 afwezig', 't8 afwezig', 'w1 afwezig']);
  assert.deepEqual(k.alle(`SELECT taak, status FROM taak_runs`), [{ taak: 'afwezigheden', status: 'ok' }]);
  assert.deepEqual(await werkAfwezighedenBij(k.db), { weg: 0, ingevuld: 0 }, 'een tweede keer verandert niets');
});

test('op tijd gemeld blijft op tijd, ook als de training pas na de termijn verschijnt', async () => {
  const k = zetKlaar();
  await k.geef('mama');
  k.sql(`UPDATE teams SET opgave_termijn_training_uren = 100;
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES (8, 'T1', '${S}', '${dag(2)}', '18:00', '19:00', 'gepland')`);
  await werkAfwezighedenBij(k.db);
  assert.ok(!k.stand().includes('t8 afwezig'), 'vandaag gemeld is te laat voor die training');
  k.sql(`UPDATE afwezigheden SET opgegeven_op = datetime('now', '-30 days')`);
  await werkAfwezighedenBij(k.db);
  assert.ok(k.stand().includes('t8 afwezig'));
});

test('schuift een wedstrijd uit de periode, dan vraagt de app opnieuw', async () => {
  const k = zetKlaar();
  await k.geef('mama');
  k.sql(`UPDATE wedstrijden SET datum = '${dag(15)}' WHERE id = 1`);
  assert.deepEqual(await werkAfwezighedenBij(k.db), { weg: 1, ingevuld: 0 });
  assert.deepEqual(k.stand(), ['t1 afwezig', 't2 afwezig']);
  assert.deepEqual(k.alle(`SELECT opgave_reden AS r, opgave_door AS d, opgave_tijdstip AS t, afwezigheid_id AS a FROM aanwezigheden WHERE soort = 'wedstrijd'`), [{ r: null, d: null, t: null, a: null }]);
});

test('verplaatst de coach een training binnen de vakantie, dan staat ze meteen weer op afwezig', async () => {
  const k = zetKlaar();
  // De code zegt tussen welke dagen een training mag liggen: neem het seizoen
  // waarin alle dagen van deze test vallen, wanneer hij ook draait.
  const jaar = Number(dag(14).slice(0, 4)) - (dag(14).slice(5) >= '08-01' ? 0 : 1);
  if (dag(4).slice(5) < '08-01' && dag(14).slice(5) >= '07-01') return; // juli: geen seizoen
  k.sql(`PRAGMA foreign_keys = OFF; UPDATE trainingen SET locatie_tekst = 'De hal'`);
  for (const t of ['teams', 'team_spelers', 'trainingen', 'wedstrijden']) k.sql(`UPDATE ${t} SET seizoen = '${jaar}-${String((jaar + 1) % 100).padStart(2, '0')}'`);
  k.sql(`UPDATE seizoenen SET code = '${jaar}-${String((jaar + 1) % 100).padStart(2, '0')}'; PRAGMA foreign_keys = ON`);
  await k.geef('mama');
  const wijzig = (datum) => k.doe(trainingWijzigen, 'baas', { id: 1, datum, begin: '18:00', einde: '19:00', actie: 'verplaatsen', locatie_tekst: 'De hal', reden: 'zaal', uitvoeren: true });
  const r = await wijzig(dag(4));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(k.alle(`SELECT datum FROM trainingen WHERE id = 1`)[0].datum, dag(4));
  assert.ok(k.stand().includes('t1 afwezig'));
  await wijzig(dag(14));
  assert.ok(!k.stand().includes('t1 afwezig'));
  assert.equal(k.alle(`SELECT afwezigheid_id AS a FROM aanwezigheden WHERE soort = 'training' AND activiteit_id = 1`)[0].a, null);
});

test('één dag toch aanwezig: dat antwoord blijft, ook na aanvullen, wijzigen en schrappen', async () => {
  const k = zetKlaar();
  const { body } = await k.geef('mama');
  assert.equal((await k.antwoord('training', 1, 'aanwezig')).status, 200);
  assert.equal((await k.antwoord('training', 2, 'afwezig')).status, 200);
  await werkAfwezighedenBij(k.db);
  assert.deepEqual(k.stand(), ['t1 aanwezig', 't2 afwezig', 'w1 afwezig']);
  const r = await k.doe(afwezigheidSchrappen, 'papa', { id: body.id });
  assert.deepEqual([r.status, r.body], [200, { weg: 1 }], 'de andere ouder mag het ook');
  assert.deepEqual(k.stand(), ['t1 aanwezig', 't2 afwezig'], 'wat hij zelf antwoordde, blijft');
  assert.deepEqual(k.alle('SELECT * FROM afwezigheden'), []);
});

test('samen beantwoorden wist het spoor van een periode', async () => {
  const k = zetKlaar();
  k.sql(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, afwezigheid_id) VALUES ('training', 1, 'T1', '${S}', 'jan', 'SPELER', 9)`);
  await k.doe(opgavenZetten, 'jan', { status: 'aanwezig', items: [{ soort: 'training', activiteit_id: 1 }] });
  assert.deepEqual(k.alle(`SELECT opgave_status AS o, afwezigheid_id AS a FROM aanwezigheden`), [{ o: 'aanwezig', a: null }]);
});

test('schrappen: wat voorbij is of te laat, blijft als gewoon antwoord', async () => {
  const k = zetKlaar();
  const { body } = await k.geef('mama');
  k.sql(`UPDATE trainingen SET datum = '${dag(-2)}' WHERE id = 2; UPDATE teams SET opgave_termijn_wedstrijd_uren = 300`);
  assert.equal((await k.doe(afwezigheidSchrappen, 'mama', { id: body.id })).body.weg, 1);
  assert.deepEqual(k.alle(`SELECT soort AS s, activiteit_id AS i, opgave_status AS o, afwezigheid_id AS a FROM aanwezigheden ORDER BY 1, 2`),
    [{ s: 'training', i: 1, o: null, a: null }, { s: 'training', i: 2, o: 'afwezig', a: null }, { s: 'wedstrijd', i: 1, o: 'afwezig', a: null }]);
});

test('het einde wijzigen: korter vraagt opnieuw, langer vult aan', async () => {
  const k = zetKlaar();
  const { body: { id } } = await k.geef('mama');
  await k.antwoord('training', 4, 'aanwezig');
  const einde = (tot, wie = 'mama') => k.doe(afwezigheidEinde, wie, { id, tot });
  assert.deepEqual((await einde(dag(4))).body, { tot: dag(4), weg: 2, ingevuld: 0 });
  assert.deepEqual(k.stand(), ['t1 afwezig', 't4 aanwezig']);
  k.sql(`UPDATE afwezigheden SET opgegeven_op = '2020-01-01 00:00:00'`);
  assert.deepEqual((await einde(dag(25))).body, { tot: dag(25), weg: 0, ingevuld: 2 });
  assert.deepEqual(k.stand(), ['t1 afwezig', 't2 afwezig', 't4 aanwezig', 'w1 afwezig'], 'een eigen antwoord blijft staan');
  assert.notEqual(k.alle(`SELECT opgegeven_op AS o FROM afwezigheden`)[0].o, '2020-01-01 00:00:00', 'verlengen is een nieuwe melding');
  assert.equal((await einde(dag(1))).status, 400, 'voor het begin');
  assert.equal((await einde('morgen')).status, 400);
  await k.geef('mama', { van: dag(30), tot: dag(35) });
  assert.equal((await einde(dag(31))).status, 409, 'in de volgende periode');
  assert.equal((await einde(dag(26))).status, 200, 'met zichzelf botst ze niet');
});

test('enkel voor zichzelf en zijn kinderen', async () => {
  const k = zetKlaar();
  assert.equal((await k.geef('papa', { persoon_id: 'eva' })).status, 403);
  assert.equal((await k.geef('jan', { persoon_id: 'mama' })).status, 403);
  assert.equal((await k.geef('baas')).status, 403, 'ook een beheerder niet');
  assert.equal((await k.geef('mama', { persoon_id: ['jan'] })).status, 403);
  const { body: { id } } = await k.geef('mama');
  for (const wie of ['vreemd', 'baas']) {
    assert.equal((await k.doe(afwezigheidSchrappen, wie, { id })).status, 404);
    assert.equal((await k.doe(afwezigheidEinde, wie, { id, tot: dag(4) })).status, 404);
  }
  assert.equal((await k.doe(afwezigheidSchrappen, 'mama', { id: `${id}` })).status, 404);
  assert.equal(k.stand().length, 3);
});

test('datums en reden worden nagekeken, en twee periodes overlappen niet', async () => {
  const k = zetKlaar();
  const fout = async (over, patroon) => {
    const r = await k.geef('mama', over);
    assert.match(r.body.fout ?? '', patroon, JSON.stringify(over));
    return r.status;
  };
  assert.equal(await fout({ van: '2026-02-30' }, /kies een begin/), 400);
  assert.equal(await fout({ tot: '' }, /kies een begin/), 400);
  assert.equal(await fout({ van: dag(5), tot: dag(4) }, /einde ligt voor/), 400);
  assert.equal(await fout({ van: dag(-9), tot: dag(-1) }, /al voorbij/), 400);
  assert.equal(await fout({ tot: dag(400) }, /langer dan een jaar/), 400);
  assert.equal(await fout({ reden: 'geen zin' }, /reden is verplicht|reden/), 400);
  assert.equal(await fout({ persoon_id: 'mama' }, /geen enkele ploeg/), 400);
  assert.equal((await k.geef('mama', { van: dag(-3), tot: dag(4) })).status, 200, 'al begonnen mag');
  assert.equal(await fout({ van: dag(4), tot: dag(9) }, /van \d\d\/\d\d\/\d{4} tot/), 409);
  assert.equal(await fout({ van: dag(4), tot: dag(9), uitvoeren: false }, /al een afwezigheid/), 409);
  assert.equal((await k.geef('mama', { van: dag(5), tot: dag(9) })).status, 200, 'de dag erna mag');
});

test('wie ook fluit of een taak heeft, wordt gewaarschuwd', async () => {
  const k = zetKlaar();
  k.sql(`INSERT INTO officials_aanduidingen (persoon_id, wedstrijd_id) VALUES ('jan', 1);
    INSERT INTO wedstrijdtaken (wedstrijd_id, taak, persoon_id) VALUES (1, 'klok', 'jan'), (1, 'tablet', 'mama')`);
  assert.deepEqual((await k.geef('mama', { uitvoeren: false })).body.ook_nog, { fluiten: 1, taken: 1 });
  assert.deepEqual((await k.geef('mama', { uitvoeren: false, tot: dag(5) })).body.ook_nog, { fluiten: 0, taken: 0 });
});

test('de agenda geeft de periodes en wie er speelt', async () => {
  const k = zetKlaar();
  await k.geef('mama', { reden: 'ander', toelichting: 'op reis' });
  k.sql(`INSERT INTO afwezigheden (persoon_id, van, tot, reden) VALUES ('jan', '${dag(-9)}', '${dag(-1)}', 'ziek'), ('vreemd', '${dag(1)}', '${dag(2)}', 'ziek')`);
  const { body } = await k.doe(agenda, 'mama');
  assert.deepEqual(body.spelers.map((p) => p.id), ['eva', 'jan'], 'mama speelt niet');
  assert.deepEqual(body.afwezigheden.map((a) => [a.voor.id, a.van, a.tot, a.reden, a.toelichting]), [['jan', dag(2), dag(10), 'ander', 'op reis']], 'niet wat voorbij is, en niets van een ander');
  assert.ok(!JSON.stringify((await k.doe(agenda, 'vreemd')).body).includes('op reis'));
  assert.equal((await k.doe(agenda, 'baas')).body.tonen, false);
});

test('een training die voorbij is of bij een ander seizoen hoort, telt niet mee', async () => {
  const k = zetKlaar();
  k.sql(`INSERT INTO seizoenen (code, naam) VALUES ('oud', 'Oud'); INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', 'oud', 'G12 A');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES (9, 'T1', 'oud', '${dag(3)}', '20:00', '21:00', 'gepland')`);
  const { body } = await k.geef('mama', { van: dag(-5), uitvoeren: false });
  assert.deepEqual([body.trainingen, body.wedstrijden, body.te_laat], [2, 1, 0]);
});

test('twee ouders tikken tegelijk: er komt één periode', async () => {
  const k = zetKlaar();
  const twee = await Promise.all([k.geef('mama'), k.geef('papa')]);
  assert.deepEqual(twee.map((r) => r.status).sort(), [200, 409]);
  assert.equal(k.alle('SELECT * FROM afwezigheden').length, 1);
});

test('een reeks genereren vult meteen in wie er dan niet is', async () => {
  const k = zetKlaar();
  // Een seizoen dat nog moet komen: elke dag ervan is later dan vandaag.
  const jaar = Number(dag(0).slice(0, 4)) + 1;
  const code = `${jaar}-${String((jaar + 1) % 100).padStart(2, '0')}`;
  k.sql(`INSERT INTO seizoenen (code, naam) VALUES ('${code}', 'Straks'); INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', '${code}', 'G14 A');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('jan', 'T1', '${code}');
    INSERT INTO trainingsreeksen (id, team_guid, seizoen, weekdag, begin, einde, locatie_tekst, van, tot) VALUES (1, 'T1', '${code}', 2, '18:30', '20:00', 'De hal', '${jaar}-09-01', '${jaar}-09-30');
    INSERT INTO afwezigheden (persoon_id, van, tot, reden) VALUES ('jan', '${jaar}-09-01', '${jaar}-09-14', 'ziek')`);
  await reeksGenereren({ db: k.db, persoon: { id: 'baas' }, seizoen: { code }, request: new Request('https://x/x?reeks=1&uitvoeren=1', { method: 'POST' }) });
  assert.ok(k.alle(`SELECT id FROM trainingen WHERE seizoen = '${code}'`).length > 2);
  assert.equal(k.stand().length, 2);
});

test('opruimen: weg met de redenen van het vorige seizoen, en met de persoon', async () => {
  const k = zetKlaar();
  k.sql(`INSERT INTO afwezigheden (id, persoon_id, van, tot, reden, door) VALUES (1, 'jan', '2026-06-20', '2026-06-30', 'ziek', 'papa'), (2, 'jan', '2026-06-20', '2026-07-01', 'ziek', 'papa');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, afwezigheid_id) VALUES ('training', 1, 'T1', '${S}', 'jan', 'SPELER', 1), ('training', 2, 'T1', '${S}', 'jan', 'SPELER', 2)`);
  assert.equal(await kuisRedenenOp(k.db, '2026-07-31'), 0);
  assert.equal(await kuisRedenenOp(k.db, '2026-08-01'), 1);
  assert.deepEqual(k.alle(`SELECT id FROM afwezigheden`), [{ id: 2 }]);
  assert.deepEqual(k.alle(`SELECT afwezigheid_id AS a FROM aanwezigheden ORDER BY activiteit_id`), [{ a: null }, { a: 2 }]);
  const weg = (id) => k.sql(`UPDATE personen SET actief = 0, inactief_sinds = datetime('now', '-200 days') WHERE id = '${id}'`);
  weg('papa');
  await verwijderInactievePersonenOp(k.db);
  assert.deepEqual(k.alle(`SELECT persoon_id AS p, door AS d FROM afwezigheden`), [{ p: 'jan', d: null }]);
  weg('jan');
  await verwijderInactievePersonenOp(k.db);
  assert.deepEqual(k.alle(`SELECT id FROM personen WHERE id IN ('jan', 'papa')`), []);
  assert.deepEqual([k.alle(`SELECT * FROM afwezigheden`), k.alle(`SELECT DISTINCT afwezigheid_id AS a FROM aanwezigheden`)], [[], [{ a: null }]]);
});

test('het scherm: periode, formulier en wat er zou gebeuren', () => {
  const jan = { id: 'jan', kort: '<Jan>', ik: false };
  const ik = { id: 'ik', kort: 'Mia', ik: true };
  const p = { id: 4, voor: jan, van: '2027-01-04', tot: '2027-01-10', reden: 'ander', toelichting: '<b>reis' };
  const html = periodeHtml(p, { metNaam: true, open: true });
  assert.match(html, /Afwezig van ma 4 januari tot en met zo 10 januari/);
  assert.match(html, /&lt;Jan&gt;[\s\S]*&lt;b&gt;reis/);
  assert.match(html, /data-periode-schrap="4"/);
  assert.doesNotMatch(periodeHtml({ ...p, toelichting: null }, { metNaam: false, open: false }), /Jan|schrap/);
  assert.doesNotMatch(vormHtml([ik], '2027-01-01'), /data-af-wie/);
  assert.match(vormHtml([ik, jan], '2027-01-01'), /<option value="ik">Jij<\/option><option value="jan">&lt;Jan&gt;/);
  assert.equal(blokHtml({}, {}, '2027-01-01'), '', 'wie niet speelt, ziet niets');
  assert.match(blokHtml({ spelers: [ik] }, { vorm: false, periode: null }, '2027-01-01'), /Langere afwezigheid opgeven/);

  const o = { trainingen: 1, wedstrijden: 2, stond_aanwezig: 1, al_afwezig: 2, te_laat: 1, ook_nog: { fluiten: 1, taken: 2 } };
  const proef = proefHtml(o, jan);
  for (const w of [/1 training en 2 wedstrijden<\/b> komen op afwezig/, /1 daarvan staat nu op aanwezig, en verandert dus/, /2 stonden al op afwezig en blijven zo/, /1 activiteit kan hier niet/,
    /&lt;Jan&gt; heeft in die periode ook 1 wedstrijd te fluiten en 2 taken bij een wedstrijd/, /data-af-bevestig/]) assert.match(proef, w);
  const leeg = proefHtml({ trainingen: 0, wedstrijden: 0, stond_aanwezig: 0, al_afwezig: 0, te_laat: 0, ook_nog: { fluiten: 0, taken: 0 } }, ik);
  assert.match(leeg, /nog niets te antwoorden/);
  assert.doesNotMatch(leeg, /botsing/);
});

test('migratie-0.72.0.sql geeft het schema van nu, en een tweede keer faalt', () => {
  const vorm = (db) => ['afwezigheden', 'aanwezigheden'].map((t) => [
    db.prepare(`PRAGMA table_info(${t})`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value} ${k.pk}`),
    db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql IS NOT NULL ORDER BY 1`).all(t).map((r) => r.name),
  ]);
  const nu = new DatabaseSync(':memory:');
  nu.exec(lees('schema.sql'));
  const oud = new DatabaseSync(':memory:');
  let s = lees('schema.sql');
  for (const [re] of [[/  -- Kwam het antwoord van een langere[\s\S]*?afwezigheid_id      INTEGER,\n/], [/CREATE INDEX idx_aanwezigheden_afwezigheid[^\n]*\n/], [/CREATE TABLE afwezigheden \([\s\S]*?\n\);\nCREATE INDEX idx_afwezigheden_persoon[^\n]*\n/]]) {
    assert.match(s, re);
    s = s.replace(re, '');
  }
  oud.exec(s);
  oud.exec(lees('migratie-0.72.0.sql'));
  assert.deepEqual(vorm(oud), vorm(nu));
  for (const db of [oud, nu]) {
    db.exec(`INSERT INTO personen (id) VALUES ('p'); INSERT INTO afwezigheden (persoon_id, van, tot, reden) VALUES ('p', '2027-01-01', '2027-01-01', 'ziek')`);
    assert.throws(() => db.exec(`INSERT INTO afwezigheden (persoon_id, van, tot, reden) VALUES ('p', '2027-01-02', '2027-01-01', 'ziek')`), /CHECK/);
    assert.throws(() => db.exec(`INSERT INTO afwezigheden (persoon_id, van, tot, reden) VALUES ('p', '2027-01-01', '2027-01-01', 'lui')`), /CHECK/);
  }
  assert.throws(() => oud.exec(lees('migratie-0.72.0.sql')), /already exists/);
});
