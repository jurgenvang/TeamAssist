// Testgegevens wissen (S85, 0.99.0): wat blijft staan is belangrijker dan wat weggaat.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { GROEPEN, testgegevensTonen, testgegevensWissen } from '../src/routes/admin/testgegevens.js';
import { GROEPEN as SCHERM, testgegevensHtml, totaalVan } from '../public/js/schermen/testgegevens.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';

const ALLES = Object.keys(GROEPEN);

function zetKlaar({ backup = true } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('S1', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', 'S1', 'U12 A');
    INSERT INTO personen (id, voornaam, email) VALUES ('baas', 'Bo', 'bo@x.be'), ('kim', 'Kim', 'kim@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', 'S1');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('baas', 'kim');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (1, 'T1', 'S1', '2026-01-05', '18:00', '19:00');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, selectie_gepubliceerd) VALUES (1, 'W1', 'T1', 'S1', '2026-01-10', '14:00', 1, 1);
    INSERT INTO afwezigheden (id, persoon_id, van, tot, reden) VALUES (1, 'kim', '2026-01-01', '2026-01-09', 'ziek');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_reden, afwezigheid_id) VALUES ('training', 1, 'T1', 'S1', 'kim', 'SPELER', 'afwezig', 'ziek', 1);
    INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (1, 'kim');
    INSERT INTO wedstrijdtaken (wedstrijd_id, taak, persoon_id) VALUES (1, 'ploegafgevaardigde', 'baas');
    INSERT INTO wedstrijdtaken (wedstrijd_id, taak) VALUES (1, 'klok');
    INSERT INTO vervoer_autos (id, wedstrijd_id, persoon_id, plaatsen) VALUES (1, 1, 'baas', 3);
    INSERT INTO vervoer_passagiers (wedstrijd_id, persoon_id, auto_id) VALUES (1, 'kim', 1);
    INSERT INTO vervoer_gezin (wedstrijd_id, kind_id, ouder_id) VALUES (1, 'kim', 'baas');
    INSERT INTO activiteit_notas (soort, activiteit_id, tekst) VALUES ('training', 1, 'ballen mee');
    INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud, soort) VALUES ('kim', 'mail', 'Test', 'x', 'ploeg'), ('kim', 'mail', 'Test', 'x', NULL), ('kim', 'mail', 'Welkom', 'x', 'welkom');
    INSERT INTO ploegberichten (team_guid, seizoen, persoon_id, groep, onderwerp, tekst, ontvangers) VALUES ('T1', 'S1', 'baas', 'iedereen', 'a', 'b', 1);
    INSERT INTO activiteiten (id, seizoen, naam, datum, begin, doelgroep) VALUES (1, 'S1', 'Feest', '2026-02-01', '18:00', 'ploegen');
    INSERT INTO activiteit_ploegen VALUES (1, 'T1');
    INSERT INTO activiteit_antwoorden (activiteit_id, persoon_id, komt) VALUES (1, 'kim', 1);
    INSERT INTO officials_beschikbaarheid (persoon_id, wedstrijd_id, status) VALUES ('kim', 1, 'ja');
    INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id) VALUES (1, 'kim');
    INSERT INTO officials_problemen (wedstrijd_id, persoon_id, bericht) VALUES (1, 'kim', 'x');
    INSERT INTO indeling_ploegen (id, seizoen, naam) VALUES (1, 'S2', 'U14');
    INSERT INTO indeling_spelers (seizoen, persoon_id, ploeg_id) VALUES ('S2', 'kim', 1);
    INSERT INTO lidgelden (id, persoon_id, seizoen) VALUES (1, 'kim', 'S1');
    INSERT INTO lidgeld_betalingen (lidgeld_id, bedrag_cent, datum, bron) VALUES (1, 25000, '2026-01-02', 'manueel');
    INSERT INTO blijfvragen (seizoen, tot) VALUES ('S2', '2026-06-01');
    INSERT INTO blijfantwoorden (seizoen, persoon_id, als, antwoord) VALUES ('S2', 'kim', 'speler', 'ja');`);
  if (backup) s.exec(`INSERT INTO logboek (soort, wie, wat, afgehandeld) VALUES ('beheer', 'baas', 'volledige backup, met persoonsgegevens: gedownload', 1)`);
  const tabellen = s.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`).all().map((r) => r.name);
  const stand = () => Object.fromEntries(tabellen.map((t) => [t, JSON.stringify(s.prepare(`SELECT * FROM ${t}`).all())]));
  const ctx = (body) => ({ db, persoon: { id: 'baas' }, request: new Request('https://x/', body && { method: 'POST', body: JSON.stringify(body) }) });
  const toon = async () => (await testgegevensTonen(ctx())).json();
  const wis = async (body) => { const r = await testgegevensWissen(ctx(body)); return { status: r.status, body: await r.json() }; };
  return { s, stand, toon, wis, gewijzigd: (voor) => { const na = stand(); return tabellen.filter((t) => t !== 'logboek' && voor[t] !== na[t]).sort(); } };
}
const totaal = async (o, groepen) => totaalVan((await o.toon()).aantallen, groepen);

