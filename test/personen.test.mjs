// Personen (0.74.0): zoeken, filteren, de fiche en iemand toevoegen.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { personenZoeken } from '../src/routes/admin/bekijken.js';
import { persoonNieuw, persoonTonen } from '../src/routes/admin/persoon.js';
import { aantalTekst, functieTekst, kaartHtml } from '../public/js/schermen/personen.js';
import { familieHtml, overzichtHtml, signalen } from '../public/js/schermen/persoon.js';

const seizoen = { code: 'S' };
const jaar = new Date().getUTCFullYear();

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1), ('OUD', 'Vorig', 0);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club U12 A', 'U12 A', 1), ('T2', 'S', 'Club U14', 'U14', 1), ('T1', 'OUD', 'Oud U10', 'U10', 1);
    INSERT INTO personen (id, voornaam, achternaam, geboortedatum, email, actief, is_testpersoon) VALUES
      ('kim', 'Kim', 'Aap', '${jaar - 10}-01-01', NULL, 1, 0),
      ('lou', 'Lou', 'Beer', '${jaar - 11}-01-01', NULL, 1, 0),
      ('mia', 'Mia', 'Mama', NULL, 'mia@x.be', 1, 0),
      ('nul', 'Noa', 'Nulmama', NULL, NULL, 1, 0),
      ('coach', 'Cas', 'Coach', '${jaar - 40}-01-01', 'cas@x.be', 1, 0),
      ('baas', 'Bea', 'Baas', '${jaar - 50}-01-01', 'bea@x.be', 1, 0),
      ('weg', 'Wim', 'Weg', NULL, NULL, 0, 0),
      ('testpersoon', 'Test', 'Persoon', NULL, NULL, 1, 1);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bij_bond, bron) VALUES
      ('kim', 'T1', 'S', 1, 'vbl'), ('lou', 'T1', 'S', 0, 'vbl'), ('lou', 'T2', 'S', 0, 'club'), ('coach', 'T1', 'OUD', 1, 'vbl');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S'), ('mia', 'COACH', 'T1', 'OUD');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim'), ('nul', 'lou');
    INSERT INTO accounts (sub, persoon_id, email) VALUES ('s1', 'baas', 'bea@x.be');
  `);
  return db;
}

const vraag = async (db, wat) => {
  const res = await personenZoeken({ db, seizoen, request: new Request(`https://x/?${new URLSearchParams(wat)}`) });
  return { status: res.status, ...(await res.json()) };
};
const ids = async (db, wat) => (await vraag(db, wat)).personen.map((p) => p.id);

test('filteren op ploeg geeft spelers en begeleiding van dit seizoen', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('weg', 'T1', 'S')`);
  assert.deepEqual(await ids(db, { ploeg: 'T1' }), ['kim', 'coach'], 'lou staat niet meer bij de bond, mia was vorig seizoen coach');
  assert.deepEqual(await ids(db, { ploeg: 'T2' }), ['lou'], 'zelf toegevoegd telt mee');
});

test('filteren op functie', async () => {
  const db = zetKlaar();
  assert.deepEqual(await ids(db, { rol: 'SPELER' }), ['kim', 'lou']);
  assert.deepEqual(await ids(db, { rol: 'OUVO' }), ['mia', 'nul']);
  assert.deepEqual(await ids(db, { rol: 'COACH' }), ['coach']);
  assert.deepEqual(await ids(db, { rol: 'ADMIN' }), ['baas']);
  assert.deepEqual(await ids(db, { rol: "x' OR 1=1 --" }), []);
});

test('filteren op wat ontbreekt', async () => {
  const db = zetKlaar();
  assert.deepEqual(await ids(db, { mist: 'adres' }), ['lou', 'nul'], 'kim is bereikbaar via mia, lou niet via noa');
  assert.deepEqual(await ids(db, { mist: 'aanmelding' }), ['coach', 'mia']);
  assert.deepEqual(await ids(db, { mist: 'ouder' }), []);
  db._sqlite.exec('DELETE FROM ouder_kind');
  assert.deepEqual(await ids(db, { mist: 'ouder' }), ['kim', 'lou']);
  assert.deepEqual(await ids(db, { mist: 'weg' }), ['weg']);
  assert.equal((await vraag(db, { mist: 'toString' })).status, 400);
});

test('filters en zoekterm werken samen, en zonder iets komt er geen ledenlijst', async () => {
  const db = zetKlaar();
  assert.deepEqual(await ids(db, { ploeg: 'T1', rol: 'COACH' }), ['coach']);
  assert.deepEqual(await ids(db, { zoek: 'kim', ploeg: 'T1' }), ['kim']);
  assert.equal((await vraag(db, {})).status, 400);
  assert.equal((await vraag(db, { zoek: 'k', ploeg: 'T1' })).status, 400);
  assert.deepEqual(await ids(db, { zoek: 'weg' }), ['weg'], 'met enkel een zoekterm ook wie weggaat');
  assert.deepEqual(await ids(db, { zoek: 'aap kim' }), ['kim'], 'ook achternaam eerst');
  assert.deepEqual(await ids(db, { zoek: 'persoon' }), [], 'nooit de testpersoon');
});

test('elke treffer zegt waar iemand bij hoort', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol) VALUES ('coach', 'YO')`);
  const van = async (zoek) => (await vraag(db, { zoek })).personen[0].functies.map(functieTekst);
  assert.deepEqual(await van('kim aap'), ['Speler bij U12 A']);
  assert.deepEqual(await van('lou beer'), ['Speler bij U14']);
  assert.deepEqual((await van('cas coach')).sort(), ['Coach bij U12 A', 'Youth Official']);
  assert.deepEqual(await van('mia mama'), ['Ouder van Kim Aap'], 'de rol van vorig seizoen niet');
  assert.ok((await vraag(db, { zoek: 'bea baas' })).personen[0].laatste_aanmelding);
});

