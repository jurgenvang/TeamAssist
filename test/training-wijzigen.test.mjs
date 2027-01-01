// Eén training afgelasten of verplaatsen (0.56.0).
//
// Het zwaartepunt: de droogloop verandert en verstuurt niets, een coach raakt
// enkel zijn eigen ploeg, en het genereren van de reeks laat een verplaatste
// training staan zonder er op de oude dag een nieuwe bij te zetten.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { trainingWijzigen, tekstWijziging } from '../src/routes/admin/trainingwijzigen.js';
import { reeksGenereren, trainingenTonen } from '../src/routes/admin/trainingsreeksen.js';
import { opgaveZetten, mijnOpgaven } from '../src/routes/aanwezigheid-opgave.js';
import { agenda, markeerBotsingen } from '../src/routes/agenda.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { isoWeekdag } from '../src/lib/trainingsgenerator.js';
import { statusRegel, gaatNietDoor } from '../public/js/kaart.js';
import { activiteitKaart } from '../public/js/schermen/aanwezigheid-beheer.js';
import { formulier, voorbeeld, uitslag } from '../public/js/schermen/training-wijzigen.js';
import { item, ploegItem, teWijzigen, toestandVan } from '../public/js/schermen/agenda.js';

// Een seizoen dat nog moet komen, zodat geen enkele dag voorbij of buiten het
// seizoen valt, wanneer de tests ook draaien. D is een dinsdag in oktober.
const J = new Date().getUTCFullYear() + 1;
const S = `${J}-${String((J + 1) % 100).padStart(2, '0')}`;
let D = `${J}-10-01`;
while (isoWeekdag(D) !== 2) D = plusDagen(D, 1);
const na = (n) => plusDagen(D, n);

