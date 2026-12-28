// Het ledenbestand van de hele club: downloaden, aanpassen, opladen (0.77.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { csvLezen, csvSchrijven } from '../src/lib/csv.js';
import { KOLOMMEN, MAX_RIJEN, herkenKolommen, leesDatum, voorExcel } from '../src/lib/ledenbestand.js';
import { ledenbestandLezen, ledenbestandMaken } from '../src/routes/admin/ledenbestand.js';
import { planHtml, planTekst } from '../public/js/schermen/ledenbestand.js';

const S = '2026-27';
function club() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', '${S}', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie) VALUES ('T1', '${S}', 'Bears G12 A', 'U12 A', 'G12'), ('T2', '${S}', 'Bears G14 A', 'U14 A', 'G14');
    INSERT INTO personen (id, voornaam, achternaam, naam_vbl, lid_nr, geboortedatum, email, tel_gsm, straat, nummer, bus, postcode, gemeente) VALUES
      ('baas', 'Bea', 'Baas', NULL, NULL, NULL, 'bea@x.be', '+32 470 12 34 56', 'Bondgenotenlaan', '12/14', '003', '3000', 'Leuven'),
      ('ann', 'Ann', 'De Smet', 'Ann De Smet', '0012345', '2014-03-27', NULL, NULL, 'Dorpsstraat; achteraan', '1', NULL, '3000', 'Leuven'),
      ('mama', 'Mia', 'De Smet', NULL, NULL, NULL, 'mia@x.be', NULL, NULL, NULL, NULL, NULL, NULL),
      ('formule', '=1+1', 'Jansens', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
      ('weg', 'Wim', 'Weg', NULL, NULL, NULL, 'wim@x.be', NULL, NULL, NULL, NULL, NULL, NULL),
      ('test', 'Tes', 'Persoon', NULL, NULL, NULL, 'tes@x.be', NULL, NULL, NULL, NULL, NULL, NULL);
    UPDATE personen SET actief = 0 WHERE id = 'weg';
    UPDATE personen SET is_testpersoon = 1 WHERE id = 'test';
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'ann');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond) VALUES ('ann', 'T1', '${S}', 'vbl', 1);
  `);
  return db;
}
const ctx = (db) => ({ db, persoon: { id: 'baas' }, seizoen: { code: S } });
const haal = async (db) => {
  const res = await ledenbestandMaken(ctx(db));
  return { res, bytes: new Uint8Array(await res.clone().arrayBuffer()), tekst: await res.text() };
};
const laad = async (db, tekst, uitvoeren = false) => {
  const res = await ledenbestandLezen({ ...ctx(db), request: new Request(`https://x/${uitvoeren ? '?uitvoeren=1' : ''}`, { method: 'POST', body: tekst }) });
  return { status: res.status, ...(await res.json()) };
};
/** Een bestand met enkel de kolommen die in de rijen voorkomen. */
const csv = (...rijen) => {
  const koppen = [...new Set(rijen.flatMap(Object.keys))];
  return csvSchrijven(rijen, koppen.map((k) => ({ sleutel: k, label: k })), ';');
};
const rij = (db, id) => db._sqlite.prepare(`SELECT * FROM personen WHERE id = ?`).get(id);
const tel = (db, tabel) => db._sqlite.prepare(`SELECT count(*) AS n FROM ${tabel}`).get().n;
const redenen = (uit) => uit.overgeslagen.map((o) => o.reden).join(' | ');

test('downloaden en ongewijzigd opladen verandert niets', async () => {
  const db = club();
  const { res, bytes, tekst } = await haal(db);
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], 'zonder BOM toont Excel é als Ã©');
  assert.match(res.headers.get('cache-control'), /no-store/);
  const rijen = csvLezen(tekst);
  assert.deepEqual(rijen.map((r) => r.id).sort(), ['ann', 'baas', 'formule', 'mama'], 'niet wie weggaat, en niet de testpersoon');
  assert.deepEqual(Object.keys(rijen[0]), KOLOMMEN);
  const ann = rijen.find((r) => r.id === 'ann');
  assert.deepEqual([ann.email_ouder, ann.ploegen, ann.lidnummer, ann.straat], ['mia@x.be', 'U12 A', "'0012345", 'Dorpsstraat; achteraan']);
  assert.equal(rijen.find((r) => r.id === 'formule').voornaam, "'=1+1", 'Excel mag een naam niet uitrekenen');

  const uit = await laad(db, tekst);
  assert.deepEqual([uit.nieuw, uit.wijzigen, uit.ouders, uit.ploegen, uit.overgeslagen, uit.ongewijzigd], [[], [], [], [], [], 4]);
});

