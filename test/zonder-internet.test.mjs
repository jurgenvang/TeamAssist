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

const { api, apiRuw, afmelden, kijkNet, netstand, stuurDoor, bewaarAls, haalConfig, BIJ_OPENEN, EERST_NET, GEDULD, TWEEDE_POGING, VOLGENDE_POGING, ZEG_LAAT, vergeetGemist } = await import('../public/js/api.js');
const offline = await import('../public/js/offline.js');
const { balkHtml, isRustig } = await import('../public/js/schermen/offline.js');
const { voorStraks } = await import('../public/js/schermen/agenda.js');
const { stappenVoor, beginschermStap, toestel } = await import('../public/js/schermen/rondleiding.js');
const { kaartenHtml } = await import('../public/js/schermen/lidkaart.js');

const LIJST = '/api/admin/aanwezigheid?soort=training&activiteit=5';
const wereld = { plat: false, wacht: null, verstuurd: [], antwoord: {} };
globalThis.fetch = async (adres, o = {}) => {
  const pad = adres.replace('?vooraf', ''); // hetzelfde verzoek, vertrokken uit index.html (0.109.0)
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
  assert.match(balkHtml({ net: false, zonderInternet: true, getoondVan: Date.now(), wacht: 2, mislukt: [] }), /Geen internet\. Je ziet de gegevens van vandaag \d\d:\d\d\. 2 aanduidingen wachten/);
  assert.match(balkHtml({ net: false, getoondVan: Date.now() - 2 * 86_400_000, wacht: 0, mislukt: [] }), /Geen verbinding met de app\. Je ziet de gegevens van \w+dag \d\d:\d\d\.</, 'het internet kan gewoon werken');
  assert.match(balkHtml({ net: true, laat: true, getoondVan: Date.now(), wacht: 0, mislukt: [] }), /^<span>Vernieuwen … Je ziet de gegevens van vandaag [^<]*<\/span>$/);
  assert.match(balkHtml({ net: true, laat: true, traag: true, getoondVan: Date.now(), wacht: 0, mislukt: [] }), /Vernieuwen lukt nog niet\..*blijft het proberen.*data-opnieuw/);
  assert.match(balkHtml({ net: true, wacht: 1, mislukt: [] }), /1 aanduiding wacht/);
  assert.deepEqual([{ net: true, laat: true }, { net: false }, { net: true, gemist: true }, { net: true, mislukt: ['x'] }].map((s) => isRustig({ mislukt: [], gemist: false, ...s })), [true, false, false, false]);
  assert.match(balkHtml({ net: true, traag: true, wacht: 1, mislukt: [] }), /langer dan gewoonlijk\. Je hoeft niets te doen/);
  assert.match(balkHtml({ net: false, zonderInternet: true, traag: true, wacht: 0, mislukt: [] }), /^<span>Geen internet\.<\/span>$/);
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
  // Een antwoord dat nog onderweg was, zet de balk niet weer af (0.95.2).
  assert.equal((await api('/api/mij')).status, 200);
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

// Op 30 december 2026 bleef de app laden terwijl de server gewoon antwoordde: één verzoek hing op het toestel.
const even = () => new Promise((r) => setImmediate(r));

/** Een app die net geopend wordt: elk bestand van api.js begint opnieuw. */
let vers = 0;
const geopend = () => import(`../public/js/api.js?open=${vers += 1}`);

test('bij het openen staat er na één seconde wat er laatst stond, en vult de app aan zodra het er is', async (t) => {
  begin();
  for (const p of ['/api/mij', '/api/mij/agenda']) await api(p);
  await haalConfig();
  const a = await geopend();
  const echt = globalThis.fetch;
  const laat = [];
  globalThis.dispatchEvent = (e) => laat.push(e.type);
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() + 120_000 });
  const vertrokken = [];
  let laatDoor;
  const poort = new Promise((r) => { laatDoor = r; });
  try {
    // De eerste keren hangt elk verzoek voor altijd, zoals het op een iPhone gebeurt.
    globalThis.fetch = async (adres, o) => {
      const pad = adres.replace('?vooraf', '');
      vertrokken.push(pad);
      if (vertrokken.filter((x) => x === pad).length <= 2 && o?.method !== 'POST') return new Promise(() => {});
      await poort;
      return echt(pad, o);
    };
    let config = null;
    let mij = null;
    let agenda = null;
    const lopend = [a.haalConfig().then((c) => { config = c; }), a.api('/api/mij').then((u) => { mij = u; }), a.api('/api/mij/agenda').then((u) => { agenda = u; })];
    t.mock.timers.tick(BIJ_OPENEN - 1);
    await even();
    assert.deepEqual([config, mij, agenda], [null, null, null], 'eerst een kans voor het net');
    t.mock.timers.tick(1);
    await Promise.all(lopend);
    assert.equal(mij.body.persoon.id, 'coach');
    assert.ok(config);
    assert.equal(a.netstand().laat, false, 'komt het er meteen achteraan, dan flitst er niets');
    t.mock.timers.tick(ZEG_LAAT);
    assert.match(balkHtml(a.netstand()), /Vernieuwen … Je ziet de gegevens van/);
    assert.equal(vertrokken.length, 3);
    t.mock.timers.tick(TWEEDE_POGING - BIJ_OPENEN - ZEG_LAAT);
    assert.equal(vertrokken.length, 6, 'een tweede poging');
    t.mock.timers.tick(VOLGENDE_POGING);
    assert.equal(vertrokken.length, 9, 'en nog een');
    assert.match(balkHtml(a.netstand()), /Vernieuwen lukt nog niet/);
    wereld.antwoord['/api/mij/agenda'] = { body: { agenda: [{ soort: 'training', id: 6 }] } };
    laatDoor();
    for (let i = 0; i < 8; i += 1) await even();
    assert.equal(balkHtml(a.netstand()), '');
    assert.equal(laat.filter((x) => x === 'teamassist-laat').length, 1);
    // Het scherm vernieuwt zich met wat net binnenkwam, zonder het nog eens te vragen.
    const nu = vertrokken.length;
    assert.equal((await a.api('/api/mij/agenda')).body.agenda[0].id, 6);
    assert.equal(vertrokken.length, nu);
    const [, gemeld] = wereld.verstuurd.find(([p]) => p === '/api/mij/toestelfout');
    assert.match(gemeld.uitleg, /^\/api\/(mij|config|mij\/agenda) · derde poging na 20 s · in de browser/);
    // Na een wijziging wel opnieuw.
    await a.api('/api/aanwezigheid/opgave', 'POST', {});
    await a.api('/api/mij/agenda');
    assert.ok(vertrokken.length > nu + 1);
  } finally {
    globalThis.fetch = echt;
    delete globalThis.dispatchEvent;
  }
});