function zetKlaar(modus = 'normaal') {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'Straks', 1), ('oud', 'Vroeger', 0);
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('T1', '${S}', 'Club G14 A', 'U14 A'), ('T2', '${S}', 'Club G12 A', 'U12 A'), ('T1', 'oud', 'Club G14 A', 'U14 A');
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('coach', 'Cas', 'Coach', 'cas@x.be', '1980-01-01'), ('hulp', 'Hans', 'Hulp', 'hans@x.be', '1980-01-01'),
      ('pv', 'Pia', 'Ploeg', 'pia@x.be', '1980-01-01'), ('ander', 'An', 'Ander', 'an@x.be', '1980-01-01'),
      ('baas', 'Bea', 'Baas', 'bea@x.be', '1980-01-01'), ('mama', 'Mia', 'Mama', 'mia@x.be', '1980-01-01'),
      ('kind', 'Kim', 'Kind', NULL, '${J - 12}-01-01'), ('groot', 'Gus', 'Groot', 'gus@x.be', '1990-01-01'), ('stil', 'Sam', 'Stil', NULL, '1990-01-01');
    INSERT INTO personen (id, voornaam, achternaam, email, actief) VALUES ('weg', 'Wim', 'Weg', 'wim@x.be', 0);
    INSERT INTO personen (id, voornaam, achternaam, email, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 'proef@x.be', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', '${S}'), ('hulp', 'COACH', 'T1', '${S}'),
      ('pv', 'PLOEGV', 'T1', '${S}'), ('ander', 'COACH', 'T2', '${S}'), ('ander', 'COACH', 'T1', 'oud'), ('baas', 'ADMIN', NULL, NULL);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', '${S}'), ('groot', 'T1', '${S}'), ('stil', 'T1', '${S}'),
      ('weg', 'T1', '${S}'), ('proef', 'T1', '${S}');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kind');
    INSERT INTO zalen (id, naam, vbl_acc_guid) VALUES ('A', 'Zaal A', 'ACC'), ('B', 'Zaal B', NULL);
    INSERT INTO zalen (id, naam, actief) VALUES ('C', 'Zaal C', 0);
    INSERT INTO trainingsreeksen (id, team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot) VALUES (1, 'T1', '${S}', 2, '18:30', '20:00', 'A', '${D}', '${na(14)}');
    INSERT INTO trainingen (id, team_guid, seizoen, reeks_id, datum, begin, einde, zaal_id) VALUES
      (1, 'T1', '${S}', 1, '${D}', '18:30', '20:00', 'A'), (2, 'T1', '${S}', 1, '${na(7)}', '18:30', '20:00', 'A'), (3, 'T1', '${S}', 1, '${na(14)}', '18:30', '20:00', 'A');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_reden, opgave_door) VALUES
      ('training', 1, 'T1', '${S}', 'groot', 'SPELER', 'afwezig', 'ziek', 'groot'), ('training', 2, 'T1', '${S}', 'groot', 'SPELER', 'aanwezig', NULL, 'groot');
    UPDATE instellingen SET waarde = '${modus}' WHERE sleutel = 'bericht_modus';
  `);
  const doe = async (route, wie, body, { seizoen = S, pad = '/x' } = {}) => {
    const persoon = db._sqlite.prepare(`SELECT * FROM personen WHERE id = ?`).get(wie);
    const mails = [];
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response('{"id":"1"}'); };
    try {
      const r = await route({
        db, env: { RESEND_API_KEY: 'x' }, persoon, rechten: await rechtenVoor(db, wie, seizoen), seizoen: { code: seizoen, naam: seizoen },
        request: new Request(`https://x${pad}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      });
      return { status: r.status, body: await r.json(), mails };
    } finally { globalThis.fetch = oud; }
  };
  const wijzig = (body, wie = 'coach', opties) => doe(trainingWijzigen, wie, { id: 1, ...body }, opties);
  const rij = (id = 1) => ({ ...db._sqlite.prepare(`SELECT datum, begin, einde, zaal_id, locatie_tekst, status, oorspronkelijke_datum, handmatig_gewijzigd, opmerking FROM trainingen WHERE id = ?`).get(id) });
  return { db, doe, wijzig, rij, sql: (q) => db._sqlite.exec(q) };
}
const naar = (over = {}) => ({ actie: 'verplaatsen', datum: na(2), begin: '19:00', einde: '20:30', zaal_id: 'B', ...over });