test('de droogloop schrijft niets; uitvoeren doet precies wat er stond', async () => {
  const db = club();
  const bestand = csv(
    { id: 'ann', voornaam: 'Anna', tel_gsm: '0470/11.22.33', email_ouder: 'mia@x.be; papa@x.be', ploegen: 'u12a; U14 A' },
    { id: 'baas', bus: 'WISSEN' },
    { id: '', voornaam: 'Nora', achternaam: 'Nieuw', geboortedatum: '1/2/2012', lidnummer: '777', email_ouder: 'papa@x.be', ploegen: 'U12 A' },
  );
  const proef = await laad(db, bestand);
  assert.equal(proef.droogloop, true);
  assert.deepEqual([tel(db, 'personen'), tel(db, 'ouder_kind'), tel(db, 'team_spelers'), rij(db, 'ann').voornaam], [6, 1, 1, 'Ann']);

  const uit = await laad(db, bestand, true);
  assert.deepEqual({ ...uit, droogloop: true }, proef);
  const ann = rij(db, 'ann');
  assert.deepEqual([ann.voornaam, ann.achternaam, ann.tel_gsm, ann.straat, ann.geboortedatum], ['Anna', 'De Smet', '+32 470 11 22 33', 'Dorpsstraat; achteraan', '2014-03-27'], 'een lege cel wijzigt niets');
  assert.equal(rij(db, 'baas').bus, null);
  assert.equal(rij(db, 'baas').nummer, '12/14');
  const nora = db._sqlite.prepare(`SELECT * FROM personen WHERE voornaam = 'Nora'`).get();
  assert.deepEqual([nora.geboortedatum, nora.lid_nr, nora.actief], ['2012-02-01', '777', 1]);
  const papa = db._sqlite.prepare(`SELECT * FROM personen WHERE email = 'papa@x.be'`).all();
  assert.equal(papa.length, 1, 'één ouder voor twee kinderen');
  assert.deepEqual(db._sqlite.prepare(`SELECT kind_id FROM ouder_kind WHERE ouder_id = ?`).all(papa[0].id).map((r) => r.kind_id).sort(), ['ann', nora.id].sort());
  assert.deepEqual(db._sqlite.prepare(`SELECT persoon_id, team_guid, bron FROM team_spelers WHERE team_guid = 'T2' OR persoon_id = ?`).all(nora.id).map((r) => ({ ...r })),
    [{ persoon_id: 'ann', team_guid: 'T2', bron: 'club' }, { persoon_id: nora.id, team_guid: 'T1', bron: 'club' }]);
  assert.equal(db._sqlite.prepare(`SELECT bron FROM team_spelers WHERE persoon_id = 'ann' AND team_guid = 'T1'`).get().bron, 'vbl');
  assert.equal(tel(db, 'rollen'), 1);

  const log = db._sqlite.prepare(`SELECT details FROM logboek WHERE wat = 'ledenbestand opgeladen'`).all();
  assert.equal(log.length, 1);
  assert.doesNotMatch(log[0].details, /Nora|papa/);
  const weer = await laad(db, bestand, true);
  assert.deepEqual([weer.nieuw, weer.wijzigen, weer.ouders, weer.ploegen, weer.ongewijzigd], [[], [], [], [], 3], 'twee keer opladen maakt geen dubbels');
});

