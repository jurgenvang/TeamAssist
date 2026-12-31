// Kleine schermpunten, het cijfer op het icoon en delen (S75, C54 en C55, 0.97.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import worker from '../src/index.js';
import { maakDb } from './d1.mjs';
import { STAPPEN, stappen } from '../public/js/hulp.js';
import { deelTekst, kaart } from '../public/js/kaart.js';
import { item } from '../public/js/schermen/agenda.js';
import { deel, koppelDelen } from '../public/js/delen.js';
import { zetIcoon } from '../public/js/teller.js';

const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), 'utf8');

test('een verkeerd adres geeft een pagina met uitleg, met de juiste status', async () => {
  const bestanden = { '/404': '<h1>Deze pagina bestaat niet</h1>' };
  const env = { DB: maakDb(), ASSETS: { fetch: async (r) => { const p = new URL(r.url).pathname; return bestanden[p] ? new Response(bestanden[p]) : new Response(null, { status: 404 }); } } };
  const vraag = (pad, accept) => worker.fetch(new Request(`https://teamassist.clubassist.org${pad}`, { headers: { accept } }), env, { waitUntil() {} });
  const pagina = await vraag('/oude-link', 'text/html,*/*');
  assert.equal(pagina.status, 404);
  assert.match(await pagina.text(), /Deze pagina bestaat niet/);
  assert.match(pagina.headers.get('content-security-policy'), /default-src 'self'/);
  const plaatje = await vraag('/weg.png', 'image/*');
  assert.deepEqual([plaatje.status, await plaatje.text()], [404, '']);
  assert.match(lees('public/404.html'), /<h1>Deze pagina bestaat niet<\/h1>[\s\S]*lang="fr"[\s\S]*href="\/"/);
});