test('eerst zie je hoeveel, en dat wijzigt niets', async () => {
  const o = zetKlaar(); const voor = o.stand();
  assert.deepEqual(await o.toon(), { aantallen: { antwoorden: 8, berichten: 3, activiteiten: 1, officials: 3, seizoen: 4, lidgeld: 1 }, backup: true, echt: false });
  assert.deepEqual(o.stand(), voor);
});

test('alles aangevinkt: enkel deze tabellen wijzigen, leden, ploegen en wedstrijden niet', async () => {
  const o = zetKlaar(); const voor = o.stand();
  const r = await o.wis({ groepen: ALLES, woord: 'WISSEN', totaal: await totaal(o, ALLES) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body, { gewist: 20, aantallen: { antwoorden: 0, berichten: 0, activiteiten: 0, officials: 0, seizoen: 0, lidgeld: 0 } });
  assert.deepEqual(o.gewijzigd(voor), ['aanwezigheden', 'activiteit_antwoorden', 'activiteit_notas', 'activiteit_ploegen', 'activiteiten', 'afwezigheden', 'berichten', 'blijfantwoorden', 'blijfvragen',
    'indeling_ploegen', 'indeling_spelers', 'lidgeld_betalingen', 'officials_aanduidingen', 'officials_beschikbaarheid', 'officials_problemen', 'ploegberichten', 'vervoer_autos', 'vervoer_gezin', 'vervoer_passagiers', 'wedstrijden', 'wedstrijdselecties', 'wedstrijdtaken']);
  const rij = (q) => o.s.prepare(q).all().map((x) => ({ ...x }));
  assert.deepEqual(rij(`SELECT id, selectie_gepubliceerd AS s FROM wedstrijden`), [{ id: 1, s: 0 }], 'de wedstrijd zelf blijft');
  assert.deepEqual(rij(`SELECT taak, persoon_id FROM wedstrijdtaken ORDER BY id`), [{ taak: 'ploegafgevaardigde', persoon_id: null }, { taak: 'klok', persoon_id: null }], 'de plaatsen blijven vrij staan');
  assert.deepEqual(rij(`SELECT onderwerp FROM berichten`), [{ onderwerp: 'Welkom' }], 'anders krijgt iedereen de welkomstmail nog eens');
  assert.match(rij(`SELECT details FROM logboek WHERE wat = 'testgegevens wissen'`)[0].details, /antwoorden: 8/);
});

test('elke groep apart raakt enkel haar eigen tabellen', async () => {
  for (const g of ALLES) {
    const o = zetKlaar();
    assert.equal((await o.wis({ groepen: [g], woord: 'WISSEN', totaal: await totaal(o, [g]) })).status, 200, g);
    const na = (await o.toon()).aantallen;
    for (const ander of ALLES) assert.equal(na[ander] === 0, ander === g, `${g} → ${ander}`);
  }
});

test('zonder woord, keuze, juist aantal of volledige backup gebeurt er niets', async () => {
  const goed = { groepen: ['berichten'], woord: 'WISSEN', totaal: 3 };
  for (const [fout, status] of [[{ woord: 'ja' }, 400], [{ woord: undefined }, 400], [{ groepen: [] }, 400], [{ groepen: ['personen'] }, 400], [{ groepen: ['constructor'] }, 400], [{ groepen: 'berichten' }, 400], [{ totaal: 2 }, 409], [{ totaal: undefined }, 409]]) {
    const o = zetKlaar(); const voor = o.stand();
    assert.equal((await o.wis({ ...goed, ...fout })).status, status, JSON.stringify(fout));
    assert.deepEqual(o.stand(), voor);
  }
  const o = zetKlaar({ backup: false }); const voor = o.stand();
  assert.equal((await o.wis(goed)).status, 409);
  assert.deepEqual(o.stand(), voor);
});

test('welke backup telt: volledig en hoogstens een dag oud', async () => {
  const met = async (sql) => { const o = zetKlaar({ backup: false }); o.s.exec(sql); return (await o.toon()).backup; };
  const log = (wat, wanneer = 'now') => `INSERT INTO logboek (soort, wat, afgehandeld, tijdstip) VALUES ('beheer', '${wat}', 1, datetime('now', '${wanneer}'))`;
  assert.equal(await met(log('volledige backup, met persoonsgegevens: gedownload', '-23 hours')), true);
  assert.equal(await met(log('volledige backup, met persoonsgegevens: gedownload', '-25 hours')), false);
  assert.equal(await met(log('volledige backup, met persoonsgegevens: vergeleken', '-1 hours')), false);
  assert.equal(await met(log('backup zonder persoonsgegevens: gedownload', '-1 hours')), false, 'daar zitten geen antwoorden in');
  const nacht = (dag, klaar) => `INSERT INTO instellingen (sleutel, waarde) VALUES ('nachtbackup_stand', '${JSON.stringify({ dag, klaar })}') ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde`;
  assert.equal(await met(nacht(brusselDatum(), true)), true);
  assert.equal(await met(nacht(brusselDatum(), false)), false, 'nog niet volledig');
  assert.equal(await met(nacht(plusDagen(brusselDatum(), -2), true)), false);
});

test('de backup schrijft net die regel', () => {
  const bron = readFileSync(new URL('../src/routes/admin/backup.js', import.meta.url), 'utf8');
  assert.match(bron, /'volledige backup, met persoonsgegevens' : 'backup zonder persoonsgegevens'\}: \$\{vergelijken \? 'vergeleken' : 'gedownload'\}/);
});