test('wat verandert door de club, overschrijft de bond niet meer', async () => {
  const db = club();
  db._sqlite.exec(`UPDATE personen SET naam_bron = 'afgeleid'`);
  await laad(db, csv({ id: 'ann', voornaam: 'Anna', gemeente: 'Heverlee' }), true);
  assert.deepEqual([rij(db, 'ann').naam_bron, rij(db, 'mama').naam_bron], ['club', 'afgeleid']);
});

test('herkennen: lidnummer, adres of naam met geboortedatum; bij twijfel niets', async () => {
  const db = club();
  const uit = await laad(db, csv(
    { lidnummer: '12345', voornaam: 'Ann', achternaam: 'De Smet', gemeente: 'Heverlee' }, // zonder nullen, zoals Excel het bewaart
    { lidnummer: '', voornaam: 'Mia', achternaam: 'De Smet', email: 'mia@x.be', gemeente: 'Heverlee' },
    { lidnummer: '', voornaam: 'Bea', achternaam: 'Baas', gemeente: 'Elders' },
    { lidnummer: '', voornaam: 'Bo', achternaam: 'Anders', email: 'mia@x.be' },
    { lidnummer: '', voornaam: 'Wim', achternaam: 'Weg', email: 'wim@x.be' },
  ));
  assert.deepEqual(uit.wijzigen.map((w) => w.id), ['ann', 'mama']);
  assert.equal(uit.nieuw.length, 0);
  assert.match(redenen(uit), /al iemand met die naam.*\| dat e-mailadres staat al bij Mia.*\| staat op te verwijderen/);
  assert.equal(uit.overgeslagen[0].regel, 4);

  const datum = await laad(db, csv({ voornaam: 'ANN', achternaam: 'de smet', geboortedatum: '27/03/2014', gemeente: 'Heverlee' }));
  assert.equal(datum.wijzigen[0].id, 'ann');
  const tweeling = await laad(db, csv({ id: 'nieuw', voornaam: 'Bea', achternaam: 'Baas' }));
  assert.equal(tweeling.nieuw.length, 1, 'nieuw bij id: toch iemand anders');
});

test('een verschoven id, een onbekende id en een dubbele rij raken niemand', async () => {
  const db = club();
  const uit = await laad(db, csv(
    { id: 'ann', lidnummer: '999', gemeente: 'A' }, { id: 'bestaatniet', gemeente: 'A' }, { id: 'test', gemeente: 'A' },
    { id: 'mama', gemeente: 'A' }, { id: 'mama', gemeente: 'B' },
    { voornaam: 'Kim', achternaam: 'Klein' }, { voornaam: 'Kim', achternaam: 'Klein' },
  ), true);
  assert.match(redenen(uit), /apart gesorteerd.*\| die id bestaat niet.*\| die id bestaat niet.*\| deze persoon staat ook op regel 5.*\| die naam staat ook op regel 7/);
  assert.equal(rij(db, 'mama').gemeente, 'A');
  assert.equal(uit.nieuw.length, 1);
});

test('adressen: bezet, dubbel, en de enige beheerder', async () => {
  const db = club();
  const uit = await laad(db, csv(
    { id: 'ann', email: 'WIM@x.be' }, { id: 'formule', email: 'zelfde@x.be' }, { id: 'mama', email: 'zelfde@x.be' }, { id: 'baas', email: 'bea@y.be' },
  ), true);
  assert.equal(uit.wijzigen.length, 1);
  assert.match(redenen(uit), /staat al bij Wim Weg.*\| .*twee keer in het bestand.*\| /);
  assert.equal(uit.overgeslagen.length, 3);
  assert.equal(rij(db, 'baas').email, 'bea@x.be');

  db._sqlite.exec(`UPDATE personen SET email = 'Mia@x.be' WHERE id = 'mama'`);
  const letter = await laad(db, csv({ id: 'mama', email: 'mia@x.be' }));
  assert.ok(!letter.wijzigen[0]?.ander_adres, 'enkel een hoofdletter anders sluit niemand af');
  assert.equal((await laad(db, csv({ id: 'mama', email: 'mia@y.be' }))).wijzigen[0].ander_adres, true);
});

