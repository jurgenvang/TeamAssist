// De ploegkant van 0.88.0: contactlijst (C8), rugnummers (C25), foto's (C27), tweede
// ouder (C29), afdrukken (C36), opkomst (C4, C26) en aanwezigheden als bestand (S13).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { magMeekijken } from '../src/lib/meekijken.js';
import { ploeggenoten } from '../src/routes/ploeggenoten.js';
import { gegevensTonen, toestemmingZetten } from '../src/routes/mijngegevens.js';
import { ouderVraagBeslissen, ouderVragen, ouderVragenTonen } from '../src/routes/oudervraag.js';
import { isRugnummer, rugnummersZetten } from '../src/routes/admin/rugnummers.js';
import { teamLeden } from '../src/routes/admin/bekijken.js';
import { aanwezigheidBestand, aanwezigheidOverzicht, ploegenOpkomst } from '../src/routes/admin/aanwezigheid-overzicht.js';
import { maandHtml, ploegenHtml, tint } from '../public/js/schermen/opkomst.js';
import { fotoHtml, rugnummersHtml } from '../public/js/schermen/ploeg-spelers.js';
import { namenHtml } from '../public/js/schermen/mijn-ploegen.js';
import { aanwezigheidAfdruk, spelersAfdruk } from '../public/js/afdruk.js';
import { fotoTekst } from '../public/js/schermen/toestemming.js';
import { vraagHtml } from '../public/js/schermen/oudervragen.js';

const KIND = `${new Date().getUTCFullYear() - 10}-01-01`;
const dag = (n) => plusDagen(brusselDatum(), n);

