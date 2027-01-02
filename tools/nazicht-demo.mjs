// De demo in de browser (S110, 0.114.0): het wachtwoord, de rollen, en elk tabblad van elke rol.
//
//   node tools/nazicht-demo.mjs <map> [breedte] [licht|donker] [taal]
//
// Door de echte Worker, met de club DEMO uit src/clubs.js. Elke oproep naar buiten telt als een fout.
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { maakDb } from '../test/d1.mjs';
import { DEMO } from '../src/clubs.js';
import { maakWorker } from '../src/index.js';
import { maakDemoSql } from './nieuwe-club.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_MAP ?? '/opt/node-tools/node_modules/')('playwright');
const PUBLIEK = fileURLToPath(new URL('../public', import.meta.url));
const SOORT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const [map = '/tmp/demo', breedte = '390', modus = 'licht', taal = 'nl'] = process.argv.slice(2);
mkdirSync(map, { recursive: true });
const fouten = [];
const WACHTWOORD = 'nazicht';

globalThis.fetch = async (u) => { fouten.push(`naar buiten: ${u?.url ?? u}`); return new Response('{}'); };
const db = maakDb({ metSchema: false });
db._sqlite.exec(maakDemoSql(readFileSync(new URL('../schema-kaal.sql', import.meta.url), 'utf8')));
const env = {
  DB_DEMO: db, DEMO_WACHTWOORD: WACHTWOORD,
  ASSETS: { fetch: async (v) => {
    const pad = new URL(v.url).pathname;
    const f = join(PUBLIEK, pad === '/' ? 'index.html' : pad);
    return existsSync(f) ? new Response(readFileSync(f), { headers: { 'content-type': SOORT[extname(f)] ?? 'application/octet-stream' } }) : new Response('', { status: 404 });
  } },
};
const worker = maakWorker([DEMO]);
const geweigerd = new Set();
const server = http.createServer(async (q, r) => {
  const stukken = []; for await (const s of q) stukken.push(s);
  const a = await worker.fetch(new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, ...(stukken.length ? { body: Buffer.concat(stukken) } : {}) }), env, { waitUntil: () => {} });
  if (a.status >= 400) geweigerd.add(`${a.status} ${q.method} ${q.url.split('?')[0]}`);
  r.writeHead(a.status, [...a.headers].flat()); r.end(Buffer.from(await a.arrayBuffer()));
});
await new Promise((k) => server.listen(0, k));

const browser = await chromium.launch();
const c = await browser.newContext({ viewport: { width: Number(breedte), height: 844 }, colorScheme: modus === 'donker' ? 'dark' : 'light', serviceWorkers: 'block' });
if (taal !== 'nl') await c.addInitScript((t) => { localStorage.setItem('teamassist-taal', t); localStorage.setItem('teamassist-taal-gekozen', t); }, taal);
c.setDefaultTimeout(8000);
const p = await c.newPage();
p.on('pageerror', (e) => fouten.push(`script: ${e.message}`));
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) fouten.push(m.text()); });
let n = 0;
const foto = async (naam) => {
  await p.waitForTimeout(500);
  const breed = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (breed > 1) fouten.push(`${naam}: ${breed} px te breed`);
  n += 1;
  await p.screenshot({ path: join(map, `${breedte}-${modus}-${taal}-${String(n).padStart(2, '0')}-${naam}.png`), fullPage: true });
};
await p.goto(`http://localhost:${server.address().port}/`);
await p.waitForSelector('#demowachtwoord').catch(async () => {
  console.log(`geen scherm met het wachtwoord; fouten: ${JSON.stringify(fouten)}; geweigerd: ${[...geweigerd]}`);
  await p.screenshot({ path: join(map, 'vast.png') });
  process.exit(1);
});
if (await p.isVisible('#aanmelden')) fouten.push('het gewone aanmeldscherm staat er ook');
await foto('wachtwoord');
await p.fill('#demowachtwoord', 'fout'); await p.click('#demoform button'); await p.waitForSelector('#demomelding.fout:not([hidden])');
await foto('wachtwoord-fout');
await p.fill('#demowachtwoord', WACHTWOORD); await p.click('#demoform button'); await p.waitForSelector('[data-demorol]');
await foto('rollen');
if (/null|undefined/.test(await p.innerText('#demo'))) fouten.push('er staat null op het scherm met de rollen');
for (const rol of await p.$$eval('[data-demorol]', (k) => k.map((x) => x.dataset.demorol))) {
  await p.click(`[data-demorol=${rol}]`);
  await p.waitForSelector('#demobalk', { timeout: 8000 });
  await p.waitForTimeout(600);
  if (await p.locator('a[href*="vblweb.wisseq.eu"]:visible').count()) fouten.push(`${rol}: een link naar een wedstrijd die de bond niet kent`);
  const open = await p.$$eval('[id$=scherm]:not([hidden])', (x) => x.filter((e) => e.getClientRects().length).map((e) => e.id));
  if (open.length) fouten.push(`${rol}: er staat meteen iets over het scherm: ${open}`);
  const tabs = await p.$$eval('#navigatie button', (k) => k.filter((x) => x.getClientRects().length).map((x) => x.textContent.trim()));
  for (const [i, tab] of tabs.entries()) {
    await p.evaluate((k) => [...document.querySelectorAll('#navigatie button')].filter((x) => x.getClientRects().length)[k]?.click(), i);
    await foto(`${rol}-${tab.toLowerCase().replace(/[^a-z]+/g, '-')}`);
  }
  console.log(`${rol}: ${tabs.join(', ')}`);
  await p.click('#demobalk button');
  await p.waitForSelector('[data-demorol]');
}
await p.click('#demoterug'); await p.waitForSelector('#demomelding:not([hidden])');
await foto('teruggezet');
console.log(`geweigerd: ${[...geweigerd].join(' · ')}\nfouten: ${JSON.stringify(fouten)}`);
await browser.close(); server.closeAllConnections(); server.close();
process.exitCode = fouten.length ? 1 : 0;
