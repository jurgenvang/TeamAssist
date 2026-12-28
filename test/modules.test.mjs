// Modules (S31, 0.84.0).
//
// Het zwaartepunt: niets van een module die uit staat, blijft bereikbaar of blijft
// lopen, en niets anders verdwijnt mee. En een nieuwe route, recht of taak die
// nergens ingedeeld is, valt hier op.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { maakDb } from './d1.mjs';
import worker, { ROUTES } from '../src/index.js';
import { MODULES, PADEN_BASIS, RECHTEN_BASIS, TAKEN_BASIS, effectiefUit, leesGekozen, moduleVanPad, rechtenWeg, taakLoopt } from '../src/lib/modules.js';
import { RECHTEN, ROLRECHTEN, beperkTot, bouwRechten } from '../src/lib/rechten.js';
import { takenVoorUur } from '../src/lib/planner.js';
import { voerGeplandeTakenUit } from '../src/lib/geplandetaken.js';
import { zaalbeheerders } from '../src/lib/zaalbeheer.js';
import { meldWedstrijden } from '../src/lib/wedstrijdbericht.js';
import { watJeDoet } from '../src/lib/welkom.js';
import { zichtbareTabbladen } from '../public/js/navigatie.js';
import { modulesHtml, uitVraag } from '../public/js/schermen/modules.js';
import { ploegItem } from '../public/js/schermen/agenda.js';
import { spelersTabel } from '../public/js/schermen/ploeg-spelers.js';
import { rollenHtml } from '../public/js/schermen/rollen.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';

const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), 'utf8');
const GEHEIM = 'een-geheim-voor-de-tests-van-lengte-32';
function token(email) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const kop = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: `sub-${email}`, email, exp: 9e9 })}`;
  return `${kop}.${createHmac('sha256', GEHEIM).update(kop).digest('base64url')}`;
}
const dag = (n) => plusDagen(brusselDatum(), n);

function zetKlaar(uit = '') {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club G12 A', 'U12 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be'), ('coach', 'Cas', 'Coach', 'coach@x.be'), ('kind', 'Kim', 'Kind', 'kind@x.be'),
      ('mama', 'Mia', 'Mama', 'mama@x.be'), ('yoadm', 'Yo', 'Adm', 'yoadm@x.be'), ('fin', 'Fin', 'Adm', 'fin@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('kind', 'YO'), ('yoadm', 'YOADM'), ('fin', 'FINADM');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kind');
    INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, status) VALUES ('T1', 'S', '${dag(1)}', '18:00', '19:30', 'gepland');
    INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES ('W1', 'T1', 'S', '${dag(2)}', '10:00', 1, 'Tienen');
    INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id, status) SELECT id, 'kind', 'toegewezen' FROM wedstrijden;
    INSERT INTO wedstrijdtaken (wedstrijd_id, taak, persoon_id) SELECT id, 'klok', 'mama' FROM wedstrijden;
    INSERT INTO instellingen (sleutel, waarde) VALUES ('modules_uit', '${uit}');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  const env = { DB: db, SUPABASE_JWT_SECRET: GEHEIM, RESEND_API_KEY: 'x' };
  const vraag = async (pad, { wie = 'baas', body = null, kop = {} } = {}) => {
    const r = await worker.fetch(new Request(`https://x${pad}`, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${token(`${wie}@x.be`)}`, ...kop },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env, {});
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  return { db, env, vraag };
}

// --- de indeling ---------------------------------------------------------------

test('elke route, elk recht en elke geplande taak hoort bij een module, of staat met naam bij de basis', () => {
  const begin = [...PADEN_BASIS, ...MODULES.flatMap((m) => m.paden)];
  for (const r of ROUTES) {
    const pad = r.pad.replace(/\/$/, '');
    assert.ok(begin.some((b) => pad === b || pad.startsWith(`${b}/`)), `${r.pad}: bij welke module hoort deze route? (src/lib/modules.js)`);
  }
  const ingedeeld = [...RECHTEN_BASIS, ...MODULES.flatMap((m) => m.rechten)];
  assert.deepEqual([...ingedeeld].sort(), [...RECHTEN].sort());
  const taken = new Set();
  for (let u = 0; u < 24; u += 1) for (let d = 1; d <= 7; d += 1) takenVoorUur(u, d).forEach((t) => taken.add(t));
  assert.deepEqual([...taken].sort(), [...new Set([...TAKEN_BASIS, ...MODULES.flatMap((m) => m.taken)])].sort());
});

