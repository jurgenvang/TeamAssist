// De herinnering voor wie nog niet zei of hij komt (0.56.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { herinnerOpgave, MAX_PERSONEN } from '../src/lib/opgaveherinnering.js';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';
import { takenVoorUur } from '../src/lib/planner.js';
import { brusselMoment, brusselTijd, dagTekst, plusDagen, brusselDatum } from '../src/lib/klok.js';
import { magOpgaveZetten } from '../src/lib/aanwezigheidregels.js';

const S = 'S';
// De avond waarop de taak loopt. Een vaste dag kan: `nu` gaat mee.
const V = '2027-01-12';
const NU = brusselMoment(V, '19:00');
const na = (n) => plusDagen(V, n);

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, herinnering_opgave) VALUES ('T1', 'S', 'Club G14 A', 'U14 A', 1), ('T2', 'S', 'Club G16 A', 'U16 A', 1), ('T3', 'S', 'Club G12 A', 'U12 A', 0);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('a', 'Ada', 'A', 'a@x.be', '1990-01-01'), ('b', 'Bo', 'B', 'b@x.be', '1990-01-01'), ('c', 'Cis', 'C', 'c@x.be', '1990-01-01'), ('mama', 'Mia', 'M', 'mia@x.be', '1980-01-01'), ('kind', 'Kim', 'K', NULL, '2015-01-01');
    INSERT INTO personen (id, voornaam, email, is_testpersoon) VALUES ('proef', 'Test', 'proef@x.be', 1);
    INSERT INTO personen (id, voornaam, email, actief) VALUES ('weg', 'Wim', 'weg@x.be', 0);
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kind');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('a', 'T1', 'S'), ('a', 'T2', 'S'), ('b', 'T1', 'S'), ('kind', 'T1', 'S'), ('proef', 'T1', 'S'), ('weg', 'T1', 'S'), ('c', 'T3', 'S');
    INSERT INTO zalen (id, naam) VALUES ('A', 'Zaal A');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, zaal_id) VALUES
      (1, 'T1', 'S', '${na(1)}', '18:30', '20:00', 'A'), (2, 'T1', 'S', '${na(2)}', '18:30', '20:00', 'A'), (3, 'T2', 'S', '${na(1)}', '20:00', '21:30', 'A'),
      (4, 'T3', 'S', '${na(1)}', '18:30', '20:00', 'A'), (5, 'T1', 'S', '${V}', '20:30', '21:30', 'A');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const loop = async (nu = NU) => {
    const mails = [];
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response('{"id":"1"}'); };
    try {
      const uit = await herinnerOpgave({ db, env: { RESEND_API_KEY: 'x' }, seizoen: { code: S } }, { nu });
      return { uit, mails, aan: mails.map((m) => [m.to].flat()[0]).sort(), voor: (wie) => mails.find((m) => [m.to].flat()[0] === wie)?.text ?? '' };
    } finally { globalThis.fetch = oud; }
  };
  return { db, loop, sql: (q) => db._sqlite.exec(q) };
}

test('de avond ervoor: één bericht per speler, met alles samen, en de ouder leest mee', async () => {
  const { loop } = zetKlaar();
  const r = await loop();
  assert.deepEqual(r.aan, ['a@x.be', 'b@x.be', 'mia@x.be']);
  assert.deepEqual(r.uit, { activiteiten: 2, personen: 3, verstuurd: 3 });
  const a = r.voor('a@x.be');
  assert.match(a, /Training U14 A: woensdag 13 januari om 18:30, Zaal A — antwoord morgen voor 17:30\nAanwezig: \S+\nAfwezig: \S+\n\nTraining U16 A: woensdag 13 januari om 20:00, Zaal A — antwoord morgen voor 19:00/);
  assert.doesNotMatch(r.voor('b@x.be'), /Training U16/); // enkel 'U16' staat soms toevallig in de code van een link
  assert.match(r.mails.find((m) => [m.to].flat()[0] === 'mia@x.be').subject, /^Voor Kim: Kom je\?/);
});

