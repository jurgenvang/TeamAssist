// Hoe lang duurt het tot je agenda er staat? (0.111.0, op vraag van Jurgen)
//
// Opent de app in een echte browser, als ouder met een kind in een ploeg, met een nagebootste telefoon
// en een nagebootst net, en legt dat naast `laden-grenzen.json`. Daar staat wat we vroeger maten, en
// hoeveel er mag afgeweken worden. Wat er zonder browser te tellen valt, staat in test/laden-grenzen.test.mjs.
//
//   node --no-warnings tools/meet-laden.mjs             (geeft 1 terug als het trager of zwaarder werd)
//   node --no-warnings tools/meet-laden.mjs --bewaar    zet de grens op wat er nu gemeten wordt
//
// `--bewaar` enkel als het met opzet zwaarder wordt, of als het sneller werd. Schrijf in BACKLOG waarom.
//
// De tijd hangt vooral aan het aantal rondes naar de server: op een zwak net kost elke ronde 300 ms, en dat
// is meer dan de speling. De service worker doet niet mee: die zou de tweede keer verbergen wat het net doet.

import { execFileSync } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http2 from 'node:http2';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { maakDb } from '../test/d1.mjs';
import { koekje } from '../test/aanmelden.mjs';
import worker from '../src/index.js';
import { VERSIE } from '../src/versie.js';
import { gewicht, oordeel } from './laden-oordeel.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_MAP ?? '/opt/node-tools/node_modules/')('playwright');
const KEER = Number(process.env.KEER ?? 5);
const PLAATS = new URL('./laden-grenzen.json', import.meta.url);
const NETTEN = {
  'zwak net': { latency: 300, downloadThroughput: 1.2e6 / 8, uploadThroughput: 5e5 / 8 },
  'goed 4G': { latency: 120, downloadThroughput: 4e6 / 8, uploadThroughput: 2e6 / 8 },
};
const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

// --- Een club met verzonnen gegevens ------------------------------------------------

const db = maakDb();
const dag = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const TEAM = 'BVBL1125G12  1';
db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
  INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd, officials) VALUES ('${TEAM}', '2026-27', 'Ploeg A', 'U12 A', 'G12', 1, 1);
  INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES ('petra', 'Petra', 'Voorbeeld', 'petra@x.be', '1980-01-01'), ('max', 'Milan', 'Voorbeeld', NULL, '2014-05-05');
  INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('petra', 'max');
  INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('max', '${TEAM}', '2026-27')`);
for (let i = 1; i < 15; i += 1) db._sqlite.exec(`INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst) VALUES ('M${i}', '${TEAM}', '2026-27', '${dag(i * 3)}', '10:00', 1, 'Gast ${i}', 'Zaal')`);
const [koek, rest] = (await koekje(db, 'petra@x.be')).split(/=(.*)/s);

// --- De server: http/2 zoals Cloudflare, met gzip en een etag -----------------------

const map = mkdtempSync(join(tmpdir(), 'laden-'));
const [sleutel, bewijs] = [join(map, 'k.pem'), join(map, 'c.pem')];
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', sleutel, '-out', bewijs, '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });

const bewaard = new Map();
function bestand(pad) {
  const naam = pad === '/' ? '/index.html' : pad;
  const plek = new URL(`../public${naam}`, import.meta.url);
  if (!bewaard.has(naam)) {
    if (!existsSync(plek)) return null;
    const ruw = readFileSync(plek);
    const klein = extname(naam) !== '.png';
    bewaard.set(naam, { bytes: klein ? gzipSync(ruw) : ruw, klein, etag: `"${createHash('md5').update(ruw).digest('hex')}"`, soort: SOORT[extname(naam)] ?? 'text/plain' });
  }
  return bewaard.get(naam);
}

let tel;
const opnieuw = () => { tel = { verzoeken: 0, bytes: 0, databank: 0 }; };
opnieuw();
const prepare = db.prepare.bind(db);
db.prepare = (sql) => { tel.databank += 1; return prepare(sql); };

const server = http2.createSecureServer({ key: readFileSync(sleutel), cert: readFileSync(bewijs), allowHTTP1: true }, async (q, r) => {
  try {
    tel.verzoeken += 1;
    const pad = q.url.split('?')[0];
    if (pad.startsWith('/api/')) {
      const stukken = [];
      for await (const s of q) stukken.push(s);
      const kop = new Headers();
      for (const [k, v] of Object.entries(q.headers)) if (!k.startsWith(':')) kop.set(k, v);
      const uit = await worker.fetch(new Request(`https://localhost${q.url}`, { method: q.method, headers: kop, body: stukken.length ? Buffer.concat(stukken) : undefined }), { DB: db, ASSETS: { fetch: async () => new Response('', { status: 404 }) } }, { waitUntil: (w) => w?.catch?.(() => {}) });
      const b = gzipSync(Buffer.from(await uit.arrayBuffer()));
      tel.bytes += b.length;
      await new Promise((k) => setTimeout(k, 40)); // wat de Worker en D1 er live ongeveer over doen
      r.writeHead(uit.status, { ...Object.fromEntries([...uit.headers].filter(([k]) => k !== 'content-length')), 'content-encoding': 'gzip' });
      return r.end(b);
    }
    const f = bestand(pad);
    if (!f) { r.writeHead(404); return r.end(); }
    const kop = { etag: f.etag, 'content-type': f.soort, 'cache-control': 'public, max-age=0, must-revalidate' };
    if (q.headers['if-none-match'] === f.etag) { r.writeHead(304, kop); return r.end(); }
    tel.bytes += f.bytes.length;
    r.writeHead(200, { ...kop, ...(f.klein ? { 'content-encoding': 'gzip' } : {}) });
    return r.end(f.bytes);
  } catch (e) { console.error(e); r.writeHead(500); return r.end(); }
});
await new Promise((k) => server.listen(0, k));
const url = `https://localhost:${server.address().port}/`;

