// Mijn gegevens (0.62.0): zelf aanpassen, een nieuw adres met een code, en alles
// inkijken wat er bewaard is. Door de Worker.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { aanvulHtml, vraagAanvullen } from '../public/js/schermen/aanvullen.js';
import { openPaneel, sluitPaneel } from '../public/js/paneel.js';
import worker from '../src/index.js';
import { ZELF_AANPASBAAR, CODES_PER_DAG } from '../src/routes/mijngegevens.js';
import { PER_DAG } from '../src/routes/clubvragen.js';
import { GROEPEN, NIET_GETOOND } from '../src/lib/inzage.js';
import { veldenHtml, inzageHtml, lidnrTekst } from '../public/js/schermen/mijn-gegevens.js';
import { overzichtHtml } from '../public/js/schermen/persoon.js';


function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  const jaar = new Date().getUTCFullYear();
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', 'S', 'U14 A');
    INSERT INTO personen (id, voornaam, achternaam, email, lid_nr, rel_guid, naam_vbl, geboortedatum, agenda_sleutel, agenda_sleutel_alles, naam_bron) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be', NULL, NULL, NULL, '1980-01-01', NULL, NULL, 'club'),
      ('mama', 'Mia', 'Mama', 'mama@x.be', '12345', 'rel-geheim', 'MAMA Mia', '1980-01-01', 'sleutel-een', 'sleutel-twee', 'afgeleid'),
      ('kind', 'Kim', 'Kind', 'kind@x.be', '777', NULL, NULL, '${jaar - 12}-01-01', NULL, NULL, 'afgeleid'),
      ('groot', 'Gus', 'Groot', 'groot@x.be', NULL, NULL, NULL, '${jaar - 25}-01-01', NULL, NULL, 'club'),
      ('ander', 'An', 'Ander', 'ander@x.be', NULL, NULL, NULL, '${jaar - 12}-01-01', NULL, NULL, 'club');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kind'), ('mama', 'groot');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', 'S');
    INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud) VALUES ('kind', 'mail', 'Voor Kim', 'geheimpje'), ('ander', 'mail', 'Voor An', 'van een ander');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const env = { DB: db, RESEND_API_KEY: 'x' };
  const verstuurd = [];
  const vraag = async (pad, { wie = 'mama', body = null, email = `${wie}@x.be`, resend = 200, als = null } = {}) => {
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => {
      verstuurd.push({ url: String(url), ...JSON.parse(o.body) });
      return new Response('{"id":"1"}', { status: String(url).includes('resend') ? resend : 200 });
    };
    try {
      const r = await worker.fetch(new Request(`https://localhost${pad}`, {
        method: body ? 'POST' : 'GET',
        headers: { cookie: koekje(db, email), ...(als ? { 'x-teamassist-als': als } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }), env, {});
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = oud; }
  };
  const rij = (id) => ({ ...s.prepare('SELECT * FROM personen WHERE id = ?').get(id) });
  const log = (wat) => s.prepare('SELECT wie, wat, details, afgehandeld FROM logboek WHERE wat LIKE ? ORDER BY id').all(wat).map((r) => ({ ...r }));
  /** De code uit de laatste mail, met wat het toestel erbij moet geven. */
  const code = () => verstuurd.at(-1).text.match(/^\d{6}$/m)[0];
  return { db, s, vraag, rij, log, verstuurd, code };
}

test('je past je eigen gegevens aan, en het logboek zegt welke velden, niet wat erin staat', async () => {
  const { vraag, rij, log } = zetKlaar();
  const voor = (await vraag('/api/mij/gegevens')).body;
  assert.deepEqual([voor.lid_nr, voor.email, voor.velden.voornaam, voor.vast], ['12345', 'mama@x.be', 'Mia', []]);
  const uit = await vraag('/api/mij/gegevens', { body: { voornaam: 'Mia', tel_gsm: ' 0470 11 22 33 ', gemeente: 'Leuven' } });
  assert.deepEqual([uit.status, uit.body.gewijzigd], [200, ['tel_gsm', 'gemeente']]);
  assert.deepEqual([rij('mama').tel_gsm, rij('mama').naam_bron], ['+32 470 11 22 33', 'afgeleid'], 'een ongewijzigde naam blijft van de bond');
  assert.deepEqual(log('eigen gegevens%'), [{ wie: 'mama', wat: 'eigen gegevens aangepast', details: 'Mia Mama: tel_gsm, gemeente', afgehandeld: 1 }]);
  await vraag('/api/mij/gegevens', { body: { voornaam: 'Maria' } });
  assert.equal(rij('mama').naam_bron, 'club', 'de synchronisatie zet je eigen keuze niet terug');
});

test('het lidnummer, het e-mailadres en al de rest blijven er af', async () => {
  const { vraag, rij } = zetKlaar();
  const voor = rij('mama');
  const poging = { lid_nr: '999', email: 'dief@x.be', rel_guid: 'x', naam_vbl: 'x', actief: 0, aanmelden_als: 1, id: 'baas', persoon_id: 'baas' };
  assert.equal((await vraag('/api/mij/gegevens', { body: poging })).status, 400);
  assert.equal((await vraag('/api/mij/gegevens', { body: { ...poging, straat: 'Dorp' } })).status, 200);
  const na = rij('mama');
  for (const k of Object.keys(voor)) if (!['straat', 'gewijzigd'].includes(k)) assert.equal(na[k], voor[k], k);
  assert.equal(na.straat, 'Dorp');
  assert.ok(!['lid_nr', 'email'].some((v) => ZELF_AANPASBAAR.includes(v)));
});

test('wat niet kan, wordt geweigerd', async () => {
  const { vraag, rij } = zetKlaar();
  const slecht = [{ voornaam: ' ' }, { achternaam: '' }, { geboortedatum: '2010-02-31' }, { geboortedatum: '2999-01-01' }, { geboortedatum: '1850-01-01' }, { straat: 'x'.repeat(101) }, {}];
  for (const body of slecht) assert.equal((await vraag('/api/mij/gegevens', { body })).status, 400, JSON.stringify(body));
  assert.equal(rij('mama').voornaam, 'Mia');
});

test('een ouder doet het voor zijn minderjarig kind, en voor niemand anders', async () => {
  const { vraag, rij, log } = zetKlaar();
  assert.deepEqual((await vraag('/api/mij/gegevens')).body.kinderen, [{ id: 'kind', naam: 'Kim Kind' }]);
  const kind = (await vraag('/api/mij/gegevens?voor=kind')).body;
  assert.deepEqual([kind.lid_nr, kind.email_aanpasbaar, kind.vast], ['777', false, []]);
  assert.equal((await vraag('/api/mij/gegevens', { body: { voor: 'kind', straat: 'Dorp' } })).status, 200);
  assert.deepEqual([rij('kind').straat, rij('mama').straat], ['Dorp', null]);
  assert.equal(log('gegevens van een kind%')[0].wie, 'mama');
  for (const voor of ['groot', 'ander', 'baas']) {
    assert.equal((await vraag(`/api/mij/gegevens?voor=${voor}`)).status, 403, voor);
    assert.equal((await vraag(`/api/mij/inzage?voor=${voor}`)).status, 403, voor);
    assert.equal((await vraag('/api/mij/gegevens', { body: { voor, straat: 'X' } })).status, 403, voor);
    assert.equal((await vraag('/api/mij/gegevens/vraag', { body: { voor, tekst: 'X' } })).status, 403, voor);
    assert.equal(rij(voor).straat, null);
  }
  assert.equal((await vraag('/api/mij/gegevens?voor=mama', { wie: 'kind' })).status, 403, 'een kind niet voor zijn ouder');
});

test('een minderjarige maakt zichzelf niet meerderjarig: dan lezen zijn ouders niet meer mee', async () => {
  const { vraag, rij } = zetKlaar();
  assert.deepEqual((await vraag('/api/mij/gegevens', { wie: 'kind' })).body.vast, ['geboortedatum']);
  assert.equal((await vraag('/api/mij/gegevens', { wie: 'kind', body: { geboortedatum: '1990-01-01' } })).status, 403);
  assert.equal((await vraag('/api/mij/gegevens', { wie: 'kind', body: { geboortedatum: rij('kind').geboortedatum, straat: 'Dorp' } })).status, 200, 'dezelfde datum mag');
  assert.equal((await vraag('/api/mij/gegevens', { body: { voor: 'kind', geboortedatum: '2015-05-05' } })).status, 200, 'de ouder mag wel');
  assert.equal((await vraag('/api/mij/gegevens', { wie: 'ander', body: { geboortedatum: '2015-05-05' } })).status, 200, 'zonder ouders in de app is er niets te omzeilen');
});

test('een nieuw adres: eerst een code, en het adres komt uit de databank en niet uit het verzoek', async () => {
  const { db, s, vraag, rij, log, verstuurd, code } = zetKlaar();
  const gevraagd = await vraag('/api/mij/email/code', { body: { email: ' Nieuw@X.be ' } });
  assert.equal(gevraagd.status, 200);
  assert.deepEqual(verstuurd.map((v) => [v.to].flat()[0]), ['nieuw@x.be']);
  assert.doesNotMatch(verstuurd[0].text, /#aanmelden/, 'een link zou iemand aanmelden');
  assert.equal(rij('mama').email, 'mama@x.be', 'een code vragen wijzigt niets');
  const goed = { code: code(), pogingen: [gevraagd.body.poging] };
  const mis = goed.code === '111111' ? '222222' : '111111';
  for (const body of [{}, { ...goed, code: mis }, { ...goed, pogingen: ['x'] }]) assert.equal((await vraag('/api/mij/email', { body: { ...body, email: 'nieuw@x.be' } })).status, 400);
  assert.equal((await vraag('/api/mij/email', { wie: 'groot', body: goed })).status, 400, 'de code is van mama');
  assert.equal((await vraag('/api/sessie/start', { body: goed })).status, 401, 'met deze code meld je je niet aan');
  assert.equal(rij('mama').email, 'mama@x.be');

  verstuurd.length = 0;
  const anderToestel = koekje(db, 'mama@x.be', { toestel: 'Windows, Edge' });
  assert.deepEqual((await vraag('/api/mij/email', { body: { ...goed, email: 'dief@x.be' } })).body, { email: 'nieuw@x.be' });
  assert.equal(rij('mama').email, 'nieuw@x.be');
  assert.deepEqual(verstuurd.map((v) => [v.to].flat()), [['mama@x.be']], 'de waarschuwing gaat naar het oude adres');
  assert.equal(log('eigen e-mailadres gewijzigd').length, 1);
  assert.deepEqual(s.prepare(`SELECT email FROM sessies WHERE persoon_id = 'mama'`).all().map((r) => r.email), ['nieuw@x.be'], 'dit toestel blijft aangemeld, de andere niet');
  assert.equal((await worker.fetch(new Request('https://localhost/api/mij', { headers: { cookie: anderToestel } }), { DB: db }, {})).status, 401);
  assert.equal((await vraag('/api/mij', { email: 'nieuw@x.be' })).body.persoon.id, 'mama');
  assert.equal((await vraag('/api/mij/email', { email: 'nieuw@x.be', body: goed })).status, 400, 'één keer');
});

test('een adres van iemand anders: geen mail, geen verklikker, en geen wijziging', async () => {
  const { s, vraag, rij, verstuurd, code } = zetKlaar();
  const bezet = await vraag('/api/mij/email/code', { body: { email: 'ander@x.be' } });
  const vrij = await vraag('/api/mij/email/code', { wie: 'groot', body: { email: 'vrij@x.be' } });
  assert.deepEqual([bezet.status, Object.keys(bezet.body), bezet.body.poging.length], [vrij.status, Object.keys(vrij.body), vrij.body.poging.length]);
  assert.deepEqual(verstuurd.map((v) => [v.to].flat()[0]), ['vrij@x.be']);
  // Intussen kreeg een ander dat adres.
  s.exec(`UPDATE personen SET email = 'vrij@x.be' WHERE id = 'ander'`);
  assert.equal((await vraag('/api/mij/email', { wie: 'groot', body: { code: code(), pogingen: [vrij.body.poging] } })).status, 409);
  assert.equal(rij('groot').email, 'groot@x.be');
  assert.equal(verstuurd.length, 1, 'geen waarschuwing over iets wat niet gebeurde');
});

test('codes zijn begrensd, en zonder logregel vertrekt er niets', async () => {
  const { s, vraag, verstuurd } = zetKlaar();
  const code = () => vraag('/api/mij/email/code', { body: { email: 'nieuw@x.be' } });
  s.exec(`INSERT INTO contactbewijzen (persoon_id, soort, waarde, stand) VALUES ('mama', 'email', 'mama@x.be', 'ja')`);
  for (const email of ['geen adres', 'a@b', 'mama@x.be', 'x@'.repeat(60)]) assert.equal((await vraag('/api/mij/email/code', { body: { email } })).status, 400, email);
  for (let i = 0; i < CODES_PER_DAG; i += 1) {
    assert.equal((await code()).status, 200);
    assert.equal((await code()).status, 429, 'één per minuut');
    s.exec(`UPDATE personen SET laatste_aanmeldlink = NULL`);
  }
  assert.equal((await code()).status, 429, 'genoeg voor vandaag');
  assert.equal(verstuurd.length, CODES_PER_DAG);
  s.exec(`DELETE FROM logboek; CREATE TRIGGER vol BEFORE INSERT ON logboek BEGIN SELECT RAISE(ABORT, 'vol'); END`);
  assert.equal((await code()).status, 503);
  assert.equal(verstuurd.length, CODES_PER_DAG);
});

test('twee tikken op hetzelfde moment geven één mail met een code (0.95.1)', async () => {
  const { vraag, verstuurd } = zetKlaar();
  const uit = await Promise.all([1, 2].map(() => vraag('/api/mij/email/code', { body: { email: 'nieuw@x.be' } })));
  assert.deepEqual(uit.map((u) => u.status).sort(), [200, 429]);
  assert.equal(verstuurd.length, 1);
});

test('lukt de mail niet, dan zegt het scherm dat', async () => {
  const { vraag, log } = zetKlaar();
  assert.equal((await vraag('/api/mij/email/code', { body: { email: 'nieuw@x.be' }, resend: 500 })).status, 502);
  assert.equal(log('code voor een nieuw e-mailadres niet%')[0].afgehandeld, 0);
});

test('de enige beheerder mag zijn adres wijzigen, want het is bewezen', async () => {
  const { vraag, rij, code } = zetKlaar();
  const { poging } = (await vraag('/api/mij/email/code', { wie: 'baas', body: { email: 'bea@x.be' } })).body;
  assert.equal((await vraag('/api/mij/email', { wie: 'baas', body: { code: code(), pogingen: [poging] } })).status, 200);
  assert.equal(rij('baas').email, 'bea@x.be');
});

test('inzage: alles van jezelf, geen sleutels, en niets van een ander', async () => {
  const { vraag } = zetKlaar();
  const { groepen, naam } = (await vraag('/api/mij/inzage')).body;
  assert.equal(naam, 'Mia Mama');
  const tekst = JSON.stringify(groepen);
  assert.match(tekst, /"lidnummer":"12345"/);
  assert.doesNotMatch(tekst, /sleutel-een|sleutel-twee|rel-geheim|geheimpje|van een ander/);
  assert.deepEqual(groepen.find((g) => g.naam === 'Familie').rijen.map((r) => r.naam), ['Gus Groot', 'Kim Kind']);
  for (const g of groepen) assert.ok(g.wie && g.hoelang, g.naam);
});

test('elke groep toont de rijen van deze persoon, en enkel die', async () => {
  const { s, vraag } = zetKlaar();
  s.exec(`
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, selectie_gepubliceerd) VALUES
      (1, 'W1', 'T1', 'S', '2026-10-01', '10:00', 1, 'Diest', 1), (2, 'W2', 'T1', 'S', '2026-10-08', '10:00', 1, 'Kladploeg', 0);
    INSERT INTO officials_maanden (maand, seizoen, afgesloten_door) VALUES ('2026-10', 'S', 'baas');
    INSERT INTO coach_maanden (maand, seizoen, afgesloten_door) VALUES ('2026-10', 'S', 'baas');
    INSERT INTO activiteiten (id, seizoen, naam, datum, begin, doelgroep) VALUES (1, 'S', 'Ploegfeest', '2026-12-01', '19:00', 'iedereen');
    INSERT INTO mededelingen (id, tekst, geldig_tot, gezet_door) VALUES (1, 'Feest', '2099-01-01T00:00:00Z', 'baas');`);
  s.exec(`INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('baas', 'groot')`);
  for (const p of ['mama', 'ander']) {
    s.exec(`
      INSERT INTO rollen (persoon_id, rol) VALUES ('${p}', 'YO');
      INSERT INTO push_abonnementen (persoon_id, endpoint, p256dh, auth, toestel) VALUES ('${p}', 'https://push/${p}', 'k', 'a', 'gsm van ${p}');
      INSERT INTO officials_voorkeuren (persoon_id, bond_naam) VALUES ('${p}', 'bond ${p}');
      INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_toelichting) VALUES ('wedstrijd', 1, 'T1', 'S', '${p}', 'SPELER', 'afwezig', 'uitleg ${p}');
      INSERT INTO afwezigheden (persoon_id, van, tot, reden, toelichting) VALUES ('${p}', '2026-11-01', '2026-11-08', 'ander', 'reis ${p}');
      INSERT INTO bond_accounts (persoon_id, versleuteld) VALUES ('${p}', 'v1.onleesbaar ${p}');
      INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (1, '${p}'), (2, '${p}');
      INSERT INTO wedstrijdtaken (wedstrijd_id, taak, persoon_id) VALUES (1, '${p === 'mama' ? 'klok' : 'tablet'}', '${p}');
      INSERT INTO mededeling_gezien (mededeling_id, persoon_id) VALUES (1, '${p}');
      INSERT INTO officials_beschikbaarheid (persoon_id, wedstrijd_id, status) VALUES ('${p}', 1, 'ja');
      INSERT INTO officials_aanduidingen (persoon_id, wedstrijd_id) VALUES ('${p}', 1);
      INSERT INTO officials_mentor_beschikbaarheid (persoon_id, wedstrijd_id, status) VALUES ('${p}', ${p === 'mama' ? 1 : 2}, 'ja');
      INSERT INTO officials_mentors (persoon_id, wedstrijd_id) VALUES ('${p}', ${p === 'mama' ? 1 : 2});
      INSERT INTO officials_problemen (persoon_id, wedstrijd_id, bericht) VALUES ('${p}', 1, 'probleem ${p}'), ('${p}', 2, 'oud probleem ${p}');
      INSERT INTO officials_vbl_aanduidingen (guid, persoon_id, datum, uur, thuis_naam, uit_naam) VALUES ('B', '${p}', '2026-11-01', '12:00', 'Thuis ${p}', 'Uit');
      INSERT INTO officials_vergoeding_regels (maand, persoon_id, naam, cat_code, aantal, tarief_cent, bedrag_cent) VALUES ('2026-10', '${p}', 'x', 'G12', 1, 1250, 1250);
      INSERT INTO mijnclub_ploegen (persoon_id, team_guid, tonen) VALUES ('${p}', 'T1', 1);
      INSERT INTO vervoer_autos (id, wedstrijd_id, persoon_id, plaatsen, nota) VALUES (${p === 'mama' ? 1 : 2}, 1, '${p}', 3, 'auto ${p}');
      INSERT INTO vervoer_passagiers (wedstrijd_id, persoon_id, auto_id) VALUES (1, '${p}', 1);
      INSERT INTO gezinsritten (soort, activiteit_id, kind_id, richting, hoe) VALUES ('wedstrijd', ${p === 'mama' ? 1 : 2}, '${p}', 'heen', 'fiets');
      INSERT INTO gezinsmomenten (kind_id, team_guid, seizoen, weekdag, zaal, richting, hoe, ouder_id) VALUES ('${p}', 'T1', 'S', 3, 'z', 'terug', 'ouder', '${p}');
      INSERT INTO gezinsstandaard (kind_id, richting, hoe) VALUES ('${p}', 'heen', 'ander');
      INSERT INTO gezinsmomentbussen VALUES ('${p}', 'T1', 'S', 2, 'z', 'heen', '300001', 'Kerkplein', 3, 'HEEN', '3', 'Station', '17:42');
      INSERT INTO activiteit_antwoorden (activiteit_id, persoon_id, komt) VALUES (1, '${p}', 1);
      INSERT INTO coach_vast (persoon_id, vanaf, bedrag_cent) VALUES ('${p}', '2026-09', 5000);
      INSERT INTO coach_vergoeding_regels (maand, persoon_id, naam, soort, ploeg, bedrag_cent) VALUES ('2026-10', '${p}', 'x', 'diploma', 'ploeg ${p}', 5000);
      INSERT INTO app_meldingen (soort, titel, uitleg, belang, persoon_id) VALUES ('idee', 'melding ${p}', 'uitleg', 1, '${p}');
      INSERT INTO clubvragen (persoon_id, tekst) VALUES ('${p}', 'vraag ${p}');
      INSERT INTO lidgelden (persoon_id, seizoen) VALUES ('${p}', 'lidgeld ${p}');
      INSERT INTO lidgeld_betalingen (lidgeld_id, bedrag_cent, datum, bron) SELECT id, 25000, '2026-10-01', 'manueel' FROM lidgelden WHERE persoon_id = '${p}';
      INSERT INTO contactbewijzen (persoon_id, soort, waarde, stand) VALUES ('${p}', 'gsm', 'nummer van ${p}', 'ja');
      INSERT INTO passkeys (id, persoon_id, email, sleutel, alg, toestel) VALUES ('s${p}', '${p}', '${p}@x.be', 'x', -7, 'sleutel van ${p}');
      INSERT INTO ploegberichten (team_guid, seizoen, persoon_id, groep, onderwerp, tekst) VALUES ('T1', 'S', '${p}', 'iedereen', 'x', 'schreef ${p}');
      INSERT INTO blijfantwoorden (seizoen, persoon_id, als, antwoord) VALUES ('2027-28', '${p}', 'speler', 'ja');
      INSERT INTO indeling_ploegen (seizoen, naam, bekend_op) VALUES ('2027-28', 'volgend ${p}', '2027-05-01');
      INSERT INTO indeling_spelers (seizoen, persoon_id, ploeg_id) SELECT '2027-28', '${p}', id FROM indeling_ploegen WHERE naam = 'volgend ${p}';
      INSERT INTO mail_problemen (gebeurtenis, email, soort, onderwerp) SELECT 'g-${p}', lower(email), 'geweigerd', 'mail ${p}' FROM personen WHERE id = '${p}' AND email IS NOT NULL;
      INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('${p}', 'T1', 'S');
      INSERT INTO accounts (sub, persoon_id, email) VALUES ('sub-${p}', '${p}', '${p}@x.be');
      INSERT INTO logboek (soort, wie, wat) VALUES ('beheer', '${p}', 'actie ${p}');`);
  }
  await vraag('/api/mij');
  const { groepen } = (await vraag('/api/mij/inzage')).body;
  assert.deepEqual(groepen.filter((g) => !g.rijen.length).map((g) => g.naam), [], 'elke groep heeft iets');
  const tekst = JSON.stringify(groepen);
  for (const w of ['auto', 'ploeg', 'mail', 'gsm van', 'bond', 'uitleg', 'reis', 'probleem', 'oud probleem', 'Thuis', 'actie', 'schreef', 'volgend', 'lidgeld']) {
    assert.ok(tekst.includes(`${w} mama`), w);
    assert.ok(!tekst.includes(`${w} ander`), w);
  }
  assert.ok(!tekst.includes('onleesbaar'), 'zelfs het versleutelde wachtwoord gaat niet mee');
  const van = (naam) => groepen.find((g) => g.naam === naam).rijen;
  assert.deepEqual(van('Vervoer in het gezin'), [{ wanneer: 'elke woensdag, training', richting: 'terug', hoe: 'jij rijdt' }, { wanneer: 'elke training', richting: 'heen', hoe: 'met iemand anders' }, { wanneer: 'elke dinsdag, training', richting: 'heen', hoe: 'lijn 3 om 17:42, halte Kerkplein' }, { wanneer: '2026-10-01 10:00 tegen Diest', richting: 'heen', hoe: 'zelf' }]);
  assert.equal(van('Vergoedingen')[0].euro, 12.5);
  assert.deepEqual(van('Selecties'), [{ wedstrijd: '2026-10-01 10:00 tegen Diest' }], 'een klad hoor je niet hier te lezen');
  assert.equal(van('Familie').length, 2, 'niet de andere ouder van je kind');
  assert.equal(van('Berichten').length, 2, 'de weggeklikte mededeling en de mail die niet aankwam');
  for (const n of ['Rollen', 'Ploegen', 'Aanwezigheden', 'Taken bij een wedstrijd', 'Mijn club', 'Fluiten: beschikbaar', 'Vergoedingen', 'Toestellen voor meldingen']) {
    assert.equal(van(n).length, 1, n);
  }
});

test('elke tabel en kolom met iets over een persoon zit in de inzage', () => {
  const { s } = zetKlaar();
  const tabellen = s.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map((t) => t.name);
  const metPersoon = tabellen.filter((t) => s.prepare(`PRAGMA table_info(${t})`).all().some((k) => ['persoon_id', 'ouder_id', 'kind_id', 'wie'].includes(k.name)));
  // `activiteit_notas` heeft enkel wie ze schreef (`door`), een betaling hangt aan het lidgeld.
  assert.deepEqual([...metPersoon, 'personen', 'activiteit_notas', 'lidgeld_betalingen'].sort(), GROEPEN.flatMap((g) => g.tabellen).sort());
  const sql = GROEPEN[0].sql;
  for (const { name } of s.prepare('PRAGMA table_info(personen)').all()) {
    assert.notEqual(new RegExp(`\\b${name}\\b`).test(sql.replace('WHERE id', '')), name in NIET_GETOOND, `${name}: toon het, of zeg waarom niet`);
  }
});

test('leest een ouder niet mee, dan staan de berichten van het kind ook niet in de inzage', async () => {
  const { s, vraag } = zetKlaar();
  assert.match(JSON.stringify((await vraag('/api/mij/inzage?voor=kind')).body), /geheimpje/);
  s.exec(`UPDATE personen SET ouders_meelezen = 0 WHERE id = 'kind'`);
  const { groepen } = (await vraag('/api/mij/inzage?voor=kind')).body;
  assert.doesNotMatch(JSON.stringify(groepen), /geheimpje/);
  assert.deepEqual(groepen.filter((g) => g.afgeschermd).map((g) => g.naam), ['Berichten', 'Vragen aan de club', 'Meldingen over de app', 'Logboek']);
  assert.match(JSON.stringify((await vraag('/api/mij/inzage', { wie: 'kind' })).body), /geheimpje/, 'het kind zelf wel');
});

test('een beheerder vraagt de inzage van een ander niet op via aanmelden als', async () => {
  const { s, vraag } = zetKlaar();
  s.exec(`UPDATE personen SET aanmelden_als = 1 WHERE id = 'baas'`);
  assert.equal((await vraag('/api/mij/als', { wie: 'baas', body: { persoon_id: 'mama' } })).status, 200);
  assert.equal((await vraag('/api/mij/inzage', { wie: 'baas', als: 'mama' })).status, 403);
  assert.equal((await vraag('/api/mij/aanvullen', { wie: 'baas', als: 'mama' })).status, 403);
  assert.equal((await vraag('/api/mij/gegevens', { wie: 'baas', als: 'mama' })).status, 200);
});

test('een vraag over je gegevens staat open bij de vragen aan de club en gaat naar de beheerder', async () => {
  const { s, vraag, verstuurd } = zetKlaar();
  assert.equal((await vraag('/api/mij/gegevens/vraag', { body: { tekst: ' ' } })).status, 400);
  assert.equal((await vraag('/api/mij/gegevens/vraag', { body: { tekst: 'x'.repeat(1001) } })).status, 400);
  assert.equal((await vraag('/api/mij/gegevens/vraag', { body: { voor: 'kind', tekst: 'Wis dit aub' } })).status, 200);
  assert.deepEqual({ ...s.prepare('SELECT soort, persoon_id, over_id, tekst, afgehandeld_op FROM clubvragen').get() }, { soort: 'gegevens', persoon_id: 'mama', over_id: 'kind', tekst: 'Wis dit aub', afgehandeld_op: null });
  assert.match(verstuurd[0].text, /Mia Mama, over Kim Kind, vraagt:[\s\S]*binnen een maand/);
  assert.deepEqual(verstuurd.map((v) => [v.to].flat()), [['baas@x.be']]);
  for (let i = 1; i < PER_DAG.gegevens; i += 1) assert.equal((await vraag('/api/mij/gegevens/vraag', { body: { tekst: 'nog iets' } })).status, 200);
  assert.equal((await vraag('/api/mij/gegevens/vraag', { body: { tekst: 'te veel' } })).status, 429);
});

test('het scherm: velden en inzage ontsmet, het lidnummer enkel als tekst', () => {
  const velden = veldenHtml({ voornaam: '"><b>x' }, ['geboortedatum']);
  assert.ok(!velden.includes('<b>x'));
  assert.match(velden, /data-gegeven="geboortedatum"[^>]* disabled/);
  assert.equal((velden.match(/ disabled/g) ?? []).length, 1);
  assert.deepEqual([...velden.matchAll(/data-gegeven="(\w+)"/g)].map((m) => m[1]).sort(), [...ZELF_AANPASBAAR].sort());
  assert.match(lidnrTekst('123'), /123$/);
  assert.match(lidnrTekst('123', 'BBC Diest'), /123 \(BBC Diest\)$/);
  assert.match(lidnrTekst(null), /^Nog geen/);
  const inzage = inzageHtml([{ naam: 'A', wie: 'w', hoelang: 'h', rijen: [{ k: '<i>v' }] }, { naam: 'B', wie: 'w', hoelang: 'h', rijen: [] }, { naam: 'C', wie: 'w', hoelang: 'h', rijen: [], afgeschermd: true }]);
  assert.ok(!inzage.includes('<i>v'));
  assert.match(inzage, /A \(1\)/);
  assert.match(inzage, /Niets bewaard/);
  assert.match(inzage, /C \(afgeschermd\)/);
});

test('het lidnummer staat in de balk of in het menu, nooit in allebei', async () => {
  const { vraag } = zetKlaar();
  assert.equal((await vraag('/api/mij')).body.persoon.lid_nr, '12345');
  const css = readFileSync(new URL('../public/stijl.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(max-width: 30rem\) \{ \.topbalk-lidnr \{ display: none; \} \}/);
  assert.match(css, /@media \(min-width: 30\.01rem\) \{ #menulidnr \{ display: none; \} \}/);
});

test('aanvullen: enkel wat ontbreekt, en enkel aan wie erover beslist', async () => {
  const { s, vraag, rij } = zetKlaar();
  const wat = async (wie) => { const { email, ...rest } = (await vraag('/api/mij/aanvullen', { wie })).body; assert.equal(email, false, 'enkel na een sms'); return rest; };
  assert.deepEqual(await wat('mama'), { gsm: true, foto: [{ id: 'mama', zelf: true }, { id: 'kind', naam: 'Kim Kind' }] }, 'niet voor een meerderjarig kind');
  assert.deepEqual(await wat('kind'), { gsm: false, foto: [] }, 'over een minderjarige beslist zijn ouder');
  assert.deepEqual(await wat('ander'), { gsm: true, foto: [{ id: 'ander', zelf: true }] }, 'zonder ouder in de app wel');
  // Beantwoorden met de gewone routes; ook een nee is een antwoord.
  assert.equal((await vraag('/api/mij/gegevens', { body: { tel_gsm: '0470112233' } })).status, 200);
  assert.equal(rij('mama').tel_gsm, '+32 470 11 22 33');
  await vraag('/api/mij/toestemming', { body: { foto: false } });
  await vraag('/api/mij/toestemming', { body: { foto: true, voor: 'kind' } });
  assert.deepEqual(await wat('mama'), { gsm: false, foto: [] });
  // Een kind dat niet meer actief is, hoeft niet.
  s.exec(`UPDATE personen SET foto_toestemming = NULL, actief = 0 WHERE id = 'kind'`);
  assert.deepEqual((await wat('mama')).foto, []);
});

test('aanvullen: het scherm toont enkel wat gevraagd wordt, zonder iets vooraf te kiezen', async () => {
  assert.equal(aanvulHtml({ gsm: false, foto: [], meldingen: false }), '');
  const html = aanvulHtml({ gsm: true, foto: [{ id: 'a"b', zelf: true }, { id: 'k"1', naam: '<b>Kim' }], meldingen: true });
  assert.deepEqual([...html.matchAll(/data-aanvul="(\w+)"/g)].map((m) => m[1]), ['gsm', 'foto', 'meldingen']);
  assert.ok(!html.includes('<b>Kim') && html.includes('&lt;b&gt;Kim') && html.includes('data-wie="k&quot;1"'));
  assert.ok(!html.includes('aria-pressed="true"'), 'geen antwoord is geen ja');
  assert.equal((html.match(/data-wie=""/g) ?? []).length, 2, 'voor jezelf gaat er geen nummer mee');
  assert.doesNotMatch(aanvulHtml({ gsm: true }), /data-foto|aanvulmeldingen|aanvulsleutel/);
  assert.match(aanvulHtml({ sleutel: true }), /^<section[^>]*data-aanvul="sleutel">.*id="aanvulsleutel"/);
});

test('aanvullen: één keer per toestel, en nooit over iets anders heen', async () => {
  const oud = { ...globalThis };
  const geheugen = new Map();
  const vakken = new Map();
  const vak = (id) => { if (!vakken.has(id)) vakken.set(id, { id, hidden: true, innerHTML: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, querySelector: () => null, addEventListener() {} }); return vakken.get(id); };
  let antwoord = { gsm: true, foto: [] };
  let status = 200;
  let oproepen = 0;
  const actief = { matches: () => false };
  try {
    globalThis.localStorage = { getItem: (k) => geheugen.get(k) ?? null, setItem: (k, v) => geheugen.set(k, v), removeItem: (k) => geheugen.delete(k) };
    globalThis.history = { state: null, pushState() {}, replaceState() {}, back() {} };
    globalThis.document = { getElementById: vak, body: { classList: { add() {}, remove() {} }, dataset: {} }, activeElement: actief, querySelector: () => null };
    globalThis.fetch = async () => { oproepen += 1; return new Response(JSON.stringify(antwoord), { status }); };
    // Mislukt het, dan een volgende keer opnieuw.
    status = 500;
    await vraagAanvullen('mama');
    assert.ok(vak('aanvulscherm').hidden && !geheugen.has('teamassist.aangevuld.mama'));
    status = 200;
    // Iemand is al aan het typen: niet storen, en niet onthouden.
    actief.matches = () => true;
    await vraagAanvullen('mama');
    assert.ok(vak('aanvulscherm').hidden && !geheugen.has('teamassist.aangevuld.mama'));
    actief.matches = () => false;
    await vraagAanvullen('mama');
    assert.equal(vak('aanvulscherm').hidden, false);
    assert.match(vak('aanvullijst').innerHTML, /data-aanvul="gsm"/);
    const al = oproepen;
    sluitPaneel();
    await vraagAanvullen('mama');
    assert.ok(vak('aanvulscherm').hidden);
    assert.equal(oproepen, al, 'ook geen oproep meer');
    // Face ID kwam later (0.98.2): wie de rest al kreeg, krijgt enkel die vraag nog, en ook maar één keer.
    globalThis.window = { PublicKeyCredential: { isUserVerifyingPlatformAuthenticatorAvailable: async () => true } };
    Object.defineProperty(globalThis.navigator, 'credentials', { configurable: true, value: { get() {} } });
    await vraagAanvullen('mama');
    assert.match(vak('aanvullijst').innerHTML, /data-aanvul="sleutel"/);
    assert.doesNotMatch(vak('aanvullijst').innerHTML, /data-aanvul="gsm"/);
    assert.equal(vak('aanvulscherm').hidden, false);
    sluitPaneel();
    await vraagAanvullen('mama');
    assert.ok(vak('aanvulscherm').hidden);
    geheugen.set('teamassist.sleutel', '1');
    await vraagAanvullen('tante');
    assert.doesNotMatch(vak('aanvullijst').innerHTML, /data-aanvul="sleutel"/, 'staat het al in, dan geen vraag');
    sluitPaneel();
    delete globalThis.navigator.credentials;
    delete globalThis.window;
    // Op hetzelfde toestel een andere persoon: die kreeg de vraag nog niet. Ontbreekt er niets, dan komt er niets.
    antwoord = { gsm: false, foto: [] };
    await vraagAanvullen('papa');
    assert.ok(vak('aanvulscherm').hidden && geheugen.get('teamassist.aangevuld.papa') === '1');
    // Er staat al iets open.
    vak('berichtenscherm');
    openPaneel('berichtenscherm');
    antwoord = { gsm: true, foto: [] };
    const voor = oproepen;
    await vraagAanvullen('oma');
    assert.equal(oproepen, voor);
    assert.ok(vak('aanvulscherm').hidden && !geheugen.has('teamassist.aangevuld.oma'));
    sluitPaneel();
  } finally {
    for (const k of ['localStorage', 'history', 'document', 'fetch']) { if (k in oud) globalThis[k] = oud[k]; else delete globalThis[k]; }
  }
});


// --- Lid bij een andere club, zelf ingevuld (S117, 0.105.0) ----------------------

test('wie elders aangesloten is, vult zelf zijn club en zijn nummer in, en de beheerder ziet dat', async () => {
  const { s, vraag, rij, log } = zetKlaar();
  assert.deepEqual((await vraag('/api/mij/gegevens', { wie: 'groot' })).body.lid_zelf, { club: true, nummer: true });
  const zet = (lid_club, lid_nr, o = {}) => vraag('/api/mij/andere-club', { wie: 'groot', body: { lid_club, lid_nr }, ...o });
  assert.equal((await zet('BBC Voorbeeld', '')).status, 400);
  assert.equal((await zet('BBC Voorbeeld', '<b>')).status, 400);
  assert.equal((await zet('x'.repeat(101), '55')).status, 400);
  assert.equal((await zet('', '55')).status, 409, 'er valt niets te wissen');
  assert.equal((await zet(' BBC Voorbeeld ', '55-66')).status, 200);
  const ingevuld = () => { const p = rij('groot'); return [p.lid_club, p.lid_nr, Boolean(p.lid_club_zelf_op)]; };
  assert.deepEqual(ingevuld(), ['BBC Voorbeeld', '55-66', true]);
  assert.deepEqual(log('zelf ingevuld%').map((r) => [r.wie, r.details]), [['groot', 'Gus Groot: BBC Voorbeeld']]);
  const { persoon } = (await vraag('/api/admin/persoon?id=groot', { wie: 'baas' })).body;
  assert.match(overzichtHtml({ persoon, account: null, rollen: [], ploegen: [], ouders: [], kinderen: [] }), /55-66 bij BBC Voorbeeld <span class="klein">\(zelf ingevuld, nog niet nagekeken\)/);

  // Bewaart een beheerder het, dan is het nagekeken. Wissen kan iemand enkel wat hij zelf invulde.
  assert.equal((await vraag('/api/admin/persoon/andere-club', { wie: 'baas', body: { id: 'groot', lid_club: 'BBC Voorbeeld', lid_nr: '55-66' } })).status, 200);
  assert.deepEqual(ingevuld(), ['BBC Voorbeeld', '55-66', false]);
  assert.equal((await zet('', '')).status, 409);
  await zet('BBC Ander', '55-67');
  assert.equal((await zet('', '')).status, 200);
  assert.deepEqual(ingevuld(), [null, null, false]);

  // Een bevestigd nummer blijft staan, de naam van de club kan nog.
  s.exec(`UPDATE personen SET lid_nr = '88', lid_club_bewezen_op = '2026-01-01' WHERE id = 'groot'`);
  assert.deepEqual((await vraag('/api/mij/gegevens', { wie: 'groot' })).body.lid_zelf, { club: true, nummer: false });
  assert.equal((await zet('BBC Voorbeeld', '99')).status, 200);
  assert.deepEqual(ingevuld(), ['BBC Voorbeeld', '88', true]);
});

test('het nummer van de eigen club of van een ander blijft eraf, en voor een ander invullen kan niet', async () => {
  const { s, vraag, rij } = zetKlaar();
  const body = { lid_club: 'BBC Voorbeeld', lid_nr: '55' };
  assert.deepEqual((await vraag('/api/mij/gegevens')).body.lid_zelf, { club: false, nummer: false });
  assert.equal((await vraag('/api/mij/andere-club', { body })).status, 409, 'bij de bond gekend via deze club');
  assert.equal((await vraag('/api/mij/andere-club', { body: { ...body, voor: 'kind' } })).status, 409, 'heeft een nummer van hier');
  s.exec(`UPDATE personen SET rel_guid = 'rel-groot' WHERE id = 'groot'`);
  assert.equal((await vraag('/api/mij/andere-club', { wie: 'groot', body })).status, 409, 'gekend bij de bond, al ontbreekt het nummer');
  s.exec(`UPDATE personen SET rel_guid = NULL WHERE id = 'groot'`);
  assert.equal(rij('mama').lid_nr, '12345');
  for (const lid_nr of ['12345', '0012345']) {
    const r = await vraag('/api/mij/andere-club', { wie: 'groot', body: { ...body, lid_nr } });
    assert.equal(r.status, 409);
    assert.doesNotMatch(r.body.fout, /Mia|Mama/);
  }
  assert.equal((await vraag('/api/mij/andere-club', { body: { ...body, voor: 'ander' } })).status, 403);
  assert.equal((await vraag('/api/mij/andere-club', { body: { ...body, voor: 'groot' } })).status, 403, 'een meerderjarig kind beslist zelf');
  s.exec(`UPDATE personen SET lid_nr = NULL WHERE id = 'kind'`);
  assert.equal((await vraag('/api/mij/andere-club', { body: { ...body, voor: 'kind' } })).status, 200);
  assert.equal(rij('kind').lid_club, 'BBC Voorbeeld');
});

test('antwoordt de bond niet, dan komen de voorgestelde clubs uit de eigen wedstrijden, zonder ploeg erachter en zonder de eigen club', async () => {
  const { s, vraag } = zetKlaar();
  s.exec(`INSERT INTO teams (guid, seizoen, naam) VALUES ('T2', 'S', 'U14 B');
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, bron) VALUES
      ('a', 'T1', 'S', '2026-10-01', '10:00', 1, 'BBC Voorbeeld G14 A', 'vbl'), ('b', 'T1', 'S', '2026-10-02', '10:00', 1, 'BBC Voorbeeld HSE C', 'vbl'),
      ('c', 'T1', 'S', '2026-10-03', '10:00', 1, 'as Basket 2000 J21 B', 'vbl'), ('d', 'T1', 'S', '2026-10-04', '10:00', 1, NULL, 'vbl'), ('e', 'T1', 'S', '2026-10-05', '10:00', 1, 'Paastornooi', 'vbl'),
      ('f', 'T1', 'S', '2026-10-06', '10:00', 1, 'BBC Eigen G14 B', 'handmatig'), ('g', 'T1', 'S', '2026-10-07', '10:00', 1, 'BBC Hier G14 B', 'vbl'), ('g', 'T2', 'S', '2026-10-07', '10:00', 0, 'BBC Hier G14 A', 'vbl')`);
  // De bond antwoordt hier niet, dus dit is de terugval. Anders staan alle clubs er (test/bondclubs.test.mjs).
  assert.deepEqual((await vraag('/api/mij/clubs', { wie: 'groot' })).body, { lijst: [{ naam: 'as Basket 2000', plaats: null }, { naam: 'BBC Voorbeeld', plaats: null }] });
});