test('was er niets veranderd, dan tekent het scherm zich niet opnieuw; wie afgemeld is, ziet dat wel', async (t) => {
  for (const [antwoord, keren] of [[null, 0], [{ status: 401, body: {} }, 1]]) {
    begin();
    await api('/api/mij');
    const a = await geopend();
    const echt = globalThis.fetch;
    const laat = [];
    globalThis.dispatchEvent = (e) => laat.push([e.type, e.status]);
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let laatDoor;
    const poort = new Promise((r) => { laatDoor = r; });
    globalThis.fetch = async (pad, o) => { if (pad.startsWith('/api/sessie/')) return new Response('{}', { status: 401 }); await poort; return echt(pad, o); };
    try {
      const lopend = a.api('/api/mij');
      t.mock.timers.tick(BIJ_OPENEN);
      assert.equal((await lopend).body.persoon.id, 'coach');
      if (antwoord) wereld.antwoord['/api/mij'] = antwoord;
      laatDoor();
      for (let i = 0; i < 8; i += 1) await even();
      assert.deepEqual(laat.filter(([x]) => x === 'teamassist-laat').map(([, s]) => s), keren ? [401] : []);
      // Later, met de app al open, krijgt het net meer tijd: dan kan er intussen iets gewijzigd zijn.
      if (!antwoord) {
        await a.api('/api/x', 'POST', {});
        globalThis.fetch = () => new Promise(() => {});
        let uit = null;
        a.api('/api/mij').then((u) => { uit = u; });
        t.mock.timers.tick(BIJ_OPENEN); await even();
        assert.equal(uit, null);
        t.mock.timers.tick(EERST_NET); await even();
        assert.ok(uit);
      }
    } finally {
      globalThis.fetch = echt;
      delete globalThis.dispatchEvent;
      t.mock.timers.reset();
    }
  }
});