test('een route die een recht van een module vraagt, hoort ook zelf bij die module', () => {
  for (const r of ROUTES) {
    const m = MODULES.find((x) => x.rechten.includes(r.recht));
    if (m) assert.equal(moduleVanPad(r.pad.replace(/\/$/, '')), m.code, r.pad);
  }
});

test('het langste pad wint: de vergoeding is niet van de officials, en de gewone agendalink van niemand', () => {
  assert.equal(moduleVanPad('/api/officials/vergoeding'), 'vergoedingen');
  assert.equal(moduleVanPad('/api/officials/wedstrijden'), 'officials');
  assert.equal(moduleVanPad('/api/kalender'), 'officials');
  assert.equal(moduleVanPad('/api/kalender/alles'), null);
  assert.equal(moduleVanPad('/api/ploegen'), null);
  assert.equal(moduleVanPad('/api/ploeg/namen'), null);
  assert.equal(moduleVanPad('/api/admin/ploeg/bericht'), 'ploegwerking');
});

test('wat niet zonder een andere module kan, gaat mee uit, en komt vanzelf terug', () => {
  assert.deepEqual([...effectiefUit(['leden'])].sort(), ['leden', 'ploegwerking']);
  assert.deepEqual([...effectiefUit(['officials'])].sort(), ['officials', 'vergoedingen']);
  assert.deepEqual([...effectiefUit([])], []);
  assert.deepEqual(leesGekozen('zalen, bestaat-niet,'), ['zalen']);
  assert.deepEqual(leesGekozen(null), []);
});

// --- rechten -------------------------------------------------------------------

test('de rechten van een module die uit staat, heeft niemand; al de rest blijft', () => {
  for (const m of MODULES) {
    const uit = new Set([m.code]);
    for (const rol of Object.keys(ROLRECHTEN)) {
      const bron = { rollen: [{ rol, team_guid: 'T1' }], ploegenAlsSpeler: rol === 'SPELER' ? ['T1'] : [], ploegenViaKind: rol === 'OUVO' ? ['T1'] : [] };
      const aan = bouwRechten(bron).overzicht();
      const zonder = bouwRechten({ ...bron, modulesUit: uit }).overzicht();
      const verwacht = Object.keys(aan).filter((r) => !m.rechten.includes(r));
      assert.deepEqual(Object.keys(zonder), verwacht, `${rol} zonder ${m.code}`);
    }
  }
});

test('ook wie met een andere rol kijkt, krijgt de module niet terug', () => {
  const echt = bouwRechten({ rollen: [{ rol: 'ADMIN' }], modulesUit: new Set(['officials']) });
  const kijk = beperkTot(echt, 'YOADM', null);
  assert.equal(kijk.mag('officials.beheren'), false);
  assert.equal(kijk.heeftModule('officials'), false);
  assert.equal(kijk.heeftModule('zalen'), true);
  assert.deepEqual(kijk.modulesUit, ['officials']);
});

// --- door de Worker ------------------------------------------------------------

test('elke route van een module die uit staat, antwoordt 404, ook voor een beheerder en ook publiek', async () => {
  const { vraag } = zetKlaar(MODULES.map((m) => m.code).join(','));
  let geteld = 0;
  for (const r of ROUTES) {
    if (!moduleVanPad(r.pad.replace(/\/$/, ''))) continue;
    const uit = await vraag(r.prefix ? `${r.pad}abc.ics` : r.pad, r.methode === 'POST' ? { body: {} } : {});
    assert.deepEqual([uit.status, uit.body.reden], [404, 'module'], `${r.methode} ${r.pad}`);
    geteld += 1;
  }
  assert.ok(geteld > 80, String(geteld));
  // De basis werkt gewoon.
  for (const pad of ['/api/mij', '/api/mij/agenda', '/api/ploegen', '/api/admin/rollen', '/api/admin/teams', '/api/admin/instellingen', '/api/admin/modules', '/api/berichten']) {
    assert.equal((await vraag(pad)).status, 200, pad);
  }
});