test('foute waarden: de rij wordt overgeslagen, de rest gaat door', async () => {
  const db = club();
  const uit = await laad(db, csv(
    { id: 'ann', tel_gsm: '12' }, { id: 'mama', nummer: '12-dec' }, { id: 'formule', geboortedatum: '2999-01-01' },
    { voornaam: 'Enkel', achternaam: '' }, { voornaam: 'Goed', achternaam: 'Zo' },
  ));
  assert.equal(uit.overgeslagen.length, 4);
  assert.match(redenen(uit), /Excel heeft het veranderd.*\| .*geboortedatum kan niet.*\| .*voornaam en een achternaam/);
  assert.deepEqual(uit.nieuw.map((n) => n.naam), ['Goed Zo']);
});

test('ouders en ploegen: geen ketens, geen onzin, en niets verdwijnt', async () => {
  const db = club();
  const uit = await laad(db, csv(
    { id: 'mama', email_ouder: 'bea@x.be', ploegen: '' }, { id: 'baas', email_ouder: 'bea@x.be', ploegen: 'U99' },
    { id: 'formule', email_ouder: 'geen adres, wim@x.be', ploegen: '' }, { id: 'ann', email_ouder: '', ploegen: '' },
  ), true);
  assert.deepEqual([uit.ouders, uit.ploegen], [[], []]);
  assert.match(redenen(uit), /zelf als kind gekoppeld.*eigen ouder.*'U99' bestaat niet.*geen e-mailadres.*op te verwijderen/);
  assert.deepEqual([tel(db, 'ouder_kind'), tel(db, 'team_spelers')], [1, 1]);
});

test('een ander soort bestand wordt geweigerd', async () => {
  const db = club();
  assert.match((await laad(db, 'zaal;dag\r\nA;maandag\r\n', true)).fout, /geen ledenbestand/);
  assert.equal((await laad(db, '')).status, 400);
  assert.equal((await laad(db, 'x'.repeat(2_000_001))).status, 413);
  assert.match((await laad(db, `voornaam;achternaam\r\n${'A;B\r\n'.repeat(MAX_RIJEN + 1)}`)).fout, /hoogstens/);
});

test('eigen kolomnamen, datums en wat Excel anders verandert', () => {
  const { naar, onbekend } = herkenKolommen(['Voornaam', 'Familienaam', 'GSM', 'E-mail', 'Huisnummer', 'Schoenmaat']);
  assert.deepEqual([...naar.values()], ['voornaam', 'achternaam', 'tel_gsm', 'email', 'nummer']);
  assert.deepEqual(onbekend, ['Schoenmaat']);
  assert.deepEqual(['7/3/2012', '2012-03-07', 'geen'].map(leesDatum), ['2012-03-07', '2012-03-07', 'geen']);
  assert.deepEqual(['12/14', '007', '+32 470 12 34 56', '+1-2', '@x', 'Jan', null].map(voorExcel), ["'12/14", "'007", '+32 470 12 34 56', "'+1-2", "'@x", 'Jan', '']);
});

test('het scherm: overgeslagen eerst, en niets uit het bestand wordt HTML', () => {
  const v = '<img src=x>';
  const plan = {
    droogloop: true, ongewijzigd: 2, onbekend: [v], nieuw: [{ naam: v, ploegen: [v] }], ouders: [{ kind: v, email: v, nieuw: true }], ploegen: [{ naam: v, ploeg: v }],
    wijzigen: [{ id: 'x', naam: v, ander_adres: true, verschil: [{ veld: 'email', was: v, wordt: null }] }], overgeslagen: [{ regel: 3, naam: v, reden: v }],
  };
  const html = planHtml(plan);
  assert.ok(!html.includes('<img'));
  assert.ok(html.indexOf('Overgeslagen') < html.indexOf('Nieuw'));
  assert.match(planTekst(plan), /^Er is nog niets gewijzigd\. Dit zou er gebeuren: 1 nieuw lid, 1 aangepast/);
  assert.match(planTekst({ ...plan, droogloop: false, nieuw: [], wijzigen: [], ouders: [], ploegen: [] }), /Er valt niets te wijzigen/);
});
