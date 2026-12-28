// Vervoer (S3), andere activiteiten (S4) en Mijn agenda als week of maand (S21, 0.88.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { bijAndereDag } from '../src/lib/wedstrijdbericht.js';
import { agendaVan } from '../src/routes/agenda.js';
import { afspraken } from '../src/routes/agendalink.js';
import { opgaveZetten, opgavenZetten } from '../src/routes/aanwezigheid-opgave.js';
import { voorkeurenBewaren } from '../src/routes/voorkeuren.js';
import { vervoerAuto, vervoerPlaats, vervoerTonen, vervoerKort } from '../src/routes/vervoer.js';
import { activiteitAfgelasten, activiteitBewaren, activiteitenTonen, activiteitWie } from '../src/routes/activiteiten.js';
import { vervoerHtml, vervoerKnop } from '../public/js/schermen/vervoer.js';
import { formulier, voorbeeld, wieHtml } from '../public/js/schermen/activiteiten.js';
import { maandagVan, maandHtml, maandPlus, perDag, weekHtml } from '../public/js/schermen/agenda-weergave.js';

const KIND = `${new Date().getUTCFullYear() - 10}-01-01`;
const dag = (n) => plusDagen(brusselDatum(), n);

/** T1: Kim (van Mia), Bo (van Pol), Gus (volwassen). Coach Cas; An coacht T2 met Zoe. Wedstrijd 1 uit, 2 thuis, 3 voorbij. */
function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club G14 A', 'U14 A', 1), ('T2', 'S', 'Club G12 A', 'U12 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('coach', 'Cas', 'Coach', 'cas@x.be', '1980-01-01'), ('an', 'An', 'Ander', 'an@x.be', '1980-01-01'), ('pv', 'Pia', 'Ploeg', 'pia@x.be', '1980-01-01'), ('baas', 'Bea', 'Baas', 'bea@x.be', '1980-01-01'),
      ('mia', 'Mia', 'Mama', 'mia@x.be', '1980-01-01'), ('pol', 'Pol', 'Papa', 'pol@x.be', '1980-01-01'), ('kim', 'Kim', 'Kind', NULL, '${KIND}'), ('bo', 'Bo', 'Kind', 'bo@x.be', '${KIND}'),
      ('gus', 'Gus', 'Groot', 'gus@x.be', '1990-01-01'), ('zoe', 'Zoe', 'Zus', 'zoe@x.be', '1990-01-01');
    INSERT INTO personen (id, voornaam, is_testpersoon) VALUES ('proef', 'Test', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S'), ('an', 'COACH', 'T2', 'S'), ('pv', 'PLOEGV', 'T1', 'S'), ('baas', 'ADMIN', NULL, NULL);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', 'S'), ('bo', 'T1', 'S'), ('gus', 'T1', 'S'), ('proef', 'T1', 'S'), ('zoe', 'T2', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim'), ('pol', 'bo');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst) VALUES
      (1, 'W1', 'T1', 'S', '${dag(5)}', '10:00', 0, 'Diest', 'Zaal Diest'), (2, 'W2', 'T1', 'S', '${dag(6)}', '10:00', 1, 'Aarschot', 'Thuis'), (3, 'W3', 'T1', 'S', '${dag(-1)}', '10:00', 0, 'Leuven', 'Ver');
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
      return r instanceof Response ? { status: r.status, body: await r.json() } : r;
    } finally { globalThis.fetch = echt; }
  };
  const agenda = async (wie) => agendaVan({ db, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, 'S'), seizoen: { code: 'S' } });
  return { db, s, doe, mails, agenda, alles: (q) => s.prepare(q).all().map((r) => ({ ...r })) };
}

// --- Vervoer -------------------------------------------------------------------

