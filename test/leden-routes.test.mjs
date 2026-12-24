// De route die spelers en staf binnenhaalt.
//
// Het plan zelf is elders getest; hier gaat het om wat er werkelijk in de
// databank belandt — en vooral om wat er niet in belandt.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { ledenSync } from '../src/routes/admin/leden.js';
import { ledenplanHtml } from '../public/js/schermen/ploegen.js';

const J16 = 'BVBL1125J16  2';

const G12 = 'BVBL1125G12  1';
// De vorm van RelatiesByOrgGuid (nagekeken op 24 december 2026), met verzonnen
// leden: elk lid van de club, met de ploegen waar het in zit.
const lid = (relGuid, vnaam, naam, gebdat, teams, lidNr = null) => ({
  relGuid, vnaam, naam, gebdat, lidNr, teams: teams.map(([teamGuid, info]) => ({ teamGuid, naam: 'x', info, speelNivo: null })),
});
const LEDEN = [
  lid('REL-1', 'Dries', 'van Geijstelen Forier', '17-03-2010', [[J16, 'Speler']], '717331'),
  lid('REL-2', 'Otto', 'Muñiz Espinoza', '02-11-2010', [[J16, 'Speler'], ['BVBL9999J16  1', 'Speler']], '730885'),
  lid('REL-3', 'Max', 'Cuyvers', '25-06-2010', [[J16, 'Speler']], '725314'),
  lid('REL-C1', 'Dieter', 'Devroey', '01-01-1980', [[J16, 'Coach']], '48713'),
  lid('REL-G', 'Gust', 'Nietgevolgd', '01-01-2015', [[G12, 'Speler']]),
  lid('REL-X', 'Xavier', 'Zonderploeg', '01-01-1960', []),
];

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO personen (id, voornaam, achternaam, email)
         VALUES ('p-admin', 'Jurgen', 'van Geijstelen', 'a@b.c');
    INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd)
         VALUES ('${J16}', '2026-27', 'J16 B', 'J16', 1);
    INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd)
         VALUES ('BVBL1125G12  1', '2026-27', 'G12 A', 'G12', 0);
  `);
  return db;
}

const seizoen = { code: '2026-27', naam: '2026-2027' };
const geef = (data) => () => new Response(JSON.stringify(data), { status: 200 });
const antwoordOk = geef(LEDEN);

async function sync(db, zoekstring = '', antwoord = antwoordOk, wie = 'p-admin') {
  const oude = globalThis.fetch;
  globalThis.fetch = async (url) => antwoord(url);
  try {
    const res = await ledenSync({
      db,
      persoon: { id: wie },
      seizoen,
      request: new Request(`https://x/api/admin/leden/sync${zoekstring}`, { method: 'POST' }),
    });
    return { status: res.status, body: await res.json() };
  } finally {
    globalThis.fetch = oude;
  }
}

const tel = (db, tabel) => db._sqlite.prepare(`SELECT count(*) AS n FROM ${tabel}`).get().n;

test('de route vraagt het recht om personen te beheren', () => {
  const route = ROUTES.find((r) => r.pad === '/api/admin/leden/sync');
  assert.equal(route.recht, 'personen.beheren');
  assert.notEqual(route.publiek, true);
});

test('een droogloop schrijft niets weg', async () => {
  const db = zetKlaar();
  const uit = await sync(db);
  assert.equal(uit.body.droogloop, true);
  assert.equal(uit.body.totalen.nieuw, 4);
  assert.equal(tel(db, 'personen'), 1, 'enkel de beheerder die er al stond');
  assert.equal(tel(db, 'team_spelers'), 0);
});

test('met uitvoeren komen spelers en coach erin', async () => {
  const db = zetKlaar();
  await sync(db, '?uitvoeren=1');
  assert.equal(tel(db, 'personen'), 5);
  assert.equal(tel(db, 'team_spelers'), 3, 'de coach hoort niet in team_spelers');

  const coach = db._sqlite
    .prepare(`SELECT r.rol, r.bron FROM rollen r JOIN personen p ON p.id = r.persoon_id
               WHERE p.rel_guid = 'REL-C1'`)
    .get();
  assert.equal(coach.rol, 'COACH');
  assert.equal(coach.bron, 'vbl');
});

test('de naam wordt op de eerste spatie gesplitst en de VBL-naam bewaard', async () => {
  const db = zetKlaar();
  await sync(db, '?uitvoeren=1');
  const rij = db._sqlite.prepare(`SELECT * FROM personen WHERE rel_guid = 'REL-1'`).get();
  assert.equal(rij.voornaam, 'Dries');
  assert.equal(rij.achternaam, 'van Geijstelen Forier');
  assert.equal(rij.naam_vbl, 'Dries van Geijstelen Forier');
  assert.equal(rij.naam_bron, 'afgeleid');
  assert.equal(rij.geboortedatum, '2010-03-17');
});

