// De bus naar de training, en vervoer bij trainingen standaard uit (S120 en S122, 0.107.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
import { koekje } from './aanmelden.mjs';
import { maakDb } from './d1.mjs';
import { brusselDatum, brusselMoment, plusDagen } from '../src/lib/klok.js';
import { busStand, dienstregeling, zoekHaltes } from '../src/lib/delijn.js';
import { weekdagVan } from '../src/lib/gezinsvervoer.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { busBewaren, busHaltes, busLive, busRitten } from '../src/routes/bus.js';
import { standaardTonen, vervoerGezin, vervoerTonen } from '../src/routes/vervoer.js';
import { agendaVan } from '../src/routes/agenda.js';
import { afspraken } from '../src/routes/agendalink.js';
import { voorkeurenBewaren } from '../src/routes/voorkeuren.js';
import { kuisRedenenOp, verwijderInactievePersonenOp } from '../src/lib/opkuis.js';
import { buslijnen, gevondenHtml, haltesHtml, inDeBuurt, rittenHtml, standRegel } from '../public/js/schermen/bus.js';
import { standVan, vervoerHtml, vervoerKnop } from '../public/js/schermen/vervoer.js';
import { standaardHtml } from '../public/js/schermen/heenenterug.js';

const KIND = `${new Date().getUTCFullYear() - 10}-01-01`;
const vandaag = brusselDatum();
const DAG = plusDagen(vandaag, 2);
// Een haltenummer heeft zes cijfers, en het eerste is de provincie.
const rit = (uur, { dag = DAG, lijn = 2003, richting = 'HEEN', ...rest } = {}) => ({ entiteitnummer: '3', lijnnummer: lijn, richting, bestemming: 'STATION', bestemmingKort: 'Station', dienstregelingTijdstip: `${dag}T${uur}:00`, ...rest });
const pak = (...d) => ({ halteDoorkomsten: [{ haltenummer: '300001', doorkomsten: d }] });