/** T1: Kim (van Mia), Gus (volwassen). Coach Cas, die ook T2 volgt. Mia heeft geen geboortedatum. */
function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, gevolgd) VALUES ('T1', 'S', 'Club G14 A', 1), ('T2', 'S', 'Club G12 A', 1), ('T3', 'S', 'Club G10 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, tel_gsm, geboortedatum) VALUES
      ('coach', 'Cas', 'Coach', 'cas@x.be', '+32 470 00 00 01', '1980-01-01'), ('baas', 'Bea', 'Baas', 'bea@x.be', NULL, '1980-01-01'),
      ('mia', 'Mia', 'Mama', 'mia@x.be', '+32 470 00 00 02', NULL), ('kim', 'Kim', 'Kind', 'kim@x.be', '+32 470 00 00 03', '${KIND}'),
      ('gus', 'Gus', 'Groot', 'gus@x.be', '+32 470 00 00 04', '1990-01-01'), ('zoe', 'Zoe', 'Zus', 'zoe@x.be', NULL, '1990-01-01');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S'), ('coach', 'COORD', 'T2', 'S'), ('baas', 'ADMIN', NULL, NULL);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', 'S'), ('gus', 'T1', 'S'), ('zoe', 'T3', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const mails = [];
  const doe = async (fn, wie, body = null, vraag = '') => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => { mails.push(...[JSON.parse(o.body)].flat()); return Response.json({ id: 'm', data: [] }); };
    try {
      const r = await fn({
        db, env: { RESEND_API_KEY: 'x' }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, 'S'), seizoen: { code: 'S' },
        request: new Request(`https://x/${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      });
      const tekst = await r.text();
      return { status: r.status, tekst, body: tekst.startsWith('{') ? JSON.parse(tekst) : null };
    } finally { globalThis.fetch = echt; }
  };
  return { db, s, doe, mails, een: (q) => ({ ...s.prepare(q).get() }) };
}

// --- Contactlijst en foto's -------------------------------------------------------

test('de contactlijst: enkel wie het zelf aanzette, en nooit het nummer van een minderjarige', async () => {
  const z = zetKlaar();
  const lijst = async () => (await z.doe(ploeggenoten, 'gus', null, '?team=T1')).body;
  assert.deepEqual((await lijst()).spelers.map((p) => p.nummers), [[], []], 'standaard staat er niemand op');
  // Ook als het in de databank toch aan zou staan bij een kind.
  z.s.exec(`UPDATE personen SET gsm_delen = 'team' WHERE id = 'kim'`);
  for (const wie of ['mia', 'gus', 'coach']) assert.equal((await z.doe(toestemmingZetten, wie, { contactlijst: true })).status, 200, wie);
  const na = await lijst();
  assert.deepEqual(na.spelers.map((p) => [p.naam, p.nummers]), [['Gus Groot', [{ gsm: '+32 470 00 00 04' }]], ['Kim Kind', [{ ouder: 'Mia Mama', gsm: '+32 470 00 00 02' }]]]);
  assert.deepEqual(na.begeleiding[0].nummers, [{ gsm: '+32 470 00 00 01' }]);
  assert.equal((await z.doe(toestemmingZetten, 'kim', { contactlijst: true })).status, 403);
  assert.equal((await z.doe(toestemmingZetten, 'mia', { contactlijst: true, voor: 'kim' })).status, 403, 'ook niet via de ouder');
  assert.equal((await z.doe(gegevensTonen, 'kim')).body.contactlijst, null, 'dan is de keuze er ook niet');
  await z.doe(toestemmingZetten, 'mia', { contactlijst: false });
  assert.deepEqual((await lijst()).spelers[1].nummers, [], 'uitzetten werkt meteen');
  const h = namenHtml({ spelers: [{ naam: 'Kim', rugnummer: '7', nummers: [{ ouder: '<b>', gsm: '+32 470 00 00 02' }] }], begeleiding: [] });
  assert.ok(h.includes('&lt;b&gt; (ouder)') && h.includes('tel:+32470000002') && h.includes('Een nummer staat er enkel bij wie dat zelf koos'));
});

test("foto's: bij een minderjarige kiest de ouder, en de begeleiding ziet het", async () => {
  const z = zetKlaar();
  assert.deepEqual((await z.doe(gegevensTonen, 'kim')).body.foto, { ja: null, op: null, zelf: false });
  assert.equal((await z.doe(toestemmingZetten, 'kim', { foto: true })).status, 403);
  assert.equal((await z.doe(toestemmingZetten, 'gus', { foto: true, voor: 'kim' })).status, 403, 'niet zijn kind');
  assert.equal((await z.doe(toestemmingZetten, 'mia', { foto: false, voor: 'kim' })).status, 200);
  assert.deepEqual(z.een(`SELECT foto_toestemming AS f, foto_door AS d, foto_op IS NOT NULL AS op FROM personen WHERE id = 'kim'`), { f: 0, d: 'mia', op: 1 });
  assert.equal(z.een(`SELECT details FROM logboek WHERE wat = 'geen toestemming voor foto''s'`).details, 'Kim Kind');
  const { spelers } = (await z.doe(teamLeden, 'coach', null, '?team=T1')).body;
  assert.deepEqual(spelers.map((p) => [p.voornaam, p.foto]), [['Gus', null], ['Kim', 0]]);
  const h = fotoHtml(spelers);
  assert.ok(h.includes("Geen foto's van:</b> Kim Kind") && h.includes('Nog niets gekozen: Gus Groot'), 'niets gezegd is geen ja');
  assert.match(fotoTekst({ ja: null, zelf: false }), /Je ouder beslist/);
  assert.equal((await z.doe(toestemmingZetten, 'gus', { foto: 'ja' })).status, 400);
});

// --- Rugnummers en afdrukken ------------------------------------------------------

test('rugnummers: per ploeg, geen dubbele, en enkel wat het basketbal kent', async () => {
  assert.deepEqual(['0', '00', '7', '99', '100', '07', '-1', 'a', ''].map(isRugnummer), [true, true, true, true, false, false, false, false, false]);
  const z = zetKlaar();
  const zet = (wie, nummers, team = 'T1') => z.doe(rugnummersZetten, wie, { team, nummers });
  assert.equal((await zet('gus', { gus: '1' })).status, 403);
  assert.equal((await zet('coach', { zoe: '1' }, 'T3')).status, 403, 'een andere ploeg');
  assert.equal((await zet('coach', { gus: '7', kim: '00', zoe: '9' })).body.gewijzigd, 2, 'wie er niet in zit, telt niet');
  const dubbel = await zet('coach', { kim: '7' });
  assert.deepEqual([dubbel.status, dubbel.body.fout], [409, 'nummer 7 staat bij Gus en bij Kim']);
  assert.equal((await zet('coach', { gus: '', kim: '7' })).status, 200, 'ruilen in één keer kan');
  assert.deepEqual(z.s.prepare(`SELECT persoon_id, rugnummer FROM team_spelers ORDER BY persoon_id`).all().map((r) => [r.persoon_id, r.rugnummer]), [['gus', null], ['kim', '7'], ['zoe', null]]);
  assert.match(rugnummersHtml([{ id: 'x"', voornaam: '<i>', achternaam: '' }]), /&lt;i&gt;.*data-speler="x&quot;"/s);
});

test('op papier: nummers enkel als de begeleider ze mag zien, en lege vakjes met de datums', () => {
  const spelers = [{ voornaam: 'Kim', achternaam: '<b>', rugnummer: '7', foto: 0, nummers: [{ ouder: 'Mia', gsm: '+32 470' }] }];
  const h = spelersAfdruk({ ploeg: 'U14', spelers, staf: [], vandaag: 'nu' });
  assert.ok(h.includes('Mia: +32 470') && h.includes('laat de lijst niet rondslingeren') && h.includes('NEE') && !h.includes('<b>'));
  assert.ok(!spelersAfdruk({ ploeg: 'U14', spelers: [{ voornaam: 'Kim' }], staf: [], vandaag: 'nu' }).includes('Telefoon'));
  const v = aanwezigheidAfdruk({ ploeg: 'U14', spelers, dagen: ['2027-01-05'], vandaag: 'nu' }, 3);
  assert.ok(v.includes('<th>5/1</th><th></th><th></th>'));
  assert.equal(v.match(/<td><\/td>/g).length, 3);
});

// --- Tweede ouder -----------------------------------------------------------------

const BERT = { voor: 'kim', voornaam: 'Bert', achternaam: 'Papa', email: 'Bert@X.be', tel_gsm: '0470 11 22 33' };

test('een tweede ouder: gevraagd door de ouder, beslist door een beheerder', async () => {
  const z = zetKlaar();
  assert.equal((await z.doe(ouderVragen, 'gus', BERT)).status, 403);
  assert.equal((await z.doe(ouderVragen, 'mia', { ...BERT, email: 'mia@x.be' })).status, 400, 'zichzelf');
  assert.equal((await z.doe(ouderVragen, 'mia', BERT)).status, 200);
  assert.equal((await z.doe(ouderVragen, 'mia', BERT)).status, 409, 'twee keer hetzelfde');
  assert.ok(z.mails.some((m) => JSON.stringify(m).includes('bea@x.be')), 'de beheerder krijgt bericht');
  assert.equal(z.een(`SELECT count(*) AS n FROM ouder_kind`).n, 1, 'er is nog niets gekoppeld');
  assert.deepEqual((await z.doe(gegevensTonen, 'mia', null, '?voor=kim')).body.ouder_gevraagd, ['Bert Papa']);
  const [vraag] = (await z.doe(ouderVragenTonen, 'baas')).body.vragen;
  assert.deepEqual([vraag.kind, vraag.aanvrager, vraag.email, vraag.bestaat], ['Kim Kind', 'Mia Mama', 'bert@x.be', null]);
  z.mails.length = 0;
  assert.equal((await z.doe(ouderVraagBeslissen, 'baas', { id: vraag.id, goed: true })).status, 200);
  const bert = z.een(`SELECT p.id, p.tel_gsm FROM personen p JOIN ouder_kind ok ON ok.ouder_id = p.id WHERE p.email = 'bert@x.be' AND ok.kind_id = 'kim'`);
  assert.equal(bert.tel_gsm, '+32 470 11 22 33');
  assert.deepEqual(z.mails.map((m) => [m.to].flat()[0]).sort(), ['bert@x.be', 'mia@x.be']);
  assert.equal((await z.doe(ouderVraagBeslissen, 'baas', { id: vraag.id, goed: true })).status, 404, 'een vraag beslis je één keer');
});

test('bestaat het adres al, dan wordt die persoon gekoppeld; een kind of een inactieve niet', async () => {
  const z = zetKlaar();
  await z.doe(ouderVragen, 'mia', { ...BERT, email: 'gus@x.be' });
  await z.doe(ouderVragen, 'mia', { ...BERT, email: 'kim@x.be' });
  await z.doe(ouderVragen, 'mia', { ...BERT, email: 'weg@x.be' });
  z.s.exec(`INSERT INTO personen (id, voornaam, achternaam, email, actief) VALUES ('weg', 'Wim', 'Weg', 'weg@x.be', 0)`);
  const vragen = (await z.doe(ouderVragenTonen, 'baas')).body.vragen;
  assert.match(vraagHtml(vragen[0]), /Dit adres staat al bij Gus Groot/);
  assert.deepEqual([(await z.doe(ouderVraagBeslissen, 'baas', { id: vragen[0].id, goed: true })).status, (await z.doe(ouderVraagBeslissen, 'baas', { id: vragen[1].id, goed: true })).status,
    (await z.doe(ouderVraagBeslissen, 'baas', { id: vragen[2].id, goed: true })).status], [200, 400, 409]);
  assert.equal(z.een(`SELECT count(*) AS n FROM personen`).n, 7, 'geen dubbele fiche');
  z.mails.length = 0;
  assert.equal((await z.doe(ouderVraagBeslissen, 'baas', { id: vragen[2].id, goed: false })).status, 200);
  assert.deepEqual(z.mails.map((m) => [m.to].flat()[0]), ['mia@x.be'], 'enkel wie het vroeg, niet wie genoemd werd');
});

// --- Opkomst ------------------------------------------------------------------------

function metTrainingen() {
  const z = zetKlaar();
  // Vier voorbij in de laatste weken, één afgelast, één van vandaag, één van lang geleden.
  z.s.exec(`INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES
    (1, 'T1', 'S', '${dag(-2)}', '18:00', '19:30', 'gepland'), (2, 'T1', 'S', '${dag(-4)}', '18:00', '19:30', 'gepland'), (3, 'T1', 'S', '${dag(-6)}', '18:00', '19:30', 'gepland'),
    (4, 'T1', 'S', '${dag(-8)}', '18:00', '19:30', 'afgelast'), (5, 'T1', 'S', '${dag(-60)}', '18:00', '19:30', 'gepland'), (6, 'T3', 'S', '${dag(-2)}', '18:00', '19:30', 'gepland');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W1', 'T1', 'S', '${dag(-3)}', '10:00', 1, 'Diest; "B"')`);
  const zet = (soort, id, wie, opgave, vast, reden = null) => z.s.prepare(
    `INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_reden, vaststelling_status) VALUES (?, ?, 'T1', 'S', ?, 'SPELER', ?, ?, ?)`
  ).run(soort, id, wie, opgave, reden, vast);
  zet('training', 1, 'kim', 'afwezig', null, 'ziek'); zet('training', 2, 'kim', null, 'afwezig'); zet('training', 3, 'kim', 'aanwezig', 'afwezig');
  zet('training', 4, 'kim', 'aanwezig', null); zet('training', 5, 'kim', null, 'te_laat');
  zet('wedstrijd', 1, 'kim', null, 'aanwezig');
  zet('training', 1, 'gus', 'afwezig', 'aanwezig'); zet('training', 2, 'gus', null, 'afwezig');
  return z;
}

test('de opkomst van al je ploegen, en wie er al een tijd niet was', async () => {
  const z = metTrainingen();
  const r = (await z.doe(ploegenOpkomst, 'coach')).body;
  assert.deepEqual(r.ploegen, [{ guid: 'T1', naam: 'Club G14 A', trainingen: 3, gekend: 5, aanwezig: 1 }], 'T3 is niet van deze coach');
  assert.deepEqual(r.weg, [{ naam: 'Kim Kind', ploeg: 'Club G14 A', gemist: 3, verwittigd: 1, laatst: dag(-60) }]);
  assert.equal((await z.doe(ploegenOpkomst, 'baas')).body.ploegen.length, 2, 'een beheerder ziet ze allemaal');
  assert.deepEqual((await z.doe(ploegenOpkomst, 'mia')).body.ploegen, [], 'een ouder geen enkele');
  const h = ploegenHtml(r);
  assert.ok(h.includes('<b>20%</b>') && h.includes('3 keer niet, waarvan 1 verwittigd'));
  assert.match(ploegenHtml({ weken: 4, ploegen: r.ploegen, weg: [] }), /Niemand\. Iedereen kwam/);
});

test('per maand een raster, met de trainingen en niet de wedstrijden', async () => {
  const z = metTrainingen();
  const { spelers } = (await z.doe(aanwezigheidOverzicht, 'coach', null, '?team=T1')).body;
  const kim = spelers.find((s) => s.id === 'kim');
  assert.deepEqual(kim.maanden[dag(-60).slice(0, 7)], [1, 1]);
  assert.equal(Object.values(kim.maanden).reduce((n, [, g]) => n + g, 0), 4);
  assert.deepEqual([null, 0, 19, 20, 100].map(tint), ['', 0, 0, 1, 4]);
  const h = maandHtml([{ naam: '<i>', maanden: { '2026-10': [1, 4], '2026-11': [0, 0] } }]);
  assert.match(h, /data-tint="1" title="&lt;i&gt;, oktober: 1 van 4 trainingen">25</);
  assert.match(h, /november: niets ingevuld/);
  assert.match(maandHtml([{ naam: 'x', maanden: {} }]), /Nog geen aanwezigheden/);
});

test('aanwezigheden als bestand: enkel de begeleiding, zonder reden, en het staat in het logboek', async () => {
  const z = metTrainingen();
  assert.equal((await z.doe(aanwezigheidBestand, 'gus', null, '?team=T1')).status, 403);
  assert.equal((await z.doe(aanwezigheidBestand, 'coach', null, '?team=T3')).status, 403);
  const { tekst } = await z.doe(aanwezigheidBestand, 'coach', null, '?team=T1');
  const rijen = tekst.replace(/^\uFEFF/, '').trim().split('\r\n');
  assert.equal(rijen[0], 'Naam;Soort;Datum;Uur;Tegenstander;Aanwezigheid');
  assert.equal(rijen.length, 1 + 2 * 5, 'twee spelers, vier trainingen en een wedstrijd; niet de afgelaste');
  assert.ok(rijen.includes(`Kim Kind;training;${dag(-2)};18:00;;afwezig, verwittigd`));
  assert.ok(rijen.includes(`Gus Groot;wedstrijd;${dag(-3)};10:00;"Diest; ""B""";niets ingevuld`));
  assert.ok(!/ziek/.test(tekst));
  assert.equal(z.een(`SELECT details FROM logboek WHERE wat = 'aanwezigheden als bestand genomen'`).details, 'Club G14 A');
  assert.equal(magMeekijken('GET', '/api/admin/aanwezigheid/bestand'), false, 'meekijken is geen kopie nemen');
});
