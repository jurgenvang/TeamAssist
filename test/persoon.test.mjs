// Een persoon bekijken en aanpassen.
//
// Het zwaartepunt ligt op de bron-vlag. Zonder die vlag zou elke correctie de
// eerstvolgende synchronisatie weer verdwijnen; met een te ruime toepassing
// ervan zou één keer opslaan de synchronisatie voorgoed uitschakelen.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { persoonTonen, persoonBewaren, persoonActief, controleer, teamKoppelen, teamOntkoppelen, rolKoppelen, rolOntkoppelen } from '../src/routes/admin/persoon.js';

const seizoen = { code: '2026-27', naam: '2026-2027' };
const beheerder = { id: 'p-admin' };

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
    INSERT INTO teams (guid, seizoen, naam, categorie, gevolgd)
         VALUES ('BVBL1125J16  2', '2026-27', 'J16 B', 'J16', 1);
    INSERT INTO personen (id, voornaam, achternaam, naam_vbl, naam_bron, rel_guid, lid_nr,
                          geboortedatum, geboortedatum_bron, email)
         VALUES ('p1', 'Anna', 'Maria Peeters', 'Anna Maria Peeters', 'afgeleid', 'REL-1',
                 '900001', '2011-01-01', 'vbl', NULL);
    INSERT INTO personen (id, voornaam, achternaam, email)
         VALUES ('p-admin', 'Bea', 'Baas', 'a@b.c');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen)
         VALUES ('p1', 'BVBL1125J16  2', '2026-27');
  `);
  return db;
}

async function bewaar(db, body) {
  const res = await persoonBewaren({
    db,
    persoon: beheerder,
    request: new Request('https://x/api/admin/persoon', { method: 'POST', body: JSON.stringify(body) }),
  });
  return { status: res.status, body: await res.json() };
}

const lees = (db, id = 'p1') => db._sqlite.prepare(`SELECT * FROM personen WHERE id = ?`).get(id);

test('de drie routes vragen het recht om personen te beheren', () => {
  for (const pad of ['/api/admin/persoon', '/api/admin/persoon/actief']) {
    for (const route of ROUTES.filter((r) => r.pad === pad)) {
      assert.equal(route.recht, 'personen.beheren', `${route.methode} ${pad}`);
      assert.notEqual(route.publiek, true);
    }
  }
});

test('de details komen met ploegen en rollen', async () => {
  const res = await persoonTonen({
    db: zetKlaar(),
    seizoen,
    request: new Request('https://x/api/admin/persoon?id=p1'),
  });
  const body = await res.json();
  assert.equal(body.persoon.voornaam, 'Anna');
  assert.equal(body.ploegen.length, 1);
  assert.ok(body.aanpasbaar.includes('geboortedatum'));
});

test('de fiche toont de ploegen en rollen uit het echte antwoord (0.73.1)', async () => {
  const { ploegenHtml, rollenHtml } = await import('../public/js/schermen/persoon.js');
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('p1', 'YO')`);
  const body = await (await persoonTonen({ db, seizoen, request: new Request('https://x/api/admin/persoon?id=p1') })).json();
  assert.ok(ploegenHtml(body).includes(body.ploegen[0].naam));
  assert.match(rollenHtml(body), /Youth Official[^]*data-rol-ontkoppelen="YO"/);
  // Na een wijziging eerst de fiche en dan de melding: de fiche verbergt ze.
  const bron = readFileSync(new URL('../public/js/schermen/persoon.js', import.meta.url), 'utf8');
  const doe = bron.slice(bron.indexOf('async function doe('), bron.indexOf('function bewaar('));
  assert.ok(doe.indexOf('await toonPersoon') > 0 && doe.indexOf('await toonPersoon') < doe.indexOf('gelukt(uit.body)'));
});

test('een naamcorrectie zet de bron op club', async () => {
  // Het geval waarvoor dit scherm bestaat: een dubbele voornaam met een spatie.
  const db = zetKlaar();
  const uit = await bewaar(db, { id: 'p1', voornaam: 'Anna Maria', achternaam: 'Peeters' });
  assert.equal(uit.status, 200);

  const rij = lees(db);
  assert.equal(rij.voornaam, 'Anna Maria');
  assert.equal(rij.naam_bron, 'club');
  assert.equal(rij.naam_vbl, 'Anna Maria Peeters', 'de naam van de bond blijft bewaard');
});

