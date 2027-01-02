// Beheer (0.93.0): wat vraagt aandacht (S58), wat ontbreekt per ploeg (S59), zoeken (S60),
// de eerste stappen (C48) en het blad van een thuisdag (C43).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { aandachtTonen, stappenWeg } from '../src/routes/admin/aandacht.js';
import { thuisdag } from '../src/routes/admin/thuisdag.js';
import { ROUTES } from '../src/index.js';
import { PUNTEN, STAPPEN, ZOEKWOORDEN, aandachtHtml, zoekInBeheer } from '../public/js/schermen/aandacht.js';
import { thuisdagHtml } from '../public/js/schermen/thuisdag.js';

const dag = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd) VALUES ('T1', 'S', 'Club U12', 'U12', 'G12', 1), ('T2', 'S', 'Club U14', 'U14', 'G14', 1), ('T3', 'S', 'Club U16', 'U16', 'G16', 0);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('baas', 'B', 'A', 'b@x.be'), ('it', 'I', 'T', 'i@x.be'), ('yo', 'Y', 'O', 'y@x.be'), ('fin', 'F', 'I', 'f@x.be'), ('coach', 'Cas', 'C', 'c@x.be'), ('mama', 'Ma', 'M', 'm@x.be');
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('kind', 'Kim', 'K'), ('wees', 'Wes', 'W');
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES ('test', 'T', 'T', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('baas', 'ADMIN', NULL, NULL), ('it', 'ITADM', NULL, NULL), ('yo', 'YOADM', NULL, NULL), ('fin', 'FINADM', NULL, NULL), ('coach', 'COACH', 'T1', 'S');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', 'S'), ('wees', 'T1', 'S'), ('test', 'T1', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kind');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (1, 'T1', 'S', '${dag(3)}', '18:00', '19:00'), (2, 'T1', 'S', '${dag(-3)}', '18:00', '19:00');`);
  const roep = async (fn, wie, { vraag = '', body } = {}) => {
    const r = await fn({
      db, rechten: await rechtenVoor(db, wie, 'S'), persoon: { id: wie }, seizoen: { code: 'S' },
      request: new Request(`https://x/${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, body: await r.json() };
  };
  return { db, s, roep };
}

const codes = (r) => r.body.punten.map((p) => `${p.code}:${p.aantal}`).sort();

test('elk onderwerp wordt geteld, en enkel voor wie dat scherm heeft', async () => {
  const z = zetKlaar();
  assert.deepEqual((await z.roep(aandachtTonen, 'baas')).body.punten, []);
  z.s.exec(`INSERT INTO ouder_vragen (kind_id, aanvrager_id, voornaam, achternaam, email) VALUES ('kind', 'mama', 'P', 'P', 'p@x.be');
    INSERT INTO aanmeldingen_wachtrij (sub, email) VALUES ('a', 'q@x.be'), ('b', 'q@x.be');
    INSERT INTO mail_problemen (gebeurtenis, email, soort) VALUES ('1', 'm@x.be', 'geweigerd'), ('2', 'c@x.be', 'vertraagd'), ('3', 'weg@x.be', 'geweigerd');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, bij_bond) VALUES (1, 'W1', 'T1', 'S', '${dag(3)}', '18:00', 1, 1);
    INSERT INTO officials_problemen (wedstrijd_id, persoon_id, bericht, afgehandeld) VALUES (1, 'yo', 'x', 0), (1, 'yo', 'y', 1);
    INSERT INTO zaal_botsingen (training_id, wedstrijd_guid) VALUES (1, 'W1'), (2, 'W0');
    INSERT INTO app_meldingen (soort, titel, uitleg, belang, status) VALUES ('idee', 'a', 'b', 1, 'nieuw'), ('idee', 'a', 'b', 1, 'klaar');
    INSERT INTO logboek (soort, wat, afgehandeld) VALUES ('fout', 'x', 0), ('beheer', 'y', 0), ('fout', 'z', 1);`);
  // Zonder IT-beheerder doet de clubbeheerder de techniek erbij; hier is er een.
  assert.deepEqual(codes(await z.roep(aandachtTonen, 'baas')), ['aanmeldingen:1', 'botsingen:1', 'logboek:2', 'mails:1', 'officials:1', 'oudervragen:1']);
  assert.deepEqual(codes(await z.roep(aandachtTonen, 'it')), ['appmeldingen:1', 'logboek:1'], 'enkel de technische regels');
  assert.deepEqual(codes(await z.roep(aandachtTonen, 'yo')), ['officials:1']);
  for (const wie of ['fin', 'coach', 'kind']) assert.deepEqual((await z.roep(aandachtTonen, wie)).body, { punten: [], ploegen: null, stappen: null }, wie);
  assert.deepEqual((await z.roep(aandachtTonen, 'baas', { vraag: '?teller=1' })).body, { aantal: 6 }, 'onderwerpen, geen regels');
  assert.equal(ROUTES.find((r) => r.pad === '/api/admin/aandacht/stappen').recht, 'systeem.beheren');
});