test('geen bericht voor wie antwoordde, uitgesloten is, of als het niet doorgaat', async () => {
  const { loop, sql } = zetKlaar();
  sql(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_reden) VALUES ('training', 1, 'T1', 'S', 'b', 'SPELER', 'afwezig', 'ziek');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, uitgesloten, uitgesloten_reden) VALUES ('training', 1, 'T1', 'S', 'kind', 'SPELER', 1, 'x');
    -- Een antwoord op een wedstrijd met hetzelfde nummer telt niet voor de training.
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status) VALUES ('wedstrijd', 1, 'T1', 'S', 'a', 'SPELER', 'aanwezig');
    UPDATE trainingen SET status = 'afgelast' WHERE id = 3`);
  const r = await loop();
  assert.deepEqual(r.aan, ['a@x.be']);
  assert.doesNotMatch(r.voor('a@x.be'), /Training U16/); // enkel 'U16' staat soms toevallig in de code van een link
});

test('een verplaatste training telt mee op haar nieuwe dag', async () => {
  const { loop, sql } = zetKlaar();
  sql(`UPDATE trainingen SET status = 'zaal_niet_beschikbaar' WHERE id IN (1, 3); UPDATE trainingen SET status = 'verplaatst', datum = '${na(1)}', begin = '17:00' WHERE id = 2`);
  const b = (await loop()).voor('b@x.be');
  assert.match(b, /13 januari om 17:00/);
  assert.doesNotMatch(b, /18:30/, 'een training zonder zaal gaat niet door');
});

test('de termijn van de ploeg bepaalt de avond, ook voor een wedstrijd', async () => {
  const { loop, sql } = zetKlaar();
  sql(`UPDATE trainingen SET status = 'afgelast'; UPDATE teams SET opgave_termijn_wedstrijd_uren = 48 WHERE guid = 'T1';
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst) VALUES
      (1, 'W1', 'T1', 'S', '${na(3)}', '14:00', 1, 'Lier', 'Zaal B'), (2, 'W2', 'T1', 'S', '${na(1)}', '14:00', 1, 'Te laat', NULL), (3, 'W3', 'T2', 'S', '${na(3)}', '14:00', 1, 'Andere termijn', NULL)`);
  const r = await loop();
  assert.deepEqual(r.uit.activiteiten, 1);
  assert.match(r.voor('b@x.be'), /U14 A tegen Lier: vrijdag 15 januari om 14:00, Zaal B — antwoord morgen voor 14:00/);
  // Bij de bond verdwenen of forfait: niets.
  sql(`UPDATE wedstrijden SET bij_bond = 0 WHERE id = 1`);
  assert.equal((await loop()).mails.length, 0);
  sql(`UPDATE wedstrijden SET bij_bond = 1 WHERE id = 1; INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code, forfait) VALUES (1, 'G14', 'uit')`);
  assert.equal((await loop()).mails.length, 0);
});

test('over zeven avonden krijgt een speler voor één training precies één herinnering', async () => {
  const { loop, sql } = zetKlaar();
  sql(`DELETE FROM trainingen WHERE id <> 2`);
  let n = 0;
  for (let d = -4; d <= 3; d += 1) n += (await loop(brusselMoment(na(d), '19:00'))).aan.filter((x) => x === 'b@x.be').length;
  assert.equal(n, 1);
});

test('staat opgeven uit voor de ploeg, dan ook geen herinnering', async () => {
  const { loop, sql } = zetKlaar();
  sql(`UPDATE teams SET opgave_toegelaten_training = 0`);
  assert.equal((await loop()).mails.length, 0);
});

test('loopt de taak twee keer op dezelfde avond, dan vertrekt er maar één keer iets', async () => {
  const { loop, sql } = zetKlaar();
  sql(`INSERT INTO taak_runs (taak, geeindigd, status) VALUES ('herinnering-opgave', '2027-01-11 18:00:10', 'ok'), ('herinnering-opgave', '2027-01-12 17:00:00', 'fout')`);
  assert.equal((await loop()).mails.length, 3, 'gisteren of een mislukking telt niet');
  sql(`INSERT INTO taak_runs (taak, geeindigd, status) VALUES ('herinnering-opgave', '2027-01-12 18:00:10', 'ok')`);
  const r = await loop();
  assert.equal(r.mails.length, 0);
  assert.match(r.uit.overgeslagen, /al verstuurd/);
});

test('boven de grens: de rest krijgt niets, en dat staat open in het logboek', async () => {
  const { db, loop, sql } = zetKlaar();
  // Ruim onder de daggrens: anders wacht een deel in de rij, en zodra de vaste dag hierboven voorbij is, telt dat niet meer mee.
  sql(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('mail_daggrens', '1000')`);
  for (let i = 0; i < MAX_PERSONEN; i += 1) sql(`INSERT INTO personen (id, voornaam, email, geboortedatum) VALUES ('x${i}', 'X', 'x${i}@x.be', '1990-01-01'); INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('x${i}', 'T1', 'S')`);
  const r = await loop();
  assert.deepEqual([r.uit.personen, r.uit.verstuurd], [MAX_PERSONEN + 3, MAX_PERSONEN]);
  const l = db._sqlite.prepare(`SELECT wat, afgehandeld FROM logboek WHERE soort = 'taak'`).get();
  assert.match(l.wat, /3 speler/);
  assert.equal(l.afgehandeld, 0);
});

