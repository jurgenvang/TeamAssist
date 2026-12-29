// 0.88.0: werken zonder internet (C23, C34), de rondleiding (C20, C37) en de lidkaart (C32).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { bouwRechten } from '../src/lib/rechten.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { opgaveZetten } from '../src/routes/aanwezigheid-opgave.js';
import { vaststellen } from '../src/routes/admin/aanwezigheid-beheer.js';
import { voorkeurenBewaren } from '../src/routes/voorkeuren.js';
import { heeftLidkaart, lidkaart } from '../src/routes/lidkaart.js';
import { mij } from '../src/routes/mij.js';

// --- het toestel -----------------------------------------------------------------

const opslag = new Map();
const maakOpslag = (m) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
globalThis.localStorage = maakOpslag(opslag);
globalThis.sessionStorage = maakOpslag(new Map());

const { api, apiRuw, herneemSessie, afmelden, kijkNet, netstand, stuurDoor, bewaarAls, GEDULD } = await import('../public/js/api.js');
const offline = await import('../public/js/offline.js');
const { balkHtml } = await import('../public/js/schermen/offline.js');
const { voorStraks } = await import('../public/js/schermen/agenda.js');
const { stappenVoor, beginschermStap, toestel } = await import('../public/js/schermen/rondleiding.js');
const { kaartenHtml } = await import('../public/js/schermen/lidkaart.js');

const LIJST = '/api/admin/aanwezigheid?soort=training&activiteit=5';
const wereld = { plat: false, wacht: null, verstuurd: [], antwoord: {} };
globalThis.fetch = async (pad, o = {}) => {
  if (wereld.wacht) await wereld.wacht;
  if (wereld.plat) throw new TypeError('Failed to fetch');
  if (pad.startsWith('/api/sessie/')) return Response.json({ access_token: 't' });
  if (o.method === 'POST') wereld.verstuurd.push([pad, JSON.parse(o.body)]);
  const a = wereld.antwoord[pad] ?? {};
  return Response.json(a.body ?? a, { status: a.status ?? 200 });
};

function begin() {
  opslag.clear();
  bewaarAls(null);
  Object.assign(wereld, { plat: false, verstuurd: [], antwoord: {
    '/api/mij': { body: { persoon: { id: 'coach' } } },
    '/api/mij/agenda': { body: { agenda: [{ soort: 'training', id: 5, voor: { id: 'kind' }, opgave_status: null }] } },
    '/api/admin/trainingen?team=T': { body: { trainingen: [], spelers: 14 } },
    [LIJST]: { body: { spelers: [{ id: 'kind', voornaam: 'K', vaststelling_status: null, opgave_status: 'afwezig', opgave_reden: 'ziek', opgave_toelichting: 'koorts', uitgesloten_reden: 'x' }] } },
  } });
}
const VAST = { soort: 'training', activiteit_id: 5, persoon_id: 'kind', status: 'aanwezig' };

test('zonder internet staat er wat je laatst zag, en vertrekt wat je aanduidde vanzelf', async () => {
  begin();
  for (const p of ['/api/mij', '/api/mij/agenda', '/api/admin/trainingen?team=T', LIJST, '/api/admin/personen']) await api(p);
  wereld.plat = true;
  assert.deepEqual((await api('/api/mij')).body.persoon.id, 'coach');
  assert.deepEqual(await api('/api/admin/personen'), { status: 503, body: { fout: 'geen internet' } });
  assert.ok(!JSON.stringify([...opslag]).match(/koorts|ziek|uitgesloten_reden/), 'geen reden van een ander op het toestel');
  assert.equal(netstand().net, false);

  assert.equal((await api('/api/admin/aanwezigheid/vaststellen', 'POST', { ...VAST, status: 'te_laat' })).status, 200);
  await api('/api/admin/aanwezigheid/vaststellen', 'POST', VAST);
  await api('/api/aanwezigheid/opgave', 'POST', { soort: 'training', activiteit_id: 5, persoon_id: 'kind', status: 'afwezig', reden: 'ziek' });
  assert.equal((await api('/api/admin/selectie', 'POST', {})).status, 503, 'enkel aanduiden kan later');
  assert.equal(netstand().wacht, 2, 'de laatste tik telt');
  assert.equal((await api(LIJST)).body.spelers[0].vaststelling_status, 'aanwezig');
  assert.equal((await api('/api/mij/agenda')).body.agenda[0].opgave_status, 'afwezig');

  wereld.plat = false;
  await api('/api/mij');
  await stuurDoor();
  assert.deepEqual(wereld.verstuurd.map(([p, b]) => [p, b.status, b.leeftijd >= 1]), [['/api/admin/aanwezigheid/vaststellen', 'aanwezig', true], ['/api/aanwezigheid/opgave', 'afwezig', true]]);
  assert.deepEqual([netstand().net, netstand().wacht], [true, 0]);
});

