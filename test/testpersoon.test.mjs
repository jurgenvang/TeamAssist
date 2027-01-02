// De vaste testpersoon hoort in geen enkele lijst met echte mensen (T12, 0.51.0).
//
// Een query vergeten is hier de makkelijkste fout. Daarom loopt de eerste test
// elke query in src/ na die uit `personen` leest: ofwel sluit ze de testpersoon
// uit, ofwel staat ze hieronder met de reden waarom niet. Een nieuwe query doet
// de test dus falen tot iemand erover nadacht.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { maakDb, schemaVoor088 } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { teamLeden, personenZoeken } from '../src/routes/admin/bekijken.js';
import { ploeggenoten } from '../src/routes/ploeggenoten.js';
import { aanwezigheidTonen } from '../src/routes/admin/aanwezigheid-beheer.js';
import { taakKandidaten, wedstrijdtaakToewijzen } from '../src/routes/admin/wedstrijdtaken.js';
import { sjabloonExporteren } from '../src/routes/admin/sjabloon.js';
import { volledigBlad } from '../src/routes/admin/backup.js';
import { kandidatenTonen, aanduiden } from '../src/officials/routes.js';
import { clubOverzicht } from '../src/officials/overzicht.js';
import { beheerders, yoPlus } from '../src/officials/ontvangers.js';
import { ontvangers } from '../src/lib/doelgroep.js';
import { oudersVan } from '../src/lib/namens.js';

const EEN = 'één persoon, op zijn id';
const ZELF = 'de aangemelde persoon en zijn eigen kinderen';
const AANGEDUID = 'enkel wie aangeduid is, en de testpersoon kan niet aangeduid worden';
// bestand → [aantal queries zonder uitsluiting, waarom]
const MAG_ZONDER = {
  'demo/poort.js': [2, 'de persoon bij een rol van de demo; daar bestaat geen testpersoon'],
  'demo/vullen.js': [2, 'de demo: hoeveel personen er zijn, en wie bij een sessie hoort'],
  'lib/aanmeldenals.js': [1, EEN],
  'lib/antwoordlink.js': [1, 'wie de mail kreeg, en die gaat nooit naar de testpersoon'],
  'lib/inzage.js': [5, `${EEN}; en ${ZELF}`],
  'lib/maildienst.js': [1, 'het adres bij een mail die al voor die persoon klaarstond'],
  'lib/namens.js': [1, ZELF],
  'lib/opkuis.js': [2, 'wissen wat op te verwijderen staat; en of een sessie nog bij een actieve persoon hoort'],
  'lib/overzetten.js': [1, 'aanmelden: de testpersoon mag een eigen adres hebben'],
  'lib/passkeys.js': [1, 'aanmelden: de testpersoon mag een eigen adres hebben'],
  'lib/persoonwijzigen.js': [1, EEN],
  'lib/sessies.js': [1, 'aanmelden: de testpersoon mag een eigen adres hebben'],
  'lib/verwittigen.js': [4, `${EEN}; ${ZELF}; en twee keer enkel de taal`],
  'officials/bond.js': [1, 'filtert op IS_OFFICIAL, dat hem uitsluit'],
  'officials/extern.js': [3, `${AANGEDUID}; en twee keer ${EEN}`],
  'officials/facturatie.js': [4, AANGEDUID],
  'officials/forfait.js': [1, AANGEDUID],
  'officials/herinneringen.js': [2, AANGEDUID],
  'officials/mentor-routes.js': [1, 'de mentor van deze wedstrijd, en die is nooit de testpersoon'],
  'officials/mentor.js': [1, 'wie al aangeduid staat als mentor'],
  'officials/overzicht.js': [1, AANGEDUID],
  'officials/routes.js': [5, `${AANGEDUID}; en ${EEN}`],
  'officials/voorkeuren.js': [1, EEN],
  'officials/vrijgeven-periode.js': [1, AANGEDUID],
  'routes/aanmeldlink.js': [1, 'aanmelden: de testpersoon mag een eigen adres hebben'],
  'routes/bevestig.js': [1, 'de persoon bij de link uit een mail die nooit naar de testpersoon gaat'],
  'routes/aanwezigheid-opgave.js': [2, ZELF],
  'routes/activiteiten.js': [1, ZELF],
  'routes/clubvragen.js': [3, 'de naam bij wie iets vroeg of antwoordde; de testpersoon kan niets vragen'],
  'routes/admin/aanmeldingen.js': [2, 'de testpersoon wordt apart geweigerd; en een adres is uniek over iedereen'],
  'routes/admin/ledenbestand.js': [1, 'de naam bij wie het bestand oplaadde'],
  'routes/admin/logboek.js': [1, 'de naam bij een logregel'],
  'routes/admin/ploegbericht.js': [1, 'de naam bij wie een bericht aan de ploeg stuurde'],
  'routes/admin/persoon.js': [9, `${EEN}; en of een adres nog vrij is, uniek over iedereen`],
  'routes/admin/samenvoegen.js': [1, `${EEN}; magNiet() weigert de testpersoon`],
  'routes/admin/sjabloon.js': [1, 'zoekt op adres, en dat is uniek over iedereen'],
  'routes/admin/wedstrijden.js': [1, 'wie zelf aanvinkte dat hij op de hoogte wil blijven'],
  'routes/admin/wedstrijdtaken.js': [1, 'de naam bij een taak, en de testpersoon kan er geen krijgen'],
  'routes/agenda.js': [1, ZELF],
  'routes/agendalink.js': [2, EEN],
  'routes/andereclub.js': [1, 'of een lidnummer nog vrij is, uniek over iedereen'],
  'routes/berichten.js': [2, ZELF],
  'routes/lidkaart.js': [1, ZELF],
  'routes/meelezen.js': [2, EEN],
  'routes/mij.js': [1, ZELF],
  'routes/mijngegevens.js': [3, `${EEN}; en of een adres nog vrij is, uniek over iedereen`],
  'routes/push.js': [2, EEN],
  'routes/sessie.js': [1, 'aanmelden: de testpersoon mag een eigen adres hebben'],
  'routes/vervoer.js': [1, ZELF],
};