test('de planner start ze elke avond om 19 uur, en het resultaat staat bij de taken', async () => {
  for (let dag = 1; dag <= 7; dag += 1) {
    for (let uur = 0; uur < 24; uur += 1) assert.equal(takenVoorUur(uur, dag).includes('herinnering-opgave'), uur === 19, `${dag} ${uur}`);
  }
  // Ook als de automatische taken van de officials uit staan.
  const { db, sql } = zetKlaar();
  sql(`UPDATE trainingen SET datum = '${plusDagen(brusselDatum(), 1)}' WHERE id = 1`);
  sql(`UPDATE instellingen SET waarde = 'uit' WHERE sleutel = 'bericht_modus'`);
  await voerGeplandeTakenUit(['herinnering-opgave'], db, {});
  const run = db._sqlite.prepare(`SELECT status, melding FROM taak_runs WHERE taak = 'herinnering-opgave'`).get();
  assert.equal(run.status, 'ok');
  assert.match(run.melding, /"personen":3,"verstuurd":0/);
});

test('de klok: een uur uit de databank is Brusselse tijd, zomer en winter', () => {
  assert.equal(brusselMoment('2027-01-12', '19:00').toISOString(), '2027-01-12T18:00:00.000Z');
  assert.equal(brusselMoment('2027-07-12', '19:00').toISOString(), '2027-07-12T17:00:00.000Z');
  // De dag van de omschakeling (28 maart 2027), voor en na.
  assert.equal(brusselMoment('2027-03-28', '01:30').toISOString(), '2027-03-28T00:30:00.000Z');
  assert.equal(brusselMoment('2027-03-28', '03:30').toISOString(), '2027-03-28T01:30:00.000Z');
  assert.equal(brusselMoment('2027-10-31', '00:30').toISOString(), '2027-10-30T22:30:00.000Z');
  assert.equal(brusselTijd(new Date('2027-07-12T17:05:00Z')), '19:05');
  assert.equal(dagTekst('2027-01-12'), 'dinsdag 12 januari');
  // Eén uur voor een training van 18u30 in januari is 17u30 Belgische tijd: 16u30 UTC.
  const m = (nu) => magOpgaveZetten({ activiteit: { datum: '2027-01-12', begin: '18:30' }, teamInstelling: { opgave_toegelaten: 1, opgave_termijn_uren: 1 }, nu: new Date(nu) }).mag;
  assert.deepEqual([m('2027-01-12T16:29:00Z'), m('2027-01-12T16:30:00Z')], [true, false]);
});

test('op de daggrens wacht ze, maar niet langer dan de eerste termijn (0.69.0)', async (t) => {
  const { db, loop } = zetKlaar();
  t.mock.timers.enable({ apis: ['Date'], now: NU });
  db._sqlite.exec(`INSERT INTO mail_teller (uur, aantal) VALUES (strftime('%Y-%m-%dT%H', 'now'), 100)`);
  const { uit, mails } = await loop();
  assert.equal(mails.length, 0);
  const termijn = brusselMoment(na(1), '17:30').toISOString().slice(0, 19).replace('T', ' ');
  assert.equal(uit.verstuurd, 3);
  assert.deepEqual(db._sqlite.prepare('SELECT DISTINCT geldig_tot FROM mail_wachtrij').all().map((r) => r.geldig_tot), [termijn]);
});
