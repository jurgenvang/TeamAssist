// Blijft de app werken als de service worker vastloopt? (0.98.3)
//
// Op 30 december 2026 stond de app van Jurgen er op zijn iPhone, met 'Er komt nog geen antwoord',
// terwijl de server en zijn internet werkten. Sinds 0.88.0 luisterde sw.js naar 'fetch', en dan
// wacht elk verzoek op hem. Dit script laat hem met opzet vastlopen en vraagt dan iets op.
//
//   node tools/nazicht-vast.mjs           (geeft 1 terug als er iets mis is)
//   SW=pad/naar/sw.js                     een andere sw.js, om te zien dat deze proef dan rood is

import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

const playwright = createRequire(process.env.PLAYWRIGHT_MAP ?? '/opt/node-tools/node_modules/')('playwright');
const soort = process.env.BROWSER_SOORT ?? 'chromium';
const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const lees = (pad) => readFileSync(new URL(`../public${pad}`, import.meta.url));
const bron = readFileSync(process.env.SW ?? new URL('../public/sw.js', import.meta.url), 'utf8');
const VAST = 12000;
const KLEM = `self.addEventListener('message', (e) => { if (e.data?.type === 'klem') for (const t = Date.now(); Date.now() - t < ${VAST};); });\n`;
// Een toestel dat de eigen weg niet kent.
const OUD = 'if (self.InstallEvent) delete InstallEvent.prototype.addRoutes;\n';

let mis = 0;
const browser = await playwright[soort].launch();
async function proef(naam, voor) {
  const server = createServer((q, r) => {
    const pad = q.url.split('?')[0];
    if (pad === '/api/config') return r.writeHead(200, { 'content-type': SOORT['.json'] }).end('{"versie":"x"}');
    if (pad.startsWith('/api/')) return r.writeHead(401, { 'content-type': SOORT['.json'] }).end('{"fout":"x"}');
    if (pad === '/sw.js') return r.writeHead(200, { 'content-type': SOORT['.js'] }).end(voor + KLEM + bron);
    try { r.writeHead(200, { 'content-type': SOORT[extname(pad)] ?? SOORT['.html'] }).end(lees(pad === '/' ? '/index.html' : pad)); } catch { r.writeHead(404).end(); }
  });
  await new Promise((k) => server.listen(0, k));
  const context = await browser.newContext({ serviceWorkers: 'allow' });
  const p = await context.newPage();
  const url = `http://localhost:${server.address().port}/`;
  await p.goto(url); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  await p.waitForTimeout(2500); await p.reload(); await p.waitForTimeout(1000);
  const uit = await p.evaluate(async () => {
    const vraag = async (pad) => { const t = Date.now(); await fetch(pad, { cache: 'no-store' }).catch(() => {}); return Date.now() - t; };
    const gewoon = await vraag('/api/config?1');
    navigator.serviceWorker.controller.postMessage({ type: 'klem' });
    await new Promise((k) => setTimeout(k, 300));
    const vast = await vraag('/api/config?2');
    return { baas: Boolean(navigator.serviceWorker.controller), gewoon, vast, kent: 'addRoutes' in (globalThis.InstallEvent?.prototype ?? {}) };
  });
  // En de app openen terwijl hij nog vastzit (0.98.4).
  const q = await context.newPage(); const t = Date.now();
  await q.goto(url, { waitUntil: 'commit', timeout: 30000 }); const start = Date.now() - t;
  const goed = uit.baas && uit.vast < 1500 && start < 1500;
  if (!goed) mis = 1;
  console.log(`${goed ? 'goed ' : 'FOUT '} ${naam}: een antwoord na ${uit.vast} ms terwijl de service worker vastzit (anders ${uit.gewoon} ms), en de app opent na ${start} ms`);
  await context.close(); server.closeAllConnections(); server.close();
}
try {
  console.log(`      ${soort} ${browser.version()}`);
  await proef('dit toestel', '');
  // Chrome kent die weg al lang en loopt niet vast: daar blijft een oude versie werken zoals ze was.
  if (soort === 'webkit') await proef('een iPhone van voor iOS 27', OUD);
} finally { await browser.close(); }
process.exit(mis);