test('de droogloop zegt wie bericht krijgt, en verandert of verstuurt niets', async () => {
  const { wijzig, rij, db } = zetKlaar();
  const voor = rij();
  const r = await wijzig({ actie: 'afgelasten', reden: 'zaal onder water' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.droogloop, true);
  // Niet wie het zelf doet, niet wie weg is, en niet de testpersoon.
  assert.deepEqual(r.body.ontvangers, { spelers: ['Gus Groot', 'Kim Kind', 'Sam Stil'], begeleiding: ['Hans Hulp', 'Pia Ploeg'], ouders: 1, onbereikbaar: ['Sam Stil'], zaalbeheer: [] });
  assert.match(r.body.bericht.inhoud, /U14 A op dinsdag \d+ oktober om 18:30 \(Zaal A\) gaat niet door\.\n\nReden: zaal onder water/);
  assert.deepEqual(rij(), voor);
  assert.equal(r.mails.length, 0);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM logboek`).get().n, 0);
  // Enkel een echte true voert uit.
  await wijzig({ actie: 'afgelasten', uitvoeren: 'nee' });
  assert.deepEqual(rij(), voor);
});

test('afgelasten: bewaard, en de spelers, de ouder en de andere begeleiding krijgen bericht', async () => {
  const { wijzig, rij, db } = zetKlaar();
  const r = await wijzig({ actie: 'afgelasten', reden: 'zaal onder water', uitvoeren: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([rij().status, rij().opmerking, rij().datum, rij().handmatig_gewijzigd, rij().oorspronkelijke_datum], ['afgelast', 'zaal onder water', D, 1, null]);
  assert.deepEqual(r.mails.map((m) => [m.to].flat()[0]).sort(), ['gus@x.be', 'hans@x.be', 'mia@x.be', 'pia@x.be']);
  assert.match(r.mails.find((m) => [m.to].flat()[0] === 'mia@x.be').subject, /^Voor Kim: Training afgelast/);
  assert.deepEqual(r.body.berichten, { verstuurd: 4, uitgesteld: 0, omgeleid: 0, niet: 1, reden: 'geen e-mailadres' });
  assert.equal(db._sqlite.prepare(`SELECT opgave_status AS s FROM aanwezigheden WHERE activiteit_id = 1`).get().s, 'afwezig', 'het antwoord blijft staan');
  const log = db._sqlite.prepare(`SELECT wie, details FROM logboek WHERE wat = 'training afgelast'`).get();
  assert.equal(log.wie, 'coach');
  assert.match(log.details, /U14 A.*zaal onder water \(4 van 5 verwittigd\)/);
  assert.equal((await wijzig({ actie: 'afgelasten' })).status, 400, 'een tweede keer niet');
});

test('verplaatsen naar een andere dag: antwoorden vervallen, een uitsluiting niet', async () => {
  const { wijzig, rij, db, sql } = zetKlaar();
  sql(`UPDATE aanwezigheden SET uitgesloten = 1, uitgesloten_reden = 'x' WHERE activiteit_id = 1`);
  const droog = await wijzig(naar());
  assert.equal(droog.body.antwoorden_vervallen, 1);
  assert.equal(db._sqlite.prepare(`SELECT opgave_status AS s FROM aanwezigheden WHERE activiteit_id = 1`).get().s, 'afwezig');
  // Hoe een kind gaat, was voor de oude dag (S114); de gewoonte blijft.
  sql(`INSERT INTO gezinsritten (soort, activiteit_id, kind_id, richting, hoe) VALUES ('training', 1, 'kind', 'heen', 'fiets'), ('training', 2, 'kind', 'heen', 'bus'), ('wedstrijd', 1, 'kind', 'heen', 'bus')`);
  const r = await wijzig(naar({ uitvoeren: true, reden: 'tornooi' }));
  assert.deepEqual(db._sqlite.prepare(`SELECT soort || activiteit_id AS x FROM gezinsritten ORDER BY 1`).all().map((x) => x.x), ['training2', 'wedstrijd1']);
  assert.deepEqual(rij(), { datum: na(2), begin: '19:00', einde: '20:30', zaal_id: 'B', locatie_tekst: null, status: 'verplaatst', oorspronkelijke_datum: D, handmatig_gewijzigd: 1, opmerking: 'tornooi' });
  const a = db._sqlite.prepare(`SELECT * FROM aanwezigheden WHERE activiteit_id = 1`).get();
  assert.deepEqual([a.opgave_status, a.opgave_reden, a.opgave_door, a.uitgesloten], [null, null, null, 1]);
  assert.equal(db._sqlite.prepare(`SELECT opgave_status AS s FROM aanwezigheden WHERE activiteit_id = 2`).get().s, 'aanwezig', 'een andere training niet');
  const speler = r.mails.find((m) => [m.to].flat()[0] === 'gus@x.be').text;
  assert.match(speler, /Nieuw: donderdag \d+ oktober van 19:00 tot 20:30, Zaal B\nWas: dinsdag \d+ oktober van 18:30 tot 20:00, Zaal A\n\nReden: tornooi/);
  assert.match(speler, /Zeg in de app opnieuw of je komt/);
  assert.doesNotMatch(r.mails.find((m) => [m.to].flat()[0] === 'hans@x.be').text, /opnieuw/, 'een coach geeft geen aanwezigheid op');
});

test('enkel een ander uur of een andere zaal: het antwoord blijft staan', async () => {
  const { wijzig, rij, db } = zetKlaar();
  const r = await wijzig(naar({ datum: D, uitvoeren: true }));
  assert.equal(r.body.antwoorden_vervallen, 0);
  assert.equal(rij().status, 'verplaatst');
  assert.equal(db._sqlite.prepare(`SELECT opgave_status AS s FROM aanwezigheden WHERE activiteit_id = 1`).get().s, 'afwezig');
  assert.doesNotMatch(r.mails[0].text, /opnieuw/);
});

test('wie mag: coach van de ploeg in dit seizoen en beheerder, niemand anders', async () => {
  const { wijzig, rij } = zetKlaar();
  for (const wie of ['ander', 'pv', 'groot', 'mama']) assert.equal((await wijzig({ actie: 'afgelasten', uitvoeren: true }, wie)).status, 403, wie);
  // Coach van vorig seizoen, die dat seizoen vraagt: de ploeg heet nog hetzelfde.
  assert.equal((await wijzig({ actie: 'afgelasten', uitvoeren: true }, 'ander', { seizoen: 'oud' })).status, 403);
  assert.equal(rij().status, 'gepland');
  assert.equal((await wijzig({ actie: 'afgelasten' }, 'baas')).status, 200);
});

test('wat niet klopt, wordt geweigerd', async () => {
  const { wijzig, rij, sql } = zetKlaar();
  const voor = rij();
  const nee = async (body, wat) => {
    const r = await wijzig({ ...body, uitvoeren: true });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.match(r.body.fout, wat);
  };
  await nee({ actie: 'wissen' }, /actie/);
  await nee(naar({ datum: '' }), /dag/);
  await nee(naar({ datum: `${J}-11-31` }), /dag/);
  await nee(naar({ begin: '25:00' }), /begin/);
  await nee(naar({ begin: '20:30', einde: '19:00' }), /einde/);
  await nee(naar({ datum: `${J + 1}-08-02` }), /seizoen/);
  await nee(naar({ zaal_id: 'nergens' }), /zaal/);
  await nee(naar({ zaal_id: 'C' }), /zaal/);
  await nee(naar({ zaal_id: '', locatie_tekst: '  ' }), /plaats/);
  await nee(naar({ datum: D, begin: '18:30', einde: '20:00', zaal_id: 'A' }), /verandert niets/);
  await nee({ actie: 'herstellen' }, /niet afgelast/);
  await nee({ actie: 'afgelasten', reden: 'x'.repeat(201) }, /korter/);
  assert.deepEqual(rij(), voor);
  assert.equal((await wijzig({ id: 99, actie: 'afgelasten' })).status, 404);
  sql(`UPDATE trainingen SET datum = date('now', '-2 days') WHERE id = 1`);
  await nee({ actie: 'afgelasten' }, /voorbij/);
});

test('een bezette of gesloten zaal is een waarschuwing, geen weigering', async () => {
  const { wijzig, sql } = zetKlaar();
  const dag = na(2);
  const kijk = async (over = {}) => (await wijzig(naar({ zaal_id: 'A', ...over }))).body.waarschuwingen;
  assert.deepEqual(await kijk(), []);
  sql(`INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, zaal_id) VALUES (50, 'T2', '${S}', '${dag}', '20:00', '21:30', 'A')`);
  assert.deepEqual(await kijk(), ['De zaal is bezet: U12 A traint er van 20:00 tot 21:30.']);
  assert.deepEqual(await kijk({ einde: '20:00' }), [], 'aansluitend is niet bezet');
  assert.deepEqual(await kijk({ zaal_id: 'B' }), []);
  sql(`UPDATE trainingen SET status = 'afgelast' WHERE id = 50`);
  assert.deepEqual(await kijk(), [], 'een afgelaste training bezet niets');
  sql(`UPDATE trainingen SET status = 'gepland', team_guid = 'T1', zaal_id = 'B' WHERE id = 50`);
  assert.deepEqual(await kijk(), ['De ploeg heeft dan al een andere training (20:00–21:30).']);
  sql(`DELETE FROM trainingen WHERE id = 50;
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, vbl_acc_guid) VALUES
      ('W1', 'T2', '${S}', '${dag}', '17:30', 1, 'Lier', 'ACC'), ('W2', 'T2', '${S}', '${dag}', '17:00', 1, 'Diest', 'ACC'), ('W3', 'T1', '${S}', '${dag}', '20:00', 0, 'Gent', 'ELDERS')`);
  assert.deepEqual(await kijk(), ['De zaal is bezet: wedstrijd van U12 A om 17:30.', 'De ploeg speelt dan zelf: om 20:00 tegen Gent.']);
  sql(`DELETE FROM wedstrijden; INSERT INTO zaal_sluitingen (zaal_id, van, tot, reden) VALUES ('A', '${dag}', '${dag}', 'fuif');
    INSERT INTO periodes (seizoen, naam, soort, doelgroep, van, tot) VALUES ('${S}', 'Feest', 'feestdag', 'iedereen', '${dag}', '${dag}')`);
  assert.deepEqual(await kijk(), ['De zaal is dan gesloten: fuif.', 'Die dag is een feestdag (Feest), en de zaal is dan gewoonlijk dicht.']);
  assert.equal((await wijzig(naar({ zaal_id: 'A', uitvoeren: true }))).status, 200);
});

test('de reeks opnieuw genereren laat de wijziging staan en zet niets op de oude dag', async () => {
  const { db, doe, wijzig, rij } = zetKlaar();
  // Verplaatst naar een dag waarop de reeks zelf al een training heeft: beide blijven.
  await wijzig(naar({ datum: na(7), begin: '20:00', einde: '21:30', uitvoeren: true }));
  await doe(trainingWijzigen, 'coach', { id: 3, actie: 'afgelasten', uitvoeren: true });
  db._sqlite.exec(`UPDATE trainingsreeksen SET begin = '18:00' WHERE id = 1`);
  const r = await doe(reeksGenereren, 'baas', null, { pad: '/x?reeks=1&uitvoeren=1' });
  assert.equal(r.status, 200);
  const alles = db._sqlite.prepare(`SELECT id, datum, begin, status FROM trainingen ORDER BY id`).all().map((t) => Object.values(t));
  assert.deepEqual(alles, [[1, na(7), '20:00', 'verplaatst'], [2, na(7), '18:00', 'gepland'], [3, na(14), '18:30', 'afgelast']]);
  assert.equal(rij().oorspronkelijke_datum, D);
});

test('twee keer verplaatsen onthoudt de eerste dag; terug op haar plaats volgt ze de reeks weer', async () => {
  const { wijzig, rij, sql } = zetKlaar();
  await wijzig(naar({ uitvoeren: true }));
  await wijzig(naar({ datum: na(3), uitvoeren: true }));
  assert.equal(rij().oorspronkelijke_datum, D);
  const terug = naar({ datum: D, begin: '18:30', einde: '20:00', zaal_id: 'A', uitvoeren: true });
  await wijzig(terug);
  assert.deepEqual([rij().status, rij().oorspronkelijke_datum, rij().handmatig_gewijzigd], ['gepland', null, 0]);
  sql(`INSERT INTO zaal_sluitingen (zaal_id, van, tot) VALUES ('A', '${D}', '${D}')`);
  await wijzig(naar({ uitvoeren: true }));
  await wijzig(terug);
  assert.equal(rij().status, 'zaal_niet_beschikbaar');
});

test('toch laten doorgaan: gewoon gepland, of nog altijd verplaatst als ze dat was', async () => {
  const { wijzig, rij } = zetKlaar();
  await wijzig({ actie: 'afgelasten', reden: 'geldt straks niet meer', uitvoeren: true });
  const r = await wijzig({ actie: 'herstellen', uitvoeren: true });
  assert.deepEqual([rij().status, rij().handmatig_gewijzigd, rij().opmerking], ['gepland', 0, null]);
  assert.match(r.mails[0].subject, /gaat toch door/);
  await wijzig(naar({ uitvoeren: true }));
  await wijzig({ actie: 'afgelasten', uitvoeren: true });
  assert.equal(rij().status, 'afgelast');
  await wijzig({ actie: 'herstellen', uitvoeren: true });
  assert.deepEqual([rij().status, rij().datum, rij().handmatig_gewijzigd], ['verplaatst', na(2), 1]);
});

test('een speler antwoordt niet op wat niet doorgaat, wel op wat verplaatst is', async () => {
  const { doe, wijzig, sql } = zetKlaar();
  const antwoord = () => doe(opgaveZetten, 'groot', { soort: 'training', activiteit_id: 1, status: 'aanwezig' });
  const mijn = async () => (await doe(mijnOpgaven, 'groot')).body.activiteiten.map((a) => a.id);
  await wijzig({ actie: 'afgelasten', uitvoeren: true });
  const r = await antwoord();
  assert.equal(r.status, 403);
  assert.match(r.body.fout, /niet door/);
  assert.deepEqual(await mijn(), [2, 3]);
  await wijzig(naar({ uitvoeren: true }));
  assert.equal((await antwoord()).status, 200);
  assert.deepEqual(await mijn(), [1, 2, 3]);
  sql(`UPDATE trainingen SET status = 'zaal_niet_beschikbaar' WHERE id = 1`);
  assert.equal((await antwoord()).status, 403);
});

test('Mijn agenda toont wat er gebeurde, bij de speler en bij de begeleiding', async () => {
  const { doe, wijzig } = zetKlaar();
  await wijzig(naar({ uitvoeren: true, reden: 'tornooi' }));
  await doe(trainingWijzigen, 'coach', { id: 2, actie: 'afgelasten', reden: 'ziek', uitvoeren: true });
  const kort = (l) => l.map((a) => [a.id, a.datum, a.status, a.oorspronkelijke_datum, a.opmerking]);
  const verwacht = [[1, na(2), 'verplaatst', D, 'tornooi'], [2, na(7), 'afgelast', null, 'ziek'], [3, na(14), 'gepland', null, null]];
  assert.deepEqual(kort((await doe(agenda, 'groot')).body.agenda), verwacht);
  assert.deepEqual(kort((await doe(agenda, 'coach')).body.begeleiding[0].agenda), verwacht);
  const lijst = (await doe(trainingenTonen, 'coach', null, { pad: '/x?team=T1' })).body;
  assert.deepEqual(kort(lijst.trainingen), verwacht);
  assert.deepEqual([lijst.mag, lijst.zalen], [{ wijzigen: true, configureren: true, bericht: true, vaststellen: true }, [{ id: 'A', naam: 'Zaal A' }, { id: 'B', naam: 'Zaal B' }]]);
  const pv = (await doe(trainingenTonen, 'pv', null, { pad: '/x?team=T1' })).body;
  assert.deepEqual([pv.mag, pv.zalen], [{ wijzigen: false, configureren: true, bericht: true, vaststellen: false }, []]);
});

test('een afgelaste training botst niet meer met fluiten', () => {
  const items = (status) => markeerBotsingen([
    { voor: { id: 'p' }, soort: 'training', datum: D, uur: '18:30', acc: 'X', ploeg: 'U14', status },
    { voor: { id: 'p' }, soort: 'fluiten', datum: D, uur: '19:00', acc: 'X', ploeg: 'U12' },
  ]);
  assert.equal(items('gepland')[1].botsingen.length, 1);
  assert.equal(items('verplaatst')[1].botsingen.length, 1);
  assert.equal(items('afgelast')[1].botsingen.length, 0);
});

test('omgeleid: het scherm zegt dat de mensen zelf niets kregen', async () => {
  const { wijzig, sql } = zetKlaar('omleiden');
  sql(`UPDATE instellingen SET waarde = 'proef@club.be' WHERE sleutel = 'bericht_omleidadres'`);
  const r = await wijzig({ actie: 'afgelasten', uitvoeren: true });
  assert.ok(r.mails.length && r.mails.every((m) => [m.to].flat()[0] === 'proef@club.be'));
  assert.equal(r.body.berichten.omgeleid, 4);
  assert.match(uitslag(r.body), /afgelast\. 4 berichten gingen naar het testadres, niet naar de mensen zelf\. 1 persoon kreeg geen bericht \(geen e-mailadres\)/);
});

test('het scherm: de status, de knop, het formulier en het voorbeeld', () => {
  assert.equal(statusRegel({ status: 'gepland', opmerking: 'x' }), '');
  assert.equal(statusRegel({ status: 'verplaatst', datum: '2026-11-17', oorspronkelijke_datum: '2026-11-14', opmerking: '<b>x' }), '<p class="verplaatst">verplaatst van za 14 november<span translate="no"> — &lt;b&gt;x</span></p>');
  assert.equal(statusRegel({ status: 'verplaatst', datum: '2026-11-14', oorspronkelijke_datum: '2026-11-14' }), '<p class="verplaatst">verplaatst</p>');
  assert.match(statusRegel({ status: 'afgelast' }), /gaat-niet-door/);
  assert.deepEqual(['gepland', 'verplaatst', 'afgelast', 'zaal_niet_beschikbaar'].map((status) => gaatNietDoor({ status })), [false, false, true, true]);
  assert.equal(toestandVan({ soort: 'training', status: 'verplaatst', opgave_status: null }), 'open', 'daar moet nog op geantwoord worden');

  const t = { id: 7, datum: '2026-11-14', begin: '18:30', einde: '20:00', zaal_id: 'A', naam_kort: 'U14 A' };
  assert.ok(activiteitKaart('training', t, { wijzigen: true }).includes('data-training-wijzigen="7"'));
  assert.ok(!activiteitKaart('training', t).includes('data-training-wijzigen'));
  const zalen = [{ id: 'A', naam: 'Zaal A' }];
  assert.match(formulier(t, zalen), /value="A" selected/);
  assert.match(formulier(t, zalen), /data-bekijk="afgelasten"/);
  assert.match(formulier({ ...t, status: 'afgelast' }, zalen), /data-bekijk="herstellen"/);
  // Een zaal die niet meer in de lijst staat, mag niet stil de eerste worden.
  assert.match(formulier({ ...t, zaal_id: 'C', zaal: 'Oude zaal' }, zalen), /<option value="" selected>[\s\S]*value="Oude zaal"/);

  const h = voorbeeld({
    actie: 'verplaatsen', voor: { ...t, plaats: '<i>' }, na: { ...t, plaats: 'B' }, waarschuwingen: ['<u>bezet'], antwoorden_vervallen: 2,
    ontvangers: { spelers: ['<s>'], begeleiding: [], ouders: 1, onbereikbaar: ['<q>'] }, bericht: { onderwerp: '<em>', inhoud: '<tt>' },
  });
  assert.doesNotMatch(h, /<(i|u|s|q|em|tt)>/);
  assert.match(h, /1 speler, 1 ouder die meeleest/);
  assert.match(h, /2 antwoorden vervallen/);
});

test('de tekst zonder reden of zaal blijft een gewone zin', () => {
  const t = tekstWijziging({ actie: 'afgelasten', voor: { datum: D, begin: '18:30', naam_kort: 'U14 A' }, na: {} });
  assert.match(t.inhoud, /om 18:30 gaat niet door\.$/);
});

test('migratie-0.56.0.sql geeft het schema van nu, en een tweede keer faalt luid', () => {
  const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  // Wat na 0.56.0 kwam, hoort niet bij deze stap.
  const nieuw = lees('schema.sql').replace(/^\s*(afspraak_minuten|trainingen_vanaf|trainingen_per_week|training_minuten) [^\n]*\n/gm, '');
  const oud = nieuw.replace(/^\s*herinnering_opgave [^\n]*\n/m, '').replace(/^\s*oorspronkelijke_datum [^\n]*\n/m, '');
  const maak = (sql) => { const db = maakDb({ metSchema: false }); db._sqlite.exec(sql); return db._sqlite; };
  const kolommen = (s) => ['teams', 'trainingen'].map((t) => s.prepare(`PRAGMA table_info(${t})`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value}`));
  const db = maak(oud);
  assert.notDeepEqual(kolommen(db), kolommen(maak(nieuw)));
  db.exec(lees('migratie-0.56.0.sql'));
  assert.deepEqual(kolommen(db), kolommen(maak(nieuw)));
  assert.throws(() => db.exec(lees('migratie-0.56.0.sql')), /duplicate column/);
});