/** Kim (van Mia en Jan) en Bo (van Pol) spelen bij T1. Training 1 over twee dagen, 2 een week later, 3 een dag later. De Lijn antwoordt met `net`. */
function zetKlaar({ aan = true, sleutel = 'geheim' } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club G14 A', 'U14 A', 1);
    INSERT INTO zalen (id, naam, adres) VALUES ('Z', 'Sporthal', 'Zaalstraat 1, 3000 Leuven');
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES ('coach', 'Cas', 'Coach', 'cas@x.be', '1980-01-01'), ('mia', 'Mia', 'Mama', 'mia@x.be', '1980-01-01'), ('jan', 'Jan', 'Papa', 'jan@x.be', '1980-01-01'),
      ('pol', 'Pol', 'Papa', 'pol@x.be', '1980-01-01'), ('kim', 'Kim', 'Kind', 'kim@x.be', '${KIND}'), ('bo', 'Bo', 'Kind', NULL, '${KIND}');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', 'S'), ('bo', 'T1', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim'), ('jan', 'kim'), ('pol', 'bo');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, zaal_id) VALUES (1, 'T1', 'S', '${DAG}', '18:00', '19:30', 'Z'), (2, 'T1', 'S', '${plusDagen(DAG, 7)}', '18:00', '19:30', 'Z'), (3, 'T1', 'S', '${plusDagen(DAG, 1)}', '18:00', '19:30', 'Z');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W1', 'T1', 'S', '${plusDagen(DAG, 3)}', '10:00', 1, 'Diest');
    UPDATE personen SET vervoer_training = ${aan ? 1 : 0}`);
  const gevraagd = [];
  const net = {
    dienst: pak(rit('15:10'), rit('16:42'), rit('17:42'), rit('17:42', { lijn: 2007, richting: 'TERUG' }), rit('18:05'), rit('19:20'), rit('19:50', { richting: 'TERUG' }), rit('22:30')),
    live: pak(), lijnen: { lijnen: [{ entiteitnummer: '3', lijnnummer: '2003', lijnnummerPubliek: '3' }] },
    zoek: { haltes: [{ haltenummer: '300001', omschrijvingLang: 'Leuven Kerkplein' }, { haltenummer: '300002', omschrijvingLang: 'Leuven Kerkplein' }, { haltenummer: '300009', omschrijving: 'Markt', omschrijvingGemeente: 'Herent' }, { haltenummer: 'x', omschrijvingLang: 'Stuk' }] },
    rond: { haltes: [{ type: 'DELIJN', id: '300020', naam: 'Ver', afstand: 500 }, { type: 'NMBS', id: '300022', naam: 'Trein', afstand: 1 }, { type: 'DELIJN', id: '300021', naam: 'Zaalstraat', afstand: 40 }] },
  };
  const antwoord = (u) => {
    if (net.status) return new Response('{}', { status: net.status });
    if (u.hostname === 'api.heigit.org') return Response.json({ features: [{ geometry: { coordinates: [4.7, 50.8] } }] });
    return Response.json(u.pathname.includes('/zoek/') ? net.zoek : u.pathname.includes('/indebuurt/') ? net.rond : u.pathname.includes('/lijnen/') ? net.lijnen : u.pathname.endsWith('/real-time') ? net.live : net.dienst);
  };
  const metNet = async (werk) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => { const url = new URL(u); gevraagd.push({ url, kop: o?.headers ?? {} }); return antwoord(url); };
    try { return await werk(); } finally { globalThis.fetch = echt; }
  };
  const ctx = async (wie, body, vraag, als) => ({
    db, als, env: { DELIJN_SLEUTEL: sleutel, REISTIJD_SLEUTEL: 'ors' }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, 'S'), seizoen: { code: 'S' },
    request: new Request(`https://x/${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
  const doe = (fn, wie, body = null, vraag = '', { als = null, opties } = {}) => metNet(async () => { const r = await fn(await ctx(wie, body, vraag, als), opties); return { status: r.status, body: await r.json() }; });
  const agenda = async (wie, als = null) => agendaVan(await ctx(wie, null, '', als));
  const training = async (wie, id = 1) => (await agenda(wie)).agenda.find((x) => x.soort === 'training' && x.id === id).vervoer;
  const zelf = (richting = 'heen', id = 1, wie = 'mia') => doe(vervoerGezin, wie, { soort: 'training', id, kind_id: 'kim', richting, hoe: 'zelf' });
  const bus = (wie = 'mia', extra = {}) => doe(busBewaren, wie, { training_id: 1, kind_id: 'kim', richting: 'heen', halte: '300001', halte_naam: 'Leuven Kerkplein', lijn: 2003, lijn_richting: 'HEEN', uur: '17:42', ...extra });
  return { db, s, doe, agenda, training, zelf, bus, net, gevraagd, metNet, alles: (q) => s.prepare(q).all().map((r) => ({ ...r })) };
}
const vraag = (extra = {}) => `?${new URLSearchParams({ training: 1, kind: 'kim', richting: 'heen', ...extra })}`;
const KIMBUS = { sleutel: '1|kim|heen', lijn: '3', uur: '17:42', halte: 'Leuven Kerkplein', bestemming: 'Station' };

// --- Standaard uit (S122) --------------------------------------------------------

test('vervoer bij trainingen staat uit tot iemand het voor zichzelf aanzet', async () => {
  assert.equal(maakDb()._sqlite.prepare(`SELECT dflt_value AS d FROM pragma_table_info('personen') WHERE name = 'vervoer_training'`).get().d, '0');
  const z = zetKlaar({ aan: false });
  assert.equal(await z.training('mia'), null);
  const wedstrijd = async (wie) => (await z.agenda(wie)).agenda.find((x) => x.soort === 'wedstrijd').vervoer;
  assert.deepEqual((await wedstrijd('mia')).gezin, [{ kind: 'Kim', heen: null, terug: null }], 'bij een wedstrijd verandert er niets');
  assert.equal((await z.doe(voorkeurenBewaren, 'mia', { vervoer_training: 'ja' })).status, 400);
  assert.equal((await z.doe(voorkeurenBewaren, 'mia', { vervoer_training: true })).status, 200);
  assert.deepEqual((await z.training('mia')).gezin, [{ kind: 'Kim', heen: null, terug: null }]);
  const aan = async (wie) => (await z.doe(standaardTonen, wie)).body.aan;
  assert.deepEqual([await aan('mia'), await aan('jan')], [true, false]);
  assert.equal(await z.training('jan'), null, 'de andere ouder kiest zelf');
  assert.equal(await z.training('kim'), null, 'en het kind ook');
  // Een andere voorkeur laat het staan, en uitzetten bewaart wat er afgesproken was.
  await z.zelf();
  await z.doe(voorkeurenBewaren, 'mia', { donkere_modus: 'donker' });
  assert.equal((await z.training('mia')).gezin[0].heen.hoe, 'zelf');
  await z.doe(voorkeurenBewaren, 'mia', { vervoer_training: false });
  assert.equal(await z.training('mia'), null);
  await z.doe(voorkeurenBewaren, 'mia', { vervoer_training: true });
  assert.equal((await z.training('mia')).gezin[0].heen.hoe, 'zelf');
});

