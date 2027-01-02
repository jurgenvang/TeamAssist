// Het aanmeldscherm en de balk zonder internet, in de browser (0.95.1). Een deel van nazicht.mjs.
//
// De rest van het nazicht begint altijd aangemeld, dus dit scherm zag tot 0.95.0 niemand na. Net daar
// ging het mis: een tik zonder zichtbaar gevolg, twee mails, en een oude melding die bleef staan.
//
// Sinds 0.96.0 loopt dit door de echte Worker, op een eigen databank: de cookie, de code en de link
// zijn die van de app. Enkel het versturen van de mail is nagemaakt.

import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { maakDb } from '../test/d1.mjs';
import { maakWorker } from '../src/index.js';

const PUBLIEK = fileURLToPath(new URL('../public', import.meta.url));
const SOORT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const APPLE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const IPHONE = `${APPLE} Version/18.7 Mobile/15E148 Safari/604.1`;
const TOESTELLEN = {
  safari: IPHONE,
  iphone: `${APPLE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`,
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36',
};

async function zetServer() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', '2026-2027', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, rondleiding_op) VALUES ('petra', 'Petra', 'Peeters', 'petra@x.be', datetime('now'));
    INSERT INTO personen (id, voornaam, achternaam, tel_gsm, rondleiding_op) VALUES ('mia', 'Mia', 'Maes', '+32 470 11 22 33', datetime('now')), ('pol', 'Pol', 'Maes', '+32 470 11 22 33', datetime('now'));
    INSERT INTO instellingen (sleutel, waarde) VALUES ('sms_dienst', 'spryng');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  const mails = [];
  const sms = [];
  const echt = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    if (String(url).startsWith('https://api.spryng.nl/')) { sms.push(JSON.parse(o.body).body.text); return Response.json({}, { status: 202 }); }
    if (!String(url).startsWith('https://api.resend.com/')) return echt(url, o);
    mails.push(JSON.parse(o.body));
    return Response.json({ id: `m${mails.length}` });
  };
  const worker = maakWorker();
  const st = { wacht: null };
  const server = http.createServer(async (q, r) => {
    const stukken = []; for await (const s of q) stukken.push(s);
    const verzoek = new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, ...(stukken.length ? { body: Buffer.concat(stukken) } : {}) });
    const env = {
      DB: db, RESEND_API_KEY: 'x', SMS_SLEUTEL: 'x',
      ASSETS: { fetch: async (v) => {
        const pad = new URL(v.url).pathname; const f = join(PUBLIEK, pad === '/' ? 'index.html' : pad);
        return existsSync(f) ? new Response(readFileSync(f), { headers: { 'content-type': SOORT[extname(f)] ?? 'application/octet-stream' } }) : new Response('', { status: 404 });
      } },
    };
    const a = await worker.fetch(verzoek, env, {});
    if (q.url === '/api/aanmeldlink') await st.wacht;
    r.writeHead(a.status, [...a.headers].flat()); r.end(Buffer.from(await a.arrayBuffer()));
  });
  await new Promise((k) => server.listen(0, k));
  return { db, mails, sms, st, adres: `http://localhost:${server.address().port}/`, dicht: () => { globalThis.fetch = echt; server.closeAllConnections(); server.close(); } };
}