test('een geboortedatum aanpassen zet enkel die bron op club', async () => {
  const db = zetKlaar();
  await bewaar(db, { id: 'p1', geboortedatum: '2011-02-03' });
  const rij = lees(db);
  assert.equal(rij.geboortedatum_bron, 'club');
  assert.equal(rij.naam_bron, 'afgeleid', 'de naam hoort niet mee te veranderen');
});

test('opslaan zonder iets te wijzigen laat de bron-vlaggen ongemoeid', async () => {
  // Anders zou een scherm dat alle velden terugstuurt de synchronisatie in één
  // klik volledig uitschakelen.
  const db = zetKlaar();
  const uit = await bewaar(db, {
    id: 'p1',
    voornaam: 'Anna',
    achternaam: 'Maria Peeters',
    geboortedatum: '2011-01-01',
  });
  assert.deepEqual(uit.body.gewijzigd, []);
  const rij = lees(db);
  assert.equal(rij.naam_bron, 'afgeleid');
  assert.equal(rij.geboortedatum_bron, 'vbl');
});

test('een adres invullen raakt geen enkele bron-vlag', async () => {
  const db = zetKlaar();
  await bewaar(db, { id: 'p1', straat: 'Bondgenotenlaan', nummer: '1', postcode: '3000', gemeente: 'Leuven' });
  const rij = lees(db);
  assert.equal(rij.gemeente, 'Leuven');
  assert.equal(rij.naam_bron, 'afgeleid');
  assert.equal(rij.geboortedatum_bron, 'vbl');
});

test('velden van de bond zijn niet aanpasbaar', async () => {
  const db = zetKlaar();
  const uit = await bewaar(db, { id: 'p1', rel_guid: 'REL-999', lid_nr: '000', naam_vbl: 'gehackt' });
  assert.equal(uit.status, 400, 'er valt niets aanpasbaars te wijzigen');
  const rij = lees(db);
  assert.equal(rij.rel_guid, 'REL-1');
  assert.equal(rij.lid_nr, '900001');
});

test('een leeg veld wordt null en geen lege tekst', async () => {
  const db = zetKlaar();
  await bewaar(db, { id: 'p1', tel_gsm: '   ' });
  assert.equal(lees(db).tel_gsm, null);
});

test('een onbestaande geboortedatum wordt geweigerd', async () => {
  const uit = await bewaar(zetKlaar(), { id: 'p1', geboortedatum: '2011-02-31' });
  assert.equal(uit.status, 400);
  assert.match(uit.body.fout, /bestaat niet/);
});

test('een verkeerd datumformaat wordt geweigerd', async () => {
  const uit = await bewaar(zetKlaar(), { id: 'p1', geboortedatum: '01-01-2011' });
  assert.equal(uit.status, 400);
});

test('een adres zonder apenstaartje wordt geweigerd', async () => {
  const uit = await bewaar(zetKlaar(), { id: 'p1', email: 'geen adres' });
  assert.equal(uit.status, 400);
});

test('een e-mailadres dat al bij iemand anders staat, geeft 409', async () => {
  // Het adres is de sleutel naar een account; twee personen ermee kan niet.
  const db = zetKlaar();
  const uit = await bewaar(db, { id: 'p1', email: 'a@b.c' });
  assert.equal(uit.status, 409);
  assert.match(uit.body.fout, /iemand anders/);
});

test('een achternaam mag niet leeg worden', async () => {
  const uit = await bewaar(zetKlaar(), { id: 'p1', achternaam: '' });
  assert.equal(uit.status, 400);
});

test('gsm_delen aanvaardt enkel de twee bekende standen', () => {
  assert.equal(controleer({ gsm_delen: 'team' }).length, 0);
  assert.equal(controleer({ gsm_delen: 'iedereen' }).length, 1);
});

test('een onbestaande persoon geeft 404', async () => {
  const uit = await bewaar(zetKlaar(), { id: 'bestaat-niet', voornaam: 'X' });
  assert.equal(uit.status, 404);
});

test('elke wijziging komt in het logboek', async () => {
  const db = zetKlaar();
  await bewaar(db, { id: 'p1', voornaam: 'Anna Maria' });
  const regel = db._sqlite.prepare(`SELECT * FROM logboek ORDER BY id DESC LIMIT 1`).get();
  assert.match(regel.wat, /aangepast/);
  assert.equal(regel.wie, 'p-admin');
});