test('wat geweigerd wordt, zegt hij; wat even niet lukt, blijft wachten', async () => {
  begin();
  await api('/api/mij');
  wereld.plat = true;
  await api('/api/admin/aanwezigheid/vaststellen', 'POST', VAST);
  wereld.plat = false;
  wereld.antwoord['/api/admin/aanwezigheid/vaststellen'] = { status: 500, body: {} };
  await stuurDoor();
  assert.equal(netstand().wacht, 1);
  wereld.antwoord['/api/admin/aanwezigheid/vaststellen'] = { status: 409, body: { fout: 'intussen <al> iets' } };
  await stuurDoor();
  assert.deepEqual([netstand().wacht, netstand().mislukt], [0, ['intussen <al> iets']]);
  assert.match(balkHtml(netstand()), /niet bewaard: intussen &lt;al&gt; iets/);
});

test('niets blijft staan na afmelden, voor een ander, na een week, of als je als iemand anders kijkt', async () => {
  begin();
  await api('/api/mij');
  await api('/api/mij/agenda');
  assert.ok(offline.uitGeheugen('/api/mij/agenda'));
  assert.equal(offline.uitGeheugen('/api/mij/agenda', Date.now() + 8 * 86_400_000), null);
  wereld.antwoord['/api/mij'] = { body: { persoon: { id: 'ander' } } };
  await api('/api/mij');
  assert.equal(offline.uitGeheugen('/api/mij/agenda'), null);
  await afmelden();
  assert.equal(offline.uitGeheugen('/api/mij'), null);

  await herneemSessie();
  bewaarAls({ id: 'kind' });
  await api('/api/mij');
  assert.equal(offline.uitGeheugen('/api/mij'), null);
  wereld.plat = true;
  assert.equal((await api('/api/admin/aanwezigheid/vaststellen', 'POST', VAST)).status, 503);
});

test('hoogstens twintig lijsten, en de coach heeft die van vandaag al bij', () => {
  begin();
  offline.onthoud('/api/mij', { persoon: { id: 'coach' } }, 1000);
  for (let i = 1; i <= 23; i++) offline.onthoud(`/api/admin/aanwezigheid?soort=training&activiteit=${i}`, { spelers: [] }, 1000 + i);
  const over = [...Array(23).keys()].map((i) => i + 1).filter((i) => offline.uitGeheugen(`/api/admin/aanwezigheid?soort=training&activiteit=${i}`, 2000));
  assert.deepEqual(over, [...Array(20).keys()].map((i) => i + 4));
  assert.ok(offline.uitGeheugen('/api/mij', 2000));
  const it = (id, datum, status = 'gepland') => ({ soort: 'training', id, datum, status, team: 'T  1' });
  const g = { ploegwerking: true, begeleiding: [{ functie: 'COACH', agenda: [it(1, 'v'), it(2, 'v', 'afgelast'), it(3, 'm')] }, { functie: 'COORD', agenda: [it(4, 'v')] }] };
  assert.deepEqual(voorStraks(g, 'v'), ['/api/ploegen', '/api/admin/trainingen?team=T%20%201', '/api/admin/wedstrijden?team=T%20%201', '/api/admin/aanwezigheid?soort=training&activiteit=1']);
  assert.ok(voorStraks(g, 'v').every(offline.teOnthouden));
  assert.deepEqual(voorStraks({ ...g, ploegwerking: false }, 'v'), []);
  assert.deepEqual(voorStraks(g, 'x'), []);
});

