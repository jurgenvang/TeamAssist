// Een ploeg in drie delen, en iedereen aanwezig in één tik (0.58.0).
//
// Het zwaartepunt: 'iedereen aanwezig' raakt niets aan wat de coach al aantikte
// en verzint geen aanwezigheid voor wie er niet hoefde te zijn, en het scherm
// zegt hetzelfde als de route over wie nog kan antwoorden.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { ploegInstellingenTonen, ploegInstellingenBewaren } from '../src/routes/admin/ploeginstellingen.js';
import { aanwezigheidTonen, vaststellen, iedereenVaststellen } from '../src/routes/admin/aanwezigheid-beheer.js';
import { trainingenTonen } from '../src/routes/admin/trainingsreeksen.js';
import { agenda } from '../src/routes/agenda.js';
import { herinnerOpgave } from '../src/lib/opgaveherinnering.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { programmaHtml, termijnOpties } from '../public/js/schermen/ploeg.js';
import { spelerRij, antwoordTekst, samenvatting } from '../public/js/schermen/aanwezigheid-beheer.js';
import { acties, toestandVan } from '../public/js/schermen/agenda.js';

const V = brusselDatum();
const S = 'nu';

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort) VALUES ('T1', '${S}', 'Club G14 A', 'U14 A'), ('T2', '${S}', 'Club G12 A', 'U12 A');
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('coach', 'Cas', 'Coach', 'c@x.be'), ('pv', 'Pia', 'Ploeg', 'p@x.be'), ('ander', 'An', 'Ander', 'a@x.be'),
      ('ja', 'Jo', 'Ja', 'jo@x.be'), ('nee', 'Nel', 'Nee', 'nel@x.be'), ('stil', 'Sam', 'Stil', 'sam@x.be'), ('uit', 'Uma', 'Uit', 'uma@x.be'), ('laat', 'Lou', 'Laat', 'lou@x.be');
    INSERT INTO personen (id, voornaam, achternaam, actief) VALUES ('weg', 'Wim', 'Weg', 0);
    INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES ('proef', 'Test', 'Persoon', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', '${S}'), ('pv', 'PLOEGV', 'T1', '${S}'), ('ander', 'COACH', 'T2', '${S}');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ${['ja', 'nee', 'stil', 'uit', 'laat', 'weg', 'proef'].map((p) => `('${p}', 'T1', '${S}')`).join(', ')};
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (1, 'T1', '${S}', '${V}', '23:58', '23:59'), (2, 'T1', '${S}', '${plusDagen(V, 1)}', '18:00', '19:00');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES (3, 'T1', '${S}', '${V}', '10:00', '11:00', 'afgelast');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W1', 'T1', '${S}', '${V}', '10:00', 1, 'X'),
      (4, 'W4', 'T1', '${S}', '${plusDagen(V, 5)}', '10:00', 1, 'Y');
    INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, uitgesloten, vaststelling_status, uitgesloten_reden) VALUES
      ('training', 1, 'T1', '${S}', 'ja', 'SPELER', 'aanwezig', 0, NULL, NULL), ('training', 1, 'T1', '${S}', 'nee', 'SPELER', 'afwezig', 0, NULL, NULL),
      ('training', 1, 'T1', '${S}', 'uit', 'SPELER', 'aanwezig', 1, NULL, 'r'), ('training', 1, 'T1', '${S}', 'laat', 'SPELER', NULL, 0, 'te_laat', NULL),
      ('training', 1, 'T1', '${S}', 'weg', 'SPELER', 'aanwezig', 0, NULL, NULL), ('training', 1, 'T1', '${S}', 'proef', 'SPELER', 'aanwezig', 0, NULL, NULL);
  `);
  const doe = async (route, wie, body, pad = '/x') => {
    const persoon = db._sqlite.prepare(`SELECT * FROM personen WHERE id = ?`).get(wie);
    const r = await route({
      db, env: {}, persoon, rechten: await rechtenVoor(db, wie, S), seizoen: { code: S, naam: S },
      request: new Request(`https://x${pad}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, body: await r.json() };
  };
  const stand = (soort = 'training', id = 1) => Object.fromEntries(
    db._sqlite.prepare(`SELECT persoon_id, vaststelling_status AS v FROM aanwezigheden WHERE soort = ? AND activiteit_id = ? AND vaststelling_status IS NOT NULL ORDER BY persoon_id`)
      .all(soort, id).map((r) => [r.persoon_id, r.v])
  );
  return { db, doe, stand, sql: (q) => db._sqlite.exec(q), een: (q) => ({ ...db._sqlite.prepare(q).get() }) };
}
const logs = (k) => k.db._sqlite.prepare(`SELECT wat, details FROM logboek ORDER BY id`).all().map((r) => `${r.wat} ${r.details}`);

