// Hoe laat ter plaatse, en de rijtijd naar een uitwedstrijd (S18, 0.82.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { maakDb } from './d1.mjs';
import { afspraakTekst, afspraakVan } from '../public/js/afspraak.js';
import { afspraakRegel } from '../public/js/kaart.js';
import { afspraakOpties } from '../public/js/schermen/ploeg.js';
import { lijstHtml, standTekst } from '../public/js/schermen/reistijden.js';
import { leesAccommodaties, zoekReistijden } from '../src/lib/reistijd.js';
import { reistijdBewaren, reistijdenOpzoeken, reistijdenTonen } from '../src/routes/admin/reistijden.js';
import { wedstrijdenSync, wedstrijdenTonen } from '../src/routes/admin/wedstrijden.js';
import { ploegInstellingenBewaren } from '../src/routes/admin/ploeginstellingen.js';
import { selectiePubliceren } from '../src/routes/admin/aanwezigheid-beheer.js';
import { agendaVan } from '../src/routes/agenda.js';
import { afspraken as agendapunten } from '../src/routes/agendalink.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { takenVoorUur } from '../src/lib/planner.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';

const lees = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const dag = (n) => plusDagen(brusselDatum(), n);
const seizoen = { code: 'S', naam: 'S' };
const VERTREK = 'Philipssite 6, 3001 Heverlee';

test('het uur: thuis enkel ter plaatse, uit ook het vertrek, op vijf minuten naar beneden', () => {
  const v = (over) => afspraakVan({ begin: '14:00', thuis: 0, afspraak_minuten: 45, reistijd: 38, ...over });
  assert.deepEqual(v(), { ter_plaatse: '13:15', vertrek: '12:35', rijtijd: 38 });
  assert.deepEqual(v({ thuis: 1 }), { ter_plaatse: '13:15', vertrek: null, rijtijd: null });
  assert.deepEqual(v({ reistijd: null }), { ter_plaatse: '13:15', vertrek: null, rijtijd: null });
  assert.equal(v({ reistijd: 0 }).vertrek, '13:15');
  assert.equal(v({ afspraak_minuten: 0 }), null);
  assert.equal(v({ begin: null }), null);
  assert.equal(v({ begin: '00:30' }), null);
  assert.deepEqual(v({ begin: '09:00', reistijd: 600 }), { ter_plaatse: '08:15', vertrek: null, rijtijd: null }, 'geen vertrek op de vorige dag');
  assert.equal(afspraakTekst(v()), 'Ter plaatse om 13:15. Vertrekken om 12:35 (ongeveer 38 minuten rijden).');
  assert.match(afspraakTekst(v({ reistijd: 83 })), /ongeveer 1 uur en 23 minuten rijden/);
  assert.match(afspraakTekst(v({ reistijd: 60 })), /ongeveer 1 uur rijden/);
  assert.equal(afspraakTekst(null), '');
  assert.equal(afspraakRegel({ afspraak: v(), status: 'afgelast' }), '');
  assert.equal(afspraakRegel({ afspraak: v(), forfait: 'uit' }), '');
  assert.match(afspraakRegel({ afspraak: v(), status: 'gepland' }), /Ter plaatse om 13:15/);
});

test('een adres van de bond: straat en gemeente, anders niets', () => {
  const zaal = (guid, adres) => ({ guid, naam: 'Z', adres });
  assert.deepEqual(leesAccommodaties([{ accomms: [
    zaal('A1', { straat: 'Kerkstraat ', huisNr: '2', postcode: '3300', plaats: 'Tienen' }),
    zaal('A2', { straat: 'Remi Laan', huisNr: null, postcode: '3000', plaats: 'Leuven' }),
    zaal('A3', { straat: null, huisNr: null, postcode: '3000', plaats: 'Leuven' }), zaal('A4', null), zaal('', {}),
  ] }]), [
    { acc_guid: 'A1', adres: 'Kerkstraat 2, 3300 Tienen' }, { acc_guid: 'A2', adres: 'Remi Laan, 3000 Leuven' },
    { acc_guid: 'A3', adres: null }, { acc_guid: 'A4', adres: null },
  ]);
  assert.deepEqual(leesAccommodaties(null), []);
});