// --- Meten --------------------------------------------------------------------------

// Met `ignoreHTTPSErrors` bewaart Chromium niets, en lijkt de tweede keer even traag als de eerste.
const spki = createHash('sha256').update(new X509Certificate(readFileSync(bewijs)).publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
const browser = await chromium.launch({ args: [`--ignore-certificate-errors-spki-list=${spki}`] });
const midden = (rij) => [...rij].sort((a, b) => a - b)[Math.floor(rij.length / 2)];

async function meet(net) {
  const tijden = { eerst: [], daarna: [] };
  const uit = {};
  for (let i = 0; i < KEER; i += 1) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await context.addCookies([{ name: koek, value: rest.split(';')[0], url, secure: true }]);
    for (const keer of ['eerst', 'daarna']) {
      const p = await context.newPage();
      p.on('pageerror', (e) => { console.log(`FOUT  ${e.message}`); process.exitCode = 1; });
      const cdp = await context.newCDPSession(p);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, ...NETTEN[net] });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      opnieuw();
      const begin = performance.now();
      await p.goto(url, { waitUntil: 'commit' });
      await p.waitForFunction(() => /Gast 1\b/.test(document.body.innerText), null, { polling: 20, timeout: 60000 });
      tijden[keer].push(Math.round(performance.now() - begin));
      await p.waitForTimeout(600); // wat na de agenda nog komt, telt mee in de aantallen
      uit[keer] = { verzoeken: tel.verzoeken, kB: Math.round(tel.bytes / 1024), databank: tel.databank };
      await p.close();
    }
    await context.close();
  }
  for (const keer of ['eerst', 'daarna']) uit[keer].ms = midden(tijden[keer]);
  return uit;
}

setTimeout(() => { console.log('FOUT  de meting zelf hangt'); process.exit(1); }, 240000).unref();
const grenzen = existsSync(PLAATS) ? JSON.parse(readFileSync(PLAATS, 'utf8')) : null;
try {
  const meting = {};
  for (const net of Object.keys(NETTEN)) meting[net] = await meet(net);
  if (process.argv.includes('--bewaar')) {
    const speling = grenzen?.speling ?? { ms: '10%', kB: 8, verzoeken: 2, databank: 2 };
    writeFileSync(PLAATS, `${JSON.stringify({ versie: VERSIE, speling, gewicht: gewicht(), meting }, null, 2)}\n`);
    console.log(`bewaard als grens, versie ${VERSIE}`);
  } else {
    let regels = oordeel(meting, grenzen);
    // Een computer die even iets anders deed, is geen trage app: pas een fout als het twee keer na elkaar zo is.
    for (const net of new Set(regels.filter((r) => r.mis && r.wat === 'ms').map((r) => r.net))) {
      console.log(`      ${net}: te traag, nog een keer gemeten`);
      const tweede = await meet(net);
      for (const keer of ['eerst', 'daarna']) meting[net][keer].ms = Math.min(meting[net][keer].ms, tweede[keer].ms);
    }
    regels = oordeel(meting, grenzen);
    for (const r of regels) console.log(`${r.mis ? 'FOUT ' : 'goed '} ${r.tekst}`);
    if (regels.some((r) => r.mis)) { process.exitCode = 1; console.log(`\nVergeleken met versie ${grenzen.versie}. Is het met opzet? Dan: node --no-warnings tools/meet-laden.mjs --bewaar, en in BACKLOG waarom.`); }
  }
} finally {
  await browser.close();
  server.close();
  rmSync(map, { recursive: true, force: true });
}
process.exit();