test('vanuit Mijn agenda (S103): de coach past er zijn training aan, een ander niet, en de ploeg krijgt bericht', async () => {
  const { db, doe, rij } = zetKlaar();
  db._sqlite.exec(`INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('stil', 'COORD', 'T1', '${S}')`);
  const van = async (wie) => (await doe(agenda, wie)).body;
  const trainingen = (b) => b.begeleiding.flatMap((x) => x.agenda).filter((x) => x.soort === 'training');

  const coach = await van('coach');
  assert.deepEqual(trainingen(coach).map((t) => t.wijzigen), [true, true, true]);
  assert.deepEqual(coach.zalen, [{ id: 'A', naam: 'Zaal A' }, { id: 'B', naam: 'Zaal B' }]);
  assert.match(ploegItem(trainingen(coach)[0]), /data-training-wijzigen="1"[\s\S]*data-wijzigvak/);
  assert.equal(trainingen(await van('stil')).every((t) => t.wijzigen), true, 'een coördinator ook');

  // De ploegverantwoordelijke ziet de trainingen, zonder knop en zonder de zalen.
  const pv = await van('pv');
  assert.deepEqual([trainingen(pv).length, trainingen(pv).some((t) => t.wijzigen), pv.zalen], [3, false, []]);
  assert.ok(!ploegItem(trainingen(pv)[0]).includes('data-training-wijzigen'));
  assert.equal(teWijzigen(pv, 1), null);
  assert.deepEqual((await van('mama')).zalen, []);

  // Wat het formulier krijgt, is de training zoals ze in de databank staat.
  const t = teWijzigen(coach, 1);
  assert.deepEqual(t, { id: 1, datum: D, begin: '18:30', einde: '20:00', zaal_id: 'A', zaal: 'Zaal A', locatie_tekst: null, status: 'gepland' });
  const weg = await doe(trainingWijzigen, 'coach', { ...t, actie: 'afgelasten', reden: 'ziek', uitvoeren: true });
  assert.equal(weg.status, 200);
  assert.equal(rij().status, 'afgelast');
  assert.ok(weg.mails.length > 0, 'de ploeg krijgt bericht');

  // Afgelast: de knop blijft, om ze toch te laten doorgaan.
  assert.equal(teWijzigen(await van('coach'), 1).status, 'afgelast');
  // Is ze begonnen, dan niet meer.
  db._sqlite.exec(`UPDATE trainingen SET datum = '${brusselDatum()}', begin = '00:00', einde = '23:59' WHERE id = 1`);
  assert.equal(teWijzigen(await van('coach'), 1), null);
});

test('in week en maand staat een training van je kind en je ploeg er één keer: met de knoppen van de coach (S103)', () => {
  const it = { soort: 'training', id: 1, sleutel: 'training-1-kind', datum: '2027-01-12', uur: '18:30', ploeg: 'U14 A', status: 'gepland', voor: { id: 'kind', naam: 'Kim' }, opgave_status: null, antwoord_kan: true };
  assert.ok(!item(it, true).includes('data-training-wijzigen'));
  assert.match(item({ ...it, staf: { soort: 'training', id: 1, team: 'T1', wijzigen: true } }, true), /data-naar-aanwezigheid[\s\S]*data-training-wijzigen="1"/);
});