test('de SQL van 0.107.0: uit voor iedereen, en de tabel aanvaardt enkel een echte halte', () => {
  const sql = readFileSync(new URL('../migratie-0.107.0.sql', import.meta.url), 'utf8');
  const z = zetKlaar();
  z.s.exec('DROP TABLE gezinsbussen; ALTER TABLE personen DROP COLUMN vervoer_training');
  z.s.exec(sql);
  assert.deepEqual(z.alles('SELECT DISTINCT vervoer_training AS v FROM personen'), [{ v: 0 }]);
  const zet = (halte, dag) => z.s.exec(`INSERT INTO gezinsbussen VALUES ('kim', 'T1', 'S', ${dag}, 'heen', '${halte}', 'X', 1, 'HEEN', '1', NULL, '17:42')`);
  assert.throws(() => zet('3001', 1));
  assert.throws(() => zet('300001', 8));
  zet('300001', 1);
  assert.throws(() => z.s.exec(sql), /duplicate column/);
  assert.equal(z.alles('SELECT * FROM gezinsbussen').length, 1, 'een tweede keer verandert niets');
});

// --- Kiezen ------------------------------------------------------------------------

test('haltes zoeken op naam: de twee kanten van de straat zijn er één, en er gaat geen naam mee', async () => {
  const z = zetKlaar();
  const r = await z.doe(busHaltes, 'mia', null, vraag({ zoek: '  kerkplein   leuven ' }));
  assert.deepEqual(r.body.haltes, [{ naam: 'Leuven Kerkplein', nummers: ['300001', '300002'] }, { naam: 'Markt, Herent', nummers: ['300009'] }]);
  const [v] = z.gevraagd;
  assert.equal(v.url.href, 'https://api.delijn.be/DLZoekOpenData/v1/zoek/haltes/kerkplein%20leuven?maxAantalHits=20');
  assert.equal(v.kop['Ocp-Apim-Subscription-Key'], 'geheim');
  for (const zoek of ['ab', 'x'.repeat(61)]) assert.equal((await z.doe(busHaltes, 'mia', null, vraag({ zoek }))).status, 400);
  assert.equal(z.gevraagd.length, 1);
});

test('zonder zoeken: wat dicht bij de zaal ligt en wat dit gezin al koos, enkel in die richting', async () => {
  const z = zetKlaar();
  let r = await z.doe(busHaltes, 'mia', null, vraag());
  assert.deepEqual(r.body, { eerder: [], bij_zaal: [{ naam: 'Zaalstraat', nummers: ['300021'] }, { naam: 'Ver', nummers: ['300020'] }] });
  assert.match(z.gevraagd.at(-1).url.pathname, /indebuurt\/50\.8,4\.7$/, 'eerst de breedte');
  await z.zelf(); await z.bus();
  z.s.exec(`INSERT INTO gezinsmomentbussen VALUES ('bo', 'T1', 'S', 1, '', 'heen', '300099', 'Bij Bo', 1, 'HEEN', '1', NULL, '17:42')`);
  assert.deepEqual((await z.doe(busHaltes, 'jan', null, vraag())).body.eerder, [{ naam: 'Leuven Kerkplein', nummers: ['300001'] }], 'niet die van een ander gezin');
  assert.deepEqual((await z.doe(busHaltes, 'mia', null, vraag({ richting: 'terug' }))).body.eerder, []);
  // Antwoordt De Lijn niet, dan valt enkel het voorstel weg.
  z.net.status = 500;
  r = await z.doe(busHaltes, 'mia', null, vraag());
  assert.deepEqual([r.status, r.body.bij_zaal, r.body.eerder.length], [200, [], 1]);
});