async function zetActief(db, id, actief) {
  const res = await persoonActief({
    db,
    persoon: beheerder,
    request: new Request('https://x/api/admin/persoon/actief', {
      method: 'POST',
      body: JSON.stringify({ id, actief }),
    }),
  });
  return { status: res.status, body: await res.json() };
}

test('op te verwijderen zetten maakt inactief en noteert wanneer', async () => {
  const db = zetKlaar();
  await zetActief(db, 'p1', false);
  const rij = lees(db);
  assert.equal(rij.actief, 0);
  assert.ok(rij.inactief_sinds, 'de datum bepaalt wanneer het echt gewist wordt');
});

test('terugdraaien wist de datum weer', async () => {
  const db = zetKlaar();
  await zetActief(db, 'p1', false);
  await zetActief(db, 'p1', true);
  const rij = lees(db);
  assert.equal(rij.actief, 1);
  assert.equal(rij.inactief_sinds, null);
});

test('een beheerder kan zichzelf niet op te verwijderen zetten', async () => {
  // Dat zou hem buitensluiten, met de D1-console als enige weg terug.
  const db = zetKlaar();
  const uit = await zetActief(db, 'p-admin', false);
  assert.equal(uit.status, 400);
  assert.equal(lees(db, 'p-admin').actief, 1);
});

// --- Handmatig een persoon aan een team koppelen (punt Y) -------------------

function verzoek(body) {
  return new Request('https://x', { method: 'POST', body: JSON.stringify(body) });
}

test('de routes vragen personen.beheren', () => {
  const koppel = ROUTES.find((r) => r.pad === '/api/admin/persoon/team-koppelen');
  const ontkoppel = ROUTES.find((r) => r.pad === '/api/admin/persoon/team-ontkoppelen');
  assert.equal(koppel.recht, 'personen.beheren');
  assert.equal(ontkoppel.recht, 'personen.beheren');
});

test('een beheerder koppelen aan een team lukt, met bron club', async () => {
  const db = zetKlaar();
  const res = await teamKoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 200);
  const rij = db._sqlite.prepare(`SELECT * FROM team_spelers WHERE persoon_id = 'p-admin'`).get();
  assert.equal(rij.bron, 'club');
  assert.equal(rij.bij_bond, 0, 'de bond weet hier niets van');
});

test('koppelen met een onbestaand team geeft 404', async () => {
  const db = zetKlaar();
  const res = await teamKoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL9999ZZZ  1' }),
  });
  assert.equal(res.status, 404);
});

test('koppelen met een onbestaande persoon geeft 404', async () => {
  const db = zetKlaar();
  const res = await teamKoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'niet-bestaand', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 404);
});

test('een tweede keer koppelen maakt geen dubbele rij en geen fout', async () => {
  const db = zetKlaar();
  await teamKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL1125J16  2' }) });
  const res = await teamKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL1125J16  2' }) });
  assert.equal(res.status, 200);
  const aantal = db._sqlite.prepare(`SELECT count(*) AS n FROM team_spelers WHERE persoon_id = 'p-admin'`).get().n;
  assert.equal(aantal, 1);
});

test('ontkoppelen van een handmatige koppeling lukt', async () => {
  const db = zetKlaar();
  await teamKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL1125J16  2' }) });
  const res = await teamOntkoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 200);
  const rij = db._sqlite.prepare(`SELECT * FROM team_spelers WHERE persoon_id = 'p-admin'`).get();
  assert.equal(rij, undefined);
});

test('een VBL-koppeling (bron vbl) wordt geweigerd bij ontkoppelen', async () => {
  const db = zetKlaar();
  const res = await teamOntkoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p1', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 400);
  const rij = db._sqlite.prepare(`SELECT * FROM team_spelers WHERE persoon_id = 'p1'`).get();
  assert.ok(rij, 'de vbl-koppeling blijft gewoon bestaan');
});

test('ontkoppelen van een onbestaande koppeling geeft 404', async () => {
  const db = zetKlaar();
  const res = await teamOntkoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 404);
});