test('iedereen aanwezig: wie afmeldde is afwezig, wat aangetikt was blijft, wie uitgesloten is krijgt niets', async () => {
  const k = zetKlaar();
  const r = await k.doe(iedereenVaststellen, 'coach', { soort: 'training', activiteit_id: 1 });
  assert.deepEqual([r.status, r.body], [200, { aantal: 3 }]);
  assert.deepEqual(k.stand(), { ja: 'aanwezig', laat: 'te_laat', nee: 'afwezig', stil: 'aanwezig' });
  const rij = k.een(`SELECT opgave_status, vaststelling_door, vaststelling_tijdstip, team_guid, seizoen, hoedanigheid FROM aanwezigheden WHERE persoon_id = 'ja'`);
  assert.deepEqual([rij.opgave_status, rij.vaststelling_door, rij.team_guid, rij.seizoen, rij.hoedanigheid], ['aanwezig', 'coach', 'T1', S, 'SPELER']);
  assert.ok(rij.vaststelling_tijdstip);
  assert.ok(logs(k).some((l) => l.includes('training 1: 3 spelers')));
  assert.deepEqual((await k.doe(iedereenVaststellen, 'coach', { soort: 'training', activiteit_id: 1 })).body, { aantal: 0 });
});

test('iedereen aanwezig: niet vooraf, niet voor wat niet doorgaat, en niet voor een vreemde of een ploegverantwoordelijke', async () => {
  const k = zetKlaar();
  const kan = (wie, soort, id) => k.doe(iedereenVaststellen, wie, { soort, activiteit_id: id });
  assert.match((await kan('coach', 'training', 2)).body.fout, /moet nog komen/);
  assert.match((await kan('coach', 'training', 3)).body.fout, /gaat niet door/);
  for (const wie of ['pv', 'ander', 'ja']) assert.equal((await kan(wie, 'training', 1)).status, 403, wie);
  assert.deepEqual([(await kan('coach', 'training', 99)).status, (await kan('coach', 'feest', 1)).status, (await kan('coach', 'training')).status], [404, 400, 400]);
  assert.deepEqual(k.stand(), { laat: 'te_laat' });
});

test('iedereen aanwezig bij een wedstrijd: enkel een gepubliceerde selectie telt', async () => {
  const wie = async (q) => {
    const k = zetKlaar();
    k.sql(`INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (1, 'ja'), (1, 'stil'); ${q}`);
    await k.doe(iedereenVaststellen, 'coach', { soort: 'wedstrijd', activiteit_id: 1 });
    return Object.keys(k.stand('wedstrijd')).join();
  };
  const alle = 'ja,laat,nee,stil,uit';
  assert.equal(await wie(`UPDATE teams SET selectie_aan = 1; UPDATE wedstrijden SET selectie_gepubliceerd = 1`), 'ja,stil');
  assert.equal(await wie(`UPDATE teams SET selectie_aan = 1`), alle, 'een klad telt niet');
  assert.equal(await wie(`UPDATE wedstrijden SET selectie_gepubliceerd = 1`), alle, 'de ploeg werkt niet meer met een selectie');
});

