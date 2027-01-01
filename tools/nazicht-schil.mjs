// Opent de app altijd in de nieuwste versie, en ook als het net niet antwoordt? (0.95.2, herzien in 0.98.4)
//
// `node --test` ziet dit niet: dit script speelt het na in een echte browser, met een server die
// niet meer antwoordt en met een nieuwe versie op die server.
//
//   node tools/nazicht-schil.mjs          (geeft 1 terug als er iets mis is)
//   TOESTEL=oud                           een iPhone van voor iOS 27: die krijgt geen kopie (0.98.3)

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
/** Zet op de server een volgende versie klaar. `stuk`: één bestand is er nog niet, zoals de eerste minuut na een push. `wacht`: haar sw.js neemt niet over zolang de vorige loopt. */
function nieuweVersie(versie, { stuk = false, wacht = false } = {}) {
  const pas = (naam, fn) => { const pad = join(map, naam); const na = fn(readFileSync(pad, 'utf8')); writeFileSync(pad, na); return kort(na); };
  const pagina = pas('index.html', (x) => x.replace(/(<meta name="versie" content=")[^"]*/, `$1${versie}`));
  const app = pas('js/app.js', (x) => x.replace(/\n\/\/ versie .*$/, '') + `\n// versie ${versie}`);
  // Een service worker zegt nergens waarom een kopie niet lukt: laat hem dat aan de server vertellen.
  pas('sw.js', (x) => x.replace(/self\.skipWaiting\(\)|null \/\* wacht \*\//, wacht ? 'null /* wacht */' : 'self.skipWaiting()').replace('vul().catch(() => {})', "fetch('/diag?vul ' + SET).then(vul).then(() => fetch('/diag?klaar ' + SET), (e) => fetch('/diag?' + encodeURIComponent(String(e)))).catch(() => {})").replace(/toestel-\d[^']+/, `toestel-${versie}`).replace(/("\/": ")\w+/, `$1${pagina}`).replace(/("\/js\/app\.js": ")\w+/, `$1${stuk ? 'nogniet' : app}`));
}

let hangt = false;
let weg = false;
let swHangt = false;
const hangend = [];
// Een toestel geeft na een tijd op. Tot dan houdt WebKit elke volgende vraag naar een nieuwe versie tegen.
const laatLos = () => { hangt = false; for (const s of hangend.splice(0)) s.destroy(); };
// Cloudflare zet live een eigen script in de pagina, telkens met een ander nummer. Ook dan moet de kopie lukken (S113).
let straal = 0;
const metCloudflare = (html) => html.replace('</body>', () => `<script>(function(){window.__CF$cv$params={r:'${++straal}'};var u='/cdn-cgi/challenge-platform/scripts/jsd/main.js?ray=${straal}';})();</script></body>`);
const server = createServer((q, r) => {
  if (swHangt && q.url === '/sw.js') return hangend.push(q.socket);
  if (weg) return q.socket.destroy();
  if (hangt) return hangend.push(q.socket); // Nooit een antwoord: zo is wifi zonder internet.
  const pad = q.url.split('?')[0];
  if (pad === '/diag') { verslag.push(`${decodeURIComponent(q.url.slice(6))} om ${Math.round(performance.now() / 1000)} s`); return r.writeHead(204).end(); }
  if (pad === '/sw.js') verslag.push(`${q.url} om ${Math.round(performance.now() / 1000)} s`);
  if (pad === '/api/config') return r.writeHead(200, { 'content-type': SOORT['.json'] }).end(JSON.stringify({ versie: versieVan() }));
  if (pad.startsWith('/api/')) return r.writeHead(401, { 'content-type': SOORT['.json'] }).end('{"fout":"x"}');
  try {
    const bestand = pad === '/' ? '/index.html' : pad;
    r.writeHead(200, { 'content-type': SOORT[extname(bestand)] ?? 'text/plain', 'cache-control': 'public, max-age=0, must-revalidate' }).end(pad === '/' ? metCloudflare(readFileSync(join(map, bestand), 'utf8')) : readFileSync(join(map, bestand)));
  } catch { r.writeHead(404).end(); }
});
await new Promise((k) => server.listen(0, k));
const url = `http://localhost:${server.address().port}/`;

const verslag = [];
let mis = 0;
const zeg = (goed, tekst) => { if (!goed) mis = 1; console.log(`${goed ? 'goed ' : 'FOUT '} ${tekst}${goed ? '' : ` [${verslag.join(' | ')}]`}`); verslag.length = 0; };
const browser = await playwright[soort].launch();
const context = await browser.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'allow' });
const open = async (grens = 8000) => {
  const p = await context.newPage(); const t = Date.now();
  const ok = await p.goto(url, { waitUntil: 'commit', timeout: grens }).then(() => p.waitForSelector('.topbalk', { timeout: grens })).then(() => true, () => false);
  const ms = Date.now() - t;
  // Klaar is de app pas als het laadwiel weg is.
  const klaar = await p.waitForSelector('#laden', { state: 'hidden', timeout: grens }).then(() => Date.now() - t, () => null);
  return { p, ok, klaar, ms };
};
const versie = (q) => q.$eval('meta[name="versie"]', (m) => m.content);
const vanToestel = (q) => q.$eval('script[type="module"]', (s) => s.src.includes('/bewaard/'));
const sets = (q) => q.evaluate(async () => { const uit = []; for (const n of await caches.keys()) if (/schil|toestel/.test(n) && await (await caches.open(n)).match('/')) uit.push(n); return uit; });
// Chrome laat een nieuwe sw.js soms tot vijf minuten wachten tot de vorige niets meer te doen heeft,
// ook met skipWaiting. De kopie is dan al nieuw, enkel wat 0.98.2 achterliet staat er nog. Dat is pas
// een fout als de nieuwe overnam (0.103.0: zo viel deze proef op GitHub nu en dan om).
const kopieen = async (q) => { const alle = await sets(q); const wacht = await q.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting)); return (wacht ? alle.filter((n) => n.startsWith('toestel-')) : alle).join(); };
const wachtOpKopie = async (q, naam, grens = 15000) => { for (const eind = Date.now() + grens; Date.now() < eind; await q.waitForTimeout(200)) if ((await kopieen(q)) === naam) return true; return false; };
const wachtOpSet = async (q, naam, grens = 15000) => { for (const eind = Date.now() + grens; Date.now() < eind; await q.waitForTimeout(200)) if ((await sets(q)).join() === naam) return true; return false; };
const klaarMetSw = (q) => q.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((k) => setTimeout(() => k(false), 15000))]));
// Waarom komt er geen nieuwe kopie? Welke sw.js is er, en in welke stand (0.99.0).
const standSw = (q) => q.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return `sw: installing ${r?.installing?.state ?? '-'}, waiting ${r?.waiting?.state ?? '-'}, active ${r?.active?.state ?? '-'}; sets ${(await caches.keys()).join()}`; }).catch(String);
const balk = (q, grens) => q.waitForSelector('#versiebalk:not([hidden])', { timeout: grens }).then(() => true, () => false);
const nuOpenen = async (q, v) => { await q.click('#versieknop', { timeout: 3000 }).catch(() => {}); return q.waitForFunction((x) => document.querySelector('meta[name="versie"]')?.content === x, v, { timeout: 10000 }).then(() => true, () => false); };

