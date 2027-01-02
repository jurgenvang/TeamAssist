// Vervoer (S3), andere activiteiten (S4) en Mijn agenda als week of maand (S21, 0.88.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { kuisRedenenOp, verwijderInactievePersonenOp } from '../src/lib/opkuis.js';
import { perActiviteit } from '../public/js/schermen/gezin.js';
import { bijAndereDag } from '../src/lib/wedstrijdbericht.js';
import { agendaVan } from '../src/routes/agenda.js';
import { afspraken } from '../src/routes/agendalink.js';
import { opgaveZetten, opgavenZetten } from '../src/routes/aanwezigheid-opgave.js';
import { voorkeurenBewaren } from '../src/routes/voorkeuren.js';
import { vervoerAuto, vervoerPlaats, vervoerTonen, vervoerGezin, vervoerGewoonte, standaardBewaren, standaardTonen, vervoerKort, vervoerVoor } from '../src/routes/vervoer.js';
import { activiteitAfgelasten, activiteitBewaren, activiteitenTonen, activiteitWie } from '../src/routes/activiteiten.js';
import { standHtml, standVan, vervoerHtml, vervoerKnop } from '../public/js/schermen/vervoer.js';
import { standaardHtml } from '../public/js/schermen/heenenterug.js';
import { weekdagVan } from '../src/lib/gezinsvervoer.js';
import { formulier, voorbeeld, wieHtml } from '../public/js/schermen/activiteiten.js';
import { acties, inschrijfRegel, item, openstaand } from '../public/js/schermen/agenda.js';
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
  const doe = async (fn, wie, body = null, vraag = '', als = null) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => { mails.push(...[JSON.parse(o.body)].flat()); return Response.json({ id: 'm', data: [] }); };
    try {
      const r = await fn({
        db, als, env: { RESEND_API_KEY: 'x' }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, 'S'), seizoen: { code: 'S' },
        request: new Request(`https://x/${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      });
      return r instanceof Response ? { status: r.status, body: await r.json() } : r;
    } finally { globalThis.fetch = echt; }
  };
  const agenda = async (wie, als = null) => agendaVan({ db, als, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, 'S'), seizoen: { code: 'S' } });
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
  assert.deepEqual(vervoerVoor((await vervoerKort(z.db, [1], ['gus'])).get(1), 'gus', 'gus'), { autos: 1, vrij: 0, ik: false, met: 'Mia Mama', gezin: [] });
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

test('Mijn agenda toont de auto van de ploeg enkel bij een uitwedstrijd', async () => {
  const z = zetKlaar();
  const van = async () => (await z.agenda('mia')).agenda.filter((x) => x.soort === 'wedstrijd').map((x) => x.vervoer);
  assert.deepEqual(await van(), [{ autos: 0, vrij: 0, ik: false, met: null, gezin: [{ kind: 'Kim', heen: null, terug: null }] }, { thuis: true, gezin: [{ kind: 'Kim', heen: null, terug: null }] }]);
  await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 3 });
  assert.deepEqual((await van())[0], { autos: 1, vrij: 2, ik: true, met: 'Mia Mama', gezin: [] });
  assert.deepEqual((await z.agenda('coach')).begeleiding[0].agenda.find((x) => x.id === 1).vervoer, { autos: 1, vrij: 2, ik: false, met: null });
  assert.equal(vervoerKnop({ id: 2, vervoer: null }), '');
  assert.match(vervoerKnop({ id: 1, vervoer: { autos: 1, vrij: 1, ik: false, met: null } }), /1 auto<\/span> · <span class="stand">1 plaats vrij/);
  assert.match(standHtml({ autos: 2, vrij: 0, ik: false, met: '<i>Pol' }), /Mee met<\/span> <b translate="no">&lt;i&gt;Pol/);
  assert.match(standHtml({ autos: 2, vrij: 0, ik: false, met: null }), /2 auto's.*alles bezet/);
});

test('na een wijziging klopt de knop op de kaart, en enkel je eigen kind heeft een id', async () => {
  const z = zetKlaar();
  const auto = (await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 3 })).body;
  // Precies wat de agenda bij een volgende keer openen zegt.
  assert.deepEqual(standVan(auto), (await z.agenda('mia')).agenda.find((x) => x.id === 1 && x.soort === 'wedstrijd').vervoer);
  assert.match(standHtml(standVan(auto)), /Jij rijdt<\/b> · <span class="stand">2 plaatsen vrij/);
  assert.match(standHtml({ autos: 0, vrij: 0 }), /nog niemand/);
  await z.doe(vervoerPlaats, 'pol', { wedstrijd_id: 1, persoon_id: 'bo', auto_id: auto.autos[0].id });
  const mee = async (wie) => (await z.doe(vervoerTonen, wie, null, '?wedstrijd=1')).body.autos[0].mee[0].id;
  assert.deepEqual([await mee('pol'), await mee('mia')], ['bo', null]);
});

test('het vak: wie iets kan doen, ziet de knop, en namen zijn veilig', () => {
  const basis = { wijzigen: true, zonder: null, eigen: [{ id: 'kim', naam: 'Kim', ik: false, auto_id: null, komt: true }] };
  const a = { id: 4, wie: '<b>Pol', ik: false, plaatsen: 3, vrij: 2, vertrek: null, nota: null, mee: [] };
  const html = vervoerHtml({ ...basis, autos: [a] });
  assert.match(html, /&lt;b&gt;Pol/);
  assert.match(html, /data-plaats="kim" data-auto="4">Plaats voor Kim/);
  assert.doesNotMatch(vervoerHtml({ ...basis, autos: [{ ...a, vrij: 0 }] }), /Plaats voor/);
  assert.doesNotMatch(vervoerHtml({ ...basis, wijzigen: false, autos: [a] }), /<button/);
  // Wie meerijdt: een kruisje bij de naam, geen knop eronder, en niet bij het kind van een ander (S92).
  const mee = vervoerHtml({ ...basis, eigen: [{ ...basis.eigen[0], auto_id: 4 }], autos: [{ ...a, mee: [{ naam: 'Kim Groot', id: 'kim' }, { naam: 'Gus Klein', id: null }] }] });
  assert.match(mee, /Kim Groot<button type="button" class="kruisje" data-plaats="kim" data-auto="" aria-label="Kim rijdt niet mee"/);
  assert.match(mee, /, Gus Klein<\/p>/);
  assert.match(mee, /<div class="knoppen"><\/div>/);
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

// --- Inschrijven met een wachtlijst (C44, 0.93.0) ---------------------------------

/** Een stage met `plaatsen`, en iedereen schreef zich in de gegeven volgorde in. */
async function zetStage(z, over = {}, wie = [['mia', 'kim'], ['pol', 'bo'], ['gus', 'gus']]) {
  const id = (await z.doe(activiteitBewaren, 'coach', { ...FEEST, naam: 'Stage', plaatsen: 2, prijs: '€ 45', uitvoeren: true, bericht: false, ...over })).body.id;
  const geef = (door, voor, status = 'aanwezig') => z.doe(opgaveZetten, door, { soort: 'activiteit', activiteit_id: id, persoon_id: voor, status });
  const uit = [];
  for (const [door, voor] of wie) uit.push((await geef(door, voor)).body.plaats);
  return { id, geef, uit, van: async (w) => (await z.agenda(w)).agenda.find((x) => x.soort === 'activiteit') };
}

test('na de laatste plaats begint de wachtlijst, en wie wegvalt maakt plaats voor de volgende', async () => {
  const z = zetKlaar();
  const st = await zetStage(z);
  assert.deepEqual(st.uit, ['ja', 'ja', 1]);
  assert.deepEqual((await st.van('gus')).inschrijving, { plaatsen: 2, vrij: 0, tot: null, open: true, wacht: 1 });
  assert.equal((await st.van('mia')).inschrijving.wacht, null);
  // Nog eens op dezelfde knop: je verliest je plaats niet.
  assert.equal((await st.geef('mia', 'kim')).body.plaats, 'ja');
  assert.equal(z.mails.length, 0);
  let wie = (await z.doe(activiteitWie, 'coach', null, `?id=${st.id}`)).body;
  assert.deepEqual([wie.inschrijven, wie.komt, wie.wacht], [true, ['Kim Kind', 'Bo Kind'], ['Gus Groot']]);
  await st.geef('mia', 'kim', 'afwezig');
  assert.deepEqual(z.mails.map((m) => m.to).flat(), ['gus@x.be'], 'enkel wie opschuift');
  assert.match(z.mails[0].subject, /Je hebt een plaats: Stage/);
  assert.equal((await st.van('gus')).inschrijving.wacht, null);
  // Wie terugkomt, sluit achteraan aan.
  assert.equal((await st.geef('mia', 'kim')).body.plaats, 1);
  // Van de wachtlijst gaan maakt geen plaats vrij.
  await st.geef('mia', 'kim', 'afwezig');
  assert.equal(z.mails.length, 1);
  wie = (await z.doe(activiteitWie, 'coach', null, `?id=${st.id}`)).body;
  assert.deepEqual([wie.komt, wie.wacht, wie.niet], [['Bo Kind', 'Gus Groot'], [], ['Kim Kind']]);
});

test('meer of minder plaatsen: eerst gezegd, en wie van plaats verandert krijgt bericht', async () => {
  const z = zetKlaar();
  const st = await zetStage(z);
  const zet = (over) => z.doe(activiteitBewaren, 'coach', { ...FEEST, naam: 'Stage', id: st.id, bericht: false, ...over });
  assert.deepEqual([(await zet({ plaatsen: 3 })).body.krijgenPlaats, (await zet({ plaatsen: 1 })).body.naarWachtlijst, z.mails.length], [1, 1, 0]);
  await zet({ plaatsen: 1, uitvoeren: true });
  assert.deepEqual([z.mails.map((m) => m.to).flat().sort(), /wachtlijst/.test(z.mails[0].subject)], [['bo@x.be', 'pol@x.be'], true]);
  z.mails.length = 0;
  await zet({ plaatsen: null, uitvoeren: true });
  assert.deepEqual(new Set(z.mails.map((m) => m.to).flat()), new Set(['bo@x.be', 'pol@x.be', 'gus@x.be']), 'zonder maximum heeft iedereen een plaats');
  assert.match(voorbeeld({ mensen: 1, naarWachtlijst: 2, krijgenPlaats: 1, bericht: null }), /1 persoon schuift.*2 personen verliezen/s);
});

test('na de laatste dag schrijft niemand meer in, maar uitschrijven kan nog', async () => {
  const z = zetKlaar();
  const st = await zetStage(z, { inschrijven_tot: dag(3) }, [['mia', 'kim']]);
  assert.equal((await st.van('gus')).inschrijving.open, true);
  z.s.exec(`UPDATE activiteiten SET inschrijven_tot = '${dag(0)}'`);
  assert.equal((await st.geef('pol', 'bo')).status, 200, 'de laatste dag telt mee');
  z.s.exec(`UPDATE activiteiten SET inschrijven_tot = '${dag(-1)}'`);
  assert.equal((await st.geef('gus', 'gus')).status, 403);
  assert.equal((await st.geef('mia', 'kim')).status, 200, 'wie er al op staat, blijft erop');
  assert.equal((await st.geef('mia', 'kim', 'afwezig')).status, 200);
  assert.equal((await st.geef('mia', 'kim')).status, 403);
  // Een wijziging achteraf kan nog, met dezelfde datum.
  const zet = (over) => z.doe(activiteitBewaren, 'coach', { ...FEEST, id: st.id, bericht: false, ...over });
  assert.equal((await zet({ plaatsen: 5, inschrijven_tot: dag(-1) })).status, 200);
  assert.equal((await zet({ inschrijven_tot: dag(-2) })).status, 400);
});

test('inschrijven gebeurt nooit in bulk, telt niet als openstaande vraag, en een testpersoon neemt geen plaats in', async () => {
  const z = zetKlaar();
  const st = await zetStage(z, { plaatsen: 1 }, []);
  const samen = await z.doe(opgavenZetten, 'gus', { status: 'aanwezig', items: [{ soort: 'activiteit', activiteit_id: st.id }] });
  assert.deepEqual([samen.body.gezet, samen.body.overgeslagen[0].reden], [0, 'inschrijven doe je apart']);
  assert.deepEqual(openstaand((await z.agenda('gus')).agenda.filter((x) => x.soort === 'activiteit'), null), []);
  await st.geef('proef', 'proef');
  assert.equal((await st.geef('gus', 'gus')).body.plaats, 'ja');
  assert.equal((await z.doe(activiteitenTonen, 'coach', null, '?team=T1')).body.activiteiten[0].ja, 1);
});

test('plaatsen, laatste dag en prijs worden nagekeken, en staan in het bericht', async () => {
  const z = zetKlaar();
  for (const over of [{ plaatsen: 0.5 }, { plaatsen: -1 }, { plaatsen: 1001 }, { plaatsen: 'veel' }, { inschrijven_tot: 'x' }, { inschrijven_tot: dag(11) }, { inschrijven_tot: dag(-1) }]) {
    assert.equal((await z.doe(activiteitBewaren, 'coach', { ...FEEST, ...over })).status, 400, JSON.stringify(over));
  }
  const p = (await z.doe(activiteitBewaren, 'coach', { ...FEEST, plaatsen: '20', inschrijven_tot: dag(4), prijs: '€ 45', antwoord: false, uitvoeren: true })).body;
  assert.match(p.bericht.inhoud, /Plaatsen: 20\nInschrijven: tot en met .*\nPrijs: € 45 \(betalen gebeurt niet in de app\).*Inschrijven doe je in de app/s);
  assert.equal(z.alles('SELECT antwoord FROM activiteiten')[0].antwoord, 1, 'zonder antwoord is er geen inschrijving');
});

test('de kaart: inschrijven, wachtlijst of te laat', () => {
  const it = { soort: 'activiteit', sleutel: 'a-1', ploeg: 'Stage', voor: { ik: true }, antwoord_kan: true, opgave_status: null, prijs: '<b>45', inschrijving: { plaatsen: 20, vrij: 3, tot: dag(4), open: true, wacht: null } };
  assert.match(acties(it), /data-schrijf-in="a-1"[^>]*>Inschrijven/);
  assert.match(inschrijfRegel(it), /Nog 3 van 20 plaatsen vrij.*Inschrijven kan tot en met.*&lt;b&gt;45/s);
  const met = (i, over = {}) => ({ ...it, ...over, inschrijving: { ...it.inschrijving, ...i } });
  assert.match(acties(met({ vrij: 0 })), />Wachtlijst</);
  assert.equal(acties(met({ open: false })), '');
  assert.match(inschrijfRegel(met({ open: false, vrij: 0 })), /Volzet.*Inschrijven kan niet meer/s);
  assert.match(acties(met({ wacht: 2, open: false }, { opgave_status: 'aanwezig' })), /Wachtlijst, nummer 2.*Uitschrijven/s);
  assert.match(wieHtml({ komt: ['A'], wacht: ['<i>'], niet: [], open: [], inschrijven: true }), /Ingeschreven \(1\).*Wachtlijst \(1\).*&lt;i&gt;/s);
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

// --- Vervoer binnen het gezin (S100, 0.103.0), heen en terug (S114, 0.105.0) ------

/** Jan is de andere ouder van Kim, en Kim heeft een eigen adres. Training 1 en 2: een week uit elkaar. Training 4: een andere dag. */
function metGezin() {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES ('jan', 'Jan', 'Papa', 'jan@x.be', '1980-01-01');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('jan', 'kim');
    UPDATE personen SET vervoer_training = 1;
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (1, 'T1', 'S', '${dag(2)}', '18:00', '19:30'), (2, 'T1', 'S', '${dag(9)}', '18:00', '19:30'),
      (3, 'T1', 'S', '${dag(-1)}', '18:00', '19:30'), (4, 'T1', 'S', '${dag(3)}', '18:00', '19:30'), (5, 'T1', 'S', '${dag(0)}', '00:00', '01:00')`);
  const kaart = async (wie, id = 1, soort = 'wedstrijd') => (await z.agenda(wie)).agenda.find((x) => x.soort === soort && x.id === id).vervoer;
  const toon = async (wie, id = 1, soort = 'wedstrijd') => (await z.doe(vervoerTonen, wie, null, `?${soort}=${id}`)).body;
  const rit = (wie, kind, richting, hoe, { ouder = null, id = 1, soort = 'wedstrijd' } = {}) => z.doe(vervoerGezin, wie, { soort, id, kind_id: kind, richting, hoe, ouder_id: ouder });
  const breng = (wie, kind, ouder, id = 1) => rit(wie, kind, 'heen', ouder && 'ouder', { ouder, id });
  const ritten = () => z.alles('SELECT soort, activiteit_id AS id, kind_id AS kind, richting, hoe, ouder_id AS ouder FROM gezinsritten ORDER BY 1, 2, 3, 4').map((r) => Object.values(r).filter(Boolean).join(' '));
  return { ...z, kaart, toon, rit, breng, ritten };
}
const auto = (wie, ik = false) => ({ hoe: 'ouder', wie, ik });
const met = (hoe) => ({ hoe, wie: null, ik: false });

test('wie een kind brengt en haalt, ziet enkel het gezin; de begeleiding ziet enkel dat het geregeld is', async () => {
  const z = metGezin();
  assert.deepEqual((await z.toon('coach')).zonder, ['Bo Kind', 'Gus Groot', 'Kim Kind']);
  const r = await z.breng('mia', 'kim', 'mia');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.gezin, [{ id: 'kim', naam: 'Kim', ik: false, ouders: [{ id: 'mia', naam: 'Mia', ik: true }, { id: 'jan', naam: 'Jan', ik: false }], heen: { ...auto('Mia', true), ouder_id: 'mia' }, terug: null }]);
  await z.rit('kim', 'kim', 'terug', 'zelf');
  assert.deepEqual([await z.kaart('mia'), await z.kaart('jan'), await z.kaart('kim')].map((v) => v.gezin), [
    [{ kind: 'Kim', heen: auto('Mia', true), terug: met('zelf') }], [{ kind: 'Kim', heen: auto('Mia'), terug: met('zelf') }], [{ kind: null, heen: auto('Mia'), terug: met('zelf') }]]);
  // Niemand anders krijgt te zien wie of hoe, ook niet in een ander veld.
  const coach = await z.toon('coach');
  assert.deepEqual(coach.zonder, ['Bo Kind', 'Gus Groot']);
  for (const wat of [coach, await z.toon('pol'), await z.toon('gus'), await z.toon('pv'), await z.agenda('coach'), await z.agenda('pol'), await z.agenda('gus')]) assert.doesNotMatch(JSON.stringify(wat), /Mia|mia|"zelf"/);
  // En het is geen auto van de ploeg.
  assert.deepEqual(coach.autos, []);
  assert.equal(z.mails.length, 0);
  // Gaat het zelf, dan zoekt een kind geen vervoer meer. Enkel terug geregeld: dan nog wel.
  await z.rit('pol', 'bo', 'terug', 'zelf');
  assert.ok((await z.toon('coach')).zonder.includes('Bo Kind'));
  await z.rit('pol', 'bo', 'heen', 'zelf');
  assert.ok(!(await z.toon('coach')).zonder.includes('Bo Kind'));
});