test('de balk zegt van wanneer het is en wat er wacht', () => {
  assert.equal(balkHtml({ net: true, wacht: 0, mislukt: [] }), '');
  assert.match(balkHtml({ net: false, getoondVan: Date.now(), wacht: 2, mislukt: [] }), /Geen internet\. Dit is wat er .* stond\. 2 aanduidingen wachten/);
  assert.match(balkHtml({ net: true, wacht: 1, mislukt: [] }), /1 aanduiding wacht/);
  assert.match(balkHtml({ net: true, traag: true, wacht: 1, mislukt: [] }), /Nog bezig\. Is je internet traag/);
  assert.match(balkHtml({ net: false, traag: true, wacht: 0, mislukt: [] }), /^<span>Geen internet\.<\/span>$/);
});

test('de balk komt zodra het net wegvalt, en niet pas bij de volgende tik (vraag van Jurgen, 0.95.1)', async () => {
  begin();
  const toestel = { onLine: true };
  Object.defineProperty(globalThis, 'navigator', { value: toestel, configurable: true, writable: true });
  await api('/api/mij');
  assert.equal(netstand().net, true);
  toestel.onLine = false;
  await kijkNet();
  assert.equal(netstand().net, false);
  // 'Weer online' zegt een toestel ook bij wifi zonder internet: eerst iets vragen, dan pas geloven.
  toestel.onLine = true;
  wereld.plat = true;
  await kijkNet();
  assert.equal(netstand().net, false);
  wereld.plat = false;
  await kijkNet();
  assert.equal(netstand().net, true);
  // En het scherm luistert er ook naar.
  const bron = readFileSync(new URL('../public/js/schermen/offline.js', import.meta.url), 'utf8');
  assert.match(bron, /addEventListener\('offline', kijkNet\)/);
});

test('duurt een antwoord lang, dan zegt de balk dat er nog iets loopt', async (t) => {
  begin();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let laatDoor;
  await api('/api/mij');
  wereld.wacht = new Promise((r) => { laatDoor = r; });
  const lopend = [api('/api/mij/agenda'), apiRuw('/api/admin/sjabloon?team=T', 'GET')];
  t.mock.timers.tick(GEDULD - 1);
  assert.equal(netstand().traag, false);
  t.mock.timers.tick(1);
  assert.equal(netstand().traag, true);
  laatDoor();
  wereld.wacht = null;
  await Promise.all(lopend);
  assert.equal(netstand().traag, false, 'weg zodra alles er is');
});

test('een bestand downloaden zonder internet: een antwoord, en geen fout die niemand opvangt', async () => {
  begin();
  await api('/api/mij');
  wereld.plat = true;
  const uit = await apiRuw('/api/admin/sjabloon?team=T', 'GET');
  assert.deepEqual([uit.status, JSON.parse(uit.tekst), netstand().net], [503, { fout: 'geen internet' }, false]);
  // Ook als er eerst een token nodig is: de reden is het net, en niet het aanmeldsysteem.
  await afmelden();
  const zonderToken = await apiRuw('/api/admin/sjabloon?team=T', 'GET');
  assert.deepEqual([zonderToken.status, JSON.parse(zonderToken.tekst)], [503, { fout: 'geen internet' }]);
});