/** @param {{ b: object, opties: object, uit: string, mis: (tekst: string) => void }} w */
export async function aanmelden({ b, opties, uit, mis }) {
  const { db, mails, sms, st, adres, dicht } = await zetServer();
  const klopt = (naam, is, hoort) => { if (is !== hoort) mis(`aanmelden, ${naam}: ${JSON.stringify(is)}, en niet ${JSON.stringify(hoort)}`); };
  /** Een ander toestel, met de hulpjes om het te bekijken. */
  const toestel = async ({ ua, app = false } = {}) => {
    const c = await b.newContext({ ...opties, locale: 'nl-BE', serviceWorkers: 'block', ...(ua ? { userAgent: ua } : {}) });
    if (app) await c.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }); });
    // De vraag naar ontbrekende gegevens opent anders een paneel over alles heen.
    await c.addInitScript(() => { try { localStorage.setItem('teamassist.aangevuld.petra', '1'); } catch { /* about:blank */ } });
    c.setDefaultTimeout(8000);
    const q = await c.newPage();
    q.on('pageerror', (e) => mis(`aanmelden: ${e.message}`));
    const foto = async (naam) => {
      await q.waitForTimeout(200);
      if (await q.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) mis(`${naam}: breder dan het scherm`);
      await q.screenshot({ path: `${uit}/${naam}.png`, fullPage: true });
    };
    return { c, q, foto, tekst: (id) => q.$eval(id, (x) => (x.hidden ? null : x.innerText.trim())), binnen: () => q.waitForSelector('#app:not([hidden])', { timeout: 8000 }) };
  };
  const nieuweMail = async (vorige) => {
    for (let i = 0; i < 50 && mails.length <= vorige; i += 1) await new Promise((k) => setTimeout(k, 50));
    const tekst = mails.at(-1)?.text ?? '';
    // De wachttijd van een minuut op de server: hier alsof die voorbij is.
    db._sqlite.exec('UPDATE personen SET laatste_aanmeldlink = NULL');
    return { code: tekst.match(/\b\d{6}\b/)?.[0], link: tekst.match(/http\S+#aanmelden=\S+/)?.[0] };
  };

  // --- de app op het beginscherm van een iPhone ---
  const een = await toestel({ ua: IPHONE, app: true });
  const { c, q, foto, tekst } = een;
  const balk = (hoort) => q.waitForFunction((t) => { const x = document.getElementById('offlinebalk'); const s = x.hidden ? '' : x.innerText.trim(); return t ? s.startsWith(t) : !s; }, hoort, { timeout: 5000 }).catch(async () => mis(`balk: geen "${hoort}" maar ${JSON.stringify([await tekst('#offlinebalk'), await q.evaluate(() => navigator.onLine), await q.isVisible('#app')])}`));

  await q.goto(adres); await q.waitForSelector('#aanmelden:not([hidden])');
  await q.evaluate(() => localStorage.setItem('teamassist.adressen', JSON.stringify([{ id: 'a', email: 'petra@x.be' }, { id: 'b', email: 'iemand.met.een.heel.lang.adres@sportclub-voorbeeld.be' }])));
  await q.reload(); await q.waitForSelector('#eerder:not([hidden])'); await foto('aanmelden-1-adres');
  klopt('een tip in de app zelf', JSON.stringify([await q.isVisible('#tipsafari'), await q.isVisible('#tipbrowser')]), '[false,false]');
  await q.click('#eerderlijst [data-vergeet^="iemand"]'); klopt('adressen na een kruisje', await q.$$eval('#eerderlijst [data-kies]', (d) => d.length), 1);
  await q.click('#eerderlijst [data-kies]'); klopt('gekozen adres', await q.inputValue('#email'), 'petra@x.be');

  await c.setOffline(true); await balk('Geen internet.'); await foto('aanmelden-2-geen-internet');
  await c.setOffline(false); await balk('');

  let laatDoor; st.wacht = new Promise((r) => { laatDoor = r; });
  await q.evaluate(() => { const k = document.getElementById('aanmeldknop'); k.click(); k.click(); k.click(); });
  klopt('de knop terwijl het loopt', await tekst('#aanmeldknop'), 'Bezig met versturen …'); await foto('aanmelden-3-bezig'); laatDoor();
  await q.waitForSelector('#aanmeldstap2:not([hidden])'); const { code } = await nieuweMail(0); klopt('mails na drie tikken', mails.length, 1); klopt('waar je typt', await q.evaluate(() => document.activeElement.id), 'code');
  klopt('uitleg in de app', await q.isVisible('#codeinapp'), true); await foto('aanmelden-4-code');

  await q.fill('#code', code === '111111' ? '222222' : '111111'); await q.click('#codeknop'); await q.waitForSelector('#aanmeldmelding:not([hidden])');
  klopt('foute code', /^Die code klopt niet/.test(await tekst('#aanmeldmelding')), true); await foto('aanmelden-5-fout');
  // Een iPhone sluit de app terwijl je de mail leest.
  await q.reload(); await q.waitForSelector('#aanmeldstap2:not([hidden])'); klopt('na heropenen', JSON.stringify([await tekst('#codeadres'), await q.inputValue('#code'), await tekst('#aanmeldmelding')]), JSON.stringify(['petra@x.be', '', null]));

  // Zoals ze uit een mail gekopieerd wordt.
  await q.fill('#code', ` ${code.slice(0, 3)} ${code.slice(3)}.`); await q.press('#code', 'Enter'); await een.binnen();
  klopt('wat er nog staat', await q.evaluate(() => localStorage.getItem('teamassist.aanmelden')), null);
  await c.setOffline(true); await balk('Geen internet.'); await c.setOffline(false); await balk('');
  await q.reload(); await een.binnen();

  // --- elders: de tip, en de link uit de mail ---
  for (const [naam, ua] of Object.entries(TOESTELLEN)) {
    const t = await toestel({ ua });
    await t.q.goto(adres); await t.q.waitForSelector('#aanmeldstap1:not([hidden])');
    klopt(`tip bij ${naam}`, JSON.stringify(await t.q.$$eval('#tipsafari, #tipandereiphone, #tipandereandroid', (x) => x.filter((y) => y.checkVisibility()).map((y) => y.id))), JSON.stringify([{ safari: 'tipsafari', iphone: 'tipandereiphone', android: 'tipandereandroid' }[naam]]));
    await t.foto(`aanmelden-6-tip-${naam}`); await t.c.close();
  }
  const pc = await toestel();
  await pc.q.goto(adres); await pc.q.waitForSelector('#aanmeldstap1:not([hidden])');
  klopt('een tip op een computer', await pc.q.isVisible('#tipsafari, #tipbrowser'), false);
  await pc.q.fill('#email', 'Petra@x.be'); await pc.q.click('#aanmeldknop'); await pc.q.waitForSelector('#aanmeldstap2:not([hidden])');
  const { link } = await nieuweMail(1);
  const ander = await toestel({ ua: TOESTELLEN.safari });
  await ander.q.goto(link); await ander.q.waitForSelector('#linkvraag:not([hidden])');
  klopt('elders eerst vragen, met het adres', await ander.tekst('#linkadres'), 'petra@x.be'); await ander.foto('aanmelden-7-link-elders');
  await ander.q.click('#linknee'); klopt('na Niet aanmelden', await ander.q.isVisible('#aanmeldstap1'), true); klopt('nog altijd buiten', await ander.q.isVisible('#app'), false);
  // In dezelfde browser volstaat de klik, in een ander tabblad.
  const tab = await pc.c.newPage(); await tab.goto(link); await tab.waitForSelector('#app:not([hidden])', { timeout: 8000 });
  klopt('de link uit het adres', new URL(tab.url()).hash, '');
  await ander.q.goto('about:blank'); await ander.q.goto(link); await ander.q.waitForSelector('#aanmeldmelding:not([hidden])');
  klopt('een tweede keer', /^Deze link werkt niet meer/.test(await ander.tekst('#aanmeldmelding')), true); await ander.foto('aanmelden-8-link-op');

  // --- waar ben je aangemeld? ---
  await tab.click('#naammenuknop'); await tab.click('#naammenu-gegevens'); await tab.click('#toestellendeel summary'); await tab.waitForSelector('#toestellenlijst li');
  klopt('toestellen', await tab.$$eval('#toestellenlijst li', (x) => x.length), 2);
  await tab.locator('#toestellendeel').scrollIntoViewIfNeeded(); await tab.waitForTimeout(300); await tab.screenshot({ path: `${uit}/aanmelden-9-toestellen.png` });
  tab.on('dialog', (d) => d.accept()); await tab.evaluate(() => { delete window.HTMLDialogElement; });
  await tab.click('[data-toestel]'); await tab.waitForSelector('#toestellenmelding:not([hidden])');
  klopt('toestellen na afmelden', await tab.$$eval('#toestellenlijst li', (x) => x.length), 1);
  await q.reload(); await q.waitForSelector('#aanmelden:not([hidden])', { timeout: 5000 }).catch(() => mis('aanmelden: het afgemelde toestel is nog binnen'));

  // --- Face ID of vingerafdruk (C61, 0.98.0): Chromium speelt het toestel, met echte handtekeningen ---
  const wa = await tab.context().newCDPSession(tab); await wa.send('WebAuthn.enable');
  const { authenticatorId } = await wa.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await tab.click('#gegevensscherm [data-sluit]'); await tab.click('#naammenuknop'); await tab.click('#naammenu-voorkeuren');
  await tab.click('#sleuteldeel summary'); await tab.click('#sleutelnieuw'); await tab.waitForSelector('#sleutellijst li');
  klopt('Face ID instellen', /^Ingesteld\./.test(await tab.$eval('#sleutelmelding', (x) => x.textContent)), true);
  await tab.locator('#sleuteldeel').scrollIntoViewIfNeeded(); await tab.waitForTimeout(300); await tab.screenshot({ path: `${uit}/aanmelden-10-faceid.png` });
  await tab.click('#sleutelnieuw'); await tab.waitForFunction(() => /al ingesteld/.test(document.getElementById('sleutelmelding').textContent), null, { timeout: 5000 }).catch(() => mis('aanmelden: een tweede keer op hetzelfde toestel instellen'));
  // Blijft elk eerste verzoek hangen (30 december 2026), dan staat de app er toch, en vult ze zich daarna aan.
  await tab.evaluate(() => localStorage.setItem('teamassist.aangevuld.gezicht.petra', '1'));
  await tab.goto(adres); await tab.waitForSelector('#app:not([hidden])'); await tab.waitForTimeout(500);
  await tab.addInitScript(() => {
    if (!sessionStorage.getItem('hangt')) return;
    const echt = window.fetch; const al = new Set();
    // Het eerste verzoek komt uit index.html, onder een eigen adres (0.109.0): het tweede moet wel lukken.
    window.fetch = (p, o) => { const k = String(p).replace('?vooraf', ''); if (k.startsWith('/api/') && !al.has(k)) { al.add(k); return new Promise(() => {}); } return echt(p, o); };
  });
  await tab.evaluate(() => sessionStorage.setItem('hangt', '1')); const van = Date.now(); await tab.goto(adres);
  await tab.waitForFunction(() => !document.getElementById('app').hidden, null, { timeout: 7000, polling: 100 }).catch(() => mis('hangende verzoeken: de app blijft laden'));
  klopt('hangend: binnen twee seconden iets te zien', Date.now() - van < 2500, true);
  await tab.waitForFunction(() => /Vernieuwen/.test(document.getElementById('offlinebalk').textContent), null, { timeout: 3000 }).catch(() => mis('hangende verzoeken: de balk zegt niets'));
  await tab.screenshot({ path: `${uit}/aanmelden-13-hangt.png` });
  await tab.waitForFunction(() => document.getElementById('offlinebalk').hidden, null, { timeout: 12000 }).catch(() => mis('hangende verzoeken: de balk blijft staan'));
  await tab.evaluate(() => sessionStorage.removeItem('hangt')); await tab.goto(adres); await tab.waitForSelector('#app:not([hidden])');
  const buiten = async () => { await tab.evaluate(() => fetch('/api/sessie/stop', { method: 'POST' })); await tab.goto(adres); await tab.waitForSelector('#sleutelvak:not([hidden])'); };
  await buiten(); klopt('de knop staat bovenaan', await tab.evaluate(() => document.getElementById('aanmeldstap1').firstElementChild.id), 'sleutelvak');
  await tab.waitForTimeout(200); await tab.screenshot({ path: `${uit}/aanmelden-11-sleutel-gekend.png`, fullPage: true });
  await tab.click('#sleutelknop'); await tab.waitForSelector('#app:not([hidden])', { timeout: 8000 });
  // Op een toestel waar het nog nooit lukte, staat ze eronder. En wie annuleert, krijgt een gewone zin.
  await tab.evaluate(() => localStorage.removeItem('teamassist.sleutel')); await buiten(); await tab.waitForTimeout(200); await tab.screenshot({ path: `${uit}/aanmelden-12-sleutel-onder.png`, fullPage: true });
  await wa.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false }); await tab.click('#sleutelknop'); await tab.waitForSelector('#aanmeldmelding:not([hidden])');
  klopt('geannuleerd', /^Niet aangemeld\./.test(await tab.$eval('#aanmeldmelding', (x) => x.textContent)), true);
  await wa.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true }); db._sqlite.exec('DELETE FROM passkeys'); await tab.click('#sleutelknop');
  await tab.waitForFunction(() => /niet meer ingesteld/.test(document.getElementById('aanmeldmelding').textContent), null, { timeout: 5000 }).catch(() => mis('aanmelden: een sleutel die niet meer bestaat'));

  // --- met een sms (S123, 0.108.0): twee volwassenen met hetzelfde nummer, en daarna de vraag naar een adres ---
  const gsm = await toestel({ ua: IPHONE, app: true });
  await gsm.q.goto(adres); await gsm.q.waitForSelector('#smsvak:not([hidden])'); await gsm.q.click('#smsknop'); await gsm.q.fill('#smsnummer', '0470/11.22.33'); await gsm.foto('aanmelden-14-sms');
  await gsm.q.click('#smsstuur'); await gsm.q.waitForSelector('#codepersms:not([hidden])'); await gsm.foto('aanmelden-15-sms-code');
  klopt('uitleg per mail bij een sms', await gsm.q.isVisible('#codepermail'), false);
  for (let i = 0; i < 50 && !sms.length; i += 1) await new Promise((k) => setTimeout(k, 50));
  await gsm.q.reload(); await gsm.q.waitForSelector('#codepersms:not([hidden])');
  await gsm.q.fill('#code', sms[0].match(/\d{6}/)[0]); await gsm.q.click('#codeknop'); await gsm.q.waitForSelector('#wiebenje:not([hidden])'); await gsm.foto('aanmelden-16-wie');
  await gsm.q.click('[data-wie=pol]'); await gsm.binnen(); await gsm.q.waitForSelector('[data-aanvul=email]'); await gsm.q.waitForTimeout(300); await gsm.q.screenshot({ path: `${uit}/aanmelden-17-aanvullen.png` });
  klopt("sms'en", sms.length, 1); klopt('wie binnen is', await gsm.q.evaluate(async () => (await (await fetch('/api/mij')).json()).persoon.id), 'pol');
  await gsm.c.close();

  console.log(`  aanmelden: ${mails.length} mails, met een code en met een link binnen, met Face ID binnen, en één toestel afgemeld`);
  for (const x of [een, pc, ander]) await x.c.close();
  dicht();
}
