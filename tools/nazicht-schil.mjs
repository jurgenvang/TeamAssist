// Opent de app, ook als het net niet antwoordt? (0.95.2)
//
// Op 29 december 2026 bleef de app op de iPhone van Jurgen zwart. sw.js wachtte toen op het
// net zonder grens. `node --test` ziet zoiets niet: dit script speelt het na in een echte
// browser, met een server die niet meer antwoordt en met een nieuwe versie op die server.
//
//   node tools/nazicht-schil.mjs          (geeft 1 terug als er iets mis is)
//   TOESTEL=oud                           een iPhone van voor iOS 27: die bewaart de app niet (0.98.3)

import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const playwright = createRequire(process.env.PLAYWRIGHT_MAP ?? '/opt/node-tools/node_modules/')('playwright');
// Een iPhone draait op WebKit, en dat gaat anders om met een service worker dan Chrome (0.98.2).
const soort = process.env.BROWSER_SOORT ?? 'chromium';
const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

const map = mkdtempSync(join(tmpdir(), 'schil-'));
cpSync(fileURLToPath(new URL('../public', import.meta.url)), map, { recursive: true });
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const oud = process.env.TOESTEL === 'oud';
// Zo kent ook een nieuwere browser de eigen weg niet, en is het toestel er een dat niets bewaart.
if (oud) { const pad = join(map, 'sw.js'); writeFileSync(pad, 'if (self.InstallEvent) delete InstallEvent.prototype.addRoutes;\n' + readFileSync(pad, 'utf8').replace('self.navigator?.userAgent', `'${IPHONE}'`).replace('self.navigator.userAgent', `'${IPHONE}'`)); }
const versieVan = () => /<meta name="versie" content="([^"]*)"/.exec(readFileSync(join(map, 'index.html'), 'utf8'))?.[1] ?? '';