test('de bussen rond de training, met het nummer dat op de bus staat', async () => {
  const z = zetKlaar();
  const r = await z.doe(busRitten, 'mia', null, vraag({ haltes: '300001' }));
  assert.deepEqual(r.body.ritten.map((x) => [x.uur, x.lijn_publiek, x.bestemming]), [['16:42', '3', 'Station'], ['17:42', '3', 'Station'], ['17:42', '2007', 'Station']], 'enkel de twee uur ervoor; zonder publiek nummer dat van De Lijn');
  const samen = (await z.doe(busRitten, 'mia', null, vraag({ haltes: '300001,300002' }))).body.ritten;
  assert.deepEqual(samen, r.body.ritten, 'dezelfde bus aan twee palen staat er één keer');
  assert.match(z.gevraagd[0].url.href, new RegExp(`/haltes/3/300001/dienstregelingen\\?datum=${DAG}$`));
  assert.deepEqual((await z.doe(busRitten, 'mia', null, vraag({ richting: 'terug', haltes: '300001' }))).body.ritten.map((x) => x.uur), ['19:20', '19:50']);
  // Nog geen uren voor die dag is iets anders dan geen bus rond dat uur.
  z.net.dienst = pak(rit('08:00'));
  assert.deepEqual((await z.doe(busRitten, 'mia', null, vraag({ haltes: '300001' }))).body, { uren: true, ritten: [] });
  z.net.dienst = pak(rit('17:00', { dag: plusDagen(DAG, 1) }));
  assert.deepEqual((await z.doe(busRitten, 'mia', null, vraag({ haltes: '300001' }))).body, { uren: false, ritten: [] });
  for (const haltes of ['', '12', '900001', '300001,300001/../..', '300001,300002,300003,300004,300005']) assert.equal((await z.doe(busRitten, 'mia', null, vraag({ haltes }))).status, 400, haltes);
  // Zonder de nummers op de bus gaat het ook.
  z.net.dienst = pak(rit('17:00')); z.net.lijnen = {};
  assert.equal((await z.doe(busRitten, 'mia', null, vraag({ haltes: '300001' }))).body.ritten[0].lijn_publiek, '2003');
});

test('een bus kiezen: elke week op die dag, enkel bij Zelf, en het hele gezin ziet hem', async () => {
  const z = zetKlaar();
  assert.equal((await z.bus()).status, 400, 'eerst Zelf');
  await z.zelf();
  const r = await z.bus();
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.bus, r.body.gezin[0].heen], [true, { hoe: 'zelf', wie: null, ik: false, bus: KIMBUS, ouder_id: null }]);
  for (const [wie, kind] of [['mia', 'Kim'], ['jan', 'Kim'], ['kim', null]]) assert.deepEqual((await z.training(wie)).gezin, [{ kind, heen: { hoe: 'zelf', wie: null, ik: false, bus: KIMBUS }, terug: null }], wie);
  // Een week later geldt hij als het kind dan ook zelf gaat; op een andere dag niet.
  await z.zelf('heen', 2); await z.zelf('heen', 3);
  assert.equal((await z.training('mia', 2)).gezin[0].heen.bus.uur, '17:42');
  assert.equal((await z.training('mia', 3)).gezin[0].heen.bus, undefined);
  // Rijdt een ouder die dag, dan staat de bus er niet; daarna weer wel.
  await z.doe(vervoerGezin, 'mia', { soort: 'training', id: 1, kind_id: 'kim', richting: 'heen', hoe: 'ouder', ouder_id: 'jan' });
  assert.equal((await z.training('mia')).gezin[0].heen.bus, undefined);
  await z.zelf();
  // Een andere, en weg.
  assert.equal((await z.bus('kim', { lijn: 2007, lijn_richting: 'TERUG' })).body.gezin[0].heen.bus.lijn, '2007');
  assert.equal(z.alles('SELECT * FROM gezinsmomentbussen').length, 1);
  assert.equal((await z.bus('jan', { halte: null })).body.gezin[0].heen.bus, undefined);
  assert.deepEqual(z.alles('SELECT * FROM gezinsmomentbussen'), []);
});