test('waar een beheerder iets buiten de app moet doen, staat een link naar een kop die bestaat', () => {
  // Zoals GitHub een kop omzet: kleine letters, leestekens weg, spaties worden streepjes.
  const koppen = new Set([...lees('README.md').matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/ /g, '-')));
  for (const [welke, anker] of Object.entries(STAPPEN)) assert.ok(koppen.has(anker), `${welke}: ${anker}`);
  assert.match(stappen('rijtijd'), /href="https:\/\/github\.com\/jurgenvang\/TeamAssist#de-rijtijd/);
  for (const m of lees('public/index.html').matchAll(/TeamAssist#([\w-]+)"/g)) assert.ok(koppen.has(m[1]), m[1]);
  const map = new URL('../public/js/schermen/', import.meta.url);
  const code = readdirSync(map).map((f) => readFileSync(new URL(f, map), 'utf8')).join('\n').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /in de README|zie de README/i);
});

test('een titel voor een schermlezer, en geen kolom zonder naam', () => {
  const html = lees('public/index.html');
  assert.equal(html.match(/<h1[ >]/g).length, 1);
  assert.doesNotMatch(html, /<th><\/th>/);
  assert.match(html, /id="thuisdagblad"[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label/);
});

test('in het donker geen vaste lichte kleuren meer voor nieuws en verplaatst', () => {
  const css = lees('public/stijl.css');
  const blok = css.slice(css.indexOf('.mededeling {'), css.indexOf('.sluit-klein {'));
  assert.doesNotMatch(blok, /#[0-9a-f]{3,6}/i);
  assert.doesNotMatch(css, /\[data-modus="donker"\] \.verplaatst/);
});

const WED = { datum: '2027-03-06', uur: '10:30', ploeg: 'U12 A', tegenstander: 'Bezoekers', thuis: true, locatie: 'Sporthal X' };

test('delen: ploeg, uur en zaal, de thuisploeg eerst', () => {
  assert.equal(deelTekst(WED), 'U12 A – Bezoekers\nza 6 maart om 10:30\nSporthal X\nhttps://www.google.com/maps/search/?api=1&query=Sporthal%20X');
  assert.match(deelTekst({ ...WED, thuis: false }), /^Bezoekers – U12 A\n/);
  assert.equal(deelTekst({ datum: '2027-03-06', ploeg: 'Training U12 A' }), 'Training U12 A\nza 6 maart');
  assert.match(kaart({ ...WED, deel: true }), /data-doorsturen="U12 A – Bezoekers/);
  assert.doesNotMatch(kaart(WED), /data-doorsturen/);
});

test('delen: nooit de naam van een kind, en niet wat niet doorgaat', () => {
  const it = { sleutel: 'wedstrijd-1-a', soort: 'wedstrijd', id: 1, datum: '2099-03-06', uur: '10:30', ploeg: 'U12 A', tegenstander: 'Y', thuis: true, voor: { ik: false, voornaam: 'Lena' }, opgave_status: null, antwoord_kan: true };
  const tekst = item(it).match(/data-doorsturen="([^"]*)"/)[1];
  assert.doesNotMatch(tekst, /Lena/);
  assert.doesNotMatch(item({ ...it, status: 'afgelast' }), /data-doorsturen/);
});

test('delen: het deelvenster, anders het klembord; wegtikken doet niets', async () => {
  const gezien = [];
  const flits = {};
  globalThis.document = { getElementById: () => flits };
  const klembord = { writeText: async (t) => gezien.push(['klembord', t]) };
  assert.equal(await deel('x', { share: async (d) => gezien.push(['venster', d.text]), clipboard: klembord }), 'gedeeld');
  assert.equal(await deel('x', { share: async () => { throw Object.assign(new Error(), { name: 'AbortError' }); }, clipboard: klembord }), 'weg');
  assert.deepEqual(gezien, [['venster', 'x']]);
  assert.equal(await deel('y', { share: async () => { throw new Error('kan niet'); }, clipboard: klembord }), 'gekopieerd');
  assert.deepEqual(gezien.at(-1), ['klembord', 'y']);
  assert.match(flits.innerHTML, /gekopieerd\. Plak ze in een bericht/);
});

test('een onderdeel van een ploeg kiezen opent het deelvenster niet', () => {
  let luister;
  const gedeeld = [];
  globalThis.document = { getElementById: () => null, addEventListener: (s, f) => { luister = f; } };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { share: async (d) => gedeeld.push(d.text) } });
  koppelDelen();
  // Wat closest() vindt: enkel een kenmerk dat echt op de knop staat.
  const tik = (dataset) => luister({ target: { closest: (k) => (`data-${Object.keys(dataset)[0]}` === k.slice(1, -1) ? { dataset } : null) } });
  tik({ deel: 'programma' });
  assert.deepEqual(gedeeld, []);
  tik({ doorsturen: 'Training U12 A' });
  assert.deepEqual(gedeeld, ['Training U12 A']);
});

/** Een cache zoals het toestel hem heeft, gedeeld door de app en sw.js. */
function bak() {
  const rijen = new Map();
  return { open: async (naam) => ({ match: async (p) => (rijen.has(naam + p) ? new Response(rijen.get(naam + p)) : undefined), put: async (p, r) => { rijen.set(naam + p, await r.text()); } }) };
}

test('het cijfer op het icoon: de app zet het, een melding telt erbij, en alles gelezen haalt het weg', async () => {
  const caches = bak();
  const cijfer = [];
  const nav = { setAppBadge: async (n) => cijfer.push(n), clearAppBadge: async () => cijfer.push(0) };
  await zetIcoon(2, { nav, opslag: caches });
  const luister = {};
  const self = { addEventListener: (s, f) => { luister[s] = f; }, navigator: nav, registration: { showNotification: async () => cijfer.push('melding') }, clients: { matchAll: async () => [] } };
  vm.runInNewContext(lees('public/sw.js'), { self, caches, Response, URL, Promise, console });
  let klaar;
  const push = async () => { luister.push({ data: null, waitUntil: (p) => { klaar = p; } }); await klaar; };
  await push();
  await push();
  assert.deepEqual(cijfer.filter((x) => x !== 'melding'), [2, 3, 4]);
  await zetIcoon(0, { nav, opslag: caches });
  await push();
  assert.deepEqual(cijfer.filter((x) => x !== 'melding').slice(3), [0, 1]);
});

test('een toestel dat geen cijfer kent of weigert, toont de melding toch', async () => {
  await zetIcoon(3, { nav: {}, opslag: bak() });
  await zetIcoon(3, { nav: { setAppBadge: async () => { throw new Error('NotAllowedError'); } }, opslag: bak() });
  const luister = {};
  let getoond = 0;
  const self = { addEventListener: (s, f) => { luister[s] = f; }, navigator: {}, registration: { showNotification: async () => { getoond += 1; } }, clients: { matchAll: async () => [] } };
  vm.runInNewContext(lees('public/sw.js'), { self, caches: { open: async () => { throw new Error('vol'); } }, Response, URL, Promise, console });
  let klaar;
  luister.push({ data: null, waitUntil: (p) => { klaar = p; } });
  await klaar;
  assert.equal(getoond, 1);
});

test('de snelkoppelingen op het icoon openen iets wat app.js kent', () => {
  const app = lees('public/js/app.js');
  const { shortcuts } = JSON.parse(lees('public/manifest.json'));
  assert.equal(shortcuts.length, 2);
  for (const s of shortcuts) assert.ok(app.includes(`.get('open') === '${new URL(s.url, 'https://x').searchParams.get('open')}'`), s.url);
});