const w = (guid, uit, acc, extra = {}) => ({
  guid, tTGUID: uit ? 'BVBL1234G14  1' : 'T1', tTNaam: uit ? 'Tienen' : 'T1', tUGUID: uit ? 'T1' : 'X', tUNaam: uit ? 'T1' : 'Lier',
  datumString: dag(9).split('-').reverse().join('-'), beginTijd: '14.00', accGUID: acc, accNaam: `Zaal ${acc}`, gespeeld: 'N', wedOff: [], ...extra,
});

function zetKlaar({ vertrek = VERTREK, sleutel = 'geheim' } = {}) {
  const db = maakDb();
  const sql = (q) => db._sqlite.exec(q);
  const alle = (q) => db._sqlite.prepare(q).all().map((r) => ({ ...r }));
  sql(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd, selectie_aan) VALUES ('T1', 'S', 'Bears G14 A', 'U14 A', 'G14', 1, 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES
      ('ada', 'Ada', 'A', 'ada@x.be', '1990-01-01'), ('bo', 'Bo', 'B', 'bo@x.be', '1990-01-01'), ('coach', 'Carl', 'C', 'coach@x.be', '1980-01-01');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('ada', 'T1', 'S'), ('bo', 'T1', 'S');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S');
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('bericht_modus', 'normaal'), ('vertrekplaats', '${vertrek}');`);
  const net = { vragen: [], mails: [], wedstrijden: [], clubs: {}, plekken: {}, duren: {}, status: 200 };
  const fetcher = async (u, o = {}) => {
    const url = new URL(String(u));
    net.vragen.push({ url, o });
    if (url.host === 'api.resend.com') {
      net.mails.push(...[JSON.parse(o.body)].flat());
      return Response.json({ data: [] });
    }
    if (url.pathname.endsWith('/OrgDetailByGuid')) {
      const zalen = net.clubs[url.searchParams.get('issguid')];
      if (!zalen) throw new TypeError('geen net');
      return Response.json([{ accomms: zalen.map(([guid, straat]) => ({ guid, adres: { straat, huisNr: '1', postcode: '3300', plaats: 'Tienen' } })) }]);
    }
    if (url.host === 'api.heigit.org') {
      if (net.status !== 200) return new Response('nee', { status: net.status });
      if (url.pathname === '/pelias/v1/search') {
        const plek = net.plekken[url.searchParams.get('text')];
        return Response.json({ features: plek ? [{ geometry: { coordinates: plek } }] : [] });
      }
      if (url.pathname !== '/openrouteservice/v2/matrix/driving-car') return new Response('nee', { status: 404 });
      const { locations, destinations } = JSON.parse(o.body);
      return Response.json({ durations: [destinations.map((i) => net.duren[locations[Number(i)][0]] ?? null)] });
    }
    return Response.json(net.wedstrijden);
  };
  const env = { RESEND_API_KEY: 'x', ...(sleutel ? { REISTIJD_SLEUTEL: sleutel } : {}) };
  const met = async (fn) => {
    const oud = globalThis.fetch;
    globalThis.fetch = fetcher;
    net.vragen.length = 0;
    try { return await fn(); } finally { globalThis.fetch = oud; }
  };
  const haal = () => met(() => wedstrijdenSync({ db, persoon: { id: null }, seizoen, env, request: new Request('https://x/?uitvoeren=1', { method: 'POST' }) }));
  const zoek = () => met(() => zoekReistijden({ db, env }));
  const post = (fn, body, wie = 'coach', rechten = null) => met(async () => {
    const r = await fn({ db, env, seizoen, persoon: { id: wie }, rechten, request: new Request('https://x', { method: 'POST', body: JSON.stringify(body) }) });
    return { status: r.status, body: await r.json() };
  });
  return { db, sql, alle, net, env, haal, zoek, post, met };
}

/** Eén uitzaal, helemaal opgezocht: 37,5 minuten rijden. */
async function metRijtijd(opties) {
  const k = zetKlaar(opties);
  k.net.wedstrijden = [w('UIT', true, 'A9'), w('THUIS', false, 'A1')];
  k.net.clubs = { BVBL1234: [['A9', 'Kerkstraat'], ['A8', 'Dorpsstraat']] };
  k.net.plekken = { [VERTREK]: [4.7, 50.8], 'Kerkstraat 1, 3300 Tienen': [4.9, 50.9] };
  k.net.duren = { 4.9: 2250 };
  await k.haal();
  return k;
}

test('de ophaling onthoudt enkel de zalen op verplaatsing, en laat staan wat er al is', async () => {
  const k = await metRijtijd();
  assert.deepEqual(k.alle('SELECT acc_guid, naam, club_guid, bron FROM reistijden'), [{ acc_guid: 'A9', naam: 'Zaal A9', club_guid: 'BVBL1234', bron: 'dienst' }]);
  k.sql(`UPDATE reistijden SET minuten = 12, bron = 'club'`);
  await k.haal();
  assert.deepEqual(k.alle('SELECT minuten, bron FROM reistijden'), [{ minuten: 12, bron: 'club' }]);
});

test('opzoeken: het adres bij de bond, dan de rijtijd; daarna geen enkele oproep meer', async () => {
  const k = await metRijtijd();
  assert.equal((await k.zoek()).wacht, 'adressen gevraagd bij 1 club; rijtijd gevonden voor 1 van 1 zaal');
  assert.deepEqual(k.alle('SELECT adres, lon, lat, minuten, vanaf, melding FROM reistijden'),
    [{ adres: 'Kerkstraat 1, 3300 Tienen', lon: 4.9, lat: 50.9, minuten: 38, vanaf: VERTREK, melding: null }]);
  const dienst = k.net.vragen.filter((v) => v.url.host === 'api.heigit.org');
  assert.equal(dienst.length, 3);
  for (const v of dienst) {
    assert.equal(v.o.headers.authorization, 'geheim');
    // De sleutel staat nooit in het adres (0.88.1).
    assert.ok(!v.url.href.includes('geheim'));
  }
  // Naar buiten gaan enkel de twee adressen en hun plek.
  assert.deepEqual(dienst.slice(0, 2).map((v) => v.url.searchParams.get('text')), [VERTREK, 'Kerkstraat 1, 3300 Tienen']);
  assert.deepEqual(JSON.parse(dienst[2].o.body), { locations: [[4.7, 50.8], [4.9, 50.9]], sources: ['0'], destinations: ['1'], metrics: ['duration'] });
  assert.equal((await k.zoek()).wacht, 'alles is gekend');
  assert.equal(k.net.vragen.length, 0);
});

test('een andere vertrekplaats: opnieuw rekenen, zonder de zaal nog eens te zoeken; wat zelf ingevuld is, blijft', async () => {
  const k = await metRijtijd();
  await k.zoek();
  k.sql(`UPDATE instellingen SET waarde = 'Elders 1, 1000 Brussel' WHERE sleutel = 'vertrekplaats'; INSERT INTO reistijden (acc_guid, adres, minuten, bron) VALUES ('Z', 'X 1, 1 Y', 5, 'club')`);
  k.net.plekken['Elders 1, 1000 Brussel'] = [4.3, 50.8];
  k.net.duren = { 4.9: 3600 };
  await k.zoek();
  assert.equal(k.net.vragen.length, 2);
  assert.deepEqual(k.alle('SELECT acc_guid, minuten FROM reistijden ORDER BY 1'), [{ acc_guid: 'A9', minuten: 60 }, { acc_guid: 'Z', minuten: 5 }]);
});

test('zonder sleutel of vertrekplaats: wel de adressen, geen fout', async () => {
  for (const [o, reden] of [[{ sleutel: null }, /REISTIJD_SLEUTEL is niet ingesteld/], [{ vertrek: '' }, /geen vertrekplaats/]]) {
    const k = await metRijtijd(o);
    assert.match((await k.zoek()).wacht, reden);
    assert.ok(k.net.vragen.every((v) => v.url.host !== 'api.heigit.org'));
    assert.deepEqual(k.alle('SELECT adres, minuten FROM reistijden'), [{ adres: 'Kerkstraat 1, 3300 Tienen', minuten: null }]);
  }
});

test('wat niet lukt: het scherm zegt waarom, en de app vraagt het niet telkens opnieuw', async () => {
  let k = await metRijtijd();
  delete k.net.plekken['Kerkstraat 1, 3300 Tienen'];
  await k.zoek();
  assert.deepEqual(k.alle('SELECT minuten, melding FROM reistijden'), [{ minuten: null, melding: 'de reisdienst kent dit adres niet' }]);
  assert.equal((await k.zoek()).wacht, 'alles is gekend');
  k.sql(`UPDATE reistijden SET gezocht = datetime('now', '-31 days')`);
  k.net.plekken['Kerkstraat 1, 3300 Tienen'] = [4.9, 50.9];
  await k.zoek();
  assert.deepEqual(k.alle('SELECT minuten, melding FROM reistijden'), [{ minuten: 38, melding: null }]);

  k = await metRijtijd();
  k.net.duren = {};
  await k.zoek();
  assert.deepEqual(k.alle('SELECT minuten, melding FROM reistijden'), [{ minuten: null, melding: 'er is geen route gevonden' }]);

  k = await metRijtijd();
  k.net.clubs = { BVBL1234: [['A8', 'Dorpsstraat']] };
  await k.zoek();
  assert.deepEqual(k.alle('SELECT adres, melding FROM reistijden'), [{ adres: null, melding: 'de bond geeft geen volledig adres' }]);
});

test('een storing of een geweigerde sleutel is een fout, en bewaart niets', async () => {
  const k = await metRijtijd();
  k.net.status = 403;
  await assert.rejects(k.zoek(), /weigert de sleutel/);
  assert.deepEqual(k.alle('SELECT minuten, gezocht FROM reistijden'), [{ minuten: null, gezocht: null }]);
  const uit = await k.post(reistijdenOpzoeken, {});
  assert.equal(uit.status, 502);
  assert.match(uit.body.fout, /weigert de sleutel/);
  assert.ok(!JSON.stringify(uit.body).includes('geheim'));
  const l = await metRijtijd();
  l.net.clubs = {};
  await assert.rejects(l.zoek(), /van geen enkele club/);
  assert.deepEqual(l.alle('SELECT gezocht FROM reistijden'), [{ gezocht: null }], 'de volgende ronde opnieuw');
});

test('één ronde blijft ruim onder de vijftig oproepen, en de planner spreidt ze', async () => {
  const k = zetKlaar();
  k.net.plekken = { [VERTREK]: [4.7, 50.8] };
  for (let i = 0; i < 40; i++) {
    const club = `BVBL${2000 + i}`;
    k.net.clubs[club] = [[`Z${i}`, `Straat${i}`]];
    k.net.plekken[`Straat${i} 1, 3300 Tienen`] = [5 + i / 100, 51];
    k.net.duren[5 + i / 100] = 600;
    k.sql(`INSERT INTO reistijden (acc_guid, club_guid) VALUES ('Z${i}', '${club}')`);
  }
  let rondes = 0;
  while (k.alle('SELECT 1 FROM reistijden WHERE minuten IS NULL').length && rondes < 10) {
    await k.zoek();
    assert.ok(k.net.vragen.length <= 20, `${k.net.vragen.length} oproepen`);
    rondes += 1;
  }
  assert.ok(rondes <= 6, `${rondes} rondes`);
  // Ook als alle adressen al gekend zijn en elke zaal nog gezocht moet worden.
  k.sql(`UPDATE reistijden SET lon = NULL, minuten = NULL, gezocht = NULL`);
  await k.zoek();
  assert.ok(k.net.vragen.length <= 20, `${k.net.vragen.length} oproepen`);
  const uren = [...Array(24).keys()].filter((u) => takenVoorUur(u, 2).includes('reistijden'));
  assert.deepEqual(uren, [11, 13, 15, 17]);
  assert.ok(!takenVoorUur(21, 2).includes('reistijden'));
});

test('zelf invullen, en weer leegmaken', async () => {
  const k = await metRijtijd();
  await k.zoek();
  for (const minuten of [-1, 601, 1.5, '30']) assert.equal((await k.post(reistijdBewaren, { acc_guid: 'A9', minuten })).status, 400);
  assert.equal((await k.post(reistijdBewaren, { acc_guid: 'NEE', minuten: 5 })).status, 404);
  assert.equal((await k.post(reistijdBewaren, { acc_guid: 'A9', minuten: 50 })).status, 200);
  await k.zoek();
  const toon = async () => (await k.post(reistijdenTonen, {})).body;
  let t = await k.met(async () => (await reistijdenTonen({ db: k.db, env: k.env, seizoen })).json());
  assert.deepEqual([t.zalen.map((z) => [z.acc_guid, z.minuten, z.bron, z.wedstrijden]), t.vertrekplaats, t.sleutel], [[['A9', 50, 'club', 1]], VERTREK, true]);
  assert.ok(!JSON.stringify(t).includes('geheim'));
  await k.post(reistijdBewaren, { acc_guid: 'A9', minuten: null });
  await k.zoek();
  t = await toon();
  assert.deepEqual([t.zalen[0].minuten, t.zalen[0].bron], [38, 'dienst']);
  assert.equal(k.alle(`SELECT count(*) AS n FROM logboek WHERE wat = 'rijtijd gewijzigd'`)[0].n, 2);
});

test('het staat in Mijn agenda, bij de ploeg, in de agendalink en in het bericht van de selectie', async () => {
  const k = await metRijtijd();
  await k.zoek();
  const VERWACHT = { ter_plaatse: '13:15', vertrek: '12:35', rijtijd: 38 };
  const agendaVoor = async (id) => agendaVan({ db: k.db, seizoen, persoon: { id, voornaam: id, achternaam: 'X' }, rechten: await rechtenVoor(k.db, id, 'S') });
  const id = k.alle(`SELECT id FROM wedstrijden WHERE wedstrijd_guid = 'UIT'`)[0].id;

  const ada = await agendaVoor('ada');
  const van = (lijst, i) => lijst.find((x) => x.soort === 'wedstrijd' && x.id === i).afspraak;
  assert.deepEqual(van(ada.agenda, id), VERWACHT);
  assert.equal(ada.agenda.filter((x) => x.afspraak && !x.afspraak.vertrek).length, 1, 'thuis zonder vertrek');
  const coach = await agendaVoor('coach');
  assert.deepEqual(van(coach.begeleiding[0].agenda, id), VERWACHT);
  const ploeg = await (await wedstrijdenTonen({ db: k.db, seizoen, request: new Request('https://x/?team=T1') })).json();
  assert.deepEqual(ploeg.wedstrijden.find((x) => x.id === id).afspraak, VERWACHT);

  const rechten = await rechtenVoor(k.db, 'coach', 'S');
  k.sql(`INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (${id}, 'ada')`);
  assert.equal((await k.post(selectiePubliceren, { wedstrijd_id: id }, 'coach', rechten)).status, 200);
  const mail = (a) => k.net.mails.find((m) => [m.to].flat()[0] === a).text;
  assert.match(mail('ada@x.be'), /Ter plaatse om 13:15\. Vertrekken om 12:35/);
  assert.doesNotMatch(mail('bo@x.be'), /Ter plaatse/, 'wie er niet bij is, hoeft er niet te staan');

  const uitleg = async (wie) => agendapunten(await agendaVoor(wie)).find((a) => a.uid.startsWith(`wedstrijd-${id}@`)).uitleg;
  assert.match(await uitleg('ada'), /Ter plaatse om 13:15/);
  assert.doesNotMatch(await uitleg('bo'), /Ter plaatse/);
});

test('per ploeg aan te passen, met een logregel, en 0 toont niets', async () => {
  const k = await metRijtijd();
  const rechten = await rechtenVoor(k.db, 'coach', 'S');
  for (const afspraak of [-5, 181, '45', null]) assert.equal((await k.post(ploegInstellingenBewaren, { team: 'T1', afspraak }, 'coach', rechten)).status, 400);
  const uit = await k.post(ploegInstellingenBewaren, { team: 'T1', afspraak: 60 }, 'coach', rechten);
  assert.equal(uit.body.afspraak, 60);
  assert.match(k.alle(`SELECT details FROM logboek WHERE wat = 'instellingen van een ploeg gewijzigd'`)[0].details, /afspraak 45 minuten → 60 minuten/);
  await k.post(ploegInstellingenBewaren, { team: 'T1', afspraak: 0 }, 'coach', rechten);
  const ploeg = await (await wedstrijdenTonen({ db: k.db, seizoen, request: new Request('https://x/?team=T1') })).json();
  assert.ok(ploeg.wedstrijden.every((x) => x.afspraak === null));
  assert.match(afspraakOpties(45), /value="45" selected/);
  assert.match(afspraakOpties(50), /value="50" selected>50 minuten vooraf/);
});

test('de lijst bij Zaalbeheer: ontsmet, en ze zegt wat er ontbreekt', () => {
  const h = lijstHtml([{ acc_guid: 'A"9', naam: '<b>Zaal', adres: null, minuten: null, bron: 'dienst', melding: null }, { acc_guid: 'B', naam: 'B', adres: 'X', minuten: 0, bron: 'club', melding: null }]);
  assert.doesNotMatch(h, /<b>Zaal|A"9/);
  assert.match(h, /adres nog niet gekend/);
  assert.match(h, /value="0"/);
  assert.match(h, /zelf ingevuld/);
  assert.match(standTekst({ vertrekplaats: '', sleutel: true }), /Vul eerst de vertrekplaats in/);
  assert.match(standTekst({ vertrekplaats: 'X', sleutel: false }), /sleutel nodig/);
  assert.equal(standTekst({ vertrekplaats: 'X', sleutel: true }), 'Vertrekplaats: X.');
});

test('migratie-0.82.0.sql geeft het schema van nu, en een tweede keer faalt', () => {
  // Wat na 0.82.0 kwam, hoort niet bij deze stap.
  const nieuw = lees('schema.sql').replace(/^\s*(trainingen_vanaf|trainingen_per_week|training_minuten) [^\n]*\n/gm, '');
  let oud = nieuw;
  for (const re of [/  -- Hoeveel minuten voor een wedstrijd[\s\S]*?afspraak_minuten [^\n]*\n/, /CREATE TABLE reistijden \([\s\S]*?\n\);\n/]) {
    assert.match(oud, re);
    oud = oud.replace(re, '');
  }
  const maak = (sql) => { const db = new DatabaseSync(':memory:'); db.exec(sql); return db; };
  const vorm = (db) => ['teams', 'reistijden'].map((t) => db.prepare(`PRAGMA table_info(${t})`).all().map((k) => `${k.name} ${k.type} ${k.notnull} ${k.dflt_value} ${k.pk}`));
  const db = maak(oud);
  db.exec(`INSERT INTO seizoenen (code, naam) VALUES ('S', 'S'); INSERT INTO teams (guid, seizoen, naam) VALUES ('T', 'S', 'T')`);
  assert.notDeepEqual(vorm(db), vorm(maak(nieuw)));
  db.exec(lees('migratie-0.82.0.sql'));
  assert.deepEqual(vorm(db), vorm(maak(nieuw)));
  assert.equal(db.prepare('SELECT afspraak_minuten AS n FROM teams').get().n, 45, 'ook bestaande ploegen');
  for (const d of [db, maak(nieuw)]) {
    assert.throws(() => d.exec(`INSERT INTO reistijden (acc_guid, minuten) VALUES ('x', 601)`), /CHECK/);
    assert.throws(() => d.exec(`INSERT INTO reistijden (acc_guid, bron) VALUES ('x', 'ik')`), /CHECK/);
  }
  assert.throws(() => db.exec(`UPDATE teams SET afspraak_minuten = 181`), /CHECK/);
  assert.throws(() => db.exec(lees('migratie-0.82.0.sql')), /duplicate column/);
});