test('werd de app gesloten terwijl het hing, dan komt het de volgende keer in het logboek', async () => {
  begin();
  opslag.set('teamassist.traag', JSON.stringify({ pad: '/api/config', begin: 1, lading: 5, versie: '0.98.2' }));
  await api('/api/mij');
  assert.deepEqual(wereld.verstuurd.map(([p, b]) => [p, b.uitleg]), [['/api/mij/toestelfout', '/api/config · nooit een antwoord · in de browser · v0.98.2']]);
  assert.ok(!opslag.has('teamassist.traag'), 'één keer');
  // Nog bezig in deze keer openen: nog niets te zeggen.
  opslag.set('teamassist.traag', JSON.stringify({ pad: '/api/config', begin: 1, lading: performance.timeOrigin, versie: '0.98.2' }));
  await api('/api/mij');
  assert.equal(wereld.verstuurd.length, 1);
});

test('iets van de bond ophalen gebeurt nooit twee keer omdat het traag is', async (t) => {
  begin();
  await api('/api/mij');
  const echt = globalThis.fetch;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const vertrokken = [];
  globalThis.fetch = (pad) => { vertrokken.push(pad); return new Promise(() => {}); };
  api('/api/admin/bond/ophalen');
  t.mock.timers.tick(30_000);
  globalThis.fetch = echt;
  assert.equal(vertrokken.length, 1);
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

// --- de app zelf op het toestel (0.95.2) --------------------------------------------
// In een echte browser: tools/nazicht-schil.mjs.

const SW = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8').replace(/const GEDULD = \d+/, 'const GEDULD = 40');
function werker({ actief = null, sets = new Map(), net, ua = '', weg = false }) {
  const luister = {};
  const gedaan = [];
  const open = async (naam) => {
    if (!sets.has(naam)) sets.set(naam, new Map());
    const m = sets.get(naam);
    return { put: async (k, v) => { m.set(k, v); }, match: async (k) => m.get(k)?.clone() };
  };
  new Function('self', 'caches', 'fetch', SW)(
    { addEventListener: (n, fn) => { luister[n] = fn; }, skipWaiting: async () => gedaan.push('over'), clients: { claim: async () => gedaan.push('claim') }, registration: { active: actief }, location: { origin: 'https://x' }, navigator: { userAgent: ua }, InstallEvent: weg ? class { addRoutes() {} } : class {} },
    { open, keys: async () => [...sets.keys()], delete: async (n) => sets.delete(n) }, net);
  const doe = (naam, meer = {}) => { let p; luister[naam]({ waitUntil: (x) => { p = x; }, ...meer }); return p; };
  const haal = (url, { mode = 'cors', method = 'GET', ...meer } = {}) => { let uit = null; luister.fetch({ request: { url, mode, method }, clientId: 'a', ...meer, respondWith: (p) => { uit = p; } }); return uit; };
  return { doe, haal, sets, gedaan, luistert: 'fetch' in luister };
}
const echt = async (v) => {
  const pad = typeof v === 'string' ? v : new URL(v.url).pathname;
  return new Response(readFileSync(new URL(`../public${pad === '/' ? '/index.html' : pad}`, import.meta.url)), { headers: { 'content-type': 'x/y', 'content-encoding': 'gzip', 'content-security-policy': 'streng' } });
};
const nooit = () => new Promise(() => {});

const SETNAAM = /const SET = '([^']+)/.exec(SW)[1];
const start = { mode: 'navigate' };