test('wie rijdt geeft plaatsen op, zijn kind zit er meteen in, en een ander neemt er een', async () => {
  const z = zetKlaar();
  let r = await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 2, vertrek: '08:45', nota: 'aan de sporthal' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.autos.map((a) => [a.wie, a.ik, a.plaatsen, a.vrij, a.vertrek, a.mee.map((m) => m.naam)]), [['Mia Mama', true, 2, 1, '08:45', ['Kim Kind']]]);
  const auto = r.body.autos[0].id;
  r = await z.doe(vervoerPlaats, 'pol', { wedstrijd_id: 1, persoon_id: 'bo', auto_id: auto });
  assert.equal(r.body.autos[0].vrij, 0);
  assert.equal(r.body.zonder, null, 'een ouder ziet niet wie nog niets heeft');
  // Vol, en dat kijkt de databank na.
  assert.equal((await z.doe(vervoerPlaats, 'gus', { wedstrijd_id: 1, auto_id: auto })).status, 409);
  const coach = await z.doe(vervoerTonen, 'coach', null, '?wedstrijd=1');
  assert.deepEqual(coach.body.zonder, ['Gus Groot'], 'zonder de testpersoon');
  // Kim is ziek: haar plaats is weer vrij, zonder dat iemand iets doet.
  z.s.exec(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status) VALUES ('wedstrijd', 1, 'T1', 'S', 'kim', 'OUVO', 'afwezig')`);
  assert.equal((await z.doe(vervoerPlaats, 'gus', { wedstrijd_id: 1, auto_id: auto })).status, 200);
  assert.deepEqual((await vervoerKort(z.db, [1], ['gus'])).get(1), { autos: 1, vrij: 0, geregeld: ['gus'] });
  assert.deepEqual((await z.doe(vervoerTonen, 'coach', null, '?wedstrijd=1')).body.zonder, []);
});

test('met een gepubliceerde selectie telt enkel wie erop staat', async () => {
  const z = zetKlaar();
  z.s.exec(`UPDATE teams SET selectie_aan = 1; INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (1, 'gus')`);
  assert.equal((await z.doe(vervoerTonen, 'coach', null, '?wedstrijd=1')).body.zonder.length, 3, 'nog een klad');
  z.s.exec(`UPDATE wedstrijden SET selectie_gepubliceerd = 1`);
  assert.deepEqual((await z.doe(vervoerTonen, 'coach', null, '?wedstrijd=1')).body.zonder, ['Gus Groot']);
});

test('niemand regelt iets voor een ander, en enkel bij een uitwedstrijd die nog komt', async () => {
  const z = zetKlaar();
  const auto = (await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 4 })).body.autos[0].id;
  assert.equal((await z.doe(vervoerPlaats, 'mia', { wedstrijd_id: 1, persoon_id: 'bo', auto_id: auto })).status, 403);
  assert.equal((await z.doe(vervoerPlaats, 'mia', { wedstrijd_id: 1, persoon_id: 'mia', auto_id: auto })).status, 400, 'speelt niet');
  assert.equal((await z.doe(vervoerTonen, 'an', null, '?wedstrijd=1')).status, 403);
  assert.equal((await z.doe(vervoerAuto, 'an', { wedstrijd_id: 1, plaatsen: 4 })).status, 403);
  assert.equal((await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 2, plaatsen: 4 })).status, 400);
  assert.equal((await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 3, plaatsen: 4 })).status, 409);
  assert.equal((await z.doe(vervoerAuto, 'proef', { wedstrijd_id: 1, plaatsen: 4 })).status, 400);
  for (const fout of [{ plaatsen: 9 }, { plaatsen: -1 }, { plaatsen: 'x' }, { plaatsen: 2, vertrek: '25:00' }, { plaatsen: 2, nota: 'x'.repeat(121) }]) {
    assert.equal((await z.doe(vervoerAuto, 'pol', { wedstrijd_id: 1, ...fout })).status, 400, JSON.stringify(fout));
  }
  // Een auto van een andere wedstrijd is er geen voor deze.
  assert.equal((await z.doe(vervoerPlaats, 'gus', { wedstrijd_id: 1, auto_id: 99 })).status, 409);
});

test('wie toch niet rijdt, laat de anderen iets weten; wie minder plaatsen heeft dan er zitten, kan niet', async () => {
  const z = zetKlaar();
  const auto = (await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 3 })).body.autos[0].id;
  await z.doe(vervoerPlaats, 'gus', { wedstrijd_id: 1, auto_id: auto });
  assert.equal((await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 1 })).status, 409);
  const r = await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 0 });
  assert.deepEqual(r.body.autos, []);
  assert.deepEqual(z.mails.map((m) => m.to).flat(), ['gus@x.be'], 'niet het eigen kind');
  assert.match(z.mails[0].text, /Mia Mama rijdt niet meer/);
  assert.equal(z.alles('SELECT * FROM vervoer_passagiers').length, 0);
});

test('op een andere dag begint het vervoer opnieuw', async () => {
  const z = zetKlaar();
  await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 3 });
  const w = (datum) => ({ id: 1, datum, begin: '10:00', was: { id: 1, datum: dag(5), begin: '10:00' } });
  await z.db.batch(bijAndereDag(z.db, w(dag(7))));
  assert.equal(z.alles('SELECT * FROM vervoer_autos').length, 0);
});

test('Mijn agenda toont het enkel bij een uitwedstrijd', async () => {
  const z = zetKlaar();
  const van = async () => (await z.agenda('mia')).agenda.filter((x) => x.soort === 'wedstrijd').map((x) => x.vervoer);
  assert.deepEqual(await van(), [{ autos: 0, vrij: 0, geregeld: false }, null]);
  await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 3 });
  assert.deepEqual((await van())[0], { autos: 1, vrij: 2, geregeld: true });
  assert.deepEqual((await z.agenda('coach')).begeleiding[0].agenda.find((x) => x.id === 1).vervoer, { autos: 1, vrij: 2, geregeld: false });
  assert.equal(vervoerKnop({ id: 2, vervoer: null }), '');
  assert.match(vervoerKnop({ id: 1, vervoer: { autos: 1, vrij: 1, geregeld: false } }), /1 plaats vrij/);
});

test('het vak: wie iets kan doen, ziet de knop, en namen zijn veilig', () => {
  const basis = { wijzigen: true, zonder: null, eigen: [{ id: 'kim', naam: 'Kim', ik: false, auto_id: null, komt: true }] };
  const a = { id: 4, wie: '<b>Pol', ik: false, plaatsen: 3, vrij: 2, vertrek: null, nota: null, mee: [] };
  const html = vervoerHtml({ ...basis, autos: [a] });
  assert.match(html, /&lt;b&gt;Pol/);
  assert.match(html, /data-plaats="kim" data-auto="4">Plaats voor Kim/);
  assert.doesNotMatch(vervoerHtml({ ...basis, autos: [{ ...a, vrij: 0 }] }), /Plaats voor/);
  assert.doesNotMatch(vervoerHtml({ ...basis, wijzigen: false, autos: [a] }), /<button/);
  assert.match(vervoerHtml({ ...basis, zonder: ['Gus'], autos: [] }), /Nog geen vervoer:<\/b> Gus/);
});

// --- Andere activiteiten -------------------------------------------------------

const FEEST = { naam: 'Ploegfeest', datum: dag(10), begin: '18:00', einde: '22:00', plaats: 'Clubhuis', doelgroep: 'ploegen', ploegen: ['T1'], antwoord: true };

test('een coach maakt er een voor zijn ploeg, en de ploeg krijgt bericht', async () => {
  const z = zetKlaar();
  const plan = await z.doe(activiteitBewaren, 'coach', FEEST);
  assert.equal(plan.status, 200, JSON.stringify(plan.body));
  assert.equal(plan.body.mensen, 4, 'kim, bo, gus en de ploegverantwoordelijke; niet de coach zelf en niet de testpersoon');
  assert.equal(z.alles('SELECT * FROM activiteiten').length, 0);
  assert.equal(z.mails.length, 0);
  const r = await z.doe(activiteitBewaren, 'coach', { ...FEEST, uitvoeren: true });
  assert.equal(r.body.berichten.verstuurd, 4);
  assert.deepEqual(new Set(z.mails.map((m) => m.to).flat()), new Set(['mia@x.be', 'pol@x.be', 'bo@x.be', 'gus@x.be', 'pia@x.be']));
  assert.match(z.mails[0].text, /Clubhuis/);
  const mia = (await z.agenda('mia')).agenda.filter((x) => x.soort === 'activiteit');
  assert.deepEqual(mia.map((x) => [x.voor.kort, x.ploeg, x.antwoord_kan, x.opgave_status]), [['Kim', 'Ploegfeest', true, null]]);
  assert.equal((await z.agenda('zoe')).agenda.some((x) => x.soort === 'activiteit'), false);
  assert.equal((await z.agenda('coach')).agenda.filter((x) => x.soort === 'activiteit').length, 1);
});

test('enkel een beheerder maakt er een voor de hele club of voor een andere ploeg', async () => {
  const z = zetKlaar();
  for (const over of [{ doelgroep: 'iedereen' }, { doelgroep: 'begeleiding' }, { ploegen: ['T1', 'T2'] }, { ploegen: ['T2'] }]) {
    assert.equal((await z.doe(activiteitBewaren, 'coach', { ...FEEST, ...over })).status, 403, JSON.stringify(over));
  }
  assert.equal((await z.doe(activiteitBewaren, 'pv', FEEST)).status, 403);
  assert.equal((await z.doe(activiteitBewaren, 'mia', FEEST)).status, 403);
  assert.equal((await z.doe(activiteitBewaren, 'baas', { ...FEEST, doelgroep: 'begeleiding' })).body.mensen, 3);
  assert.equal((await z.doe(activiteitBewaren, 'baas', { ...FEEST, doelgroep: 'iedereen' })).body.mensen, 9, 'iedereen behalve zichzelf en de testpersoon');
  const id = (await z.doe(activiteitBewaren, 'baas', { ...FEEST, ploegen: ['T1', 'T2'], uitvoeren: true, bericht: false })).body.id;
  assert.equal(z.mails.length, 0, 'zonder bericht vertrekt er niets');
  // De coach ziet ze bij zijn ploeg, maar wijzigt ze niet, en ziet enkel de namen van zijn ploeg.
  const lijst = (await z.doe(activiteitenTonen, 'coach', null, '?team=T1')).body;
  assert.deepEqual(lijst.activiteiten.map((a) => [a.wijzigen, a.ploegnamen]), [[false, ['U14 A', 'U12 A']]]);
  assert.equal((await z.doe(activiteitBewaren, 'coach', { ...FEEST, id })).status, 403);
  assert.equal((await z.doe(activiteitAfgelasten, 'coach', { id, uitvoeren: true })).status, 403);
  assert.equal((await z.doe(activiteitWie, 'coach', null, `?id=${id}`)).body.open.includes('Zoe Zus'), false);
  assert.equal((await z.doe(activiteitWie, 'baas', null, `?id=${id}`)).body.open.includes('Zoe Zus'), true);
  assert.equal((await z.doe(activiteitenTonen, 'coach')).status, 403);
  assert.equal((await z.doe(activiteitenTonen, 'coach', null, '?team=T2')).status, 403);
  // Een clubbrede activiteit hoort niet bij het programma van een ploeg, en de coach leest er niets van.
  const club = (await z.doe(activiteitBewaren, 'baas', { ...FEEST, doelgroep: 'iedereen', uitvoeren: true, bericht: false })).body.id;
  assert.equal((await z.doe(activiteitWie, 'coach', null, `?id=${club}`)).status, 403);
});

test('een ploegverantwoordelijke ziet de activiteiten van zijn ploeg en wie komt, maar maakt of wijzigt er geen', async () => {
  const z = zetKlaar();
  const id = (await z.doe(activiteitBewaren, 'coach', { ...FEEST, uitvoeren: true })).body.id;
  const lijst = await z.doe(activiteitenTonen, 'pv', null, '?team=T1');
  assert.deepEqual([lijst.status, lijst.body.maken, lijst.body.activiteiten.map((a) => a.wijzigen)], [200, false, [false]]);
  assert.equal((await z.doe(activiteitenTonen, 'coach', null, '?team=T1')).body.maken, true);
  assert.equal((await z.doe(activiteitWie, 'pv', null, `?id=${id}`)).body.open.length, 5);
  for (const [fn, body, vraag] of [[activiteitBewaren, FEEST], [activiteitBewaren, { ...FEEST, id }], [activiteitAfgelasten, { id }], [activiteitenTonen, null, '?team=T2'], [activiteitenTonen, null]]) {
    assert.equal((await z.doe(fn, 'pv', body, vraag)).status, 403);
  }
});

test('wat niet klopt, komt er niet in', async () => {
  const z = zetKlaar();
  for (const over of [{ naam: ' ' }, { datum: '2026-02-30' }, { datum: dag(-1) }, { tot: dag(9) }, { begin: '' }, { einde: '17:00' }, { ploegen: [] }, { ploegen: ['X'] }, { doelgroep: 'spelers' }]) {
    assert.equal((await z.doe(activiteitBewaren, 'baas', { ...FEEST, ...over })).status, 400, JSON.stringify(over));
  }
});

test('antwoorden gaat zoals bij een training, ook samen, en vervalt op een andere dag', async () => {
  const z = zetKlaar();
  const id = (await z.doe(activiteitBewaren, 'coach', { ...FEEST, uitvoeren: true })).body.id;
  const geef = (wie, voor, status = 'aanwezig') => z.doe(opgaveZetten, wie, { soort: 'activiteit', activiteit_id: id, persoon_id: voor, status });
  assert.equal((await geef('mia', 'kim')).status, 200);
  assert.equal((await geef('mia', 'bo')).status, 403);
  assert.equal((await geef('zoe', 'zoe')).status, 404, 'hoort er niet bij');
  assert.equal((await geef('gus', 'gus', 'misschien')).status, 400);
  const samen = await z.doe(opgavenZetten, 'mia', { status: 'afwezig', reden: 'ziek', items: [{ soort: 'activiteit', activiteit_id: id, persoon_id: 'kim' }] });
  assert.deepEqual([samen.body.gezet, samen.body.overgeslagen[0].reden], [0, 'intussen al beantwoord']);
  const gus = await z.doe(opgavenZetten, 'gus', { status: 'afwezig', reden: 'ziek', items: [{ soort: 'activiteit', activiteit_id: id }] });
  assert.equal(gus.body.gezet, 1);
  const wie = (await z.doe(activiteitWie, 'coach', null, `?id=${id}`)).body;
  assert.deepEqual([wie.komt, wie.niet, wie.open.length], [['Kim Kind'], ['Gus Groot'], 3]);
  // Enkel het uur: de antwoorden blijven.
  assert.equal((await z.doe(activiteitBewaren, 'coach', { ...FEEST, id, begin: '19:00', uitvoeren: true })).body.vervallen, 0);
  assert.equal((await z.doe(activiteitBewaren, 'coach', { ...FEEST, id, datum: dag(11), uitvoeren: true })).body.vervallen, 2);
  assert.equal(z.alles('SELECT * FROM activiteit_antwoorden').length, 0);
  assert.equal((await z.doe(activiteitAfgelasten, 'coach', { id })).body.droogloop, true);
  assert.equal((await z.doe(activiteitAfgelasten, 'coach', { id, uitvoeren: true })).status, 200);
  assert.equal((await geef('mia', 'kim')).status, 403);
  assert.match(z.mails.at(-1).subject, /Gaat niet door: Ploegfeest/);
});

test('in de agendalink is een stage van drie dagen één afspraak', async () => {
  const z = zetKlaar();
  await z.doe(activiteitBewaren, 'coach', { ...FEEST, naam: 'Stage', tot: dag(12), einde: '12:00', uitvoeren: true, bericht: false });
  const a = afspraken(await z.agenda('coach')).filter((x) => x.uid.startsWith('activiteit-'));
  assert.deepEqual(a.map((x) => [x.titel, x.datum, x.tot]), [['Stage', dag(10), dag(12)]]);
});

test('het formulier: een coach kiest geen doelgroep, en tekst van buiten is veilig', () => {
  assert.doesNotMatch(formulier({}, {}), /Voor wie|Welke ploegen/);
  assert.match(formulier({ doelgroep: 'iedereen' }, { clubbreed: true, ploegen: [{ guid: 'T1', naam: 'U14' }] }), /data-ploegkeuze hidden/);
  assert.match(formulier({ naam: '"><script>' }, {}), /&quot;&gt;&lt;script&gt;/);
  assert.match(voorbeeld({ mensen: 1, vervallen: 2, bericht: null }), /2 antwoorden vervallen.*1 persoon.*Er vertrekt geen bericht/s);
  assert.equal(wieHtml({ komt: ['<i>'], niet: [], open: [] }), '<p><b>Komt (1):</b> &lt;i&gt;</p>');
});

// --- Week en maand --------------------------------------------------------------

const ITEM = { sleutel: 'a', soort: 'training', datum: '2027-01-06', uur: '18:00', ploeg: 'U14' };
const STAGE = { sleutel: 'b', soort: 'activiteit', datum: '2027-01-30', tot: '2027-02-02', uur: '09:00', ploeg: 'Stage' };
const teken = (it) => `[${it.sleutel}]`;

test('de week begint op maandag, over een jaargrens heen', () => {
  assert.equal(maandagVan('2027-01-03'), '2026-12-28'); // een zondag
  assert.equal(maandagVan('2026-12-28'), '2026-12-28');
  assert.equal(maandPlus('2026-12', 1), '2027-01');
  assert.equal(maandPlus('2027-01', -1), '2026-12');
  assert.deepEqual([...perDag([STAGE]).keys()], ['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']);
});

test('week: zeven dagen, de kaart achter de regel, en niet terug voor deze week', () => {
  const html = weekHtml([ITEM], { maandag: '2027-01-04', vandaag: '2027-01-05', teken, open: new Set(['a']) });
  assert.equal(html.match(/<h4>/g).length, 7);
  assert.match(html, /<details class="weekitem" data-weekitem="a" open>.*Training U14.*\[a\]/s);
  assert.match(html, /data-blader="-1"[^>]*disabled/);
  assert.doesNotMatch(weekHtml([ITEM], { maandag: '2027-01-11', vandaag: '2027-01-05', teken }), /data-blader="-1"[^>]*disabled/);
});

test('maand: een stip per soort, een tik op de dag toont de kaarten', () => {
  const html = maandHtml([ITEM, { ...ITEM, sleutel: 'c' }, STAGE], { maand: '2027-01', vandaag: '2027-01-05', teken });
  assert.equal(html.match(/data-dag=/g).length, 3);
  assert.equal(html.match(/data-dag="2027-01-06".*?<\/button>/s)[0].match(/class="stip"/g).length, 1, 'twee trainingen, één stip');
  assert.doesNotMatch(html, /\[a\]/);
  assert.match(maandHtml([ITEM], { maand: '2027-01', vandaag: '2027-01-05', dag: '2027-01-06', teken }), /\[a\]/);
  assert.match(maandHtml([STAGE], { maand: '2027-02', vandaag: '2027-01-05', teken }), /data-dag="2027-02-02"/);
  assert.match(maandHtml([], { maand: '2027-02', vandaag: '2027-01-05', teken }), /niets gepland/);
});

test('de weergave blijft bij de persoon, en de rest van de voorkeuren blijft staan', async () => {
  const z = zetKlaar();
  z.s.exec(`UPDATE personen SET donkere_modus = 'donker' WHERE id = 'mia'`);
  assert.equal((await z.doe(voorkeurenBewaren, 'mia', { agenda_weergave: 'week' })).status, 200);
  assert.deepEqual(z.alles(`SELECT agenda_weergave, donkere_modus FROM personen WHERE id = 'mia'`), [{ agenda_weergave: 'week', donkere_modus: 'donker' }]);
  assert.equal((await z.doe(voorkeurenBewaren, 'mia', { agenda_weergave: 'jaar' })).status, 400);
  await z.doe(voorkeurenBewaren, 'mia', { donkere_modus: 'licht' });
  assert.equal(z.alles(`SELECT agenda_weergave AS w FROM personen WHERE id = 'mia'`)[0].w, 'week');
});