test('uitzetten en weer aanzetten: enkel wie de techniek doet, met een regel in het logboek', async () => {
  const { db, vraag } = zetKlaar();
  const zet = (code, aan, wie = 'baas') => vraag('/api/admin/modules', { wie, body: { code, aan } });
  for (const wie of ['coach', 'yoadm', 'fin', 'kind']) assert.equal((await zet('zalen', false, wie)).status, 403, wie);
  assert.equal((await vraag('/api/admin/zalen')).status, 200);
  assert.equal((await zet('zalen', false)).status, 200);
  assert.equal((await vraag('/api/admin/zalen')).status, 404);
  assert.equal((await zet('zalen', false)).status, 200, 'nog eens hetzelfde kan geen kwaad');
  assert.equal((await zet('zalen', true)).status, 200);
  assert.equal((await vraag('/api/admin/zalen')).status, 200);
  assert.equal((await zet('niets', false)).status, 400);
  assert.equal((await zet('zalen', 'ja')).status, 400);
  const log = db._sqlite.prepare(`SELECT wat, details FROM logboek WHERE wat LIKE 'module%' ORDER BY id`).all().map((r) => `${r.wat} ${r.details}`);
  assert.deepEqual(log, ['module uitgezet Zaalbeheer', 'module aangezet Zaalbeheer']);
});

test('een module die op een andere wacht, kan niet eerst aan, en onthoudt haar eigen stand', async () => {
  const { vraag } = zetKlaar();
  const zet = async (code, aan) => vraag('/api/admin/modules', { body: { code, aan } });
  const stand = async () => Object.fromEntries((await vraag('/api/admin/modules')).body.modules.map((m) => [m.code, m]));
  assert.deepEqual((await stand()).leden.neemt_mee, ['Ploegwerking']);
  assert.deepEqual((await stand()).officials.neemt_mee, ['Vergoeding officials']);
  await zet('leden', false);
  let nu = await stand();
  assert.deepEqual([nu.ploegwerking.aan, nu.ploegwerking.wacht_op], [false, ['Ledenbeheer']]);
  const fout = await zet('ploegwerking', true);
  assert.deepEqual([fout.status, fout.body.fout], [400, 'zet eerst Ledenbeheer aan']);
  await zet('leden', true);
  assert.equal((await stand()).ploegwerking.aan, true, 'die had niemand uitgezet');
  await zet('ploegwerking', false);
  await zet('leden', false);
  await zet('leden', true);
  nu = await stand();
  assert.deepEqual([nu.leden.aan, nu.ploegwerking.aan, nu.ploegwerking.wacht_op], [true, false, []], 'die wel');
});

test('Mijn agenda: zonder Ploegwerking enkel de wedstrijden, zonder vraag; zonder officials niets te fluiten', async () => {
  const soorten = async (uit, wie) => (await zetKlaar(uit).vraag('/api/mij/agenda', { wie })).body;
  const alles = await soorten('', 'mama');
  assert.deepEqual(alles.agenda.map((i) => i.soort).sort(), ['fluiten', 'taak', 'training', 'wedstrijd']);
  assert.equal(alles.agenda.find((i) => i.soort === 'wedstrijd').antwoord_kan, true);
  assert.equal(alles.spelers.length, 1);
  const zonder = await soorten('ploegwerking', 'mama');
  assert.deepEqual(zonder.agenda.map((i) => i.soort).sort(), ['fluiten', 'wedstrijd']);
  const w = zonder.agenda.find((i) => i.soort === 'wedstrijd');
  assert.deepEqual([w.antwoord_kan, w.antwoord_tot, w.afspraak, w.vrije_taken], [false, null, null, []]);
  assert.deepEqual([zonder.spelers, zonder.ploegwerking], [[], false], 'geen langere afwezigheid op te geven');
  const geenYo = await soorten('officials', 'mama');
  assert.deepEqual(geenYo.agenda.map((i) => i.soort).sort(), ['taak', 'training', 'wedstrijd']);
  assert.deepEqual(geenYo.te_beantwoorden, []);
  const coach = await soorten('ploegwerking', 'coach');
  assert.deepEqual(coach.begeleiding[0].agenda.map((i) => [i.soort, i.afspraak]), [['wedstrijd', null]]);
});