test('elke query op personen sluit de testpersoon uit, of zegt waarom niet', () => {
  const map = new URL('../src/', import.meta.url);
  const gevonden = {};
  for (const f of readdirSync(map, { recursive: true }).map((x) => String(x).replaceAll('\\', '/')).filter((x) => x.endsWith('.js'))) {
    const bron = readFileSync(new URL(f, map), 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
    for (const [, sql] of bron.matchAll(/`((?:[^`\\]|\\.)*)`/g)) {
      if (/\b(FROM|JOIN)\s+personen\b/i.test(sql) && !/^\s*DELETE/i.test(sql) && !/is_testpersoon/.test(sql)) gevonden[f] = (gevonden[f] ?? 0) + 1;
    }
  }
  assert.deepEqual(gevonden, Object.fromEntries(Object.entries(MAG_ZONDER).map(([f, [n]]) => [f, n])));
});

async function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam, officials, gevolgd) VALUES ('T1', 'S', 'U12 A', 1, 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('baas', 'Bea', 'Baas', 'baas@x.be'), ('echt', 'Eva', 'Echt', 'eva@x.be');
    INSERT INTO personen (id, voornaam, achternaam, email, is_testpersoon) VALUES ('testpersoon', 'Test', 'Persoon', 'proef@x.be', 1);
    INSERT INTO accounts (sub, persoon_id, email) VALUES ('a', 'echt', 'eva@x.be'), ('b', 'testpersoon', 'proef@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W', 'T1', 'S', date('now', '+3 days'), '10:00', 1, 'Diest');
    INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code, scope) VALUES (1, 'G12', 1);
    INSERT INTO wedstrijdtaken (id, wedstrijd_id, taak) VALUES (1, 1, 'klok');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_door) VALUES
      ('wedstrijd', 1, 'T1', 'S', 'testpersoon', 'SPELER', 'aanwezig', 'testpersoon'), ('wedstrijd', 1, 'T1', 'S', 'echt', 'SPELER', 'aanwezig', 'testpersoon');
  `);
  for (const p of ['echt', 'testpersoon']) {
    s.exec(`
      INSERT INTO rollen (persoon_id, rol) VALUES ('${p}', 'YOPLUS'), ('${p}', 'YOADM');
      INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('${p}', 'COACH', 'T1', 'S');
      INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('${p}', 'T1', 'S');
      INSERT INTO officials_beschikbaarheid (persoon_id, wedstrijd_id, status) VALUES ('${p}', 1, 'ja');`);
  }
  s.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('kind', 'Kim', 'Kind'); INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('echt', 'kind'), ('testpersoon', 'kind')`);
  const persoon = s.prepare(`SELECT * FROM personen WHERE id = 'baas'`).get();
  const rechten = await rechtenVoor(db, 'baas', 'S');
  const doe = async (route, pad, body) => {
    const r = await route({ db, env: {}, persoon, rechten, seizoen: { code: 'S', naam: 'Seizoen' }, request: new Request(`https://x${pad}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}) });
    return { status: r.status, tekst: await r.text() };
  };
  return { db, doe };
}