test('bij een training: enkel het gezin, en de coach en de agendalink zien niets', async () => {
  const z = metGezin();
  assert.deepEqual(await z.kaart('mia', 1, 'training'), { thuis: true, gezin: [{ kind: 'Kim', heen: null, terug: null }] });
  const r = (await z.rit('mia', 'kim', 'heen', 'zelf', { soort: 'training' })).body;
  assert.deepEqual([r.ploeg, r.zonder, r.reed, r.autos, r.training.id], [false, null, null, [], 1]);
  await z.rit('kim', 'kim', 'terug', 'ouder', { soort: 'training', ouder: 'jan' });
  assert.deepEqual((await z.kaart('kim', 1, 'training')).gezin, [{ kind: null, heen: met('zelf'), terug: auto('Jan') }]);
  assert.deepEqual(standVan(await z.toon('mia', 1, 'training')), await z.kaart('mia', 1, 'training'));
  assert.equal(await z.kaart('gus', 1, 'training'), null, 'geen ouder in de app');
  for (const wie of ['coach', 'pv', 'pol', 'gus']) {
    const wat = [await z.toon(wie, 1, 'training'), await z.agenda(wie)];
    assert.doesNotMatch(JSON.stringify(wat), /"zelf"|Jan|"jan"/, wie);
  }
  const link = JSON.stringify(afspraken(await z.agenda('mia')));
  assert.ok(link.includes('raining'));
  assert.doesNotMatch(link, /zelf|Jan/);
  assert.equal((await z.doe(vervoerTonen, 'zoe', null, '?training=1')).status, 403, 'een andere ploeg');
  assert.equal((await z.doe(vervoerTonen, 'mia', null, '?training=99')).status, 404);
  // Een beheerder die aangemeld is als Mia, of meekijkt, ziet niets van het gezin: geen knop, en niets in het vak.
  await z.breng('mia', 'kim', 'jan');
  const mia = await z.agenda('mia', { persoon_id: 'baas' });
  assert.doesNotMatch(JSON.stringify(mia), /"zelf"|"Jan"|"kind":"Kim"/);
  for (const q of ['?training=1', '?wedstrijd=1']) assert.deepEqual((await z.doe(vervoerTonen, 'mia', null, q, { persoon_id: 'baas' })).body.gezin, []);
  // Wie afzegt, hoeft geen vervoer.
  z.s.exec(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status) VALUES ('training', 1, 'T1', 'S', 'kim', 'OUVO', 'afwezig')`);
  assert.equal(await z.kaart('mia', 1, 'training'), null);
  assert.deepEqual((await z.toon('mia', 1, 'training')).gezin, []);
});

test('enkel het gezin kiest, en enkel een ouder van dat kind', async () => {
  const z = metGezin();
  assert.equal((await z.breng('pol', 'kim', 'pol')).status, 403);
  assert.equal((await z.breng('coach', 'kim', 'mia')).status, 403);
  assert.equal((await z.breng('an', 'kim', 'mia')).status, 403);
  assert.equal((await z.breng('mia', 'kim', 'pol')).status, 400);
  assert.equal((await z.breng('mia', 'mia', 'mia')).status, 400, 'speelt niet');
  assert.equal((await z.breng('mia', 'kim', 'mia', 3)).status, 409, 'voorbij');
  for (const soort of ['training', 'wedstrijd']) {
    for (const wie of ['pol', 'coach']) assert.equal((await z.rit(wie, 'kim', 'heen', 'zelf', { soort })).status, 403);
    for (const [richting, hoe, ouder] of [['weg', 'zelf'], ['heen', 'vliegtuig'], ['heen', 'open'], ['heen', 'ouder'], ['terug', 'ouder', 'pol']]) assert.equal((await z.rit('mia', 'kim', richting, hoe, { soort, ouder })).status, 400, `${richting} ${hoe}`);
    assert.equal((await z.rit('mia', 'kim', 'heen', 'zelf', { soort, id: 3 })).status, 409, 'voorbij');
  }
  assert.equal((await z.rit('mia', 'kim', 'heen', 'zelf', { soort: 'activiteit' })).status, 400);
  for (const wie of ['pol', 'coach']) assert.equal((await z.doe(vervoerGewoonte, wie, { training_id: 1, kind_id: 'kim', aan: true })).status, 403);
  assert.deepEqual(z.ritten(), []);
  // De andere ouder, het kind zelf, en weer weg.
  assert.equal((await z.breng('mia', 'kim', 'jan')).status, 200);
  assert.equal((await z.breng('kim', 'kim', 'mia')).status, 200);
  assert.deepEqual(z.ritten(), ['wedstrijd 1 kim heen ouder mia']);
  assert.equal((await z.breng('jan', 'kim', null)).body.gezin[0].heen, null);
  assert.deepEqual(z.ritten(), []);
  // Is het al begonnen, dan spreekt een gezin nog af wie komt halen. Gaat het niet door, dan niet.
  const bezig = await z.rit('mia', 'kim', 'terug', 'ouder', { soort: 'training', id: 5, ouder: 'mia' });
  assert.deepEqual([bezig.status, bezig.body.wijzigen, bezig.body.gezin_wijzigen], [200, false, true]);
  z.s.exec(`UPDATE trainingen SET status = 'afgelast' WHERE id = 1`);
  assert.equal((await z.rit('mia', 'kim', 'heen', 'zelf', { soort: 'training' })).status, 409);
  assert.equal(await z.kaart('mia', 1, 'training'), null);
});

test('elke week zo: geldt voor elke training op die dag, tot het die dag anders is', async () => {
  const z = metGezin();
  const gewoonte = (aan, id = 1, wie = 'mia') => z.doe(vervoerGewoonte, wie, { training_id: id, kind_id: 'kim', aan });
  const stand = async (id) => { const [g] = (await z.kaart('mia', id, 'training')).gezin; return [g.heen?.hoe ?? null, g.terug?.hoe ?? null]; };
  assert.equal((await gewoonte(true)).status, 400, 'eerst iets kiezen');
  await z.rit('mia', 'kim', 'heen', 'zelf', { soort: 'training' });
  await z.rit('mia', 'kim', 'terug', 'ouder', { soort: 'training', ouder: 'jan' });
  assert.equal((await z.toon('mia', 1, 'training')).gezin[0].gewoonte, null);
  const r = await gewoonte(true);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.gezin[0].gewoonte, { heen: { ...met('zelf'), ouder_id: null }, terug: { ...auto('Jan'), ouder_id: 'jan' } });
  assert.deepEqual(z.ritten(), [], 'wat altijd geldt, staat niet ook nog eens bij de dag');
  assert.deepEqual([await stand(1), await stand(2), await stand(4)], [['zelf', 'ouder'], ['zelf', 'ouder'], [null, null]]);
  assert.equal('gewoonte' in (await z.toon('mia')).gezin[0], false, 'bij een wedstrijd bestaat dat niet');

  // Eén dag anders, één dag open, en weer zoals altijd.
  await z.rit('kim', 'kim', 'heen', 'ander', { soort: 'training', id: 2 });
  await z.rit('kim', 'kim', 'terug', null, { soort: 'training', id: 2 });
  assert.deepEqual([await stand(1), await stand(2)], [['zelf', 'ouder'], ['ander', null]]);
  await z.rit('kim', 'kim', 'heen', 'zelf', { soort: 'training', id: 2 });
  await z.rit('kim', 'kim', 'terug', 'ouder', { soort: 'training', id: 2, ouder: 'jan' });
  assert.deepEqual([await stand(2), z.ritten()], [['zelf', 'ouder'], []]);

  // Verhuist de training naar een andere dag, dan volgt de gewoonte niet.
  z.s.exec(`UPDATE trainingen SET datum = '${dag(10)}' WHERE id = 2`);
  assert.deepEqual(await stand(2), [null, null]);
  z.s.exec(`UPDATE trainingen SET datum = '${dag(9)}' WHERE id = 2`);

  // Is Jan geen ouder meer, dan blijft hij nergens staan.
  z.s.exec(`DELETE FROM ouder_kind WHERE ouder_id = 'jan'`);
  assert.deepEqual(await stand(2), ['zelf', null]);
  // Ermee stoppen: bij deze training blijft het, bij de andere niet.
  assert.equal((await gewoonte(false)).body.gezin[0].gewoonte, null);
  assert.deepEqual([await stand(1), await stand(2)], [['zelf', null], [null, null]]);
});

// --- De standaard per kind, en zelf (S119, 0.106.0) ------

test('de standaard geldt bij elke training; een vaste weekdag en één dag gaan voor', async () => {
  const z = metGezin();
  const stand = async (id) => { const [g] = (await z.kaart('mia', id, 'training')).gezin; return [g.heen?.hoe ?? null, g.terug?.hoe ?? null]; };
  const zet = (wie, richting, hoe, ouder = null, kind = 'kim') => z.doe(standaardBewaren, wie, { kind_id: kind, richting, hoe, ouder_id: ouder });
  const kim = { id: 'kim', naam: 'Kim', ik: false, ouders: [{ id: 'mia', naam: 'Mia', ik: true }, { id: 'jan', naam: 'Jan', ik: false }] };
  assert.deepEqual((await z.doe(standaardTonen, 'mia')).body.gezin, [{ ...kim, heen: null, terug: null, momenten: [] }]);
  await zet('mia', 'heen', 'zelf');
  const r = await zet('kim', 'terug', 'ouder', 'jan');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual((await z.doe(standaardTonen, 'mia')).body.gezin, [{ ...kim, heen: { ...met('zelf'), ouder_id: null }, terug: { ...auto('Jan'), ouder_id: 'jan' }, momenten: [] }]);
  assert.deepEqual([await stand(1), await stand(2), await stand(4)], [['zelf', 'ouder'], ['zelf', 'ouder'], ['zelf', 'ouder']]);
  assert.deepEqual((await z.kaart('mia')).gezin, [{ kind: 'Kim', heen: null, terug: null }], 'een wedstrijd volgt ze niet');
  assert.ok((await z.toon('coach')).zonder.includes('Kim Kind'));
  assert.deepEqual((await z.toon('mia', 1, 'training')).gezin[0].standaard, { heen: { ...met('zelf'), ouder_id: null }, terug: { ...auto('Jan'), ouder_id: 'jan' } });

  // Een vaste weekdag gaat voor, en één dag gaat daar weer voor.
  await z.rit('mia', 'kim', 'heen', 'ander', { soort: 'training' });
  await z.doe(vervoerGewoonte, 'mia', { training_id: 1, kind_id: 'kim', aan: true });
  assert.deepEqual([await stand(1), await stand(2), await stand(4)], [['ander', 'ouder'], ['ander', 'ouder'], ['zelf', 'ouder']]);
  await z.rit('mia', 'kim', 'heen', null, { soort: 'training', id: 2 });
  assert.deepEqual([await stand(1), await stand(2)], [['ander', 'ouder'], [null, 'ouder']]);
  await z.rit('mia', 'kim', 'heen', 'ander', { soort: 'training', id: 2 });
  // Stopt de vaste weekdag, dan valt de andere terug op de standaard, en blijft deze zoals ze was.
  await z.doe(vervoerGewoonte, 'mia', { training_id: 1, kind_id: 'kim', aan: false });
  assert.deepEqual([await stand(1), await stand(2)], [['ander', 'ouder'], ['zelf', 'ouder']]);
  assert.deepEqual(z.ritten(), ['training 1 kim heen ander'], 'enkel wat anders is dan de standaard');
  // Eén keer iets anders, en terug zoals altijd: dan hoeft er niets te staan.
  await z.rit('mia', 'kim', 'heen', 'zelf', { soort: 'training' });
  assert.deepEqual(z.ritten(), []);
  // Weg, en Jan is geen ouder meer.
  await zet('mia', 'heen', null);
  assert.deepEqual(await stand(4), [null, 'ouder']);
  z.s.exec(`DELETE FROM ouder_kind WHERE ouder_id = 'jan'`);
  assert.deepEqual([await stand(4), (await z.doe(standaardTonen, 'kim')).body.gezin[0].terug], [[null, null], null]);
});

test('altijd zo: wat bij één training staat, wordt de standaard, ook wat er niet gekozen is', async () => {
  const z = metGezin();
  const stand = async (id) => { const [g] = (await z.kaart('mia', id, 'training')).gezin; return [g.heen?.hoe ?? null, g.terug?.hoe ?? null]; };
  const altijd = () => z.doe(vervoerGewoonte, 'mia', { training_id: 1, kind_id: 'kim', aan: true, altijd: true });
  assert.equal((await altijd()).status, 400, 'eerst iets kiezen');
  await z.rit('mia', 'kim', 'heen', 'zelf', { soort: 'training' });
  await z.rit('mia', 'kim', 'terug', 'ouder', { soort: 'training', ouder: 'mia' });
  assert.equal((await altijd()).status, 200);
  assert.deepEqual([await stand(1), await stand(4), z.ritten(), z.alles('SELECT * FROM gezinsmomenten')], [['zelf', 'ouder'], ['zelf', 'ouder'], [], []]);
  // Enkel heen elke week op deze dag: terug bleef bewust leeg, en dat blijft bij deze training zo.
  await z.rit('mia', 'kim', 'terug', null, { soort: 'training' });
  await z.doe(vervoerGewoonte, 'mia', { training_id: 1, kind_id: 'kim', aan: true });
  assert.deepEqual([await stand(1), await stand(2)], [['zelf', null], ['zelf', 'ouder']]);
  await altijd();
  assert.deepEqual([await stand(1), await stand(4)], [['zelf', null], ['zelf', null]]);
});

test('de standaard is van het gezin: een ander kiest noch ziet ze', async () => {
  const z = metGezin();
  const zet = (wie, body) => z.doe(standaardBewaren, wie, { kind_id: 'kim', richting: 'heen', hoe: 'zelf', ...body });
  for (const wie of ['pol', 'coach', 'pv', 'an']) assert.equal((await zet(wie)).status, 403, wie);
  for (const fout of [{ richting: 'weg' }, { hoe: 'vliegtuig' }, { hoe: 'open' }, { hoe: 'ouder' }, { hoe: 'ouder', ouder_id: 'pol' }]) assert.equal((await zet('mia', fout)).status, 400, JSON.stringify(fout));
  assert.deepEqual(z.alles('SELECT * FROM gezinsstandaard'), []);
  await zet('mia', { hoe: 'ouder', ouder_id: 'jan' });
  for (const wie of ['coach', 'pv', 'pol', 'gus']) assert.doesNotMatch(JSON.stringify([await z.toon(wie, 1, 'training'), await z.agenda(wie), (await z.doe(standaardTonen, wie)).body]), /Jan|"jan"/, wie);
  assert.doesNotMatch(JSON.stringify(afspraken(await z.agenda('mia'))), /Jan/);
  // Wie aangemeld is als Mia, ziet het gezin niet. Gus heeft geen ouder in de app: niets te kiezen.
  assert.deepEqual((await z.doe(standaardTonen, 'mia', null, '', { persoon_id: 'baas' })).body.gezin, []);
  assert.deepEqual((await z.doe(standaardTonen, 'gus')).body.gezin, []);
});

test('fiets en bus van 0.105.0 zijn nu zelf, en een oud scherm mag ze nog sturen', async () => {
  const z = metGezin();
  z.s.exec(`INSERT INTO gezinsritten (soort, activiteit_id, kind_id, richting, hoe) VALUES ('training', 1, 'kim', 'heen', 'fiets'), ('training', 1, 'kim', 'terug', 'bus')`);
  assert.deepEqual((await z.kaart('mia', 1, 'training')).gezin, [{ kind: 'Kim', heen: met('zelf'), terug: met('zelf') }]);
  assert.equal((await z.rit('mia', 'kim', 'heen', 'bus')).body.gezin[0].heen.hoe, 'zelf');
  assert.ok(z.ritten().includes('wedstrijd 1 kim heen voet'), 'de vorige versie kent zelf niet');
});

test('bij een training staat welke standaard er geldt, en in Mijn voorkeuren kies je ze', () => {
  const ouders = [{ id: 'mia', naam: 'Mia', ik: true }];
  const zelf = { ...met('zelf'), ouder_id: null };
  const mia = { ...auto('Mia', true), ouder_id: 'mia' };
  const kim = { id: 'kim', naam: 'Kim', ik: false, ouders, heen: zelf, terug: null, gewoonte: null, standaard: null };
  const vak = (g) => vervoerHtml({ wijzigen: true, gezin_wijzigen: true, ploeg: false, zonder: null, autos: [], eigen: [], gezin: [{ ...kim, ...g }] });
  assert.match(vak({}), /data-gewoonte="altijd".*data-gewoonte="aan"/s);
  const zo = vak({ standaard: { heen: zelf, terug: null } });
  assert.match(zo, /Zo gaat het bij elke training/);
  assert.doesNotMatch(zo, /data-gewoonte/);
  assert.match(vak({ standaard: { heen: zelf, terug: mia } }), /Anders dan gewoonlijk:<\/span>.*terug.*Jij.*data-gewoonte="altijd"/s);
  // De weekdag geldt enkel voor heen; terug volgt de standaard. Samen is dat wat er gewoonlijk is.
  assert.match(vak({ terug: mia, gewoonte: { heen: zelf, terug: null }, standaard: { heen: mia, terug: mia } }), /data-gewoonte="uit"/);
  const html = standaardHtml([kim]);
  assert.match(html, /data-rit="heen" data-kind="kim" data-hoe="" data-ouder="" aria-pressed="true"><svg.*?<\/svg><span>Zelf</);
  assert.match(html, /data-terug-ook/);
  assert.doesNotMatch(html, /data-gewoonte|<b translate/);
  assert.match(standaardHtml([kim, { ...kim, id: 'bo', naam: '<Bo' }]), /<b translate="no">&lt;Bo</);
});

// --- Per trainingsmoment (S126, 0.110.0) ------

/** Kim traint met T1 op de weekdag van training 1 en 2 (18:00) en op die van training 4. Zoe zit in T2. */
function metMomenten() {
  const z = metGezin();
  const [d1, d4] = [dag(2), dag(3)].map(weekdagVan);
  const reeks = (team, weekdag, begin, van, tot, actief = 1) => z.s.prepare(`INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, locatie_tekst, van, tot, actief) VALUES (?, 'S', ?, ?, '23:00', 'Zaal', ?, ?, ?)`).run(team, weekdag, begin, van, tot, actief);
  reeks('T1', d1, '18:00', dag(-30), dag(60));
  reeks('T1', d1, '20:00', dag(61), dag(90));
  reeks('T1', d4, '17:30', dag(10), dag(60));
  reeks('T1', d4, '19:30', dag(40), dag(60));
  reeks('T1', weekdagVan(dag(4)), '16:00', dag(-60), dag(-1));
  reeks('T1', weekdagVan(dag(5)), '16:00', dag(-60), dag(60), 0);
  reeks('T2', d1, '16:00', dag(-30), dag(60));
  z.s.exec(`UPDATE trainingen SET locatie_tekst = 'Zaal'; INSERT INTO zalen (id, naam) VALUES ('z2', 'Hal 2')`);
  const stand = async (id) => { const [g] = (await z.kaart('mia', id, 'training')).gezin; return [g.heen?.hoe ?? null, g.terug?.hoe ?? null]; };
  const zet = (wie, body) => z.doe(standaardBewaren, wie, { kind_id: 'kim', richting: 'heen', hoe: 'zelf', ...(body.team_guid ? { zaal: 'Zaal' } : {}), ...body });
  const momenten = async (wie = 'mia') => (await z.doe(standaardTonen, wie)).body.gezin[0].momenten;
  return { ...z, d1, d4, stand, zet, momenten };
}

test('elk vast trainingsmoment staat er één keer, met het uur van nu, en volgt altijd', async () => {
  const z = metMomenten();
  const uit = await z.momenten();
  const leeg = { team_guid: 'T1', ploeg: 'U14 A', heen: null, terug: null, bussen: [], zaal: 'Zaal', plaats: 'Zaal', vanaf: null };
  // Een reeks die voorbij is of uit staat, en die van een andere ploeg, niet.
  assert.deepEqual(uit, [{ ...leeg, weekdag: z.d1, uren: ['18:00'] }, { ...leeg, weekdag: z.d4, uren: ['17:30'], vanaf: dag(10) }].sort((a, b) => a.weekdag - b.weekdag));
  assert.deepEqual((await z.momenten('kim')).length, 2, 'het kind zelf ook');
});

test('een moment wint van altijd, en één dag wint van het moment; zoals altijd haalt het weg', async () => {
  const z = metMomenten();
  await z.zet('mia', { hoe: 'zelf' });
  await z.zet('mia', { hoe: 'zelf', richting: 'terug' });
  const r = await z.zet('mia', { team_guid: 'T1', weekdag: z.d1, richting: 'terug', hoe: 'ouder', ouder_id: 'jan' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const van = (lijst, d) => lijst.find((m) => m.weekdag === d);
  assert.deepEqual([van(r.body.gezin[0].momenten, z.d1).heen, van(r.body.gezin[0].momenten, z.d1).terug, van(r.body.gezin[0].momenten, z.d4).terug], [null, { ...auto('Jan'), ouder_id: 'jan' }, null]);
  assert.deepEqual([await z.stand(1), await z.stand(2), await z.stand(4)], [['zelf', 'ouder'], ['zelf', 'ouder'], ['zelf', 'zelf']]);
  await z.rit('mia', 'kim', 'terug', 'ander', { soort: 'training', id: 2 });
  assert.deepEqual([await z.stand(1), await z.stand(2)], [['zelf', 'ouder'], ['zelf', 'ander']]);
  // Nog eens kiezen verandert het, en leeg is weer zoals altijd. Altijd zelf blijft staan.
  await z.zet('mia', { team_guid: 'T1', weekdag: z.d1, richting: 'terug', hoe: 'ander' });
  assert.deepEqual(await z.stand(1), ['zelf', 'ander']);
  await z.zet('mia', { team_guid: 'T1', weekdag: z.d1, richting: 'terug', hoe: null });
  assert.deepEqual([await z.stand(1), await z.stand(4), z.alles('SELECT * FROM gezinsmomenten').length], [['zelf', 'zelf'], ['zelf', 'zelf'], 0]);
  // Wat bij een training elke week zo gezet wordt, staat hier ook.
  await z.rit('mia', 'kim', 'heen', 'ander', { soort: 'training', id: 4 });
  await z.doe(vervoerGewoonte, 'mia', { training_id: 4, kind_id: 'kim', aan: true });
  assert.equal(van(await z.momenten(), z.d4).heen.hoe, 'ander');
});

test('een moment is van het gezin, en enkel een dag waarop het kind traint', async () => {
  const z = metMomenten();
  const op = { team_guid: 'T1', weekdag: z.d1 };
  for (const wie of ['pol', 'coach', 'pv', 'an']) assert.equal((await z.zet(wie, op)).status, 403, wie);
  const vrij = [1, 2, 3, 4, 5, 6, 7].find((d) => d !== z.d1 && d !== z.d4);
  for (const mis of [{ weekdag: vrij }, { team_guid: 'T2' }, { team_guid: 'weg' }, { weekdag: 9 }, { weekdag: null }, { zaal: 'z2' }, { zaal: undefined }, { team_guid: undefined }, { weekdag: undefined }, { hoe: 'ouder', ouder_id: 'pol' }]) assert.equal((await z.zet('mia', { ...op, ...mis })).status, 400, JSON.stringify(mis));
  assert.deepEqual([z.alles('SELECT * FROM gezinsmomenten'), z.alles('SELECT * FROM gezinsstandaard')], [[], []]);
  await z.zet('mia', { ...op, hoe: 'ouder', ouder_id: 'jan' });
  for (const wie of ['coach', 'pol', 'gus']) assert.doesNotMatch(JSON.stringify((await z.doe(standaardTonen, wie)).body), /Jan|"jan"/, wie);
  // Jan is geen ouder meer: dan geldt altijd weer.
  z.s.exec(`DELETE FROM ouder_kind WHERE ouder_id = 'jan'`);
  assert.equal((await z.momenten()).find((m) => m.weekdag === z.d1).heen, null);
});

test('een gewoonte op een dag zonder vaste training staat er zonder uur, en de bus staat bij het moment', async () => {
  const z = metMomenten();
  const los = weekdagVan(dag(6));
  const bus = z.s.prepare(`INSERT INTO gezinsmomentbussen (kind_id, team_guid, seizoen, weekdag, zaal, richting, halte, halte_naam, lijn, lijn_richting, lijn_publiek, uur) VALUES ('kim', 'T1', 'S', ?, 'Zaal', ?, '300001', 'Kerkplein', 3, 'HEEN', '3', '17:10')`);
  bus.run(z.d1, 'heen');
  z.s.exec(`INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, locatie_tekst) VALUES (12, 'T1', 'S', '${dag(6)}', '18:00', '19:30', 'Zaal');
    INSERT INTO gezinsmomenten (kind_id, team_guid, seizoen, weekdag, zaal, richting, hoe) VALUES ('kim', 'T1', 'S', ${los}, 'Zaal', 'heen', 'voet'), ('kim', 'T1', 'S', ${los}, 'Oude zaal', 'heen', 'voet'), ('kim', 'T2', 'S', ${z.d1}, 'Zaal', 'heen', 'voet')`);
  const op = async (d) => (await z.momenten()).find((m) => m.weekdag === d);
  assert.equal((await z.momenten()).length, 3, 'een ploeg waar Kim niet in zit, telt niet, en een zaal waar ze niet meer traint ook niet');
  assert.deepEqual([(await op(los)).uren, (await op(los)).heen.hoe], [[], 'zelf']);
  assert.deepEqual((await op(z.d1)).bussen, [], 'nog niet zelf: dan ook geen bus');
  await z.zet('mia', { hoe: 'zelf' });
  assert.deepEqual((await op(z.d1)).bussen.map((b) => [b.richting, b.lijn, b.uur, b.halte]), [['heen', '3', '17:10', 'Kerkplein']]);
  await z.zet('mia', { team_guid: 'T1', weekdag: z.d1, hoe: 'ander' });
  assert.deepEqual((await op(z.d1)).bussen, []);
  // Weg met de gewoonte op die losse dag: dan is er niets meer te tonen.
  assert.equal((await z.zet('mia', { team_guid: 'T1', weekdag: los, hoe: null })).status, 200);
  assert.equal(await op(los), undefined);
});

test('een andere zaal is een ander moment: daar geldt altijd tot het gezin opnieuw kiest (S127)', async () => {
  const z = metMomenten();
  const bussen = () => z.kaart('mia', 2, 'training').then((v) => v.gezin[0].heen?.bus?.lijn ?? null);
  await z.zet('mia', { hoe: 'zelf' });
  await z.zet('mia', { team_guid: 'T1', weekdag: z.d1, richting: 'terug', hoe: 'ouder', ouder_id: 'jan' });
  z.s.exec(`INSERT INTO gezinsmomentbussen (kind_id, team_guid, seizoen, weekdag, zaal, richting, halte, halte_naam, lijn, lijn_richting, lijn_publiek, uur) VALUES ('kim', 'T1', 'S', ${z.d1}, 'Zaal', 'heen', '300001', 'Kerkplein', 3, 'HEEN', '3', '17:10')`);
  assert.deepEqual([await z.stand(1), await z.stand(2), await bussen()], [['zelf', 'ouder'], ['zelf', 'ouder'], '3']);
  // Training 2 gaat naar een andere zaal: enkel daar begint het opnieuw, ook voor de bus.
  z.s.exec(`UPDATE trainingen SET zaal_id = 'z2', locatie_tekst = NULL WHERE id = 2`);
  assert.deepEqual([await z.stand(1), await z.stand(2), await bussen()], [['zelf', 'ouder'], ['zelf', null], null]);
  // Loopt daar straks een reeks, dan staat ze er al, met het begin. Elk van de twee heeft zijn eigen keuze.
  z.s.prepare(`INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot) VALUES ('T1', 'S', ?, '18:00', '23:00', 'z2', ?, ?)`).run(z.d1, dag(9), dag(60));
  const daar = async () => (await z.momenten()).filter((m) => m.weekdag === z.d1).map((m) => [m.plaats, m.vanaf, m.terug?.hoe ?? null, m.bussen.length]);
  assert.deepEqual(await daar(), [['Zaal', null, 'ouder', 1], ['Hal 2', dag(9), null, 0]]);
  assert.equal((await z.zet('mia', { team_guid: 'T1', weekdag: z.d1, zaal: 'z2', richting: 'terug', hoe: 'ander' })).status, 200);
  assert.deepEqual([await z.stand(1), await z.stand(2)], [['zelf', 'ouder'], ['zelf', 'ander']]);
  // Bij een training zelf is het ook enkel voor die zaal.
  await z.doe(vervoerGewoonte, 'mia', { training_id: 2, kind_id: 'kim', aan: false });
  assert.deepEqual((await daar()).map((m) => m[2]), ['ouder', null]);
});

test('de SQL van 0.111.0 neemt elke keuze over met de zaal van de volgende training', () => {
  const sql = readFileSync(new URL('../migratie-0.111.0.sql', import.meta.url), 'utf8');
  const z = metMomenten();
  const leeg = [1, 2, 3, 4, 5, 6, 7].find((d) => ![dag(-1), dag(0), dag(2), dag(3)].map(weekdagVan).includes(d));
  z.s.exec(`DROP TABLE gezinsmomenten; DROP TABLE gezinsmomentbussen;
    UPDATE trainingen SET zaal_id = 'z2', locatie_tekst = NULL, handmatig_gewijzigd = 1 WHERE id = 1;
    INSERT INTO gezinsgewoonten (kind_id, team_guid, seizoen, weekdag, richting, hoe, ouder_id) VALUES ('kim', 'T1', 'S', ${z.d1}, 'heen', 'fiets', NULL), ('kim', 'T1', 'S', ${z.d1}, 'terug', 'ouder', 'jan'), ('kim', 'T1', 'S', ${leeg}, 'heen', 'voet', NULL);
    INSERT INTO gezinsbussen VALUES ('kim', 'T1', 'S', ${z.d4}, 'heen', '300001', 'Kerkplein', 3, 'HEEN', '3', NULL, '17:10')`);
  z.s.exec(sql);
  const nu = () => z.alles('SELECT weekdag AS d, zaal, richting, hoe, ouder_id AS o FROM gezinsmomenten ORDER BY richting').map((r) => ({ ...r }));
  assert.deepEqual(nu(), [{ d: z.d1, zaal: 'Zaal', richting: 'heen', hoe: 'voet', o: null }, { d: z.d1, zaal: 'Zaal', richting: 'terug', hoe: 'ouder', o: 'jan' }], 'de gewone zaal, niet die van één verplaatste training; en geen dag zonder training');
  assert.deepEqual(z.alles('SELECT weekdag AS d, zaal, lijn_publiek AS l, uur FROM gezinsmomentbussen').map((r) => ({ ...r })), [{ d: z.d4, zaal: 'Zaal', l: '3', uur: '17:10' }]);
  z.s.exec(`DELETE FROM gezinsmomenten WHERE richting = 'terug'`);
  z.s.exec(sql);
  assert.equal(nu().length, 1, 'een tweede keer brengt niets terug');
});

test('het scherm: twee keuzelijsten per moment, met wat er geldt', () => {
  const kim = { id: 'kim', naam: 'Kim', ik: false, ouders: [{ id: 'mia', naam: 'Mia', ik: true }, { id: 'jan', naam: '<Jan', ik: false }], heen: null, terug: null };
  const html = standaardHtml([{ ...kim, momenten: [{ team_guid: 'T"1', ploeg: 'U14 <A', weekdag: 2, zaal: 'z"1', plaats: 'Hal <1', uren: ['18:30'], vanaf: '2027-02-02', heen: null, terug: { hoe: 'ouder', ouder_id: 'jan' }, bussen: [] }] }]);
  const [heen, terug] = html.match(/<select.*?<\/select>/gs);
  assert.match(heen, /data-moment="heen" data-kind="kim" data-team="T&quot;1" data-weekdag="2" data-zaal="z&quot;1"><option value="" selected>Zoals altijd<.*>Zelf<.*<option value="ouder:mia">Ik<.*translate="no">&lt;Jan<.*>Iemand anders</s);
  assert.match(terug, /<option value="">Zoals altijd<.*<option value="ouder:jan" selected/s);
  assert.match(html, /dinsdag<\/b> <b>18:30<.*U14 &lt;A.*translate="no">Hal &lt;1<.*<span>vanaf di 2 februari</s);
  assert.doesNotMatch(standaardHtml([{ ...kim, momenten: [] }]), /Per training|<select/);
});

test('krijgt het kind een plaats bij de ploeg, dan vervalt de keuze in het gezin', async () => {
  const z = metGezin();
  await z.breng('mia', 'kim', 'mia');
  await z.rit('mia', 'kim', 'heen', 'zelf', { soort: 'training' });
  const r = (await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 3 })).body;
  assert.deepEqual(r.gezin, []);
  assert.deepEqual(await z.kaart('jan'), { autos: 1, vrij: 2, ik: false, met: 'Mia Mama', gezin: [] });
  assert.deepEqual(z.ritten(), ['training 1 kim heen voet'], 'een training met hetzelfde nummer blijft');
  assert.equal((await z.breng('jan', 'kim', 'jan')).status, 409);
  assert.equal((await z.rit('jan', 'kim', 'terug', 'zelf')).status, 409);
  // Ook bij een andere auto.
  await z.breng('pol', 'bo', 'pol');
  assert.deepEqual((await z.doe(vervoerPlaats, 'pol', { wedstrijd_id: 1, persoon_id: 'bo', auto_id: r.autos[0].id })).body.gezin, []);
  assert.deepEqual(z.ritten(), ['training 1 kim heen voet'], 'stapt hij weer uit, dan duikt de oude keuze niet op');
  // Haar kind stapt uit: zij staat er niet bij, want zij rijdt al voor de ploeg. De andere ouder wel.
  const zonder = (await z.doe(vervoerPlaats, 'mia', { wedstrijd_id: 1, persoon_id: 'kim', auto_id: null })).body;
  assert.deepEqual(zonder.gezin[0].ouders.map((o) => o.id), ['jan']);
  assert.deepEqual(standVan(zonder), await z.kaart('mia'));
  assert.equal((await z.breng('mia', 'kim', 'mia')).status, 409);
  assert.deepEqual((await z.toon('pol')).gezin, [], 'bij Bo ook niets: die zit in de auto');
  // Rijdt de enige ouder voor de ploeg, dan valt er in het gezin niets te kiezen.
  await z.doe(vervoerAuto, 'pol', { wedstrijd_id: 1, plaatsen: 2 });
  const bo = (await z.doe(vervoerPlaats, 'pol', { wedstrijd_id: 1, persoon_id: 'bo', auto_id: null })).body;
  assert.deepEqual(bo.gezin, []);
  assert.deepEqual((await z.kaart('pol')).gezin, []);
  // Zonder auto begint het gezin opnieuw.
  assert.equal((await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 1, plaatsen: 0 })).body.gezin[0].heen, null);
});

test('thuis is er enkel het deel voor het gezin, en enkel voor wie komt', async () => {
  const z = metGezin();
  assert.deepEqual(await z.kaart('mia', 2), { thuis: true, gezin: [{ kind: 'Kim', heen: null, terug: null }] });
  assert.equal(await z.kaart('gus', 2), null, 'geen ouder in de app');
  const r = (await z.breng('mia', 'kim', 'jan', 2)).body;
  assert.equal(r.ploeg, false);
  assert.deepEqual(standVan(r), await z.kaart('mia', 2));
  assert.equal((await z.doe(vervoerAuto, 'mia', { wedstrijd_id: 2, plaatsen: 3 })).status, 400);
  assert.equal((await z.agenda('coach')).begeleiding[0].agenda.find((x) => x.soort === 'wedstrijd' && x.id === 2).vervoer, null);
  z.s.exec(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status) VALUES ('wedstrijd', 2, 'T1', 'S', 'kim', 'OUVO', 'afwezig')`);
  assert.equal(await z.kaart('mia', 2), null);
  assert.deepEqual((await z.toon('mia', 2)).gezin, []);
});