test('enkel een bus die De Lijn kent, en enkel voor het eigen gezin', async () => {
  const z = zetKlaar();
  await z.zelf();
  for (const [extra, status] of [[{ uur: '17:43' }, 409], [{ lijn: 9 }, 409], [{ lijn_richting: 'TERUG' }, 409], [{ halte: 'x' }, 400], [{ halte_naam: ' ' }, 400], [{ richting: 'weg' }, 400]]) assert.equal((await z.bus('mia', extra)).status, status, JSON.stringify(extra));
  for (const wie of ['pol', 'coach']) assert.equal((await z.bus(wie)).status, 403, wie);
  const n = z.gevraagd.length;
  for (const fn of [busHaltes, busRitten]) for (const wie of ['pol', 'coach']) assert.equal((await z.doe(fn, wie, null, vraag({ haltes: '300001' }))).status, 403, wie);
  for (const fn of [busHaltes, busRitten]) assert.equal((await z.doe(fn, 'mia', null, vraag({ haltes: '300001' }), { als: { id: 'baas' } })).status, 403);
  assert.equal(z.gevraagd.length, n, 'en De Lijn wordt niets gevraagd');
  assert.deepEqual(z.alles('SELECT * FROM gezinsmomentbussen'), []);
  // Niemand buiten het gezin ziet de halte, ook niet in de agendalink.
  await z.bus();
  for (const wie of ['coach', 'pol']) assert.doesNotMatch(JSON.stringify([await z.agenda(wie), (await z.doe(vervoerTonen, wie, null, '?training=1')).body]), /Kerkplein|17:42/, wie);
  assert.doesNotMatch(JSON.stringify((await z.doe(vervoerTonen, 'mia', null, '?training=1', { als: { id: 'baas' } })).body), /Kerkplein/);
  assert.doesNotMatch(JSON.stringify(afspraken(await z.agenda('mia'))), /Kerkplein/);
});

test('zonder sleutel staat er niets over een bus, en een geweigerde sleutel komt in het logboek', async () => {
  const zonder = zetKlaar({ sleutel: '' });
  await zonder.zelf();
  assert.equal((await zonder.doe(vervoerTonen, 'mia', null, '?training=1')).body.bus, false);
  assert.equal((await zonder.doe(busHaltes, 'mia', null, vraag({ zoek: 'markt' }))).status, 409);
  const z = zetKlaar();
  const log = () => z.alles(`SELECT wat, details FROM logboek`);
  z.net.status = 500;
  assert.equal((await z.doe(busHaltes, 'mia', null, vraag({ zoek: 'markt' }))).status, 502);
  assert.deepEqual(log(), [], 'een trage dag van De Lijn vraagt niets van de club');
  for (const status of [401, 403, 429]) {
    z.net.status = status;
    assert.equal((await z.doe(busHaltes, 'mia', null, vraag({ zoek: 'markt' }))).status, 502);
  }
  assert.equal(log().length, 3);
  assert.match(log()[0].details, /401.*DELIJN_SLEUTEL/);
  assert.doesNotMatch(JSON.stringify(log()), /markt|geheim|mia/i);
});

// --- Hoe staat het ermee -----------------------------------------------------------

test('de stand: later, vroeger, geschrapt, weg, en nooit op tijd zonder live uur', () => {
  const bus = { lijn: 2003, lijn_richting: 'HEEN', uur: '17:42' };
  const voor = new Date(brusselMoment(DAG, '17:42').getTime() - 20 * 60000);
  const live = (echt, extra = {}) => rit('17:42', { 'real-timeTijdstip': echt && `${DAG}T${echt}`, predictionStatussen: ['REALTIME'], ...extra });
  const stand = (lijst, nu = voor) => busStand(lijst, bus, DAG, nu);
  assert.deepEqual(stand([live('17:48:10')]), { soort: 'later', minuten: 6, uur: '17:48' });
  assert.deepEqual(stand([live('17:42:25')]), { soort: 'op_tijd', minuten: 0, uur: '17:42' });
  assert.deepEqual(stand([live('17:40:00')]), { soort: 'vroeger', minuten: 2, uur: '17:40' });
  assert.deepEqual(stand([live(null, { doorkomstTijdstip: `${DAG}T17:45:00` })]), { soort: 'later', minuten: 3, uur: '17:45' }, 'het veld uit de beschrijving');
  for (const x of [{ predictionStatussen: ['GESCHRAPT'] }, { status: 'CANCELLED' }]) assert.deepEqual(stand([live('17:42:00', x)]), { soort: 'geschrapt' });
  for (const lijst of [[], [live(null)], [live('17:42:00', { predictionStatussen: ['GEENREALTIME'] })], [live('onzin')], [rit('17:10')]]) assert.equal(stand(lijst), null, JSON.stringify(lijst));
  // Een andere lijn, richting of dag is een andere bus. Loopt de lijst verder dan onze bus, dan rijdt hij wellicht niet.
  const ander = [rit('17:42', { lijn: 1 }), rit('17:42', { richting: 'TERUG' }), rit('17:50')];
  assert.deepEqual(stand(ander), { soort: 'weg' });
  assert.equal(stand(ander, new Date(brusselMoment(DAG, '17:45'))), null, 'hij is al voorbij: dan hoort hij er niet meer in');
});