test('per gevolgde ploeg wat ontbreekt; een kind met een ouder is te bereiken', async () => {
  const z = zetKlaar();
  const { ploegen } = (await z.roep(aandachtTonen, 'baas')).body;
  assert.deepEqual(ploegen, [
    { guid: 'T1', naam: 'U12', zonder_adres: 1, mist: [] },
    { guid: 'T2', naam: 'U14', zonder_adres: 0, mist: ['coach', 'spelers', 'trainingen'] },
  ]);
  z.s.exec(`UPDATE personen SET email = 'w@x.be' WHERE id = 'wees'; UPDATE trainingen SET datum = '${dag(-1)}' WHERE id = 1;`);
  assert.deepEqual((await z.roep(aandachtTonen, 'baas')).body.ploegen[0].mist, ['trainingen'], 'een voorbije training telt niet');
  // Staat Ploegwerking uit, dan ontbreken er geen trainingen.
  z.s.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('modules_uit', 'ploegwerking')`);
  assert.deepEqual((await z.roep(aandachtTonen, 'baas')).body.ploegen.map((p) => p.guid), ['T2']);
});

test('de eerste stappen: wat klaar is, en weg als iemand dat kiest of als alles klaar is', async () => {
  const z = zetKlaar();
  const klaar = async () => Object.fromEntries((await z.roep(aandachtTonen, 'baas')).body.stappen?.map((x) => [x.code, x.klaar]) ?? []);
  const eerst = await klaar();
  assert.deepEqual([eerst.ploegen, eerst.coaches, eerst.beheerder, eerst.zalen, eerst.berichten], [true, true, false, false, false]);
  assert.equal((await z.roep(stappenWeg, 'baas', { body: {} })).status, 400);
  await z.roep(stappenWeg, 'baas', { body: { weg: true } });
  assert.deepEqual(await klaar(), {});
  await z.roep(stappenWeg, 'baas', { body: { weg: false } });
  assert.equal(Object.keys(await klaar()).length, 11);
  z.s.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('b2', 'B', '2'); INSERT INTO rollen (persoon_id, rol) VALUES ('b2', 'ADMIN'); INSERT INTO zalen (id, naam) VALUES ('Z', 'Z');
    INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot) VALUES ('T1', 'S', 1, '18:00', '19:00', 'Z', '${dag(-1)}', '${dag(9)}');
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('clublogo_url', 'l'), ('privacy_gepubliceerd', '1'), ('bericht_modus', 'normaal'), ('nachtbackup_sleutel', 'k');`);
  assert.deepEqual(await klaar(), {}, 'alles klaar: de lijst verdwijnt');
});

test('het scherm kent elk onderwerp en elke stap, wijst naar iets dat bestaat, en ontsmet', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const bron = readFileSync(new URL('../src/routes/admin/aandacht.js', import.meta.url), 'utf8');
  for (const [, code] of bron.matchAll(/code: '(\w+)'/g)) assert.ok(PUNTEN[code], code);
  for (const p of Object.values(PUNTEN)) {
    assert.ok(html.includes(`id="tab-${p.tab}"`), p.tab);
    if (p.deel) assert.ok(html.includes(`id="${p.deel}"`), p.deel);
  }
  for (const [code, [, tab, deel]] of Object.entries(STAPPEN)) {
    assert.ok(bron.includes(`'${code}'`), code);
    assert.ok(html.includes(`id="tab-${tab}"`));
    if (deel) assert.ok(html.includes(`<summary>${deel}</summary>`), deel);
  }
  const uit = aandachtHtml({ punten: [{ code: 'oudervragen', aantal: 1 }], ploegen: [{ guid: '"><i>', naam: '<b>x', mist: ['coach'], zonder_adres: 2 }], stappen: [{ code: 'club', klaar: true }] });
  assert.ok(!uit.includes('<b>x') && !uit.includes('"><i>'));
  assert.match(uit, /1 ouder om goed te keuren[\s\S]*geen coach · 2 spelers zonder e-mailadres/);
});