test('wie geen ouder meer is, blijft nergens staan, en op een andere dag begint ook dit opnieuw', async () => {
  const z = metGezin();
  await z.breng('mia', 'kim', 'jan');
  z.s.exec(`DELETE FROM ouder_kind WHERE ouder_id = 'jan'`);
  assert.deepEqual((await z.kaart('mia')).gezin, [{ kind: 'Kim', heen: null, terug: null }]);
  assert.ok((await z.toon('coach')).zonder.includes('Kim Kind'));
  await z.breng('mia', 'kim', 'mia');
  await z.rit('mia', 'kim', 'heen', 'zelf', { soort: 'training' });
  await z.db.batch(bijAndereDag(z.db, { id: 1, datum: dag(7), begin: '10:00', was: { id: 1, datum: dag(5), begin: '10:00' } }));
  assert.deepEqual(z.ritten(), ['training 1 kim heen voet']);
});

test('het vak zegt bij elk deel wie het ziet, en de knop toont symbolen', () => {
  const ouders = [{ id: 'mia', naam: 'Mia', ik: true }, { id: 'jan', naam: '<b>Jan', ik: false }];
  const kim = { id: 'kim', naam: 'Kim', ik: false, ouders, heen: { ...auto('<b>Jan'), ouder_id: 'jan' }, terug: null };
  const uit = { wijzigen: true, gezin_wijzigen: true, ploeg: true, zonder: null, autos: [], eigen: [], gezin: [kim] };
  const html = vervoerHtml(uit);
  assert.match(html, /Voor je gezin<\/b> <span class="klein">enkel jullie zien dit.*Voor de ploeg<\/b> <span class="klein">iedereen van de ploeg ziet dit/s);
  assert.match(html, /data-rit="heen" data-kind="kim" data-hoe="ouder" data-ouder="mia" aria-pressed="false"><svg.*?<\/svg><span>Ik</);
  assert.match(html, /data-rit="heen" data-kind="kim" data-hoe="" data-ouder="jan" aria-pressed="true"><svg.*?<\/svg><span translate="no">&lt;b&gt;Jan</, 'nog eens tikken haalt het weg');
  assert.match(html, /data-terug-ook data-rit="terug" data-kind="kim" data-hoe="ouder" data-ouder="jan"/);
  assert.doesNotMatch(vervoerHtml({ ...uit, gezin: [{ ...kim, terug: { ...met('zelf'), ouder_id: null } }] }), /data-terug-ook/);
  assert.doesNotMatch(vervoerHtml({ ...uit, ploeg: false }), /Voor de ploeg/);
  assert.doesNotMatch(vervoerHtml({ ...uit, gezin: [] }), /Voor je gezin/);
  assert.doesNotMatch(vervoerHtml({ ...uit, wijzigen: false, gezin_wijzigen: false }), /<button/);

  // Elke week: enkel bij een training, en enkel als er iets gekozen is.
  const week = (g) => /data-gewoonte="(\w+)"/.exec(vervoerHtml({ ...uit, ploeg: false, gezin: [{ ...kim, ...g }] }))?.[1];
  assert.equal(week({}), undefined);
  assert.equal(week({ gewoonte: null }), 'altijd');
  assert.equal(week({ gewoonte: null, heen: null }), undefined);
  assert.equal(week({ gewoonte: { heen: kim.heen, terug: null } }), 'uit');
  assert.equal(week({ gewoonte: { heen: { ...met('zelf'), ouder_id: null }, terug: null } }), 'altijd');

  const g = (heen, terug = null, kind = 'Kim') => ({ kind, heen, terug });
  const tekst = (v) => standHtml(v).replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, '');
  assert.equal(tekst({ autos: 0, vrij: 0, gezin: [g(auto('Mia', true), met('zelf'))] }), 'VervoerKimheen Jijterug Zelf');
  assert.equal(tekst({ autos: 2, vrij: 3, gezin: [g(auto('Jan'), null, null)] }), 'Vervoerheen Jan');
  assert.equal(tekst({ autos: 2, vrij: 3, gezin: [g(null)] }), "Vervoer2 auto's · 3 plaatsen vrij");
  assert.match(standHtml({ autos: 2, vrij: 3, gezin: [g(null, met('zelf'))] }), /class="regels">.*Zelf.*auto's/s, 'heen zoekt hij nog');
  assert.match(standHtml({ autos: 1, vrij: 1, ik: true, gezin: [g(auto('Jan'))] }), /class="regels">.*Jan.*Jij rijdt/s);
  assert.equal(standHtml({ thuis: true, gezin: [g(met('zelf'), met('ander'))] }).match(/<svg/g).length, 3, 'het gezin, zelf en iemand anders');
  // De tip over plaatsen is er voor een ouder die kan brengen, niet voor het kind of wie al rijdt.
  const tip = (o) => /Is er plaats voor andere spelers/.test(vervoerHtml({ ...uit, gezin: [{ ...kim, heen: null, ouders: o }] }));
  assert.deepEqual([tip([ouders[0]]), tip([ouders[1]])], [true, false]);
  assert.equal(tekst({ thuis: true, gezin: [g(null), g(auto('Jan'), null, 'Tom')] }), 'VervoerTomheen JanHoe gaat Kim?');
  // De begeleiding ziet op haar kaart niets van een gezin, ook niet het eigen.
  assert.doesNotMatch(vervoerKnop({ id: 1, vervoer: { autos: 0, vrij: 0, ik: false, met: null } }), /data-met-gezin/);
});