test('live: enkel vlak bij het uur, enkel wie zelf gaat, en één vraag per halte', async () => {
  const z = zetKlaar();
  // Een vast uur van vandaag: `nu` gaat mee als argument.
  const wd = weekdagVan(vandaag);
  z.s.exec(`INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde) VALUES (8, 'T1', 'S', '${vandaag}', '18:00', '19:30'), (9, 'T1', 'S', '${plusDagen(vandaag, 7)}', '18:00', '19:30');
    INSERT INTO gezinsmomentbussen VALUES ('kim', 'T1', 'S', ${wd}, '', 'heen', '300001', 'Leuven Kerkplein', 2003, 'HEEN', '3', 'Station', '17:42'), ('kim', 'T1', 'S', ${wd}, '', 'terug', '300001', 'Leuven Kerkplein', 2007, 'TERUG', '7', NULL, '18:10'), ('bo', 'T1', 'S', ${wd}, '', 'heen', '300005', 'Bij Bo', 1, 'HEEN', '1', NULL, '17:42');
    INSERT INTO gezinsstandaard (kind_id, richting, hoe) VALUES ('kim', 'heen', 'voet'), ('kim', 'terug', 'voet'), ('bo', 'heen', 'voet')`);
  z.net.live = pak(rit('17:42', { dag: vandaag, 'real-timeTijdstip': `${vandaag}T17:48:00`, predictionStatussen: ['REALTIME'] }));
  const om = (uur, wie = 'mia', extra = {}) => z.doe(busLive, wie, null, '', { opties: { nu: brusselMoment(vandaag, uur) }, ...extra });
  assert.deepEqual((await om('16:41')).body, { bussen: [] });
  assert.deepEqual((await om('18:45')).body, { bussen: [] });
  assert.equal(z.gevraagd.length, 0, 'buiten dat uur vragen we niets');
  assert.deepEqual((await om('17:20')).body.bussen, [{ sleutel: '8|kim|heen', stand: { soort: 'later', minuten: 6, uur: '17:48' } }, { sleutel: '8|kim|terug', stand: null }]);
  assert.deepEqual(z.gevraagd.map((v) => v.url.pathname), ['/DLKernOpenData/api/v1/haltes/3/300001/real-time']);
  assert.deepEqual([(await om('17:20', 'coach')).body, (await om('17:20', 'mia', { als: { id: 'baas' } })).body], [{ bussen: [] }, { bussen: [] }]);
  // Antwoordt De Lijn niet, dan is het niet geweten.
  z.net.status = 500;
  assert.deepEqual((await om('17:20')).body.bussen.map((b) => b.stand), [null, null]);
  z.net.status = null;
  // Brengt een ouder vandaag, of gaat de training niet door, dan volgt niemand de bus.
  z.s.exec(`INSERT INTO gezinsritten (soort, activiteit_id, kind_id, richting, hoe, ouder_id) VALUES ('training', 8, 'kim', 'heen', 'ouder', 'mia')`);
  assert.deepEqual((await om('17:20')).body.bussen.map((b) => b.sleutel), ['8|kim|terug']);
  z.s.exec(`UPDATE trainingen SET status = 'afgelast' WHERE id = 8`);
  assert.deepEqual((await om('17:20')).body.bussen, []);
  // Vandaag in een andere zaal: dan is het ook een andere bus (S127).
  z.s.exec(`UPDATE trainingen SET status = 'gepland', locatie_tekst = 'Elders' WHERE id = 8`);
  const gevraagd = z.gevraagd.length;
  assert.deepEqual([(await om('17:20')).body.bussen, z.gevraagd.length], [[], gevraagd]);
  z.s.exec(`UPDATE trainingen SET locatie_tekst = NULL WHERE id = 8; UPDATE personen SET vervoer_training = 0 WHERE id = 'mia'`);
  assert.deepEqual((await om('17:20')).body.bussen, []);
});

test('wat De Lijn antwoordt, wordt kort onthouden; een fout niet', async () => {
  const z = zetKlaar();
  const bak = new Map();
  const tijden = [];
  globalThis.caches = { open: async () => ({ match: async (k) => (bak.has(k) ? new Response(bak.get(k)) : undefined), put: async (k, r) => { tijden.push(r.headers.get('cache-control')); bak.set(k, await r.text()); } }) };
  try {
    z.net.status = 500;
    await z.metNet(() => assert.rejects(zoekHaltes('k', 'markt'), /status 500/));
    z.net.status = null;
    await z.metNet(() => zoekHaltes('k', 'markt'));
    await z.metNet(() => zoekHaltes('k', 'markt'));
    assert.equal(z.gevraagd.length, 2);
    await z.metNet(() => dienstregeling('k', ['300001'], DAG));
    assert.deepEqual(tijden, ['max-age=3600', 'max-age=21600', 'max-age=86400']);
    assert.doesNotMatch([...bak.keys()].join(), /sleutel=|[?&]k\b/);
  } finally { delete globalThis.caches; }
});