test('een tik kan terug, en laat geen spoor na bij wie nog niets had', async () => {
  const k = zetKlaar();
  const zet = (persoon_id, status) => k.doe(vaststellen, 'coach', { soort: 'training', activiteit_id: 1, persoon_id, status });
  assert.equal((await zet('ja', 'aanwezig')).status, 200);
  assert.equal((await zet('ja', null)).status, 200);
  assert.deepEqual(k.een(`SELECT opgave_status, vaststelling_status, vaststelling_door, vaststelling_tijdstip FROM aanwezigheden WHERE persoon_id = 'ja'`),
    { opgave_status: 'aanwezig', vaststelling_status: null, vaststelling_door: null, vaststelling_tijdstip: null });
  assert.equal((await zet('stil', null)).status, 200);
  assert.deepEqual(k.een(`SELECT count(*) AS n FROM aanwezigheden WHERE persoon_id = 'stil'`), { n: 0 });
  assert.equal((await zet('ja', undefined)).status, 400, 'een vergeten status is geen wissen');
  assert.ok(logs(k).some((l) => l.includes('weggehaald')));
});

test('het scherm weet wat iemand mag, en wanneer iedereen aanwezig kan', async () => {
  const k = zetKlaar();
  const haal = async (wie, id = 1) => (await k.doe(aanwezigheidTonen, wie, null, `/x?soort=training&activiteit=${id}`)).body;
  const c = await haal('coach');
  assert.deepEqual([c.mag, c.iedereen], [{ vaststellen: true, uitsluiten: true, selectie: true }, true]);
  const p = await haal('pv');
  assert.deepEqual([p.mag, p.iedereen], [{ vaststellen: false, uitsluiten: false, selectie: false }, false]);
  assert.deepEqual([(await haal('coach', 2)).iedereen, (await haal('coach', 3)).iedereen], [false, false]);
});

test('het programma krijgt per activiteit de antwoorden, zonder inactieve leden en testpersonen', async () => {
  const k = zetKlaar();
  k.sql(`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status) VALUES ('wedstrijd', 1, 'T1', '${S}', 'ja', 'SPELER', 'aanwezig');
    UPDATE teams SET opgave_toegelaten_wedstrijd = 0`);
  const b = (await k.doe(trainingenTonen, 'coach', null, '/x?team=T1')).body;
  assert.equal(b.spelers, 5);
  assert.deepEqual(b.antwoorden, [{ soort: 'training', id: 1, ja: 1, nee: 2, vast: 1 }, { soort: 'wedstrijd', id: 1, ja: 1, nee: 0, vast: 0 }]);
  assert.deepEqual(b.vraagt, { training: true, wedstrijd: false });
});