test('enkel de clubbeheerder, en niet als hij als iemand anders werkt', () => {
  const r = ROUTES.filter((x) => x.pad === '/api/admin/testgegevens');
  assert.deepEqual(r.map((x) => [x.methode, x.recht, Boolean(x.enkelZelf)]), [['GET', 'systeem.beheren', false], ['POST', 'systeem.beheren', true]]);
});

test('het scherm kent elke groep, waarschuwt als leden al berichten krijgen, en vraagt eerst een backup', () => {
  assert.deepEqual(Object.keys(SCHERM), ALLES);
  const aantallen = { antwoorden: 8, berichten: 0, activiteiten: 1, officials: 3, seizoen: 4 };
  const uit = testgegevensHtml({ aantallen, backup: true, echt: false });
  assert.match(uit, /value="antwoorden" checked>/);
  assert.match(uit, /value="berichten" disabled>/);
  assert.match(uit, /value="officials">/, 'kiest iemand zelf');
  assert.match(uit, /id="testwis" disabled/);
  assert.doesNotMatch(uit, /echte berichten/);
  const zonder = testgegevensHtml({ aantallen, backup: false, echt: true });
  assert.match(zonder, /Neem eerst een volledige backup/);
  assert.doesNotMatch(zonder, /testwis/);
  assert.match(zonder, /echte berichten/);
});
