// Sneller openen (S125, 0.109.0). Wat sneller gaat, mag nooit het antwoord voor iemand anders
// tonen, en een bericht van de server mag geen enkele taal verliezen.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { modules, taalBestand } from '../tools/genereer-preload.mjs';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import worker from '../src/index.js';
import { KOLOM } from '../src/lib/talen.js';
import { vertaalBericht } from '../src/lib/vertalen.js';

const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), 'utf8');
const html = lees('public/index.html');

const maakOpslag = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
let nr = 0;
/** De app, net geopend: elke keer een nieuwe api.js. `status` is wat de server op elk verzoek zegt. */
async function geopend(status = () => 200) {
  globalThis.localStorage = maakOpslag();
  globalThis.sessionStorage = maakOpslag();
  const gevraagd = [];
  globalThis.fetch = async (pad, o = {}) => { gevraagd.push([pad, o.headers ?? {}]); return Response.json({}, { status: status(pad) }); };
  nr += 1;
  return { ...(await import(`../public/js/api.js?sneller${nr}`)), gevraagd, paden: () => gevraagd.map(([p]) => p) };
}

test('wie je bent en je agenda worden één keer vooraf gevraagd, met precies het adres uit index.html', async () => {
  const app = await geopend();
  for (const p of ['/api/mij', '/api/mij/agenda', '/api/mij', '/api/mij/agenda', '/api/berichten']) await app.api(p);
  assert.deepEqual(app.paden(), ['/api/mij?vooraf', '/api/mij/agenda?vooraf', '/api/mij', '/api/mij/agenda', '/api/berichten']);
  for (const p of ['/api/config', '/api/branding', ...app.paden().slice(0, 2)]) assert.ok(html.includes(`<link rel="preload" as="fetch" crossorigin href="${p}">`), p);
  assert.equal(html.match(/rel="preload"/g).length, 4, 'niets wat de app daarna niet gebruikt');
  // Vóór de modules: daarna heeft het geen zin.
  assert.ok(html.indexOf('rel="preload"') < html.indexOf('rel="modulepreload"'));
});

test('wie als een ander kijkt, krijgt nooit het antwoord dat voor hemzelf vooraf gevraagd werd', async () => {
  for (const [hoe, kop] of [[(a) => a.bewaarAls({ id: 'ander' }), 'x-teamassist-als'], [(a) => a.bewaarTestrol({ rol: 'COACH' }), 'x-teamassist-rol']]) {
    const app = await geopend();
    hoe(app);
    await app.api('/api/mij');
    await app.api('/api/mij/agenda');
    assert.deepEqual(app.paden(), ['/api/mij', '/api/mij/agenda']);
    assert.ok(app.gevraagd.every(([, h]) => h[kop]));
    // Ook niet als hij daarna weer zichzelf is: het antwoord is dan oud.
    app.bewaarAls(null); app.bewaarTestrol(null);
    await app.api('/api/mij/agenda');
    assert.equal(app.paden().at(-1), '/api/mij/agenda');
  }
});

test('na aanmelden, na een wijziging of na twintig seconden is het vooraf gevraagde oud', async (t) => {
  // Niet aangemeld: de agenda van vooraf was een weigering, en mag na het aanmelden niet terugkomen.
  let aan = false;
  const weg = await geopend((p) => (aan || p.startsWith('/api/sessie/') ? 200 : 401));
  await weg.api('/api/mij');
  aan = true;
  await weg.api('/api/mij/agenda');
  assert.deepEqual([weg.paden()[0], weg.paden().at(-1)], ['/api/mij?vooraf', '/api/mij/agenda']);

  const link = await geopend();
  await link.meldAan({ link: 'x' });
  await link.api('/api/mij');
  assert.equal(link.paden().at(-1), '/api/mij', 'met een link uit een mail');

  const na = await geopend();
  await na.api('/api/mij');
  await na.api('/api/mij/voorkeuren', 'POST', { taal: 'fr' });
  await na.api('/api/mij/agenda');
  assert.equal(na.paden().at(-1), '/api/mij/agenda');

  const laat = await geopend();
  t.mock.method(performance, 'now', () => 20_001);
  await laat.api('/api/mij');
  assert.deepEqual(laat.paden(), ['/api/mij']);
});

test('de server antwoordt op het adres van vooraf zoals op het gewone, en zonder aanmelding met een weigering', async () => {
  const db = maakDb();
  db._sqlite.exec("INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1); INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('p', 'Petra', 'Voorbeeld', 'p@x.be')");
  const cookie = await koekje(db, 'p@x.be');
  const vraag = (pad, headers = {}) => worker.fetch(new Request(`https://localhost${pad}`, { headers }), { DB: db }, { waitUntil: () => {} });
  for (const pad of ['/api/mij', '/api/mij/agenda']) {
    const [gewoon, vooraf, vreemd] = [await vraag(pad, { cookie }), await vraag(`${pad}?vooraf`, { cookie }), await vraag(`${pad}?vooraf`)];
    assert.deepEqual([vooraf.status, await vooraf.json()], [200, await gewoon.json()], pad);
    assert.equal(vooraf.headers.get('cache-control'), 'no-store');
    assert.equal(vreemd.status, 401);
  }
});

test('wat achter het naammenu zit, houdt het openen niet op', () => {
  const start = modules();
  for (const s of ['lidgeld', 'lidkaart', 'documenten', 'melden', 'mijn-gegevens', 'mijn-vergoeding', 'training-wijzigen']) assert.ok(!start.includes(`/js/schermen/${s}.js`), s);
  assert.ok(start.length < 50, `${start.length} bestanden`);
  // Elk scherm dat app.js uit het menu opent, bestaat daar ook.
  const menu = /export \{([^}]*)\}/.exec(lees('public/js/menu.js'))[1].split(',').map((n) => n.trim());
  const gebruikt = [...lees('public/js/app.js').matchAll(/uitMenu\(\(m\) => m\.(\w+)\(\)\)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(gebruikt)].sort(), menu.sort());
});

test('één bestand per taal, gelijk aan de bron (anders: node tools/genereer-preload.mjs)', () => {
  assert.deepEqual(readdirSync(new URL('../public/js/talen', import.meta.url)).sort(), Object.keys(KOLOM).map((t) => `${t}.js`).sort());
  for (const taal of Object.keys(KOLOM)) assert.equal(lees(`public/js/talen/${taal}.js`), taalBestand(taal));
  assert.match(lees('public/js/talen/fr.js'), /\nniet van deze persoon\|pas de cette personne\n/);
  assert.ok(!modules().some((m) => /talen|vertaal/.test(m)), 'wie Nederlands leest, haalt geen woorden');
});

test('op de server kent elke vertaling alle talen', () => {
  const bron = (map) => readdirSync(new URL(`../${map}`, import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => `${map}/${f}`);
  const mis = bron('src').filter((f) => f !== 'src/lib/vertalen.js' && /from '[^']*public\/js\/vertaal\.js'/.test(lees(f)));
  assert.deepEqual(mis, [], 'neem src/lib/vertalen.js');
  assert.deepEqual(['nl', 'fr', 'en'].map((t) => vertaalBericht('niet van deze persoon', t)), ['niet van deze persoon', 'pas de cette personne', "not this person's"]);
});