test('/api/mij: geen kind als official en geen tabblad Mijn club als die modules uit staan', async () => {
  const { vraag } = zetKlaar('officials,kalender');
  const mij = (await vraag('/api/mij', { wie: 'mama' })).body;
  assert.deepEqual(mij.officials_kinderen, []);
  assert.deepEqual([...mij.modules_uit].sort(), ['kalender', 'officials', 'vergoedingen']);
  const tabs = (m, r = mij.rechten) => zichtbareTabbladen(r, { modulesUit: m }).map((t) => t.id);
  assert.ok(!tabs(mij.modules_uit).includes('mijnclub'));
  assert.ok(tabs([]).includes('mijnclub'));
  const yoadm = (await vraag('/api/mij', { wie: 'yoadm' })).body;
  assert.deepEqual(tabs(yoadm.modules_uit, yoadm.rechten), ['mij', 'dagelijksbeheer'], 'enkel nog de eigen wedstrijden');
});

test('zonder Zaalbeheer blijven vakanties bereikbaar, zonder allebei is het tabblad weg', () => {
  const tabs = (uit) => zichtbareTabbladen(bouwRechten({ rollen: [{ rol: 'ADMIN' }], modulesUit: effectiefUit(uit) }).overzicht()).map((t) => t.id);
  assert.ok(tabs(['zalen']).includes('zaalbeheer'));
  assert.ok(!tabs(['zalen', 'ploegwerking']).includes('zaalbeheer'));
  assert.ok(tabs(['officials']).includes('dagelijksbeheer') && !tabs(['officials']).includes('cluboverzicht'));
});

// --- wat vanzelf loopt ---------------------------------------------------------

test('een geplande taak van een module die uit staat, loopt niet en laat geen spoor na', async () => {
  const { db, env } = zetKlaar('ploegwerking,officials');
  await voerGeplandeTakenUit(['afwezigheden', 'herinnering-opgave', 'regio'], db, env);
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM taak_runs').get().n, 0);
  const aan = zetKlaar();
  await voerGeplandeTakenUit(['afwezigheden'], aan.db, aan.env);
  assert.equal(aan.db._sqlite.prepare('SELECT count(*) AS n FROM taak_runs').get().n, 1);
  // Rijtijden dienen twee modules.
  assert.equal(taakLoopt('reistijden', new Set(['zalen'])), true);
  assert.equal(taakLoopt('reistijden', new Set(['zalen', 'ploegwerking'])), false);
  assert.equal(taakLoopt('ping', new Set(MODULES.map((m) => m.code))), true);
});

test('het logboek noemt een taak van een uitgezette module niet stil', async () => {
  for (const [uit, stil] of [['', true], ['officials', false]]) {
    const { db, vraag } = zetKlaar(uit);
    db._sqlite.exec(`INSERT INTO taak_runs (taak, geeindigd, status) VALUES ('regio-sync', datetime('now', '-5 days'), 'ok'), ('teams-sync', datetime('now', '-5 days'), 'ok')`);
    const taken = (await vraag('/api/admin/taken')).body.taken;
    assert.equal(taken.find((t) => t.taak === 'regio-sync').stil, stil, uit);
    assert.equal(taken.find((t) => t.taak === 'teams-sync').stil, true, 'die hoort altijd te lopen');
  }
});