test('een tweede synchronisatie maakt geen dubbels', async () => {
  const db = zetKlaar();
  await sync(db, '?uitvoeren=1');
  const uit = await sync(db, '?uitvoeren=1');
  assert.equal(uit.body.totalen.nieuw, 0);
  assert.equal(tel(db, 'personen'), 5);
  assert.equal(tel(db, 'team_spelers'), 3);
});

test('één oproep, en enkel wie in een gevolgde ploeg zit komt in de databank', async () => {
  const db = zetKlaar();
  const urls = [];
  await sync(db, '?uitvoeren=1', (url) => { urls.push(String(url)); return antwoordOk(); });
  assert.equal(urls.length, 1);
  assert.match(urls[0], /RelatiesByOrgGuid\?orgguid=BVBL1125$/);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM personen WHERE rel_guid IN ('REL-G', 'REL-X')`).get().n, 0);
});

test('zonder gevolgde ploeg volgt een duidelijke fout', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1)`);
  const uit = await sync(db);
  assert.equal(uit.status, 400);
});

test('een bestaande persoon wordt gekoppeld in plaats van gedupliceerd', async () => {
  // De beheerder staat er al in en is ook coach. Zonder matching zou hij twee
  // keer in de databank belanden.
  const db = zetKlaar();
  db._sqlite.exec(
    `UPDATE personen SET voornaam = 'Dieter', achternaam = 'Devroey' WHERE id = 'p-admin'`
  );
  const uit = await sync(db, '?uitvoeren=1');
  assert.equal(uit.body.totalen.koppelen, 1);
  assert.equal(tel(db, 'personen'), 4, 'geen dubbele Dieter');

  const rij = db._sqlite.prepare(`SELECT rel_guid, email FROM personen WHERE id = 'p-admin'`).get();
  assert.equal(rij.rel_guid, 'REL-C1');
  assert.equal(rij.email, 'a@b.c', 'het e-mailadres blijft staan');
});

test('een storing bij één ploeg stopt de rest niet', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`UPDATE teams SET gevolgd = 1 WHERE guid = '${G12}';
    CREATE TRIGGER stuk BEFORE INSERT ON team_spelers WHEN NEW.team_guid = '${G12}' BEGIN SELECT RAISE(ABORT, 'stuk'); END`);
  const uit = await sync(db, '?uitvoeren=1');
  assert.deepEqual(uit.body.ploegen.map((p) => p.status), ['fout', 'ok']);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE soort = 'fout'`).get().n, 1);
  assert.equal(tel(db, 'team_spelers'), 3, 'de tweede ploeg is wel verwerkt');
});

test('geeft de bond niets bruikbaars, dan wijzigt er niets en is er één melding', async () => {
  for (const data of [null, [], [lid('REL-1', 'A', 'B', '01-01-2010', [])]]) {
    const db = zetKlaar();
    await sync(db, '?uitvoeren=1');
    const uit = await sync(db, '?uitvoeren=1', geef(data));
    assert.equal(uit.status, 502, JSON.stringify(data));
    assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM team_spelers WHERE bij_bond = 1`).get().n, 3);
    assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM rollen WHERE rol = 'COACH'`).get().n, 1);
    assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE soort = 'fout'`).get().n, 1);
  }
});

test('voornaam en achternaam komen apart van de bond, ook een dubbele voornaam', async () => {
  const db = zetKlaar();
  await sync(db, '?uitvoeren=1', geef([lid('REL-7', 'Anna Maria', 'Peeters', '01-02-2010', [[J16, 'Speler']])]));
  const rij = db._sqlite.prepare(`SELECT voornaam, achternaam, naam_vbl, geboortedatum FROM personen WHERE rel_guid = 'REL-7'`).get();
  assert.deepEqual({ ...rij }, { voornaam: 'Anna Maria', achternaam: 'Peeters', naam_vbl: 'Anna Maria Peeters', geboortedatum: '2010-02-01' });
});