test('de bus gaat mee weg met het seizoen, en met het kind', async () => {
  const z = zetKlaar();
  z.s.exec(`INSERT INTO gezinsmomentbussen VALUES ('kim', 'T1', '2018-2019', 1, '', 'heen', '300001', 'X', 1, 'HEEN', '1', NULL, '17:42'), ('kim', 'T1', '2099-2100', 1, '', 'heen', '300001', 'X', 1, 'HEEN', '1', NULL, '17:42')`);
  await kuisRedenenOp(z.db);
  assert.deepEqual(z.alles('SELECT seizoen FROM gezinsmomentbussen'), [{ seizoen: '2099-2100' }]);
  // En met het kind zelf.
  z.s.exec(`UPDATE personen SET actief = 0, inactief_sinds = '2020-01-01 00:00:00' WHERE id = 'kim'`);
  await verwijderInactievePersonenOp(z.db);
  assert.deepEqual([z.alles(`SELECT id FROM personen WHERE id = 'kim'`), z.alles('SELECT seizoen FROM gezinsmomentbussen')], [[], []]);
});

test('door de echte Worker: bewaren, tonen, en zonder aanmelding niets', async () => {
  const z = zetKlaar();
  await z.zelf();
  const env = { DB: z.db, DELIJN_SLEUTEL: 'geheim' };
  const cookie = await koekje(z.db, 'mia@x.be');
  const roep = (pad, body = null, kop = { cookie }) => z.metNet(() => worker.fetch(new Request(`https://teamassist.clubassist.org${pad}`, body ? { method: 'POST', body: JSON.stringify(body), headers: { ...kop, 'content-type': 'application/json', origin: 'https://teamassist.clubassist.org' } } : { headers: kop }), env, { waitUntil() {} }));
  for (const pad of ['bus', 'haltes?training=1', 'ritten?training=1']) assert.equal((await roep(`/api/vervoer/${pad}`, null, {})).status, 401, pad);
  const r = await roep('/api/vervoer/bus', { training_id: 1, kind_id: 'kim', richting: 'heen', halte: '300001', halte_naam: 'Leuven Kerkplein', lijn: 2003, lijn_richting: 'HEEN', uur: '17:42' });
  assert.equal(r.status, 200, await r.clone().text());
  assert.equal((await r.json()).gezin[0].heen.bus.lijn, '3');
  assert.equal((await roep(`/api/vervoer/ritten${vraag({ haltes: '300001' })}`)).status, 200);
  assert.deepEqual(await (await roep('/api/vervoer/bus')).json(), { bussen: [] });
  const standaard = await (await roep('/api/vervoer/standaard')).json();
  assert.deepEqual([standaard.aan, standaard.gezin.length], [true, 1]);
});

// --- Het scherm --------------------------------------------------------------------

const KIM = { id: 'kim', naam: 'Kim', ik: false, ouders: [{ id: 'mia', naam: 'Mia', ik: true }], heen: { hoe: 'zelf', wie: null, ik: false, ouder_id: null }, terug: null, gewoonte: null, standaard: null };
const vak = (g, bus = true) => vervoerHtml({ bus, wijzigen: true, gezin_wijzigen: true, ploeg: false, zonder: null, autos: [], eigen: [], gezin: [{ ...KIM, ...g }] });

test('in het vak: een bus enkel bij Zelf, met de bus die er al is', () => {
  const kies = vak({});
  assert.match(kies, /data-bus-kies="heen" data-kind="kim">Met de bus\?</);
  assert.doesNotMatch(kies, /data-bus-kies="terug"/);
  assert.doesNotMatch(vak({}, false), /bus/i, 'zonder sleutel niets');
  assert.doesNotMatch(vak({ heen: { hoe: 'ander', wie: null, ik: false, ouder_id: null } }), /data-bus/);
  const met = vak({ heen: { ...KIM.heen, bus: { ...KIMBUS, halte: '<b>x' } } });
  assert.match(met, /Lijn 3 om 17:42<\/span> · <span translate="no">&lt;b&gt;x<.*Elke week|Lijn 3 om 17:42/s);
  assert.match(met, /data-bus-weg="heen"/);
  assert.doesNotMatch(standaardHtml([KIM]), /bus/i, 'niet in Mijn voorkeuren: de bus hangt aan het uur van de training');
});