test('de instellingen van een ploeg: lezen, bewaren, en enkel wat verandert in het logboek', async () => {
  const k = zetKlaar();
  const lees = (wie = 'pv', t = 'T1') => k.doe(ploegInstellingenTonen, wie, null, `/x?team=${t}`);
  const bewaar = (b, wie = 'pv') => k.doe(ploegInstellingenBewaren, wie, { team: 'T1', ...b });
  assert.deepEqual((await lees()).body, { antwoord_training: 1, antwoord_wedstrijd: 1, selectie: false, herinnering: false, afspraak: 45 });
  const nieuw = { antwoord_training: null, antwoord_wedstrijd: 48, selectie: true, herinnering: true, afspraak: 45 };
  assert.deepEqual((await bewaar(nieuw)).body, nieuw);
  assert.deepEqual((await lees()).body, nieuw);
  assert.deepEqual(k.een(`SELECT opgave_termijn_training_uren AS t, (SELECT selectie_aan FROM teams WHERE guid = 'T2') AS ander FROM teams WHERE guid = 'T1'`), { t: 1, ander: 0 });
  assert.ok(logs(k).at(-1).includes('T1: antwoord training 1 uur → niet vragen, antwoord wedstrijd 1 uur → 48 uur, selectie uit → aan, herinnering uit → aan'));
  const n = logs(k).length;
  await bewaar(nieuw);
  assert.equal(logs(k).length, n, 'niets veranderd, niets te loggen');
  assert.deepEqual((await bewaar({ herinnering: false })).body, { ...nieuw, herinnering: false }, 'wat niet meekomt, blijft');
  assert.deepEqual((await bewaar({ antwoord_training: 0 })).body.antwoord_training, 0, 'nul uur is iets anders dan niet vragen');
  for (const fout of [{ antwoord_training: -1 }, { antwoord_training: 1.5 }, { antwoord_wedstrijd: '24' }, { antwoord_wedstrijd: 337 }, { selectie: 1 }, { herinnering: 'ja' }]) {
    assert.equal((await bewaar(fout)).status, 400, JSON.stringify(fout));
  }
  for (const wie of ['ander', 'ja']) assert.deepEqual([(await bewaar(nieuw, wie)).status, (await lees(wie)).status], [403, 403], wie);
  assert.equal((await k.doe(ploegInstellingenBewaren, 'pv', nieuw)).status, 400);
});

test('Mijn agenda zegt tot wanneer je kan antwoorden, en of je geselecteerd bent', async () => {
  const k = zetKlaar();
  const w4 = async (wie) => (await k.doe(agenda, wie)).body.agenda.find((i) => i.soort === 'wedstrijd' && i.id === 4);
  k.sql(`UPDATE teams SET opgave_termijn_wedstrijd_uren = 48; INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (4, 'ja')`);
  let it = await w4('ja');
  // Het uur kan een uur schuiven als de klok tussen beide verspringt.
  assert.deepEqual([it.antwoord_kan, it.antwoord_tot.replace(/ (09|10|11):00$/, ''), it.geselecteerd], [true, plusDagen(V, 3), null]);
  k.sql(`UPDATE teams SET selectie_aan = 1`);
  assert.deepEqual([(await w4('ja')).geselecteerd, (await w4('stil')).geselecteerd], [null, null], 'een klad verraadt niets');
  k.sql(`UPDATE teams SET selectie_aan = 0`);
  k.sql(`UPDATE wedstrijden SET selectie_gepubliceerd = 1`);
  assert.equal((await w4('ja')).geselecteerd, null, 'deze ploeg werkt niet met een selectie');
  k.sql(`UPDATE teams SET selectie_aan = 1, opgave_termijn_wedstrijd_uren = 144`);
  it = await w4('ja');
  assert.deepEqual([it.antwoord_kan, it.antwoord_tot.slice(0, 10), it.geselecteerd], [false, plusDagen(V, -1), true]);
  assert.equal((await w4('stil')).geselecteerd, false);
  k.sql(`UPDATE teams SET opgave_toegelaten_training = 0`);
  const t = (await k.doe(agenda, 'ja')).body.agenda.find((i) => i.soort === 'training' && i.id === 2);
  assert.deepEqual([t.antwoord_kan, t.antwoord_tot, t.geselecteerd], [false, null, undefined]);
});

test('de herinnering slaat over wie niet op een gepubliceerde selectie staat', async () => {
  const wie = async (q) => {
    const k = zetKlaar();
    // De wedstrijd over vijf dagen om 10 uur sluit 96 uur vooraf: morgen.
    k.sql(`UPDATE teams SET herinnering_opgave = 1, selectie_aan = 1, opgave_toegelaten_training = 0, opgave_termijn_wedstrijd_uren = 96;
      INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (4, 'ja'); ${q}`);
    return (await herinnerOpgave({ db: k.db, env: {}, seizoen: { code: S } })).personen;
  };
  assert.equal(await wie(''), 5);
  assert.equal(await wie(`UPDATE wedstrijden SET selectie_gepubliceerd = 1`), 1);
  assert.equal(await wie(`UPDATE wedstrijden SET selectie_gepubliceerd = 1; UPDATE teams SET selectie_aan = 0`), 5);
});