test('hij staat in geen enkel scherm, en de echte persoon met dezelfde rollen wel', async () => {
  const { db, doe } = await zetKlaar();
  const schermen = [
    ['ploegleden', teamLeden, '/?team=T1'], ['ploeggenoten', ploeggenoten, '/?team=T1'],
    ['personen zoeken', personenZoeken, '/?zoek=x.be'],
    ['aanwezigheid', aanwezigheidTonen, '/?soort=wedstrijd&activiteit=1'],
    ['taken', taakKandidaten, '/?wedstrijd_id=1'], ['sjabloon', sjabloonExporteren, '/?team=T1'],
    ['kandidaten', kandidatenTonen, '/?wedstrijd_id=1'], ['cluboverzicht', clubOverzicht, '/'],
  ];
  for (const [naam, route, pad] of schermen) {
    const r = await doe(route, pad);
    assert.equal(r.status, 200, `${naam}: ${r.tekst}`);
    assert.match(r.tekst, /Eva|eva@/, naam);
    assert.doesNotMatch(r.tekst, /testpersoon|Persoon|proef@/, naam);
  }
  assert.deepEqual(await beheerders(db), ['baas', 'echt']);
  assert.deepEqual(await yoPlus(db), ['echt']);
  assert.deepEqual((await ontvangers(db, { doelgroep: 'iedereen', seizoen: 'S' })).map((p) => p.id), ['echt']);
  assert.deepEqual((await oudersVan(db, 'kind')).map((p) => p.id), ['echt'], 'anders krijgt hij de echte berichten van een kind');
});

test('hij kan niet aangeduid worden en geen taak krijgen', async () => {
  const { db, doe } = await zetKlaar();
  assert.equal((await doe(aanduiden, '/', { wedstrijd_id: 1, persoon_id: 'testpersoon' })).status, 409);
  assert.equal((await doe(wedstrijdtaakToewijzen, '/', { wedstrijdtaak_id: 1, persoon_id: 'testpersoon' })).status, 400);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM officials_aanduidingen`).get().n, 0);
  assert.equal(db._sqlite.prepare(`SELECT persoon_id FROM wedstrijdtaken`).get().persoon_id, null);
});

test('de backup: niets van hem, wel wat hij bij een ander wijzigde', async () => {
  const { db } = await zetKlaar();
  const lees = async (tabel) => (await (await volledigBlad({ db, persoon: { id: 'baas' }, rechten: { mag: () => true }, request: new Request(`https://x/?tabel=${tabel}`) })).json()).rijen;
  assert.deepEqual((await lees('aanwezigheden')).map((a) => [a.persoon_id, a.opgave_door]), [['echt', null]]);
  assert.deepEqual((await lees('ouder_kind')).map((o) => o.ouder_id), ['echt']);
  const personen = await lees('personen');
  assert.equal(personen.length, 3);
  assert.doesNotMatch(JSON.stringify([personen, await lees('accounts'), await lees('rollen')]), /"testpersoon"|proef@/);
});

test('migratie-0.51.0.sql geeft het schema van nu, en een tweede keer faalt luid', () => {
  const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const nieuw = schemaVoor088(lees('schema.sql'));
  // Ook wat na 0.51.0 bij personen kwam (de agendalink van 0.57.0) hoort hier niet.
  const van51 = nieuw.replace(/CREATE UNIQUE INDEX idx_personen_agenda_alles[^\n]*\n/, '').replace(/,\n(\s*--[^\n]*\n)*\s*agenda_sleutel_alles TEXT\n/, '\n');
  assert.doesNotMatch(van51, /agenda_sleutel_alles/);
  let oud = van51.replace(/(verborgen_tabs\s+TEXT),\n[\s\S]*?\n\);/, '$1\n);');
  oud = oud.replace(/(gelezen_op TEXT,)\n[^\n]*\n\s*is_test [^\n]*/, '$1');
  assert.doesNotMatch(oud, /is_test/);
  const maak = (sql) => { const db = maakDb({ metSchema: false }); db._sqlite.exec(sql); return db._sqlite; };
  const kolommen = (s) => ['personen', 'berichten'].map((t) => s.prepare(`PRAGMA table_info(${t})`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value}`));
  const na = maak(oud);
  na.exec(lees('migratie-0.51.0.sql'));
  assert.deepEqual(kolommen(na), kolommen(maak(van51)));
  assert.throws(() => na.exec(lees('migratie-0.51.0.sql')), /duplicate column/);
});