test('een verplaatste wedstrijd: zonder Ploegwerking wel bericht, maar geen vraag en niets over een taak', async () => {
  const lees = async (ploegwerking) => {
    const { db, env } = zetKlaar();
    const id = db._sqlite.prepare('SELECT id FROM wedstrijden').get().id;
    const w = { id, datum: dag(9), begin: '10:00', tegenstander: 'Tienen', locatie_tekst: 'Hal', antwoorden: true, selectie: true, was: { datum: dag(2), begin: '10:00', tegenstander: 'Tienen', locatie_tekst: 'Hal' }, ploeg: { guid: 'T1', naam: 'U12 A', naam_kort: 'U12 A' } };
    const mails = [];
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response('{"id":"1"}'); };
    try { await meldWedstrijden({ db, env }, [w], { officials: false, ploegwerking }); } finally { globalThis.fetch = oud; }
    return mails.map((m) => m.text).join('\n');
  };
  const met = await lees(true);
  assert.match(met, /Zeg opnieuw of je komt/);
  assert.match(met, /Je hebt een taak/);
  const zonder = await lees(false);
  assert.match(zonder, /Deze wedstrijd is gewijzigd/);
  assert.doesNotMatch(zonder, /Zeg opnieuw|een taak|De selectie|ter plaatse/);
});

test('niemand krijgt bericht over een zaal als de club haar zalen niet in de app beheert', async () => {
  assert.equal((await zaalbeheerders(zetKlaar().db)).length, 1);
  assert.deepEqual(await zaalbeheerders(zetKlaar('zalen').db), []);
});

// --- de schermen ---------------------------------------------------------------

test('de welkomstmail zwijgt over wat uit staat', () => {
  const k = { speler: 1, coach: 1, official: 1, finadm: 1 };
  assert.equal(watJeDoet(k).length, 4);
  assert.equal(watJeDoet(k, new Set(['ploegwerking'])).length, 2);
  assert.deepEqual(watJeDoet(k, new Set(['ploegwerking', 'officials', 'vergoedingen'])), []);
  assert.equal(k.coach, 1, 'de rij zelf blijft wat ze was');
});

test('het scherm Modules zegt waarop iets wacht en wat er mee uit gaat', () => {
  const m = { code: 'x', naam: '<b>Naam', uitleg: 'Uitleg.', aan: false, wacht_op: ['Ledenbeheer'], neemt_mee: [] };
  const h = modulesHtml([m, { ...m, code: 'y', aan: true, wacht_op: [] }]);
  assert.match(h, /data-module="x" disabled[\s\S]*Staat uit omdat Ledenbeheer uit staat\./);
  assert.match(h, /data-module="y" checked>/);
  assert.doesNotMatch(h, /<b>Naam/);
  assert.match(uitVraag({ naam: 'Ledenbeheer', neemt_mee: ['Ploegwerking'] }), /^Ledenbeheer uitzetten\? Ploegwerking gaat mee uit/);
  assert.doesNotMatch(uitVraag({ naam: 'Zaalbeheer', neemt_mee: [] }), /mee uit/);
});

test('zonder Ploegwerking toont een ploeg enkel wie erin zit, en leidt niets naar de aanwezigheid', () => {
  const it = { soort: 'wedstrijd', id: 1, team: 'T1', datum: '2026-10-03', uur: '10:00', ploeg: 'U12 A', tegenstander: 'X', thuis: true };
  assert.match(ploegItem(it), /data-naar-aanwezigheid/);
  assert.doesNotMatch(ploegItem(it, false), /data-naar-aanwezigheid/);
  assert.doesNotMatch(spelersTabel([{ id: 'a', voornaam: 'A', achternaam: 'B', bij_bond: 1 }], null, false), /Trainingen/);
  assert.match(lees('public/js/schermen/ploeg.js'), /ploegwerking \? 'programma' : 'spelers'/);
});

test('een rol die enkel bij een uitgezette module hoort, zegt dat ze niets doet', async () => {
  const { vraag } = zetKlaar('officials');
  const r = (await vraag('/api/admin/rollen')).body;
  assert.deepEqual([...r.zonder_werking].sort(), ['YO', 'YOPLUS'], 'YOADM houdt de eigen wedstrijden, FINADM de financiën');
  assert.equal(rollenHtml(r).match(/Doet nu niets/g).length, 2);
  assert.doesNotMatch(rollenHtml({ rollen: [], tellingen: {} }), /Doet nu niets/);
});

test('alles aan is de beginstand: geen rij of een lege rij', () => {
  assert.equal(rechtenWeg(effectiefUit(leesGekozen(''))).size, 0);
  assert.ok(!lees('schema.sql').includes('modules_uit'));
});