test('de service worker: eerst het net, de cache enkel als dat niet antwoordt', async () => {
  const luister = {};
  const cache = new Map();
  const c = { put: async (k, v) => { cache.set(k, v); } };
  let plat = false;
  const net = async (v) => {
    if (plat) throw new TypeError('plat');
    const pad = typeof v === 'string' ? v : new URL(v.url).pathname;
    const r = new Response(pad === '/' ? '<link href="/js/api.js"><link href="/stijl.css"><script src="/js/app.js"></script><a href="/privacy.html"></a><img src="/js/weg.js">' : `inhoud ${pad}`, { status: pad === '/js/weg.js' ? 404 : 200 });
    Object.defineProperty(r, 'type', { value: 'basic' });
    return r;
  };
  new Function('self', 'caches', 'fetch', readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'))(
    { addEventListener: (n, fn) => { luister[n] = fn; }, skipWaiting() {}, location: { origin: 'https://x' } },
    { open: async () => c, match: async (k) => cache.get(k) }, net);
  let klaar;
  luister.install({ waitUntil: (p) => { klaar = p; } });
  await klaar;
  assert.deepEqual([...cache.keys()].sort(), ['/', '/js/api.js', '/js/app.js', '/stijl.css']);
  const haal = (url, mode = 'cors', method = 'GET') => { let uit = null; luister.fetch({ request: { url, mode, method }, respondWith: (p) => { uit = p; } }); return uit; };
  for (const [u, m, w] of [['https://x/api/mij'], ['https://x/privacy.html', 'navigate'], ['https://y/js/api.js'], ['https://x/', 'navigate', 'POST']]) assert.equal(haal(u, m, w), null, u);
  plat = true;
  assert.match(await (await haal('https://x/?open=berichten', 'navigate')).text(), /app\.js/);
  assert.equal(await (await haal('https://x/js/api.js')).text(), 'inhoud /js/api.js');
  await assert.rejects(haal('https://x/js/nieuw.js'), /plat/);
});

// --- de server --------------------------------------------------------------------