test('haltes en ritten om op te tikken, met uitleg als er niets is', () => {
  const h = haltesHtml({ eerder: [{ naam: 'A', nummers: ['300001'] }], bij_zaal: [{ naam: '"B', nummers: ['300002', '300003'] }] });
  assert.match(h, /Eerder gekozen.*data-bus-haltes="300001".*Dicht bij de zaal.*data-bus-haltes="300002,300003" data-naam="&quot;B".*data-bus-tekst/s);
  assert.doesNotMatch(haltesHtml({}), /Eerder|Dicht bij/);
  assert.match(gevondenHtml([]), /Geen halte gevonden/);
  const r = { halte: '300001', lijn: 2003, lijn_richting: 'HEEN', lijn_publiek: '3', bestemming: 'Station', uur: '17:42' };
  const knop = rittenHtml({ uren: true, ritten: [r] }, 'Markt', 'heen');
  assert.deepEqual(JSON.parse(knop.match(/data-bus-rit="([^"]*)"/)[1].replaceAll('&quot;', '"')), r);
  assert.match(rittenHtml({ uren: false, ritten: [] }, 'X', 'heen'), /nog geen uren/);
  assert.match(rittenHtml({ uren: true, ritten: [] }, 'X', 'heen'), /twee uur voor de training/);
  assert.match(rittenHtml({ uren: true, ritten: [] }, 'X', 'terug'), /Na de training/);
});

test('op de kaart: het nummer van de bus op de knop, en een regel die pas vlak bij het uur komt', () => {
  const heen = { hoe: 'zelf', wie: null, ik: false, bus: KIMBUS };
  const it = { soort: 'training', id: 1, datum: DAG, vervoer: { thuis: true, gezin: [{ kind: 'Kim', heen, terug: null }] } };
  const h = vervoerKnop(it);
  assert.match(h, /met de bus<\/span> <b translate="no">3<\/b>/);
  assert.match(h, new RegExp(`data-buslijn="1\\|kim\\|heen" data-datum="${DAG}" data-uur="17:42"[^>]* hidden`));
  assert.equal(buslijnen({ ...it, soort: 'wedstrijd' }), '');
  assert.deepEqual(standVan({ ploeg: false, gezin: [{ naam: 'Kim', heen: { ...heen, ouder_id: null }, terug: null }] }).gezin[0].heen, heen, 'na een wijziging klopt de knop meteen');
  const nu = (uur, dag = DAG) => inDeBuurt({ datum: DAG, uur: '17:42' }, `${dag} ${uur}`);
  assert.deepEqual([nu('16:41'), nu('16:42'), nu('18:12'), nu('18:13'), nu('17:42', vandaag)], [false, true, true, false, false]);
  const regel = (stand) => standRegel({ lijn: '3', uur: '17:42', wie: 'Kim' }, stand).replace(/<svg.*?<\/svg>/, '').replace(/<[^>]+>/g, '');
  assert.equal(regel({ soort: 'later', minuten: 6, uur: '17:48' }), 'Kim · lijn 3 van 17:42: 6 minuten later, rond 17:48');
  assert.equal(regel({ soort: 'later', minuten: 1, uur: '17:43' }), 'Kim · lijn 3 van 17:42: 1 minuut later, rond 17:43');
  assert.equal(regel({ soort: 'vroeger', minuten: 2, uur: '17:40' }), 'Kim · lijn 3 van 17:42: 2 minuten vroeger, rond 17:40');
  assert.equal(regel({ soort: 'op_tijd', minuten: 0, uur: '17:42' }), 'Kim · lijn 3 van 17:42: op tijd');
  assert.equal(regel({ soort: 'geschrapt' }), 'Kim · lijn 3 van 17:42: rijdt niet');
  assert.equal(regel({ soort: 'weg' }), 'Kim · lijn 3 van 17:42: rijdt waarschijnlijk niet');
  assert.match(regel(null), /enkel het gewone uur/);
  assert.equal(regel(undefined), 'Kim · lijn 3 van 17:42', 'nog niet gevraagd: niets beweren');
});