// --- schermen ------------------------------------------------------------------

const act = (id, datum, over = {}) => ({ id, datum, begin: '18:00', status: 'gepland', naam_kort: 'U14 A', ...over });

test('het programma: trainingen en wedstrijden door elkaar, voorbij onderaan met het laatste eerst', () => {
  const data = {
    trainingen: [act(1, '2026-03-01'), act(2, '2026-03-04'), act(3, '2026-03-12'), act(5, '2026-03-13', { status: 'afgelast' })],
    wedstrijden: [act(1, '2026-03-10', { thuis: 1, tegenstander: 'X', begin: '10:00' })],
    mag: { wijzigen: true }, vraagt: { training: true, wedstrijd: false }, spelers: 9, antwoorden: [{ soort: 'training', id: 3, ja: 4, nee: 2 }, { soort: 'wedstrijd', id: 1, ja: 7, nee: 0 }],
  };
  const maak = (over = {}, datum = '2026-03-10', nu = new Date('2026-03-10T12:00:00')) => programmaHtml({ ...data, ...over }, { vandaag: datum, nu });
  const h = maak();
  assert.deepEqual([...h.matchAll(/data-aanwezigheid="(\w+)" data-id="(\d+)"/g)].map((m) => `${m[1][0]}${m[2]}`), ['w1', 't3', 't5', 't2', 't1']);
  assert.match(h, /<details class="voorbij"><summary>Voorbij <span class="aantal">2</);
  assert.match(h, /Komt <b>4<[\s\S]*Niet <b>2<[\s\S]*Geen antwoord <b>3</);
  assert.equal(h.match(/class="antwoorden"/g).length, 1, 'niet bij wat voorbij is, afgelast is, of waar niets gevraagd wordt');
  assert.deepEqual([...h.matchAll(/data-training-wijzigen="(\d+)"/g)].map((m) => m[1]), ['3', '5'], 'wat begonnen is, verplaats je niet meer');
  assert.match(maak({ vraagt: { wedstrijd: true } }), /Komt <b>7<[\s\S]*Geen antwoord <b>2</, 'training 1 en wedstrijd 1 zijn niet dezelfde');
  assert.ok(!maak({ mag: {} }).includes('data-training-wijzigen'));
  assert.ok(!maak({ spelers: 0 }).includes('class="antwoorden"'));
  assert.ok(!maak({}, '2026-02-01').includes('voorbij"'));
});

test('één speler aan de zaal: ontsmet, met zijn antwoord, en enkel de knoppen die hij mag', () => {
  const s = { id: 'p', voornaam: '<b>', achternaam: 'X', opgave_status: 'afwezig', opgave_reden: 'ziek', opgave_toelichting: '<i>', vaststelling_status: 'te_laat' };
  const h = spelerRij(s, { vaststellen: true, uitsluiten: true });
  assert.doesNotMatch(h, /<b>|<i>/);
  assert.match(h, /data-stand="te_laat"[^>]* aria-pressed="true"/);
  assert.equal(h.match(/aria-pressed="false"/g).length, 2);
  assert.match(h, /data-uitsluiten="uit"/);
  assert.match(spelerRij({ ...s, uitgesloten: 1 }, { uitsluiten: true }), /data-uitsluiten="terug"/);
  assert.doesNotMatch(spelerRij(s, {}), /<button/);
  assert.match(spelerRij(s, {}), /Vastgesteld: te laat/);
  assert.deepEqual([antwoordTekst(s), antwoordTekst({ ...s, opgave_toelichting: null }), antwoordTekst({ opgave_status: 'aanwezig' }), antwoordTekst({}), antwoordTekst({ uitgesloten: 1, uitgesloten_reden: 'r', opgave_status: 'aanwezig' })],
    ['komt niet: <i>', 'komt niet: ziek', 'komt', 'geen antwoord', 'uitgesloten: r']);
  const l = [{ opgave_status: 'aanwezig', vaststelling_status: 'te_laat' }, { opgave_status: 'aanwezig', uitgesloten: 1 }, { vaststelling_status: 'afwezig' }];
  assert.equal(samenvatting(l), 'Antwoorden: 1 komt, 1 komt niet, 1 zonder antwoord. Aangetikt: 1 aanwezig, 1 afwezig, 1 nog niet.');
  assert.equal(samenvatting([{}]), 'Antwoorden: 0 komt, 0 komt niet, 1 zonder antwoord.');
});

