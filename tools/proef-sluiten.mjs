// Tijdelijk: laat WebKit een installatie hangen als de pagina meteen sluit, en opent de app dan nog?
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
const pw = createRequire(process.env.PLAYWRIGHT_MAP ?? '/opt/node-tools/node_modules/')('playwright');
const SOORT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const b = await pw[process.env.BROWSER_SOORT ?? 'chromium'].launch();
setTimeout(() => { console.log('proef hangt'); process.exit(0); }, 80000).unref();
await Promise.all([0, 100, 300].map(async (wacht) => {
  const s = createServer((q, r) => { const pad = q.url.split('?')[0]; if (pad.startsWith('/api/')) return r.writeHead(pad === '/api/config' ? 200 : 401, { 'content-type': 'application/json' }).end('{"versie":"x"}'); try { const f = pad === '/' ? '/index.html' : pad; r.writeHead(200, { 'content-type': SOORT[extname(f)] ?? 'text/plain' }).end(readFileSync(new URL('../public' + f, import.meta.url))); } catch { r.writeHead(404).end(); } });
  await new Promise((k) => s.listen(0, k));
  const c = await b.newContext(); const url = `http://localhost:${s.address().port}/`;
  const uit = [];
  for (let i = 0; i < 4; i += 1) {
    const p = await c.newPage(); const t = Date.now(); await p.goto(url); await p.waitForSelector('#laden', { state: 'hidden', timeout: 10000 }).catch(() => uit.push('LAADT NIET'));
    uit.push(`open ${Date.now() - t} ms`);
    if (i === 0) await p.waitForTimeout(wacht);
    else uit.push(await p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => 'klaar'), new Promise((k) => setTimeout(() => k('NIET KLAAR'), 6000))])));
    await p.close();
  }
  console.log(`gesloten na ${wacht} ms:`, uit.join(', ')); s.closeAllConnections(); s.close();
}));
await b.close(); process.exit(0);