test('koppelen en ontkoppelen komen allebei in het logboek', async () => {
  const db = zetKlaar();
  await teamKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL1125J16  2' }) });
  await teamOntkoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p-admin', team_guid: 'BVBL1125J16  2' }) });
  const regels = db._sqlite.prepare(`SELECT wat FROM logboek ORDER BY id`).all().map((r) => r.wat);
  assert.ok(regels.includes('persoon handmatig aan team gekoppeld'));
  assert.ok(regels.includes('handmatige teamkoppeling verwijderd'));
});

test('persoonTonen geeft nu ook de bron van elke teamkoppeling mee', async () => {
  const db = zetKlaar();
  const res = await persoonTonen({ db, seizoen, request: new Request('https://x/api/admin/persoon?id=p1') });
  const body = await res.json();
  assert.equal(body.ploegen[0].bron, 'vbl');
});

// --- Handmatig een rol koppelen (punt T11) ---------------------------------

test('de rol-routes vragen personen.beheren', () => {
  const koppel = ROUTES.find((r) => r.pad === '/api/admin/persoon/rol-koppelen');
  const ontkoppel = ROUTES.find((r) => r.pad === '/api/admin/persoon/rol-ontkoppelen');
  assert.equal(koppel.recht, 'personen.beheren');
  assert.equal(ontkoppel.recht, 'personen.beheren');
});

test('COORD koppelen aan een team lukt, met bron club', async () => {
  const db = zetKlaar();
  const res = await rolKoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 200);
  const rij = db._sqlite.prepare(`SELECT * FROM rollen WHERE persoon_id = 'p1' AND rol = 'COORD'`).get();
  assert.equal(rij.bron, 'club');
  assert.equal(rij.team_guid, 'BVBL1125J16  2');
});

test('ADMIN koppelen vraagt geen team_guid en slaat het als NULL op', async () => {
  const db = zetKlaar();
  const res = await rolKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'ADMIN' }) });
  assert.equal(res.status, 200);
  const rij = db._sqlite.prepare(`SELECT * FROM rollen WHERE persoon_id = 'p1' AND rol = 'ADMIN'`).get();
  assert.equal(rij.team_guid, null);
  assert.equal(rij.seizoen, null);
});

test('ADMIN koppelen mét een team_guid wordt geweigerd', async () => {
  const db = zetKlaar();
  const res = await rolKoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p1', rol: 'ADMIN', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 400);
});

test('COORD koppelen zonder team_guid wordt geweigerd', async () => {
  const db = zetKlaar();
  const res = await rolKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'COORD' }) });
  assert.equal(res.status, 400);
});

test('een onbekende rol wordt geweigerd', async () => {
  const db = zetKlaar();
  const res = await rolKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'SUPERADMIN' }) });
  assert.equal(res.status, 400);
});

test('koppelen aan een onbestaand team geeft 404', async () => {
  const db = zetKlaar();
  const res = await rolKoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL9999ZZZ  1' }),
  });
  assert.equal(res.status, 404);
});

test('koppelen bij een onbestaande persoon geeft 404', async () => {
  const db = zetKlaar();
  const res = await rolKoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'niet-bestaand', rol: 'COORD', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 404);
});

test('een tweede keer koppelen maakt geen dubbele rij en geen fout', async () => {
  const db = zetKlaar();
  const doe = () => rolKoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL1125J16  2' }),
  });
  await doe();
  const res = await doe();
  assert.equal(res.status, 200);
  const aantal = db._sqlite.prepare(`SELECT count(*) AS n FROM rollen WHERE persoon_id = 'p1' AND rol = 'COORD'`).get().n;
  assert.equal(aantal, 1);
});

test('ontkoppelen van een handmatige rol lukt', async () => {
  const db = zetKlaar();
  await rolKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL1125J16  2' }) });
  const res = await rolOntkoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 200);
  const rij = db._sqlite.prepare(`SELECT * FROM rollen WHERE persoon_id = 'p1' AND rol = 'COORD'`).get();
  assert.equal(rij, undefined);
});

test('een VBL-rol (COACH) kan hier niet ontkoppeld worden', async () => {
  const db = zetKlaar();
  db._sqlite.exec(
    `INSERT INTO rollen (persoon_id, rol, team_guid, seizoen, bron) VALUES ('p1', 'COACH', 'BVBL1125J16  2', '2026-27', 'vbl')`
  );
  const res = await rolOntkoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p1', rol: 'COACH', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 400);
  const rij = db._sqlite.prepare(`SELECT * FROM rollen WHERE persoon_id = 'p1' AND rol = 'COACH'`).get();
  assert.ok(rij, 'de vbl-rol blijft gewoon bestaan');
});

