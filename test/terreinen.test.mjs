// Terreinen per zaalblok, en een ploeg toekennen vanuit Zaalbeheer (S38, 0.89.0).

import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { bouwRechten } from '../src/lib/rechten.js';
import { terreinstand, vrijeUren } from '../src/lib/zaalgebruik.js';
import { maakZaalsjabloonplan } from '../src/lib/zaalsjabloonplan.js';
import { reeksToekennen, reeksWeghalen } from '../src/routes/admin/reekstoekennen.js';
import { waarschuwingenVoor } from '../src/routes/admin/trainingwijzigen.js';
import { blokAanmaken, blokWijzigen, vrijeBlokken, zalenTonen, zetTerreinen } from '../src/routes/admin/zalen.js';
import { zalenHtml } from '../public/js/schermen/zaalbeheer.js';
import { planTekst, vrijTekst, wegTekst } from '../public/js/schermen/zaaltoekennen.js';

// Maandag 7 september 2026: de klok staat stil, want een seizoen hangt aan vaste dagen.
mock.timers.enable({ apis: ['Date'], now: new Date('2026-09-07T10:00:00Z') });

const seizoen = { code: '2026-27', naam: '2026-2027' };
const persoon = { id: 'baas' };

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas', 'An', 'Baas'), ('kim', 'Kim', 'Kind');
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('A', '2026-27', 'A', 'U12 A', 1), ('B', '2026-27', 'B', 'U14 A', 1), ('C', '2026-27', 'C', 'U16 A', 1);
    INSERT INTO zalen (id, naam) VALUES ('z', 'Ter Bank'), ('y', 'Kessel-Lo');
    INSERT INTO zaal_blokken (id, zaal_id, seizoen, weekdag, begin, einde, terreinen) VALUES
      (1, 'z', '2026-27', 2, '18:00', '20:00', 2), (2, 'z', '2026-27', 2, '20:00', '22:00', 1), (3, 'y', '2026-27', 2, '18:00', '19:00', 1), (4, 'y', '2026-27', 4, '18:00', '20:00', 1);
    INSERT INTO periodes (seizoen, soort, naam, van, tot, doelgroep) VALUES ('2026-27', 'vakantie', 'Herfst', '2026-11-02', '2026-11-08', 'iedereen');
  `);
  const alle = (sql, ...w) => db._sqlite.prepare(sql).all(...w).map((x) => ({ ...x }));
  const doe = (fn) => async (body) => {
    const res = await fn({ db, persoon, seizoen, request: new Request('https://x/x', { method: 'POST', body: JSON.stringify(body) }) });
    return { status: res.status, body: await res.json() };
  };
  const zalen = async (mag = true) => (await zalenTonen({ db, seizoen, rechten: { mag: () => mag } })).json();
  const blok = async (id) => (await zalen()).zalen.flatMap((z) => z.blokken).find((b) => b.id === id);
  const dagen = (team, tot = '2026-09-30') => alle(`SELECT datum, begin, einde, zaal_id, status FROM trainingen WHERE team_guid = ? AND datum <= ? ORDER BY datum`, team, tot).map((t) => `${t.datum} ${t.begin}-${t.einde} ${t.zaal_id}${t.status === 'gepland' ? '' : ` ${t.status}`}`);
  return { db, alle, doe, zalen, blok, dagen, ken: doe(reeksToekennen), weg: doe(reeksWeghalen), maak: doe(blokAanmaken), wijzig: doe(blokWijzigen) };
}

test('terreinen tellen op, een wedstrijd neemt alles, en wie na elkaar traint deelt er een', () => {
  const uur = { begin: '18:00', einde: '20:00' };
  const twee = [{ ...uur, terreinen: 2 }];
  assert.deepEqual(terreinstand(uur, twee, []), { terreinen: 2, piek: 0, vrij: 2 });
  assert.deepEqual(terreinstand(uur, twee, [{ begin: '18:00', einde: '19:00' }]), { terreinen: 2, piek: 1, vrij: 1 });
  assert.equal(terreinstand(uur, twee, [{ begin: '18:00', einde: '19:00' }, { begin: '19:00', einde: '20:00' }]).vrij, 1, 'na elkaar op hetzelfde terrein');
  assert.equal(terreinstand(uur, twee, [{ begin: '18:00', einde: '19:30' }, { begin: '19:00', einde: '20:00' }]).vrij, 0);
  assert.equal(terreinstand(uur, twee, [{ begin: '19:00', einde: '20:00', soort: 'wedstrijd' }]).vrij, 0);
  // Zo gaf een club twee terreinen in voor 0.89.0.
  assert.equal(terreinstand(uur, [{ ...uur, terreinen: 1 }, { ...uur, terreinen: 1 }], [uur]).vrij, 1);
  // De ene ploeg stopt voor de andere begint, in januari.
  const [a, b] = [{ ...uur, van: '2026-09-01', tot: '2026-12-31' }, { ...uur, van: '2027-01-01', tot: '2027-06-30' }];
  assert.equal(terreinstand(uur, twee, [a, b]).vrij, 1);
});

test('vrije uren: hoeveel terreinen er nog zijn, en met één terrein zoals vroeger', () => {
  const blok = (terreinen) => [{ begin: '18:00', einde: '22:00', terreinen }];
  const bezet = [{ begin: '18:00', einde: '19:30' }];
  assert.deepEqual(vrijeUren(blok(1), bezet), [{ begin: '19:30', einde: '22:00' }]);
  assert.deepEqual(vrijeUren(blok(2), bezet), [{ begin: '18:00', einde: '19:30', vrij: 1, terreinen: 2 }, { begin: '19:30', einde: '22:00', vrij: 2, terreinen: 2 }]);
  assert.deepEqual(vrijeUren(blok(2), [{ begin: '18:00', einde: '22:00', soort: 'wedstrijd' }]), []);
  assert.deepEqual(vrijeUren([], bezet), []);
});

test('een blok: het aantal terreinen is 1 tot 6, en blijft staan als niemand het noemt', async () => {
  const k = zetKlaar();
  for (const terreinen of [0, 7, 1.5, '2']) assert.equal((await k.maak({ zaal_id: 'z', weekdag: 3, begin: '18:00', einde: '20:00', terreinen })).status, 400);
  await k.maak({ zaal_id: 'z', weekdag: 3, begin: '18:00', einde: '20:00', terreinen: 3 });
  assert.equal(k.alle('SELECT terreinen FROM zaal_blokken WHERE weekdag = 3')[0].terreinen, 3);
  await k.wijzig({ id: 1, weekdag: 2, begin: '18:00', einde: '20:30' });
  assert.equal((await k.blok(1)).terreinen, 2);
  await k.wijzig({ id: 1, weekdag: 2, begin: '18:00', einde: '20:30', terreinen: 3 });
  assert.equal((await k.blok(1)).terreinen, 3);
  assert.match(k.alle('SELECT details FROM logboek ORDER BY id DESC LIMIT 1')[0].details, /, 3 terreinen/);
});

test('toekennen: eerst een voorstel, dan de vaste training met al haar trainingen', async () => {
  const k = zetKlaar();
  const proef = await k.ken({ blok_id: 1, team_guid: 'A', einde: '19:30' });
  assert.equal(proef.body.droogloop, true);
  assert.equal(proef.body.volzet, null);
  assert.equal(proef.body.van, '2026-09-07');
  assert.deepEqual(k.alle('SELECT count(*) AS n FROM trainingsreeksen')[0].n + k.alle('SELECT count(*) AS n FROM trainingen')[0].n, 0, 'een voorstel bewaart niets');

  const r = await k.ken({ blok_id: 1, team_guid: 'A', einde: '19:30', uitvoeren: true });
  assert.equal(r.status, 200);
  assert.deepEqual(k.dagen('A'), ['2026-09-08 18:00-19:30 z', '2026-09-15 18:00-19:30 z', '2026-09-22 18:00-19:30 z', '2026-09-29 18:00-19:30 z']);
  assert.equal(k.alle(`SELECT count(*) AS n FROM trainingen WHERE datum = '2026-11-03'`)[0].n, 0, 'niet in de vakantie');
  assert.equal(k.alle('SELECT count(*) AS n FROM trainingen WHERE reeks_id IS NULL')[0].n, 0);
  assert.equal(proef.body.trainingen, k.alle(`SELECT count(*) AS n FROM trainingen`)[0].n, 'het voorstel klopt');
  const b = await k.blok(1);
  assert.deepEqual(b.stand, { terreinen: 2, piek: 1, vrij: 1 });
  assert.deepEqual(b.ploegen, ['U12 A']);

  const tweede = await k.ken({ blok_id: 1, team_guid: 'B', uitvoeren: true });
  assert.equal(tweede.body.volzet, null, 'er was nog een terrein');
  const derde = await k.ken({ blok_id: 1, team_guid: 'C' });
  assert.deepEqual(derde.body.volzet, { terreinen: 2, ploegen: ['U12 A', 'U14 A'] });
  assert.equal((await k.ken({ blok_id: 1, team_guid: 'C', uitvoeren: true })).status, 200, 'een terrein delen mag');
});

test('toekennen weigert wat niet kan', async () => {
  const k = zetKlaar();
  const zeg = async (body) => { const r = await k.ken({ blok_id: 1, team_guid: 'A', ...body }); return `${r.status} ${r.body.fout}`; };
  assert.match(await zeg({ blok_id: 99 }), /^404/);
  assert.match(await zeg({ team_guid: 'X' }), /^404/);
  assert.match(await zeg({ einde: '21:00' }), /^400 kies een uur binnen het blok/);
  assert.match(await zeg({ begin: '19:00', einde: '18:30' }), /^400/);
  assert.match(await zeg({ van: '2026-09-06' }), /ten vroegste/);
  assert.match(await zeg({ tot: '2027-09-01' }), /het seizoen loopt/);
  assert.match(await zeg({ van: '2026-10-01', tot: '2026-09-10' }), /na de eerste/);
  k.db._sqlite.exec(`UPDATE teams SET trainingen_vanaf = '2026-09-20' WHERE guid = 'A'`);
  assert.match(await zeg({ van: '2026-09-10' }), /ten vroegste/, 'de startdatum van de ploeg telt');
  await k.ken({ blok_id: 1, team_guid: 'A', uitvoeren: true });
  assert.match(await zeg({ blok_id: 3 }), /^409 U12 A traint dan al, op dinsdag van 18:00 tot 20:00/);
});

test('verplaatsen op dezelfde dag: de training verhuist met haar antwoorden', async () => {
  const k = zetKlaar();
  await k.ken({ blok_id: 1, team_guid: 'A', einde: '19:30', uitvoeren: true });
  const [een, twee] = k.alle('SELECT id FROM trainingen ORDER BY datum');
  k.db._sqlite.exec(`INSERT INTO aanwezigheden (persoon_id, hoedanigheid, team_guid, seizoen, soort, activiteit_id, opgave_status) VALUES ('kim', 'SPELER', 'A', '2026-27', 'training', ${twee.id}, 'afwezig');
    UPDATE trainingen SET begin = '17:00', handmatig_gewijzigd = 1 WHERE datum = '2026-09-22'`);
  const r = await k.ken({ blok_id: 2, reeks_id: 1, van: '2026-09-14', uitvoeren: true });
  assert.equal(r.body.einde, '21:30', 'even lang als voordien');
  assert.deepEqual(r.body.was, { tekst: 'dinsdag 18:00-19:30, Ter Bank', vervallen: 0, afgelast: 0, behouden: 1 });
  assert.deepEqual(k.dagen('A'), ['2026-09-08 18:00-19:30 z', '2026-09-15 20:00-21:30 z', '2026-09-22 17:00-19:30 z', '2026-09-29 20:00-21:30 z']);
  assert.equal(k.alle(`SELECT t.datum FROM aanwezigheden a JOIN trainingen t ON t.id = a.activiteit_id`)[0].datum, '2026-09-15');
  assert.ok(een.id !== twee.id);
  assert.deepEqual(k.alle('SELECT id, tot, actief FROM trainingsreeksen ORDER BY id'), [{ id: 1, tot: '2026-09-13', actief: 1 }, { id: 2, tot: '2027-06-30', actief: 1 }]);
  assert.deepEqual((await k.blok(1)).ploegen, ['U12 A'], 'tot de dag zelf blijft het oude blok bezet');
});

test('verplaatsen naar een andere dag: zonder antwoord weg, met antwoord afgelast', async () => {
  const k = zetKlaar();
  await k.ken({ blok_id: 1, team_guid: 'A', uitvoeren: true });
  const id = k.alle(`SELECT id FROM trainingen WHERE datum = '2026-09-15'`)[0].id;
  k.db._sqlite.exec(`INSERT INTO aanwezigheden (persoon_id, hoedanigheid, team_guid, seizoen, soort, activiteit_id, opgave_status) VALUES ('kim', 'SPELER', 'A', '2026-27', 'training', ${id}, 'aanwezig')`);
  const r = await k.ken({ blok_id: 4, reeks_id: 1, uitvoeren: true });
  assert.equal(r.body.was.afgelast, 1);
  assert.deepEqual(k.dagen('A', '2026-09-24'), ['2026-09-10 18:00-20:00 y', '2026-09-15 18:00-20:00 z afgelast', '2026-09-17 18:00-20:00 y', '2026-09-24 18:00-20:00 y']);
  assert.match(k.alle(`SELECT opmerking FROM trainingen WHERE id = ?`, id)[0].opmerking, /op een ander uur/);
  assert.equal(k.alle('SELECT actief FROM trainingsreeksen WHERE id = 1')[0].actief, 0);
  assert.deepEqual((await k.blok(1)).ploegen, []);
});

test('weghalen: enkel de komende trainingen, en het blok komt vrij', async () => {
  const k = zetKlaar();
  await k.ken({ blok_id: 2, team_guid: 'A', uitvoeren: true });
  k.db._sqlite.exec(`INSERT INTO trainingen (team_guid, seizoen, reeks_id, datum, begin, einde, zaal_id, status) VALUES ('A', '2026-27', 1, '2026-09-01', '20:00', '22:00', 'z', 'gepland')`);
  const proef = await k.weg({ reeks_id: 1, vanaf: '2026-09-20' });
  assert.equal(proef.body.droogloop, true);
  assert.equal(k.dagen('A').length, 5);
  assert.equal((await k.weg({ reeks_id: 1, vanaf: '2026-09-01' })).status, 400, 'niet in het verleden');
  await k.weg({ reeks_id: 1, vanaf: '2026-09-20', uitvoeren: true });
  assert.deepEqual(k.dagen('A', '2027-07-01').map((d) => d.slice(0, 10)), ['2026-09-01', '2026-09-08', '2026-09-15']);
  await k.weg({ reeks_id: 1, uitvoeren: true });
  assert.deepEqual(k.dagen('A', '2027-07-01').map((d) => d.slice(0, 10)), ['2026-09-01']);
  assert.equal((await k.blok(2)).bezet, false);
  assert.equal((await k.weg({ reeks_id: 1 })).status, 404);
});

test('een zaalbeheerder kent geen ploegen toe', async () => {
  const k = zetKlaar();
  const zaaladm = bouwRechten({ rollen: [{ rol: 'ZAALADM', team_guid: null }] });
  for (const pad of ['toekennen', 'weghalen']) {
    const route = ROUTES.find((r) => r.pad === `/api/admin/trainingsreeksen/${pad}`);
    assert.equal(route.recht, 'trainingen.plannen');
    assert.equal(zaaladm.mag(route.recht), false);
  }
  assert.equal((await k.zalen(false)).toekennen, null);
  assert.deepEqual((await k.zalen()).toekennen.ploegen.map((p) => p.naam), ['U12 A', 'U14 A', 'U16 A']);
});

test('een blok met een terrein over telt bij de vrije blokken', async () => {
  const k = zetKlaar();
  await k.ken({ blok_id: 1, team_guid: 'A', uitvoeren: true });
  await k.ken({ blok_id: 2, team_guid: 'B', uitvoeren: true });
  const vrij = (await (await vrijeBlokken({ db: k.db, seizoen, request: new Request('https://x/x?zaal=z') })).json()).vrij;
  assert.deepEqual(vrij.map((b) => b.id), [1]);
});

test('een training verplaatsen waarschuwt pas als alle terreinen bezet zijn', async () => {
  const k = zetKlaar();
  await k.ken({ blok_id: 1, team_guid: 'A', uitvoeren: true });
  const kijk = () => waarschuwingenVoor(k.db, { id: 0, team_guid: 'C', seizoen: '2026-27' }, { datum: '2026-09-15', begin: '18:30', einde: '19:30', zaal_id: 'z' });
  assert.deepEqual(await kijk(), []);
  await k.ken({ blok_id: 1, team_guid: 'B', uitvoeren: true });
  assert.deepEqual(await kijk(), ['Alle 2 terreinen zijn bezet: U12 A, U14 A.']);
});

test('het zaalbestand: terreinen naar keuze, en een ander aantal wordt aangepast', () => {
  const zalen = [{ id: 'z', naam: 'Ter Bank' }];
  const blokken = [{ id: 1, zaal_id: 'z', zaal_naam: 'Ter Bank', seizoen: 'S', weekdag: 2, begin: '18:00', einde: '20:00', terreinen: 2 }];
  const rij = (terreinen, begin = '18:00') => ({ zaal: 'Ter Bank', weekdag: '2', begin, einde: '20:00', seizoen: 'S', ...(terreinen === undefined ? {} : { terreinen }) });
  const plan = (r) => maakZaalsjabloonplan([r], zalen, blokken, new Set(['S']));
  assert.equal(plan(rij()).ongewijzigd.length, 1, 'een ouder bestand zonder die kolom laat het staan');
  assert.deepEqual(plan(rij('3')).gewijzigdeBlokken.map((b) => [b.id, b.terreinen]), [[1, 3]]);
  assert.equal(plan(rij(undefined, '17:00')).nieuweBlokken[0].terreinen, 1);
  assert.match(plan(rij('9')).rijfouten[0].reden, /1 tot 6/);
});

test('het scherm: vrij per terrein, het paneel van een blok, en niets daarvan voor een zaalbeheerder', async () => {
  const k = zetKlaar();
  await k.ken({ blok_id: 1, team_guid: 'A', uitvoeren: true });
  const { zalen, toekennen } = await k.zalen();
  assert.match(zalenHtml({ zalen, gekozen: '', open: null }), /U12 A<\/span> <span class="blok-vrij">nog 1 van 2 vrij/);
  const paneel = zalenHtml({ zalen, gekozen: 'z', open: { id: 1, reeks: 1 }, toekennen });
  assert.match(paneel, /data-verplaatsen="1".*Weghalen.*Ploeg toekennen.*Uur en terreinen wijzigen.*data-veld="terreinen".*zoals de zaal \(1\).*<option value="2" selected>/s);
  assert.match(zalenHtml({ zalen, gekozen: 'z', open: { id: 1, reeks: 'nieuw' }, toekennen }), /data-toekennen="1".*<option value="B">U14 A/s);
  assert.doesNotMatch(zalenHtml({ zalen, gekozen: 'z', open: { id: 1 }, toekennen: null }), /toekennen/i);
  assert.equal(vrijTekst({ bezet: true, stand: { terreinen: 2, vrij: 0 } }), 'volzet');

  const p = (await k.ken({ blok_id: 2, reeks_id: 1 })).body;
  assert.match(planTekst(p), /U12 A: elke dinsdag van 20:00 tot 22:00, Ter Bank\.[\s\S]*Nu: dinsdag 18:00-20:00, Ter Bank\. Dat stopt\.[\s\S]*geen bericht/);
  assert.match(planTekst({ ...p, volzet: { terreinen: 1, ploegen: ['U14 A'] } }), /Let op: U14 A traint dan ook al/);
  assert.match(wegTekst((await k.weg({ reeks_id: 1 })).body), /U12 A stopt op dit blok[\s\S]*trainingen verdwijnen\./);
});

test('één aantal per zaal: de blokken volgen, wie afwijkt blijft, en overlappende blokken tellen niet op', async () => {
  const k = zetKlaar();
  const zet = k.doe(zetTerreinen);
  k.db._sqlite.exec(`INSERT INTO seizoenen (code, naam) VALUES ('2025-26', 'vorig'), ('2027-28', 'volgend');
    INSERT INTO zaal_blokken (id, zaal_id, seizoen, weekdag, begin, einde, terreinen) VALUES
      (10, 'z', '2025-26', 2, '18:00', '20:00', 1), (11, 'z', '2027-28', 2, '18:00', '20:00', 1), (12, 'z', '2026-27', 2, '19:00', '21:00', 1)`);
  const aantallen = () => Object.fromEntries(k.alle(`SELECT id, terreinen FROM zaal_blokken WHERE zaal_id = 'z' ORDER BY id`).map((b) => [b.id, b.terreinen]));
  assert.equal((await k.blok(12)).stand.terreinen, 2);
  assert.equal(terreinstand({ begin: '19:00', einde: '20:00' }, (await k.zalen()).zalen.find((z) => z.id === 'z').blokken, []).terreinen, 3, 'nog niets ingevuld: optellen, zoals vroeger');

  assert.deepEqual((await zet({ zaal_id: 'z', terreinen: 3 })).body, { zaal_id: 'z', terreinen: 3, anders: 1 });
  assert.deepEqual(aantallen(), { 1: 2, 2: 3, 10: 1, 11: 3, 12: 3 }, 'niet het blok met 2, en niet het vorige seizoen');
  const blokken = (await k.zalen()).zalen.find((z) => z.id === 'z').blokken;
  assert.equal(terreinstand({ begin: '20:00', einde: '21:00' }, blokken, []).terreinen, 3, 'niet zes');
  assert.match(k.alle(`SELECT details FROM logboek WHERE wat LIKE 'aantal terreinen%'`)[0].details, /Ter Bank: niet ingevuld → 3, 3 blokken mee/);

  // Weer zoals de zaal: het blok volgt daarna mee.
  const uur = { weekdag: 2, begin: '18:00', einde: '20:00' };
  assert.equal((await k.doe(blokWijzigen)({ id: 1, ...uur, terreinen: null })).status, 200);
  assert.equal(aantallen()[1], 3);
  assert.equal((await zet({ zaal_id: 'z', terreinen: 2 })).body.anders, 0);
  assert.equal((await k.doe(blokAanmaken)({ zaal_id: 'z', weekdag: 5, begin: '18:00', einde: '19:00', terreinen: null })).status, 200);
  assert.deepEqual([...new Set(k.alle(`SELECT terreinen FROM zaal_blokken WHERE zaal_id = 'z' AND seizoen = '2026-27'`).map((b) => b.terreinen))], [2]);
  for (const fout of [0, 7, 1.5, '2', null]) assert.equal((await zet({ zaal_id: 'z', terreinen: fout })).status, 400, String(fout));
  assert.equal((await zet({ zaal_id: 'weg', terreinen: 2 })).status, 404);
});

test('het scherm van een zaal: het aantal naast de naam, en enkel bij een blok dat afwijkt', async () => {
  const k = zetKlaar();
  const leeg = zalenHtml({ zalen: (await k.zalen()).zalen, gekozen: '', open: null });
  assert.match(leeg, /data-terreinen="z"[^>]*><option value="" selected>kies/);
  assert.doesNotMatch(leeg, /\(\d terrein/, 'zonder aantal voor de zaal wijkt er niets af');
  await k.doe(zetTerreinen)({ zaal_id: 'z', terreinen: 3 });
  const { zalen } = await k.zalen();
  const lijst = zalenHtml({ zalen, gekozen: '', open: null });
  assert.match(lijst, /data-terreinen="z"[^>]*>(?!<option value="" )[\s\S]*?<option value="3" selected>/);
  assert.doesNotMatch(lijst, /\(\d terrein/, '2 terreinen vrij zegt het al');
  await k.wijzig({ id: 2, weekdag: 2, begin: '20:00', einde: '22:00', terreinen: 1 });
  assert.match(zalenHtml({ zalen: (await k.zalen()).zalen, gekozen: '', open: null }), /vrij<\/span> <span class="klein">\(1 terrein\)/);
  assert.equal(maakZaalsjabloonplan([{ zaal: 'Ter Bank', weekdag: '5', begin: '18:00', einde: '20:00', seizoen: '2026-27' }], zalen, []).nieuweBlokken[0].terreinen, 3);
});
