// Tijdelijk: waardoor blijft de rij van updates in WebKit vastzitten?
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const playwright = createRequire(process.env.PLAYWRIGHT_MAP ?? '/opt/node-tools/node_modules/')('playwright');
const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const map = fileURLToPath(new URL('../public', import.meta.url));
const kort = (x) => createHash('sha256').update(x).digest('hex').slice(0, 16);
const br = await playwright[process.env.BROWSER_SOORT ?? 'chromium'].launch();
const slaap = (ms) => new Promise((k) => setTimeout(k, ms));
async function geval(naam, doe) {
  const T = Date.now(); const log = []; const zeg = (x) => log.push(`${((Date.now() - T) / 1000).toFixed(1)} ${x}`);
  const st = { v: '1', stuk: false, etag: false, simpel: false };
  const maak = () => {
    const pagina = readFileSync(join(map, 'index.html'), 'utf8').replace(/(<meta name="versie" content=")[^"]*/, `$1${st.v}`);
    const sw = readFileSync(join(map, 'sw.js'), 'utf8').replace(/schil-[^']+/, `schil-${st.v}`).replace(/("\/": ")\w+/, `$1${st.stuk ? 'nogniet' : kort(pagina)}`)
      .replace('self.registration.active ? vul()', st.simpel ? 'self.registration.active ? Promise.resolve()' : `self.registration.active ? fetch('/diag?begin-${st.v}').then(vul).then(() => fetch('/diag?klaar-${st.v}'), (e) => fetch('/diag?' + encodeURIComponent(String(e))).then(() => { throw e; }))`);
    return { pagina, sw };
  };
  const hangend = [];
  st.los = () => { for (const s of hangend) s.destroy(); };
  const server = createServer(async (q, r) => {
    const pad = q.url.split('?')[0];
    if (st.hangt?.test(pad)) { zeg(`hangt ${pad}`); hangend.push(q.socket); return; }
    if (st.traag && /^\/js\//.test(pad)) await slaap(st.traag);
    if (pad === '/diag') { zeg(decodeURIComponent(q.url.slice(6))); return r.writeHead(204).end(); }
    if (pad === '/api/config') return r.writeHead(200, { 'content-type': SOORT['.json'] }).end(JSON.stringify({ versie: st.v }));
    if (pad.startsWith('/api/')) return r.writeHead(401, { 'content-type': SOORT['.json'] }).end('{"fout":"x"}');
    if (pad === '/sw.js') { zeg('sw.js gevraagd'); return r.writeHead(200, { 'content-type': SOORT['.js'], 'cache-control': 'public, max-age=0, must-revalidate' }).end(maak().sw); }
    if (pad === '/') return r.writeHead(200, { 'content-type': SOORT['.html'], 'cache-control': 'public, max-age=0, must-revalidate' }).end(maak().pagina);
    try { r.writeHead(200, { 'content-type': SOORT[extname(pad)] ?? 'text/plain', 'cache-control': 'public, max-age=0, must-revalidate' }).end(readFileSync(join(map, pad))); } catch { r.writeHead(404).end(); }
  });
  await new Promise((k) => server.listen(0, k));
  const c = await br.newContext({ viewport: { width: 390, height: 780 } });
  const open = async (ms) => { const p = await c.newPage(); await p.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'commit' }); await slaap(ms); return p; };
  const klaar = (p) => p.evaluate(async () => { const r = await Promise.race([fetch('/api/config').then((x) => x.status), new Promise((k) => setTimeout(() => k('HANGT'), 4000))]); return `laden weg: ${document.querySelector('#laden').hidden}, api ${r}`; });
  const kijk = (p) => p.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration('/');
    const s = () => ['installing', 'waiting', 'active'].filter((k) => r?.[k]).map((k) => `${k}:${r[k].state}`).join(' ');
    const u = await Promise.race([r.update().then(() => 'goed', String), new Promise((k) => setTimeout(() => k('NIETS'), 5000))]);
    const na = s(); await new Promise((k) => setTimeout(k, 2500));
    return `pagina ${document.querySelector('meta[name=versie]').content}, update ${u}, ${na} -> ${s()}, balk ${!document.querySelector('#versiebalk').hidden}`;
  });
  try {
    for (let i = 0; i < 2; i++) { const p = await open(3500); await p.close(); }
    await doe({ st, open, kijk, klaar, zeg });
  } catch (e) { zeg(`STUK ${e.message.split('\n')[0]}`); }
  console.log(`== ${naam}\n   ${log.join('\n   ')}`);
  await c.close(); server.close();
}
await Promise.all([
  geval('G traag binnen, halverwege dicht', async ({ st, open, kijk, klaar, zeg }) => { st.v = '2'; st.traag = 300; const p = await open(3500); zeg('dicht'); await p.close(); await slaap(3000); for (let i = 0; i < 2; i++) { const q = await open(7000); zeg(await klaar(q)); zeg(await kijk(q)); await q.close(); } }),
  geval('H sw.js hangt één keer, verbinding blijft open', async ({ st, open, kijk, klaar, zeg }) => { st.v = '2'; st.hangt = /^.sw.js$/; const p = await open(3000); await p.close(); st.hangt = null; for (let i = 0; i < 2; i++) { const q = await open(3500); zeg(await klaar(q)); zeg(await kijk(q)); await q.close(); } st.los(); zeg('verbinding weg'); await slaap(500); const q = await open(3500); zeg(await kijk(q)); }),
  geval('I alles hangt één keer openen, daarna goed', async ({ st, open, kijk, klaar, zeg }) => { st.v = '2'; st.hangt = /./; const p = await open(3000); await p.close(); st.hangt = null; for (let i = 0; i < 2; i++) { const q = await open(3500); zeg(await klaar(q)); zeg(await kijk(q)); await q.close(); } }),
  geval('J nieuwe versie staat klaar, bestanden hangen tijdens overnemen', async ({ st, open, klaar, zeg }) => { st.v = '2'; const p = await open(3500); await p.close(); const q = await open(6000); zeg(await klaar(q)); await q.close(); }),
]);
await br.close(); process.exit();