test('een ADMIN kan zijn eigen ADMIN-rol niet verwijderen', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol, bron) VALUES ('p-admin', 'ADMIN', 'club')`);
  const res = await rolOntkoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p-admin', rol: 'ADMIN' }),
  });
  assert.equal(res.status, 400);
  const rij = db._sqlite.prepare(`SELECT * FROM rollen WHERE persoon_id = 'p-admin' AND rol = 'ADMIN'`).get();
  assert.ok(rij, 'de eigen ADMIN-rol blijft bestaan');
});

test('een ADMIN kan wél iemand anders zijn ADMIN-rol verwijderen', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol, bron) VALUES ('p1', 'ADMIN', 'club')`);
  const res = await rolOntkoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'ADMIN' }) });
  assert.equal(res.status, 200);
});

test('ontkoppelen van een onbestaande rol geeft 404', async () => {
  const db = zetKlaar();
  const res = await rolOntkoppelen({
    db, persoon: beheerder, seizoen,
    request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL1125J16  2' }),
  });
  assert.equal(res.status, 404);
});

test('rol koppelen en ontkoppelen komen allebei in het logboek', async () => {
  const db = zetKlaar();
  await rolKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL1125J16  2' }) });
  await rolOntkoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL1125J16  2' }) });
  const regels = db._sqlite.prepare(`SELECT wat FROM logboek ORDER BY id`).all().map((r) => r.wat);
  assert.ok(regels.includes('rol handmatig gekoppeld'));
  assert.ok(regels.includes('handmatige rol verwijderd'));
});

test('persoonTonen geeft ook de teamnaam mee bij een rol met een team', async () => {
  const db = zetKlaar();
  await rolKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'COORD', team_guid: 'BVBL1125J16  2' }) });
  const res = await persoonTonen({ db, seizoen, request: new Request('https://x/api/admin/persoon?id=p1') });
  const body = await res.json();
  const rol = body.rollen.find((r) => r.rol === 'COORD');
  assert.equal(rol.team_naam, 'J16 B');
});

test('een clubbrede rol (ADMIN) heeft geen team_naam', async () => {
  const db = zetKlaar();
  await rolKoppelen({ db, persoon: beheerder, seizoen, request: verzoek({ persoon_id: 'p1', rol: 'ADMIN' }) });
  const res = await persoonTonen({ db, seizoen, request: new Request('https://x/api/admin/persoon?id=p1') });
  const body = await res.json();
  const rol = body.rollen.find((r) => r.rol === 'ADMIN');
  assert.equal(rol.team_naam, null);
});

// S98 (0.102.0): elk onderwerp van de fiche in een eigen vak, in een vaste volgorde, en niets dat erbuiten valt.
test('de fiche: wie iemand is, waar hij bij hoort, en pas dan wat je zelden nodig hebt', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const fiche = html.slice(html.indexOf('<section id="persoon"'), html.indexOf('<section id="persoonnieuw"'));
  const vakken = fiche.split('<div class="fichevak').slice(1);
  const hoort = {
    Gegevens: ['persoonoverzicht', 'persoonwijzigen', 'persoonform'],
    'Ploegen als speler': ['persoonploegenlijf', 'persoonteamkoppelen'],
    'Ouders en kinderen': ['persoonfamilielijf', 'persoonmeelezen', 'persoonfamilieform', 'persoonnieuweouder'],
    Rollen: ['persoonrollenlijf', 'persoonrolkoppelen'],
    'Andere acties': ['persoonwelkomvoorbereiden', 'andereclubform', 'samenvoegform'],
    'Weg uit de club': ['persoonverwijderen'],
  };
  assert.deepEqual(vakken.map((v) => v.match(/<h3>([^<]+)<\/h3>/g).join()), Object.keys(hoort).map((t) => `<h3>${t}</h3>`));
  for (const [i, [titel, ids]] of Object.entries(hoort).entries()) for (const id of ids) assert.ok(vakken[i].includes(`id="${id}"`), `${id} hoort bij ${titel}`);
});