test('meer dan vijftig: het totaal klopt', async () => {
  const db = zetKlaar();
  for (let i = 0; i < 60; i++) db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('m${i}', 'Veel', 'Volk${i}')`);
  const uit = await vraag(db, { zoek: 'volk' });
  assert.deepEqual([uit.aantal, uit.totaal, uit.meer], [50, 60, true]);
  assert.equal(aantalTekst(uit), 'De eerste 50 van 60. Zoek of filter verder.');
  assert.equal(aantalTekst({ aantal: 1, totaal: 1, meer: false }), '1 persoon');
  assert.equal(aantalTekst(await vraag(db, { zoek: 'niemand' })), 'Niemand gevonden.');
});

test('een kaartje toont wat er ontbreekt, en maakt namen veilig', () => {
  const p = { id: 'a', voornaam: '<i>', achternaam: 'X', email: null, actief: 1, laatste_aanmelding: null, functies: [] };
  assert.match(kaartHtml(p), /&lt;i&gt; X[^]*Geen ploeg of rol dit seizoen[^]*geen e-mailadres/);
  assert.match(kaartHtml({ ...p, email: 'a@x.be' }), /nog nooit aangemeld/);
  assert.doesNotMatch(kaartHtml({ ...p, email: 'a@x.be', laatste_aanmelding: '2026-01-01' }), /klein/);
  const weg = kaartHtml({ ...p, actief: 0 });
  assert.match(weg, /op te verwijderen/);
  assert.doesNotMatch(weg, /geen e-mailadres/);
});

const fiche = async (db, id) => (await persoonTonen({ db, seizoen, request: new Request(`https://x/?id=${id}`) })).json();

test('de fiche zegt wat er ontbreekt', async () => {
  const db = zetKlaar();
  assert.deepEqual(signalen(await fiche(db, 'kim')), ['Geen eigen e-mailadres. Berichten gaan naar de ouders.']);
  assert.match(signalen(await fiche(db, 'nul'))[0], /kan niet aanmelden/);
  assert.deepEqual(signalen(await fiche(db, 'coach')), ['Heeft zich nog nooit aangemeld.']);
  assert.deepEqual(signalen(await fiche(db, 'baas')), []);
  assert.deepEqual(signalen(await fiche(db, 'weg')), ['Staat op te verwijderen. Aanmelden kan niet meer.']);
  db._sqlite.exec('DELETE FROM ouder_kind');
  assert.match(signalen(await fiche(db, 'kim')).at(-1), /nog geen ouder/);
  const baas = overzichtHtml(await fiche(db, 'baas'));
  assert.match(baas, /mailto:bea@x\.be/);
  assert.match(baas, /laatst op/);
  assert.match(familieHtml(await fiche(zetKlaar(), 'mia')), /data-persoon-open="kim"[^]*data-ouder="mia" data-kind="kim"/);
});

const nieuw = async (db, body) => {
  const res = await persoonNieuw({ db, persoon: { id: 'baas' }, request: new Request('https://x/', { method: 'POST', body: JSON.stringify(body) }) });
  return { status: res.status, ...(await res.json()) };
};

test('iemand toevoegen', async () => {
  const db = zetKlaar();
  assert.equal(ROUTES.find((r) => r.pad === '/api/admin/persoon/nieuw').recht, 'personen.beheren');
  const uit = await nieuw(db, { voornaam: ' Eva ', achternaam: 'Nieuw', email: 'Eva@X.be', geboortedatum: '', actief: 0, is_testpersoon: 1 });
  const p = db._sqlite.prepare('SELECT * FROM personen WHERE id = ?').get(uit.id);
  assert.deepEqual([p.voornaam, p.email, p.geboortedatum, p.actief, p.is_testpersoon, p.naam_bron], ['Eva', 'eva@x.be', null, 1, 0, 'club']);
  const log = db._sqlite.prepare(`SELECT * FROM logboek WHERE wat = 'persoon toegevoegd'`).get();
  assert.deepEqual([log.wie, log.details], ['baas', uit.id]);
});

test('dezelfde naam vraagt eerst, zelfde adres kan nooit', async () => {
  const db = zetKlaar();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('zoe', 'Zoë', 'Élan')`);
  const n = () => db._sqlite.prepare('SELECT count(*) AS n FROM personen').get().n;
  const voor = n();
  assert.deepEqual((await nieuw(db, { voornaam: 'ZOË', achternaam: 'élan' })).bestaat.map((p) => p.id), ['zoe']);
  assert.equal(n(), voor);
  const dubbel = await nieuw(db, { voornaam: 'An', achternaam: 'Der', email: 'MIA@x.be', toch: true });
  assert.equal(dubbel.status, 409);
  assert.match(dubbel.fout, /Mia Mama/);
  assert.equal(n(), voor);
  assert.ok((await nieuw(db, { voornaam: 'Zoë', achternaam: 'Élan', toch: true })).id);
  assert.equal(n(), voor + 1);
});

test('een onvolledige of foute invoer wordt geweigerd', async () => {
  const db = zetKlaar();
  for (const fout of [{}, { voornaam: 'A' }, { achternaam: 'B' }, { voornaam: ' ', achternaam: 'B' }, { voornaam: 'A', achternaam: 'B', email: 'x' },
    { voornaam: 'A', achternaam: 'B', geboortedatum: '2011-02-31' }, { voornaam: 'A'.repeat(101), achternaam: 'B' }]) {
    assert.equal((await nieuw(db, fout)).status, 400, JSON.stringify(fout));
  }
});