const MORGEN = plusDagen(brusselDatum(), 2);
function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', '2026-2027', 1), ('OUD', 'vorig', 0);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, opgave_toegelaten_training) VALUES ('T', 'S', 'Club U12', 'U12', 1), ('T2', 'S', 'Club U14', NULL, 1), ('T', 'OUD', 'Club U10', 'U10', 1);
    INSERT INTO personen (id, voornaam, achternaam, lid_nr) VALUES ('kind', 'Kim', 'K', '123'), ('ouder', 'Oli', 'O', NULL), ('vreemd', 'V', 'V', NULL), ('oud', 'Oud', 'O', NULL);
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('ouder', 'kind');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T', 'S'), ('kind', 'T2', 'S'), ('oud', 'T', 'OUD');
    INSERT INTO instellingen (sleutel, waarde) VALUES ('clubnaam', 'De Club') ON CONFLICT (sleutel) DO UPDATE SET waarde = 'De Club';
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, status) VALUES (5, 'T', 'S', '${MORGEN}', '18:00', '19:00', 'gepland');`);
  const ctx = (id, body) => ({
    db, env: {}, seizoen: { code: 'S', naam: '2026-2027' }, persoon: { ...db._sqlite.prepare('SELECT * FROM personen WHERE id = ?').get(id) },
    rechten: bouwRechten({ rollen: [{ rol: 'COACH', team_guid: 'T' }] }), request: new Request('https://x/', { method: 'POST', body: JSON.stringify(body ?? {}) }),
  });
  return { db, ctx, een: (q) => ({ ...db._sqlite.prepare(q).get() }) };
}

test('een aanduiding van daarstraks haalt een nieuwer antwoord niet in', async () => {
  const { db, ctx, een } = zetKlaar();
  const opgave = async (status, leeftijd) => (await opgaveZetten(ctx('ouder', { soort: 'training', activiteit_id: 5, persoon_id: 'kind', status, reden: status === 'afwezig' ? 'ziek' : null, leeftijd }))).status;
  assert.equal(await opgave('aanwezig', 7200), 200, 'er stond nog niets');
  db._sqlite.exec(`UPDATE aanwezigheden SET opgave_tijdstip = datetime('now', '-1 hour')`);
  assert.equal(await opgave('afwezig', 7200), 409);
  assert.equal(een('SELECT opgave_status AS s FROM aanwezigheden').s, 'aanwezig');
  assert.equal(await opgave('afwezig', 1800), 200);
  assert.equal(await opgave('aanwezig'), 200, 'met internet telt altijd de laatste');

  const vast = async (status, leeftijd) => (await vaststellen(ctx('vreemd', { ...VAST, status, leeftijd }))).status;
  assert.equal(await vast('aanwezig'), 200);
  assert.equal(await vast('afwezig', 600), 409);
  assert.equal(een('SELECT vaststelling_status AS s FROM aanwezigheden').s, 'aanwezig');
  assert.equal(await vast('afwezig'), 200);
});

test('de rondleiding: één keer per persoon, en wat iemand niet heeft, staat er niet in', async () => {
  const { ctx, een } = zetKlaar();
  const stand = async () => (await (await mij(ctx('kind'))).json()).rondleiding;
  assert.equal(await stand(), true);
  await voorkeurenBewaren(ctx('kind', { donkere_modus: 'donker' }));
  assert.equal(await stand(), true, 'een andere keuze telt niet als gezien');
  assert.equal((await voorkeurenBewaren(ctx('kind', { rondleiding: true }))).status, 200);
  assert.equal(await stand(), false);
  const op = een(`SELECT rondleiding_op AS op FROM personen WHERE id = 'kind'`).op;
  await voorkeurenBewaren(ctx('kind', { donkere_modus: 'licht' }));
  assert.equal(een(`SELECT rondleiding_op AS op FROM personen WHERE id = 'kind'`).op, op);
  assert.equal((await (await mij({ ...ctx('ouder'), als: { door: {} } })).json()).rondleiding, false, 'niet als je als hem kijkt');

  const titels = (g) => stappenVoor(g).map((s) => s.titel);
  assert.deepEqual(titels({}), ['Welkom bij TeamAssist', 'Alles van jezelf']);
  assert.deepEqual(titels({ rollen: ['COACH'], ploegen: [1], officials: true, beheer: true }), ['Welkom bij TeamAssist', 'Laat weten of je komt', 'Je ploeg', 'Fluiten en de tafel', 'De club beheren', 'Alles van jezelf']);
  assert.match(stappenVoor({ club: '<b>' })[0].html, /&lt;b&gt;/);
  assert.match(beginschermStap({ iphone: true, telefoon: true }).html, /Safari/);
  assert.match(beginschermStap({ iphone: false, telefoon: true }, true).html, /data-installeer/);
  const venster = (app) => ({ matchMedia: () => ({ matches: app }) });
  assert.deepEqual(toestel({ userAgent: 'x Android x' }, venster(true)), { iphone: false, telefoon: true, app: true });
  assert.deepEqual(toestel({ userAgent: 'Mac', platform: 'MacIntel', maxTouchPoints: 5 }, venster(false)), { iphone: true, telefoon: true, app: false });
});

test('de lidkaart: van jezelf en je kinderen, enkel van dit seizoen', async () => {
  const { db, ctx } = zetKlaar();
  const kaart = async (id) => (await lidkaart(ctx(id))).json();
  assert.deepEqual(await kaart('ouder'), { club: 'De Club', seizoen: '2026-2027', kaarten: [{ naam: 'Kim K', lid_nr: '123', ploegen: ['Club U14', 'U12'] }] });
  for (const [id, ja] of [['kind', true], ['ouder', true], ['vreemd', false], ['oud', false]]) {
    assert.equal(await heeftLidkaart(db, id, 'S'), ja, id);
    assert.equal((await kaart(id)).kaarten.length, ja ? 1 : 0, id);
  }
  assert.match(kaartenHtml({ club: '<C>', seizoen: 's', kaarten: [{ naam: 'N', lid_nr: null, ploegen: ['a', 'b'] }] }), /&lt;C&gt;.*nog niet gekend.*Ploegen/s);
});

test('de licentie: dezelfde in het bestand, in Over TeamAssist en in de README', () => {
  const lees = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  for (const p of ['LICENSE', 'README.md', 'public/index.html']) assert.match(lees(p), /EUPL-1\.2/, p);
  for (const p of ['LICENSE', 'public/index.html']) assert.ok(lees(p).includes('https://github.com/jurgenvang/TeamAssist'), p);
  assert.match(lees('LICENSE-EN.txt'), /^EUROPEAN UNION PUBLIC LICENCE v\. 1\.2/);
});