// Hangt er toch iets, dan liever een duidelijke fout dan tien minuten stilte.
setTimeout(() => { console.log('FOUT  de proef zelf hangt'); process.exit(1); }, 150000).unref();

try {
  // Kent dit toestel de eigen weg niet, dan is er geen kopie.
  const proefpagina = await context.newPage(); await proefpagina.goto(url);
  const bewaart = !oud && (soort !== 'webkit' || await proefpagina.evaluate(() => 'addRoutes' in (globalThis.InstallEvent?.prototype ?? {})));
  console.log(`      ${soort} ${browser.version()}, dit toestel houdt ${bewaart ? 'een' : 'geen'} kopie`);
  // Pas sluiten als sw.js klaar is: WebKit laat een onderbroken installatie soms hangen.
  zeg(await klaarMetSw(proefpagina), 'de service worker raakt klaar bij de eerste start');
  await proefpagina.close();

  let o = await open();
  // Wat 0.98.2 daar achterliet.
  await o.p.evaluate(async () => { await (await caches.open('schil-0.98.2-x')).put('/', new Response('oud')); });
  zeg(await klaarMetSw(o.p), 'en bij de tweede staat hij er nog');
  const eerste = /const SET = '([^']+)/.exec(readFileSync(join(map, 'sw.js'), 'utf8'))[1];
  if (bewaart) zeg(await wachtOpSet(o.p, `schil-0.98.2-x,${eerste}`), 'de kopie komt binnen op de achtergrond');
  await o.p.close();

  // Een nieuwe sw.js die niet overneemt: op GitHub bleef de kopie dan oud (0.98.5, 0.99.0).
  if (bewaart) {
    nieuweVersie('8.9.0', { wacht: true }); o = await open();
    // Wat 0.98.2 achterliet, gaat pas weg als ze overneemt; de vorige kopie wel meteen.
    zeg(await wachtOpSet(o.p, 'schil-0.98.2-x,toestel-8.9.0'), 'wacht de nieuwe service worker, dan vernieuwt de kopie toch');
    await o.p.close();
  }

  // Altijd meteen de nieuwste.
  for (const v of ['9.0.0', '9.0.1']) {
    nieuweVersie(v); o = await open(); await o.p.waitForTimeout(1500);
    zeg(o.klaar !== null && (await versie(o.p)) === v && !(await vanToestel(o.p)), `een nieuwe versie is er bij de eerste start (${v}: ${o.klaar} ms)`);
    zeg(await o.p.isHidden('#versiebalk'), 'en de balk biedt ze niet nog eens aan');
    const vernieuwd = await wachtOpKopie(o.p, bewaart ? `toestel-${v}` : '');
    if (!vernieuwd) verslag.push(await standSw(o.p));
    zeg(vernieuwd, bewaart ? 'daarna is de kopie ook die versie, en de vorige is weg' : 'er blijft geen kopie van vroeger');
    await o.p.close();
  }

  if (bewaart) {
    hangt = true; o = await open(15000);
    zeg(o.ok && (await versie(o.p)) === '9.0.1' && await vanToestel(o.p) && o.ms < 5000, `antwoordt het net niet, dan opent de kopie (${o.ms} ms)`);
    zeg(await o.p.evaluate(() => import(document.querySelector('script[type="module"]').src.replace('app.js', 'schermen/personen.js')).then(() => true, String)) === true, 'ook een scherm dat pas later laadt, komt uit de kopie');
    await o.p.close(); laatLos();

    weg = true; o = await open(15000);
    zeg(o.ok && await vanToestel(o.p) && o.klaar !== null && o.klaar < 6000, `zonder verbinding ook (${o.klaar} ms)`);
    await o.p.close(); weg = false;

    // Niet volledig, zoals de eerste minuut na een push: de vorige kopie blijft.
    nieuweVersie('9.0.2', { stuk: true }); o = await open(); await o.p.waitForTimeout(7500);
    zeg((await versie(o.p)) === '9.0.2' && (await kopieen(o.p)) === 'toestel-9.0.1', 'raakt een kopie niet volledig binnen, dan blijft de vorige');
    await o.p.close();
    hangt = true; o = await open(15000);
    zeg(o.ok && (await versie(o.p)) === '9.0.1' && await vanToestel(o.p), 'en die opent dan zonder antwoord van het net');
    laatLos();
    await o.p.evaluate((ms) => { const n = Date.now; Date.now = () => n.call(Date) + ms; document.dispatchEvent(new Event('visibilitychange')); }, 120000);
    zeg(await balk(o.p, 12000), 'is het net terug, dan zegt de balk dat er een nieuwere is');
    zeg(await nuOpenen(o.p, '9.0.2') && !(await vanToestel(o.p)), 'en Nu openen haalt ze van het net');
    await o.p.close();
  }

  // Eén verzoek om sw.js blijft hangen: dat hield tot 0.98.3 elke nieuwe versie tegen.
  nieuweVersie('9.1.0'); swHangt = true;
  o = await open(); zeg((await versie(o.p)) === '9.1.0' && o.klaar !== null, 'een sw.js die hangt, houdt een nieuwe versie niet tegen'); await o.p.close();
  nieuweVersie('9.1.1'); o = await open();
  zeg((await versie(o.p)) === '9.1.1' && o.klaar !== null, 'en de volgende ook niet');
  swHangt = false; laatLos();

  // De app blijft open op de achtergrond, zoals op een iPhone (0.98.1). Bij het terugkeren is er eerst nog geen net.
  nieuweVersie('9.1.2');
  weg = true;
  await o.p.evaluate((ms) => { const n = Date.now; Date.now = () => n.call(Date) + ms; document.dispatchEvent(new Event('visibilitychange')); }, 120000);
  await o.p.waitForTimeout(500);
  zeg(await o.p.isHidden('#versiebalk'), 'zonder net zegt de app niets over een nieuwe versie');
  weg = false;
  zeg(await balk(o.p, 12000), 'een app die openstond, ziet de nieuwe versie bij het terugkeren');
  zeg(await nuOpenen(o.p, '9.1.2'), 'en Nu openen opent ze');
  await o.p.close();
} finally {
  await browser.close(); server.closeAllConnections(); server.close(); rmSync(map, { recursive: true, force: true });
}
process.exit(mis);