test('zoeken: zonder accenten, elk woord moet kloppen, de titel gaat voor', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const titel of Object.keys(ZOEKWOORDEN)) assert.ok(html.includes(`<summary>${titel}</summary>`), titel);
  const bron = [{ titel: 'Zalen', tekst: 'een periode sluiten' }, { titel: 'Schoolvakanties', tekst: 'periode' }, { titel: 'Periodé', tekst: '' }];
  const z = (v) => zoekInBeheer(bron, v).map((x) => x.titel);
  assert.deepEqual(z('PERIODE'), ['Periodé', 'Zalen', 'Schoolvakanties']);
  assert.deepEqual(z('periode sluiten'), ['Zalen']);
  assert.deepEqual([z(''), z('x'), z('bestaat niet')], [[], [], []]);
});

test('het blad van een thuisdag: officials van de bond en van de club, lege lijnen, en taken enkel voor wie de ploeg mag zien', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst, bij_bond, status) VALUES
      (1, 'W1', 'T1', 'S', '${dag(4)}', '10:00', 1, 'Lier', 'Hal', 1, 'gepland'), (2, 'W2', 'T1', 'S', '${dag(4)}', '12:00', 0, 'Uit', 'Ver', 1, 'gepland'),
      (3, 'W3', 'T1', 'S', '${dag(4)}', '14:00', 1, 'Weg', 'Hal', 1, 'afgelast'), (4, 'W4', 'T1', 'S', '${dag(-4)}', '14:00', 1, 'Oud', 'Hal', 1, 'gepland');
    INSERT INTO officials_wedstrijd (wedstrijd_id, off_namen, off_aantal) VALUES (1, '["Ref Bond"]', 1);
    INSERT INTO wedstrijdtaken (wedstrijd_id, taak, persoon_id) VALUES (1, 'klok', 'mama'), (1, 'tablet', NULL);`);
  assert.deepEqual((await z.roep(thuisdag, 'baas')).body.dagen, [{ datum: dag(4), aantal: 1 }]);
  const blad = (await z.roep(thuisdag, 'baas', { vraag: `?datum=${dag(4)}` })).body;
  assert.deepEqual(blad.wedstrijden, [{
    begin: '10:00', ploeg: 'U12', tegenstander: 'Lier', zaal: 'Hal', forfait: false, officials: ['Ref Bond'], officials_open: 1, mentor: null,
    taken: [{ taak: 'klok', naam: 'Ma M' }, { taak: 'tablet', naam: null }],
  }]);
  z.s.exec(`INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id) VALUES (1, 'yo'); INSERT INTO officials_mentors (wedstrijd_id, persoon_id) VALUES (1, 'mama')`);
  const yo = (await z.roep(thuisdag, 'yo', { vraag: `?datum=${dag(4)}` })).body;
  assert.deepEqual([yo.met_taken, yo.wedstrijden[0].taken, yo.wedstrijden[0].officials, yo.wedstrijden[0].officials_open], [false, [], ['Ref Bond', 'Y O'], 0]);
  assert.equal(yo.wedstrijden[0].mentor, 'Ma M');
  for (const wie of ['coach', 'it', 'fin']) assert.equal((await z.roep(thuisdag, wie)).status, 403, wie);
  assert.equal((await z.roep(thuisdag, 'baas', { vraag: '?datum=morgen' })).status, 400);
  const html = thuisdagHtml({ met_officials: true, met_taken: true, wedstrijden: [{ begin: '10:00', ploeg: '<b>', tegenstander: '<i>', zaal: 'Z', officials: ['<u>'], officials_open: 1, mentor: '<em>', taken: [{ taak: 'klok', naam: '<s>' }] }] });
  assert.ok(!/<i>|<u>|<s>|<em>/.test(html));
  assert.match(html, /\.{5,}<br>Mentor: &lt;em&gt;/);
  assert.match(html, /&lt;u&gt;<br>\.{5,}/);
  assert.doesNotMatch(thuisdagHtml({ met_officials: false, met_taken: false, wedstrijden: [{ begin: '1', officials: [], officials_open: 0, taken: [] }] }), /Officials|Taken/);
});