test('speler en coach van dezelfde ploeg: één persoon', async () => {
  const db = zetKlaar();
  const uit = await sync(db, '?uitvoeren=1', geef([lid('REL-8', 'Sam', 'Beide', '01-01-1990', [[J16, 'Speler'], [J16, 'Coach'], [J16, 'Speler']])]));
  assert.equal(uit.body.ploegen[0].status, 'ok');
  assert.equal(uit.body.totalen.nieuw, 1);
  assert.equal(tel(db, 'personen'), 2);
  assert.equal(tel(db, 'team_spelers'), 1);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM rollen WHERE rol = 'COACH'`).get().n, 1);
});

test('de nachtelijke sync wacht tot een beheerder de nieuwe lijst nakeek', async () => {
  const db = zetKlaar();
  let opgeroepen = 0;
  const telMee = () => { opgeroepen += 1; return antwoordOk(); };
  const nacht = () => sync(db, '?uitvoeren=1', telMee, null);
  assert.match((await nacht()).body.wacht, /wacht op nazicht/);
  await sync(db);
  assert.ok((await nacht()).body.wacht, 'een droogloop is nog geen akkoord');
  await sync(db, `?uitvoeren=1&team=${encodeURIComponent(J16)}`);
  assert.ok((await nacht()).body.wacht, 'één ploeg evenmin');
  assert.equal(opgeroepen, 0);
  await sync(db, '?uitvoeren=1');
  assert.equal((await nacht()).body.wacht, undefined);
  assert.equal(opgeroepen, 1);
});

test('een ploeg die leeg blijft bij de bond, vraagt één keer aandacht en niet elke nacht', async () => {
  const db = zetKlaar();
  await sync(db, '?uitvoeren=1');
  const zonderJ16 = geef([lid('REL-G', 'Gust', 'N', '01-01-2015', [[G12, 'Speler']])]);
  for (let i = 0; i < 3; i += 1) await sync(db, '?uitvoeren=1', zonderJ16, null);
  const open = db._sqlite.prepare(`SELECT details FROM logboek WHERE wat = 'leden gesynchroniseerd' AND afgehandeld = 0`).all();
  assert.equal(open.length, 1);
  assert.match(open[0].details, /na te kijken: J16 B/);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM rollen WHERE rol = 'COACH'`).get().n, 1, 'de coach blijft');
});

test('het scherm toont per ploeg wie, en ontsmet de namen', () => {
  const leeg = { nieuw: [], koppelen: [], bijwerken: [], uit_ploeg: [], rollen_weg: [], genegeerd_uit_ploeg: [], twijfel: [], status: 'ok' };
  const html = ledenplanHtml({
    totalen: { nieuw: 1, koppelen: 0, bijwerken: 0, uit_ploeg: 0, rollen_weg: 1 },
    ploegen: [
      { ...leeg, naam: 'U16 A', nieuw: [{ soort: 'staf', naam_vbl: '<b>Eva</b>' }], rollen_weg: [{ naam: 'Oude Coach' }] },
      { ...leeg, naam: 'Stille ploeg' },
      { ...leeg, naam: 'HSE A', genegeerd_uit_ploeg: [{ naam: 'Blijft Staan' }] },
      { naam: 'Stuk', status: 'fout', melding: 'oei' },
    ],
  });
  assert.match(html, /&lt;b&gt;Eva&lt;\/b&gt; \(coach\)/);
  assert.match(html, /Niet meer als coach bij de bond:<\/b> Oude Coach/);
  assert.match(html, /maar blijft staan:<\/b> Blijft Staan/);
  assert.match(html, /Mislukt:<\/b> oei/);
  assert.ok(!html.includes('Stille ploeg'));
  assert.match(html, /id="ledenuitvoeren"/);
});

test('een speler die verdwijnt blijft in de ploeg met een vlag', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`
    INSERT INTO personen (id, voornaam, achternaam, rel_guid) VALUES
      ('p-a','A','Een','REL-8'), ('p-b','B','Twee','REL-9'),
      ('p-c','C','Drie','REL-10'), ('p-d','D','Vier','REL-11'),
      ('p-e','E','Vijf','REL-12'), ('p-f','F','Zes','REL-13');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES
      ('p-a','${J16}','2026-27'), ('p-b','${J16}','2026-27'),
      ('p-c','${J16}','2026-27'), ('p-d','${J16}','2026-27'),
      ('p-e','${J16}','2026-27'), ('p-f','${J16}','2026-27');
  `);
  const vijfVanZes = geef(['REL-8', 'REL-9', 'REL-10', 'REL-11', 'REL-12'].map((g, i) => lid(g, 'Naam', String(i), '', [[J16, 'Speler']])));
  await sync(db, '?uitvoeren=1', vijfVanZes);

  const rij = db._sqlite
    .prepare(`SELECT * FROM team_spelers WHERE persoon_id = 'p-f'`)
    .get();
  assert.ok(rij, 'de rij hoort te blijven bestaan');
  assert.equal(rij.bij_bond, 0);
});

test('een lege spelerslijst haalt niemand uit de ploeg', async () => {
  const db = zetKlaar();
  await sync(db, '?uitvoeren=1');
  const leeg = geef(LEDEN.filter((l) => l.relGuid === 'REL-G'));
  const uit = await sync(db, '?uitvoeren=1', leeg);

  assert.equal(uit.body.ploegen[0].status, 'deels');
  const nog = db._sqlite
    .prepare(`SELECT count(*) AS n FROM team_spelers WHERE bij_bond = 1`)
    .get();
  assert.equal(nog.n, 3, 'geen enkele speler mag weggezet zijn');
});