test('twee kinderen in dezelfde ploeg: één knop, met elk kind erop', async () => {
  const z = metGezin();
  z.s.exec(`INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'bo')`);
  for (const soort of ['wedstrijd', 'training']) {
    await z.rit('mia', 'kim', 'heen', 'ouder', { soort, ouder: 'jan' });
    await z.rit('mia', 'bo', 'heen', 'zelf', { soort });
    const [samen] = perActiviteit((await z.agenda('mia')).agenda.filter((x) => x.soort === soort && x.id === 1));
    const html = item(samen, true);
    assert.equal(html.match(/data-vervoer="1"/g).length, 1);
    assert.match(html, new RegExp(`data-soort="${soort}"`));
    assert.match(html, />Bo<.*Zelf/s);
    assert.match(html, />Kim<.*Jan/s);
  }
});

test('de keuze van het gezin gaat mee weg met het seizoen, en met wie verwijderd wordt', async () => {
  const z = metGezin();
  z.s.exec(`INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis) VALUES (9, 'W9', 'T1', 'S', '2020-10-10', '10:00', 0);
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (9, 'T1', 'S', '2020-10-10', '10:00', '11:00');
    INSERT INTO gezinsritten (soort, activiteit_id, kind_id, richting, hoe, ouder_id) VALUES ('wedstrijd', 9, 'kim', 'heen', 'ouder', 'mia'), ('training', 9, 'kim', 'heen', 'bus', NULL), ('training', 77, 'kim', 'heen', 'bus', NULL),
      ('wedstrijd', 1, 'kim', 'heen', 'ouder', 'mia'), ('wedstrijd', 1, 'bo', 'heen', 'ouder', 'pol'), ('training', 1, 'kim', 'terug', 'ouder', 'mia');
    INSERT INTO gezinsmomenten (kind_id, team_guid, seizoen, weekdag, zaal, richting, hoe, ouder_id) VALUES ('kim', 'T1', '2018-2019', 1, 'z', 'heen', 'voet', NULL), ('kim', 'T1', '2099-2100', 1, 'z', 'heen', 'ouder', 'mia'), ('bo', 'T1', '2099-2100', 1, 'z', 'heen', 'voet', NULL);
    INSERT INTO gezinsstandaard (kind_id, richting, hoe, ouder_id) VALUES ('kim', 'heen', 'ouder', 'mia'), ('bo', 'heen', 'voet', NULL)`);
  const vast = () => z.alles('SELECT kind_id AS k FROM gezinsstandaard ORDER BY 1').map((r) => r.k);
  const gewoonten = () => z.alles('SELECT kind_id || seizoen AS x FROM gezinsmomenten ORDER BY 1').map((r) => r.x);
  await kuisRedenenOp(z.db);
  assert.deepEqual(z.ritten(), ['training 1 kim terug ouder mia', 'wedstrijd 1 bo heen ouder pol', 'wedstrijd 1 kim heen ouder mia'], 'enkel wat van een vorig seizoen is, of waarvan de training weg is');
  assert.deepEqual(gewoonten(), ['bo2099-2100', 'kim2099-2100']);
  assert.deepEqual(vast(), ['bo', 'kim'], 'de standaard blijft over de seizoenen heen');
  z.s.exec(`UPDATE personen SET actief = 0, inactief_sinds = '2020-01-01 00:00:00' WHERE id = 'mia'`);
  await verwijderInactievePersonenOp(z.db);
  assert.equal(z.alles(`SELECT id FROM personen WHERE id = 'mia'`).length, 0);
  assert.deepEqual([z.ritten(), gewoonten(), vast()], [['wedstrijd 1 bo heen ouder pol'], ['bo2099-2100'], ['bo']]);
});

test('de SQL van 0.105.0 neemt over wat een gezin al koos, en een tweede keer verandert niets', () => {
  const sql = readFileSync(new URL('../migratie-0.105.0.sql', import.meta.url), 'utf8').replace(/ALTER TABLE[^;]+;/, '');
  const z = metGezin();
  z.s.exec(`DROP TABLE gezinsritten; DROP TABLE gezinsgewoonten; INSERT INTO vervoer_gezin (wedstrijd_id, kind_id, ouder_id) VALUES (1, 'kim', 'jan'), (1, 'bo', 'pol')`);
  z.s.exec(sql);
  assert.deepEqual(z.ritten(), ['wedstrijd 1 bo heen ouder pol', 'wedstrijd 1 kim heen ouder jan']);
  z.s.exec(`DELETE FROM gezinsritten WHERE kind_id = 'bo'`);
  z.s.exec(`UPDATE gezinsritten SET hoe = 'bus', ouder_id = NULL`);
  z.s.exec(sql);
  assert.deepEqual(z.ritten(), ['wedstrijd 1 kim heen bus']);
});