test('de service worker: eerst het net, de kopie enkel als er geen antwoord komt (0.98.4)', async () => {
  let net = echt;
  const w = werker({ net: (v) => net(v) });
  await w.doe('install');
  assert.deepEqual([w.gedaan, w.sets.size], [['over'], 0], 'meteen klaar: wie meldingen aanzet, wacht hierop');
  await w.doe('message', { data: { type: 'vul' } });
  assert.deepEqual([...w.sets.keys()], [SETNAAM]);

  net = async () => new Response('van het net');
  assert.equal(await (await w.haal('https://x/?open=berichten', start)).text(), 'van het net');
  for (const [hoe, n] of [['hangt', nooit], ['weg', async () => { throw new TypeError('weg'); }], ['kapot', async () => new Response('', { status: 503 })]]) {
    net = n;
    const pagina = await w.haal('https://x/', start);
    const html = await pagina.text();
    assert.match(html, /<title>TeamAssist/, hoe);
    assert.deepEqual([pagina.headers.get('content-security-policy'), pagina.headers.get('content-encoding')], ['streng', null]);
    // Alles wat ze laadt, komt uit dezelfde kopie.
    assert.ok(html.includes(`<script type="module" src="/bewaard/${SETNAAM}/js/app.js">`) && html.includes(`href="/bewaard/${SETNAAM}/stijl.css"`));
    assert.ok(!/(href|src)="\/(js|stijl)/.test(html));
  }
  net = nooit;
  assert.match(await (await w.haal(`https://x/bewaard/${SETNAAM}/js/werk.js`)).text(), /export/);
  for (const [u, o] of [['https://x/api/mij'], ['https://x/privacy.html', start], ['https://y/js/api.js'], ['https://x/', { ...start, method: 'POST' }], ['https://x/js/api.js'], ['https://x/stijl.css']]) assert.equal(w.haal(u, o), null, u);
});

test('elke verwijzing in de app is relatief: anders mengt de kopie zich met het net', () => {
  for (const pad of Object.keys(JSON.parse(/const BESTANDEN = (\{[\s\S]*?\});/.exec(SW)[1])).filter((n) => n.endsWith('.js'))) {
    assert.ok(!/(from|import\()\s*['"`]\//.test(readFileSync(new URL(`../public${pad}`, import.meta.url), 'utf8')), pad);
  }
});

test('de service worker: een kopie telt pas als ze volledig is, en tot dan blijft de vorige (0.98.4)', async () => {
  const vorige = () => new Map([['schil-0.98.3-x', new Map()], ['toestel-0.1.0-x', new Map([['/', new Response('vorige')]])], ['iets-anders', new Map()]]);
  for (const stuk of [async (v) => (v === '/js/app.js' ? new Response('vorige versie') : echt(v)), async (v) => (v === '/js/app.js' ? new Response('', { status: 404 }) : echt(v))]) {
    let net = stuk;
    const w = werker({ actief: {}, net: (v) => net(v), sets: vorige() });
    await w.doe('install');
    assert.deepEqual(w.gedaan, ['over'], 'een kopie die niet lukt, houdt een nieuwe versie niet tegen');
    await w.doe('activate');
    assert.deepEqual([...w.sets.keys()], ['toestel-0.1.0-x', 'iets-anders'], 'die van voor 0.98.4 gaan weg');
    await w.doe('message', { data: { type: 'vul' } });
    net = nooit;
    assert.equal(await (await w.haal('https://x/', start)).text(), 'vorige');
    // De volgende keer lukt het wel.
    net = echt;
    await w.doe('message', { data: { type: 'vul' } });
    assert.deepEqual([...w.sets.keys()].sort(), ['iets-anders', SETNAAM]);
  }
  const leeg = werker({ net: async () => { throw new TypeError('weg'); } });
  await assert.rejects(leeg.haal('https://x/', start), /weg/);
});

test('de kopie heeft enkel de taal van dit toestel, en een nieuwe taal komt er later bij (0.109.0)', async () => {
  const talen = (w) => [...w.sets.get(SETNAAM).keys()].filter((p) => p.includes('/talen/'));
  const w = werker({ net: echt });
  await w.doe('message', { data: { type: 'vul', taal: 'nl' } });
  assert.deepEqual([talen(w), w.sets.get(SETNAAM).has('/')], [[], true]);
  await w.doe('message', { data: { type: 'vul', taal: 'fr' } });
  assert.deepEqual(talen(w), ['/js/talen/fr.js']);
  const meteen = werker({ net: echt });
  await meteen.doe('message', { data: { type: 'vul', taal: 'en' } });
  assert.deepEqual(talen(meteen), ['/js/talen/en.js']);
});

// Zoals Cloudflare het live in de pagina zette, ingekort.
const VAN_CLOUDFLARE = `<script>(function(){function c(){d.innerHTML="window.__CF$cv$params={r:'a730',t:'MTc5'};var u='/cdn-cgi/challenge-platform/scripts/jsd/main.js?ray=a730';"}})();</script>`;
test('de service worker: een script van Cloudflare in de pagina houdt de kopie niet tegen, iets anders wel (0.105.0)', async () => {
  const met = (voor) => async (v) => (v === '/' ? new Response((await (await echt(v)).text()).replace('</body>', () => `${voor}</body>`)) : echt(v));
  const w = werker({ net: met(VAN_CLOUDFLARE) });
  await w.doe('message', { data: { type: 'vul' } });
  const pagina = await w.sets.get(SETNAAM).get('/').text();
  assert.ok(pagina.includes('<title>TeamAssist') && !pagina.includes('cdn-cgi'), 'de kopie is de pagina zoals wij ze maakten');
  // Een ander script, of iets dat er enkel op lijkt: dan is het onze pagina niet.
  for (const vreemd of ['<script>slecht()</script>', `<script>slecht()</script>${VAN_CLOUDFLARE}`, `${VAN_CLOUDFLARE}<p>x</p>`]) {
    const ander = werker({ net: met(vreemd) });
    await ander.doe('message', { data: { type: 'vul' } });
    assert.equal(ander.sets.get(SETNAAM)?.size ?? 0, 0, vreemd.slice(0, 40));
  }
});

// In een echte browser, met een service worker die vastzit: tools/nazicht-vast.mjs.
test('de service worker houdt nooit een verzoek tegen: een eigen weg, of helemaal niet luisteren (0.98.3)', async () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
  const chrome = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
  for (const [ua, weg, luistert] of [[iphone, false, false], [iphone, true, true], [chrome, false, true], ['Firefox/140', false, true]]) assert.equal(werker({ net: echt, ua, weg }).luistert, luistert, `${ua} ${weg}`);
  let wegen;
  const nieuw = werker({ actief: {}, net: echt, ua: iphone, weg: true });
  await nieuw.doe('install', { addRoutes: async (r) => { wegen = r; throw new Error('kan niet'); } });
  assert.deepEqual(wegen.map((r) => [r.condition.urlPattern, r.source]), [['/bewaard/*', 'fetch-event'], ['/', 'race-network-and-fetch-handler'], ['/*', 'network']]);
  assert.deepEqual(nieuw.gedaan, ['over'], 'lukt die weg niet, dan toch installeren');
  const oud = werker({ actief: {}, net: nooit, ua: iphone, sets: new Map([['schil-0.98.2-x', new Map()], ['toestel-0.98.4-x', new Map()]]) });
  await oud.doe('install');
  await oud.doe('activate');
  assert.deepEqual([oud.gedaan, oud.sets.size], [['over', 'claim'], 0]);
  assert.equal(oud.doe('message', { data: { type: 'vul' } }), undefined);
});

test('de balk: enkel als de server een andere versie heeft, en Nu openen herlaadt (0.98.4)', async () => {
  const bewaar = Object.fromEntries(['document', 'location', 'setTimeout'].map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]));
  const zet = (n, w) => Object.defineProperty(globalThis, n, { value: w, configurable: true, writable: true });
  let nr = 0;
  const laad = async (zichtbaar = 'visible') => {
    const s = { balk: { hidden: true }, knop: {}, herladen: 0, later: [] };
    zet('document', { visibilityState: zichtbaar, querySelector: () => ({ content: '1.0.0' }), getElementById: (id) => (id === 'versiebalk' ? s.balk : s.knop) });
    zet('location', { reload: () => { s.herladen += 1; } });
    zet('setTimeout', (fn) => s.later.push(fn));
    s.kijk = (await import(`../public/js/schil.js?kijk${nr += 1}`)).kijkVersie;
    return s;
  };
  try {
    for (const [server, verborgen] of [['1.0.0', true], [undefined, true], ['1.1.0', false]]) {
      const s = await laad(); await s.kijk(async () => server);
      assert.equal(s.balk.hidden, verborgen, String(server));
      if (!verborgen) { s.knop.onclick(); assert.equal(s.herladen, 1); }
    }
    let gevraagd = 0;
    let s = await laad('hidden'); await s.kijk(async () => { gevraagd += 1; }); assert.equal(gevraagd, 0);
    s = await laad(); await s.kijk(async () => { gevraagd += 1; }); await s.kijk(async () => { gevraagd += 1; }); assert.equal(gevraagd, 1, 'hoogstens één keer per minuut');
    // Nog geen net: telt niet mee, en nog één keer.
    s = await laad();
    let kan = false;
    const server = async () => { if (!kan) throw new Error('weg'); return '1.1.0'; };
    await s.kijk(server);
    assert.deepEqual([s.balk.hidden, s.later.length], [true, 1]);
    kan = true; await s.later[0]();
    assert.equal(s.balk.hidden, false);
  } finally {
    for (const [n, d] of Object.entries(bewaar)) if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n];
  }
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
  assert.equal(await heeftLidkaart(db, 'ouder', 'S'), false, 'standaard staat ze niet in het menu (S105)');
  db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('lidkaart_tonen', '1')`);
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

test('de kopie wordt gevraagd aan de actieve service worker, ook als de pagina nog niet gekoppeld is (0.98.4)', async () => {
  const bewaar = Object.fromEntries(['document', 'window', 'navigator', 'setTimeout'].map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]));
  const zet = (n, w) => Object.defineProperty(globalThis, n, { value: w, configurable: true, writable: true });
  try {
    const gevraagd = []; const later = []; const luister = {};
    zet('document', { visibilityState: 'hidden', querySelector: () => ({ content: '1.0.0' }), addEventListener: () => {} });
    zet('window', { addEventListener: (n, fn) => { luister[n] = fn; } });
    zet('setTimeout', (fn) => later.push(fn));
    zet('navigator', { serviceWorker: { controller: null, ready: Promise.resolve({ active: { postMessage: (b) => gevraagd.push(`${b.type} ${b.taal}`) } }), addEventListener: (n, fn) => { luister[n] = fn; }, register: async () => { throw new Error('hangt'); } } });
    (await import('../public/js/schil.js?vul')).koppelSchil(async () => '1.0.0');
    await luister.load();
    assert.deepEqual(gevraagd, [], 'de app openen gaat voor');
    await later.shift()();
    luister.controllerchange(); await later.shift()();
    assert.deepEqual(gevraagd, ['vul nl', 'vul nl'], 'ook opnieuw als een nieuwe sw.js overneemt');
  } finally {
    for (const [n, d] of Object.entries(bewaar)) if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n];
  }
});