test('Mijn agenda: geen knoppen die niet meer werken, en geen geel waar niets te doen is', () => {
  const it = { soort: 'wedstrijd', sleutel: 's', id: 1, datum: '2026-03-10', status: 'gepland', voor: { ik: true, naam: 'Jo Ja' }, opgave_status: null, antwoord_kan: true, antwoord_tot: '2026-03-08 10:00', geselecteerd: null };
  assert.match(acties(it), /data-opgave[\s\S]*Antwoorden kan tot [^.]*8 maart om 10:00/);
  assert.doesNotMatch(acties({ ...it, antwoord_tot: '2026-03-10 09:00' }), /Antwoorden kan tot/);
  assert.equal(toestandVan(it), 'open');
  const dicht = { ...it, antwoord_kan: false };
  assert.match(acties(dicht), /kan niet meer\. Laat het de coach weten/);
  assert.match(acties({ ...dicht, opgave_status: 'aanwezig' }), />Komt<[\s\S]*Is er iets veranderd\?/);
  assert.doesNotMatch(acties(dicht), /<button/);
  assert.equal(acties({ ...dicht, antwoord_tot: null }), '', 'een ploeg die niets vraagt');
  assert.equal(toestandVan(dicht), null);
  assert.match(acties({ ...it, geselecteerd: true }), /Geselecteerd[\s\S]*data-opgave/);
  assert.match(acties({ ...it, geselecteerd: false }), /Je staat deze keer niet op de selectie/);
  assert.match(acties({ ...it, geselecteerd: false, voor: { ik: false, naam: '<i> Ja', kort: '<i>' } }), />&lt;i&gt; staat deze keer/);
  assert.doesNotMatch(acties({ ...it, geselecteerd: false }), /<button/);
  assert.equal(toestandVan({ ...it, geselecteerd: false, opgave_status: 'aanwezig' }), null);
});

test('een termijn die er niet tussen staat, verdwijnt niet bij het bewaren', () => {
  const gekozen = (h) => [...h.matchAll(/value="(\d*)" selected/g)].map((m) => m[1]);
  assert.deepEqual([null, 0, 24, 36].map((w) => gekozen(termijnOpties(w))), [[''], ['0'], ['24'], ['36']]);
  assert.match(termijnOpties(36), /value="24"[\s\S]*value="36"[\s\S]*value="48"/);
});

test('één laag tegelijk, en een mislukte tik springt terug', () => {
  const lees = (f) => readFileSync(new URL(`../public/js/schermen/${f}`, import.meta.url), 'utf8');
  assert.match(lees('aanwezigheid-beheer.js'), /if \(uit\.status === 200\) return;\s*zet\(oud\);\s*melding\(uit\);/);
  assert.match(lees('ploeg.js'), /el\('ploegenoverzicht'\)\.hidden = laag !== 'lijst';\s*el\('ploegscherm'\)\.hidden = laag !== 'ploeg';\s*el\('aanwezigheidscherm'\)\.hidden = laag !== 'aanwezigheid';/);
});