const kort = (x) => createHash('sha256').update(x).digest('hex').slice(0, 16);
/** Zet op de server een volgende versie klaar. `stuk`: één bestand is er nog niet, zoals de eerste minuut na een push. */
function nieuweVersie(versie, { stuk = false } = {}) {
  const pas = (naam, fn) => { const pad = join(map, naam); const na = fn(readFileSync(pad, 'utf8')); writeFileSync(pad, na); return kort(na); };
  const pagina = pas('index.html', (x) => x.replace(/(<meta name="versie" content=")[^"]*/, `$1${versie}`));
  const app = pas('js/app.js', (x) => x.replace(/\n\/\/ versie .*$/, '') + `\n// versie ${versie}`);
  // Een service worker zegt nergens waarom hij niet klaar raakt: laat hem dat aan de server vertellen.
  pas('sw.js', (x) => x.replace('self.registration.active ? vul()', "self.registration.active ? fetch('/diag?begin').then(vul).then(() => fetch('/diag?klaar'), (e) => fetch('/diag?' + encodeURIComponent(String(e))).then(() => { throw e; }))").replace(/schil-[^']+/, `schil-${versie}`).replace(/("\/": ")\w+/, `$1${pagina}`).replace(/("\/js\/app\.js": ")\w+/, `$1${stuk ? 'nogniet' : app}`));
}

let hangt = false;
let weg = false;
let swHangt = false;
const hangend = [];
// Een toestel geeft na een tijd op. Tot dan houdt WebKit elke volgende vraag naar een nieuwe versie tegen.
const laatLos = () => { hangt = false; for (const s of hangend.splice(0)) s.destroy(); };
const server = createServer((q, r) => {
  if (swHangt && q.url === '/sw.js') return hangend.push(q.socket);
  if (weg) return q.socket.destroy();
  if (hangt) return hangend.push(q.socket); // Nooit een antwoord: zo is wifi zonder internet.
  const pad = q.url.split('?')[0];
  if (pad === '/diag') { verslag.push(decodeURIComponent(q.url.slice(6))); return r.writeHead(204).end(); }
  if (pad === '/sw.js') verslag.push(`${q.url} om ${Math.round(performance.now() / 1000)} s`);
  if (pad === '/api/config') return r.writeHead(200, { 'content-type': SOORT['.json'] }).end(JSON.stringify({ versie: versieVan() }));
  if (pad.startsWith('/api/')) return r.writeHead(401, { 'content-type': SOORT['.json'] }).end('{"fout":"x"}');
  try {
    const bestand = pad === '/' ? '/index.html' : pad;
    r.writeHead(200, { 'content-type': SOORT[extname(bestand)] ?? 'text/plain', 'cache-control': 'public, max-age=0, must-revalidate' }).end(readFileSync(join(map, bestand)));
  } catch { r.writeHead(404).end(); }
});
await new Promise((k) => server.listen(0, k));
const url = `http://localhost:${server.address().port}/`;

const verslag = [];
let mis = 0;
const zeg = (goed, tekst) => { if (!goed) mis = 1; console.log(`${goed ? 'goed ' : 'FOUT '} ${tekst}${goed ? '' : ` [${verslag.join(' | ')}]`}`); verslag.length = 0; };
const browser = await playwright[soort].launch();
let context = await browser.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'allow' });
const open = async (grens = 4000) => {
  const p = await context.newPage(); const t = Date.now();
  const ok = await p.goto(url, { waitUntil: 'commit', timeout: grens }).then(() => p.waitForSelector('.topbalk', { timeout: grens })).then(() => true, () => false);
  // De balk komt van het toestel zelf. Klaar is de app pas als het laadwiel weg is.
  const klaar = await p.waitForSelector('#laden', { state: 'hidden', timeout: grens }).then(() => Date.now() - t, () => null);
  return { p, ok, klaar, ms: Date.now() - t };
};
// Zelf blijven vragen: waitForFunction neemt een belofte al voor waar.
const bewaard = async (p, grens = 15000) => {
  for (const eind = Date.now() + grens; Date.now() < eind; await p.waitForTimeout(100)) {
    if (await p.evaluate(async () => { for (const n of await caches.keys()) if (await (await caches.open(n)).match('/')) return true; return false; })) return;
  }
  zeg(false, 'de set raakt niet volledig op het toestel');
};

const KLAAR = Symbol('klaar');
/** Een toestel dat de app niet bewaart: elke start komt van het net, en een oude set moet weg. */
async function zonderBewaren() {
  const versie = (q) => q.$eval('meta[name="versie"]', (m) => m.content);
  const bakken = (q) => q.evaluate(async () => (await caches.keys()).filter((n) => /schil/.test(n)).length);
  let o = await open();
  // Wat 0.98.2 daar achterliet.
  await o.p.evaluate(async () => { await (await caches.open('schil-0.98.2-x')).put('/', new Response('oud')); });
  await o.p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  await o.p.close();
  for (const v of ['9.0.0', '9.0.1']) {
    nieuweVersie(v); o = await open(); await o.p.waitForTimeout(4000);
    zeg(o.klaar !== null && (await versie(o.p)) === v, `een nieuwe versie is er bij de eerste start (${v}: ${o.klaar} ms)`);
    zeg(await o.p.isHidden('#versiebalk'), 'en de balk biedt ze niet nog eens aan');
    zeg(await bakken(o.p) === 0, 'er blijft geen oude set op het toestel');
    if (v === '9.0.0') await o.p.close();
  }
  // De app blijft open op de achtergrond.
  nieuweVersie('9.0.2');
  await o.p.evaluate((ms) => { const n = Date.now; Date.now = () => n.call(Date) + ms; document.dispatchEvent(new Event('visibilitychange')); }, 120000);
  await o.p.waitForSelector('#versiebalk:not([hidden])', { timeout: 25000 }).catch(() => {});
  zeg(await o.p.isVisible('#versiebalk'), 'een app die openstond, ziet de nieuwe versie');
  await o.p.click('#versieknop', { timeout: 3000 }).catch(() => {});
  await o.p.waitForFunction(() => document.querySelector('meta[name="versie"]')?.content === '9.0.2', null, { timeout: 8000 }).catch(() => {});
  zeg((await versie(o.p)) === '9.0.2', 'en Nu openen opent ze');
  await o.p.close();
}

try {
  // Kent dit toestel de eigen weg niet, dan is er niets bewaard en niets om over te nemen.
  const proefpagina = await context.newPage(); await proefpagina.goto(url);
  const bewaart = !oud && (soort !== 'webkit' || await proefpagina.evaluate(() => 'addRoutes' in (globalThis.InstallEvent?.prototype ?? {})));
  console.log(`      ${soort} ${browser.version()}, dit toestel bewaart de app ${bewaart ? 'wel' : 'niet'}`);
  await context.close(); context = await browser.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'allow' });
  if (!bewaart) { await zonderBewaren(); throw KLAAR; }
  let { p } = await open();
  await bewaard(p); await p.waitForFunction(() => navigator.serviceWorker.controller); await p.close();
  hangt = true;
  let o = await open();
  zeg(o.ok, `zonder antwoord van het net opent de app (${o.ms} ms)`);
  zeg(await o.p.evaluate(() => fetch('/js/schermen/personen.js').then((x) => x.ok)).catch(() => false), 'ook een scherm dat pas later laadt, komt van het toestel');
  await o.p.close();
  laatLos();

  const eigen = (q) => q.$eval('meta[name="versie"]', (m) => m.content);
  const begin = versieVan();
  nieuweVersie('9.0.0', { stuk: true });
  for (let i = 1; i <= 2; i += 1) { o = await open(); await o.p.waitForTimeout(1500); zeg(o.ok && (await eigen(o.p)) === begin && await o.p.isHidden('#versiebalk'), `een onvolledige nieuwe versie neemt niet over (${i})`); await o.p.close(); }

  nieuweVersie('9.0.1');
  o = await open();
  zeg((await eigen(o.p)) === begin, 'de vorige versie opent meteen');
  await o.p.waitForSelector('#versiebalk:not([hidden])', { timeout: 15000 }).catch(() => {});
  zeg(await o.p.isVisible('#versiebalk'), 'daarna zegt de balk dat er een nieuwe klaarstaat');
  if (mis) {
    // Waarom niet? Wat de browser er zelf van zegt.
    console.log('     ', JSON.stringify(await o.p.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration('/');
      const stand = () => ['installing', 'waiting', 'active'].filter((k) => r?.[k]).map((k) => `${k}:${r[k].state}`).join(' ');
      const uit = { zichtbaar: document.visibilityState, baas: Boolean(navigator.serviceWorker.controller), voor: stand(), cache: r?.updateViaCache, geregeld: performance.getEntriesByType('resource').length };
      const wacht = (ms) => new Promise((k) => setTimeout(() => k(`niets na ${ms} ms`), ms));
      uit.update = await Promise.race([r?.update().then(() => 'goed', String), wacht(6000)]);
      uit.na = stand();
      uit.opnieuw = await Promise.race([navigator.serviceWorker.register('/sw.js').then(() => 'goed', String), wacht(6000)]);
      uit.anders = await Promise.race([navigator.serviceWorker.register('/sw.js?x=1').then(() => 'goed', String), wacht(6000)]);
      await wacht(4000);
      uit.dan = stand();
      uit.set = /const SET = '([^']+)/.exec(await (await fetch('/sw.js', { cache: 'no-store' })).text())?.[1];
      uit.bakken = await caches.keys();
      return uit;
    })), verslag.join(' | '));
  }
  await o.p.close();
  hangt = true;
  o = await open(8000); await o.p.waitForFunction(() => document.querySelector('meta[name="versie"]')?.content === '9.0.1', null, { timeout: 5000 }).catch(() => {});
  zeg(o.ok && (await eigen(o.p)) === '9.0.1', 'de volgende keer opent de nieuwe versie, ook zonder antwoord van het net');
  zeg((await o.p.evaluate(() => caches.keys())).filter((n) => /schil/.test(n)).length === 1, 'de vorige versie is opgeruimd');
  await o.p.close();
  laatLos();

  nieuweVersie('9.0.2');
  o = await open(); await o.p.waitForSelector('#versiebalk:not([hidden])', { timeout: 15000 }).catch(() => {});
  await o.p.click('#versieknop', { timeout: 3000 }).catch(() => {});
  await o.p.waitForFunction(() => document.querySelector('meta[name="versie"]')?.content === '9.0.2', null, { timeout: 8000 }).catch(() => {});
  zeg((await eigen(o.p)) === '9.0.2', 'Nu openen opent de nieuwe versie');
  await o.p.close();

  // De app blijft open op de achtergrond, zoals op een iPhone (0.98.1). Bij het terugkeren is er eerst nog geen net.
  o = await open();
  // De browser kijkt na het openen zelf ook nog eens: wacht tot dat voorbij is.
  await o.p.waitForTimeout(4000);
  nieuweVersie('9.0.3');
  const terug = (later) => o.p.evaluate((ms) => { const n = Date.now; Date.now = () => n.call(Date) + ms; document.dispatchEvent(new Event('visibilitychange')); }, later);
  weg = true; await terug(120000); await o.p.waitForTimeout(500);
  zeg(await o.p.isHidden('#versiebalk'), 'zonder net zegt de app niets over een nieuwe versie');
  weg = false;
  await o.p.waitForSelector('#versiebalk:not([hidden])', { timeout: 12000 }).catch(() => {});
  zeg(await o.p.isVisible('#versiebalk'), 'een app die openstond, ziet de nieuwe versie bij het terugkeren');
  await o.p.click('#versieknop', { timeout: 3000 }).catch(() => {});
  await o.p.waitForFunction(() => document.querySelector('meta[name="versie"]')?.content === '9.0.3', null, { timeout: 8000 }).catch(() => {});
  zeg((await eigen(o.p)) === '9.0.3', 'en Nu openen opent ze');
  await o.p.close();

  // Wat Jurgen op 30 december 2026 zag: de app stond er, maar bleef laden. Vooral bij het overnemen van een versie.
  for (let i = 5; i <= 9; i += 1) {
    nieuweVersie(`9.1.${i}`);
    o = await open(); await o.p.waitForSelector('#versiebalk:not([hidden])', { timeout: 10000 }).catch(() => {}); await o.p.close();
    o = await open(12000);
    await o.p.waitForFunction((v) => document.querySelector('meta[name="versie"]')?.content === v, `9.1.${i}`, { timeout: 8000 }).catch(() => {});
    const klaar = await o.p.waitForSelector('#laden', { state: 'hidden', timeout: 12000 }).then(() => true, () => false);
    zeg(klaar && (await eigen(o.p)) === `9.1.${i}`, `na het overnemen raakt de app klaar (${i - 4}: ${o.klaar} ms)`);
    await o.p.close();
  }

  // Eén verzoek om sw.js blijft hangen: de browser wacht er met elke volgende controle op (0.98.2).
  nieuweVersie('9.2.0');
  swHangt = true; o = await open(); await o.p.waitForTimeout(2500); await o.p.close(); swHangt = false;
  o = await open();
  zeg((await eigen(o.p)) === '9.1.9', 'de vorige versie werkt gewoon door als sw.js bleef hangen');
  await o.p.waitForSelector('#versiebalk:not([hidden])', { timeout: 18000 }).catch(() => {});
  zeg(await o.p.isVisible('#versiebalk'), 'raakt de nieuwe versie niet binnen, dan komt de balk toch');
  await o.p.click('#versieknop', { timeout: 3000 }).catch(() => {});
  await o.p.waitForFunction(() => document.querySelector('meta[name="versie"]')?.content === '9.2.0', null, { timeout: 8000 }).catch(() => {});
  zeg((await eigen(o.p)) === '9.2.0', 'en Nu openen haalt ze van het net');
  await o.p.close(); laatLos();

  nieuweVersie('9.0.4', { stuk: true });
  for (let i = 0; i < 4; i += 1) { o = await open(); await o.p.waitForTimeout(700); if (i < 3) await o.p.close(); }
  zeg((await eigen(o.p)) === '9.0.4', 'raakt een versie nooit volledig binnen, dan komt de app weer van het net');
  await o.p.close();
} catch (fout) {
  if (fout !== KLAAR) throw fout;
} finally {
  await browser.close(); server.closeAllConnections(); server.close(); rmSync(map, { recursive: true, force: true });
}
process.exit(mis);
