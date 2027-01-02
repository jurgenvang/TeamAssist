// Het aanmeldscherm in twee stappen (0.95.1), gemeld door Jurgen: na een tik gebeurde er zichtbaar
// niets, een tweede tik gaf een tweede mail met een andere code, en de oude melding bleef staan.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// --- een nagemaakt scherm -----------------------------------------------------------

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const vakken = new Map();
const luister = {};
let gericht = null;
/** Enkel een id dat echt in index.html staat: zo valt een verkeerde naam hier op. */
function vak(id) {
  if (!vakken.has(id)) {
    const kop = html.match(new RegExp(`<[^>]* id="${id}"[^>]*>`))?.[0];
    assert.ok(kop, `index.html heeft geen #${id}`);
    const doe = {};
    vakken.set(id, {
      id, hidden: / hidden>/.test(kop), textContent: '', innerHTML: '', value: '', disabled: false, dataset: {}, kenmerken: {}, klassen: {}, doe,
      classList: { toggle: (n, aan) => { vakken.get(id).klassen[n] = aan; } },
      setAttribute: (n, w) => { vakken.get(id).kenmerken[n] = w; }, removeAttribute: (n) => { delete vakken.get(id).kenmerken[n]; },
      addEventListener: (n, fn) => { doe[n] = fn; }, focus: () => { gericht = id; }, select() {},
    });
  }
  return vakken.get(id);
}
globalThis.document = { visibilityState: 'visible', getElementById: vak, addEventListener: (n, fn) => { luister[n] = fn; } };
const opslag = new Map();
const maakOpslag = (m) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
globalThis.localStorage = maakOpslag(opslag);
globalThis.sessionStorage = maakOpslag(new Map());
Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });

globalThis.window = globalThis;
globalThis.matchMedia = () => ({ matches: false });
globalThis.location = { origin: 'https://app.example', pathname: '/', search: '', hash: '' };

const wereld = { oproepen: [], config: {} };
globalThis.fetch = async (pad, o = {}) => {
  if (pad === '/api/config') return Response.json(wereld.config);
  wereld.oproepen.push([pad, JSON.parse(o.body ?? '{}')]);
  if (wereld.wacht) await wereld.wacht;
  if (wereld.plat) throw new TypeError('Load failed');
  if (pad === '/api/sessie/start') return Response.json(wereld.start ?? { ok: true }, { status: wereld.code });
  if (pad.startsWith('/api/sessie/')) return Response.json({ ok: true }, { status: wereld.sessie ?? 200 });
  return Response.json({ boodschap: 'x', poging: `g${wereld.oproepen.length}` }, { status: wereld.status ?? 200 });
};
const { haalConfig } = await import('../public/js/api.js');
await haalConfig();

/** Het scherm alsof de app net opengaat. Wat het toestel onthield, blijft staan. */
let nummer = 0;
async function open({ schoon = true, inApp = false } = {}) {
  if (schoon) opslag.clear();
  vakken.clear();
  gericht = null;
  Object.assign(wereld, { oproepen: [], plat: false, wacht: null, start: null, code: 200, status: 200, sessie: 200 });
  navigator.standalone = inApp;
  nummer += 1;
  const scherm = await import(`../public/js/schermen/aanmelden.js?${nummer}`);
  const binnen = [];
  scherm.koppelAanmelden(async (uitkomst) => { binnen.push(uitkomst); });
  vak('aanmelden').hidden = false; // zoals toonAanmelden() in app.js
  scherm.toonAanmeldscherm();
  const stuur = (id) => vak(id).doe.submit({ preventDefault() {} });
  const tik = (id, dataset = {}) => vak(id).doe.click({ target: { dataset } });
  const klaar = async () => { for (let i = 0; i < 12; i += 1) await new Promise((r) => setImmediate(r)); };
  const mails = () => wereld.oproepen.filter(([p]) => p === '/api/aanmeldlink').map(([, b]) => b.email);
  const melding = () => (vak('aanmeldmelding').hidden ? null : vak('aanmeldmelding').textContent);
  const stap = () => [1, 2].filter((n) => !vak(`aanmeldstap${n}`).hidden);
  const vraag = async (email) => { vak('email').value = email; stuur('aanmeldform'); await klaar(); };
  return { scherm, binnen, stuur, tik, klaar, mails, melding, stap, vraag };
}
/** De klok staat stil: de test zegt wanneer er een minuut voorbij is. */
const klokStil = (t) => t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_800_000_000_000 });

test('drie keer tikken geeft één mail, en de knop zegt dat hij bezig is', async (t) => {
  klokStil(t);
  const s = await open();
  let laatDoor;
  wereld.wacht = new Promise((r) => { laatDoor = r; });
  vak('aanmeldknop').textContent = 'Stuur me een code';
  vak('email').value = ' Petra@X.be ';
  for (let i = 0; i < 3; i += 1) s.stuur('aanmeldform');
  await s.klaar();
  assert.deepEqual([vak('aanmeldknop').textContent, vak('aanmeldknop').disabled, vak('aanmeldknop').kenmerken['aria-busy'], s.mails()], ['Bezig met versturen …', true, 'true', ['petra@x.be']]);
  assert.deepEqual(s.stap(), [1], 'nog niet verder zolang er geen antwoord is');
  laatDoor();
  await s.klaar();
  assert.deepEqual([s.stap(), vak('codeadres').textContent, gericht], [[2], 'petra@x.be', 'code']);
  assert.deepEqual([vak('aanmeldknop').textContent, vak('aanmeldknop').disabled], ['Stuur me een code', false]);
  assert.deepEqual([vak('mailopnieuw').disabled, vak('mailwacht').textContent], [true, 'kan over 60 seconden']);
  s.tik('mailopnieuw');
  await s.klaar();
  assert.equal(s.mails().length, 1, 'een nieuwe mail kan pas na een minuut');
});

test('een nieuwe mail: de code en de melding van daarnet gaan weg', async (t) => {
  klokStil(t);
  const s = await open();
  await s.vraag('petra@x.be');
  wereld.code = 401;
  vak('code').value = '111111';
  s.stuur('codeform');
  await s.klaar();
  assert.match(s.melding(), /^Die code klopt niet, of ze is niet meer geldig/, 'in gewone woorden');
  assert.equal(vak('aanmeldmelding').klassen.fout, true);
  t.mock.timers.tick(30_000);
  assert.deepEqual([vak('mailopnieuw').disabled, vak('mailwacht').textContent], [true, 'kan over 30 seconden']);
  t.mock.timers.tick(30_000);
  assert.deepEqual([vak('mailopnieuw').disabled, vak('mailwacht').textContent], [false, '']);
  let laatDoor;
  wereld.wacht = new Promise((r) => { laatDoor = r; });
  s.tik('mailopnieuw');
  await s.klaar();
  assert.deepEqual([s.melding(), vak('code').value, vak('mailopnieuw').textContent], [null, '', 'Bezig met versturen …'], 'meteen leeg, en niet pas als er antwoord is');
  laatDoor();
  await s.klaar();
  assert.deepEqual([s.mails().length, vak('aanmeldmelding').klassen.fout], [2, false]);
  assert.equal(s.melding(), 'Nieuwe code gevraagd.');
  // De code uit de eerste mail werkt nog: dit toestel geeft het geheim van allebei mee.
  vak('code').value = '222222';
  s.stuur('codeform');
  await s.klaar();
  assert.deepEqual(wereld.oproepen.at(-1), ['/api/sessie/start', { code: '222222', pogingen: ['g1', 'g3'] }]);
});

test('de code mag met een spatie of een punt geplakt worden, en werkt één keer', async (t) => {
  klokStil(t);
  const s = await open();
  await s.vraag('petra@x.be');
  vak('code').value = ' 123 456.';
  s.stuur('codeform');
  s.stuur('codeform');
  await s.klaar();
  const na = wereld.oproepen.filter(([p]) => p !== '/api/aanmeldlink');
  assert.deepEqual(na, [['/api/sessie/start', { code: '123456', pogingen: ['g1'] }]]);
  assert.deepEqual([s.binnen.length, opslag.has('teamassist.aanmelden'), vak('code').value], [1, false, '']);
});

test('wie de app sluit om de mail te lezen, komt terug bij de code', async (t) => {
  klokStil(t);
  await (await open()).vraag('petra@x.be');
  const terug = await open({ schoon: false });
  assert.deepEqual([terug.stap(), vak('codeadres').textContent, vak('code').value, terug.melding(), terug.mails().length], [[2], 'petra@x.be', '', null, 0]);
  // Na een uur geldt geen enkele code nog.
  t.mock.timers.tick(60 * 60_000);
  assert.deepEqual((await open({ schoon: false })).stap(), [1]);
  opslag.set('teamassist.aanmelden', '{stuk');
  assert.deepEqual((await open({ schoon: false })).stap(), [1]);
});

test('een ander adres kan, en hetzelfde binnen de minuut vraagt geen tweede mail', async (t) => {
  klokStil(t);
  const s = await open();
  await s.vraag('petra@x.be');
  s.tik('anderadres');
  assert.deepEqual([s.stap(), vak('hulpsectie').hidden, gericht], [[1], true, 'email']);
  await s.vraag('PETRA@x.be');
  assert.deepEqual([s.stap(), s.mails().length], [[2], 1], 'de server zou nu zwijgend niets versturen');
  s.tik('anderadres');
  await s.vraag('ander@x.be');
  assert.deepEqual([s.mails(), vak('codeadres').textContent, vak('hulpadres').textContent], [['petra@x.be', 'ander@x.be'], 'ander@x.be', 'ander@x.be']);
});

test('zonder antwoord blijft stap 1 staan, met uitleg in gewone woorden', async (t) => {
  klokStil(t);
  const s = await open();
  for (const [stand, tekst] of [[{ plat: true }, /^Er kwam geen antwoord\. Kijk of je internet hebt/], [{ plat: false, status: 500 }, /^Versturen lukte niet/], [{ status: 429 }, /^Dat waren te veel pogingen/]]) {
    Object.assign(wereld, stand);
    await s.vraag('petra@x.be');
    assert.match(s.melding(), tekst);
    assert.deepEqual([s.stap(), vak('aanmeldknop').disabled, opslag.size], [[1], false, 0]);
  }
});

test('in de app op een iPhone staat er dat de link niet werkt, in een browser niet', async (t) => {
  klokStil(t);
  for (const inApp of [true, false]) {
    await (await open({ inApp })).vraag('petra@x.be');
    assert.deepEqual([vak('codeinapp').hidden, vak('codeinbrowser').hidden], [!inApp, inApp]);
  }
  assert.match(html, /id="codeinapp"[^>]*><strong>Typ de code hieronder\.<\/strong> De link in die mail opent Safari/);
});

test('op de link getikt in dezelfde browser: bij het terugkomen ben je binnen', async (t) => {
  klokStil(t);
  const s = await open();
  await luister.visibilitychange();
  assert.deepEqual(wereld.oproepen, [], 'zonder lopende poging vraagt hij niets');
  assert.ok(/<section id="aanmelden" hidden>/.test(html), 'wie aangemeld is, ziet dit scherm niet');
  await s.vraag('petra@x.be');
  wereld.sessie = 401;
  await luister.visibilitychange();
  assert.deepEqual([s.binnen, s.stap()], [[], [2]]);
  wereld.sessie = 200;
  await luister.visibilitychange();
  assert.deepEqual([s.binnen.length, opslag.has('teamassist.aanmelden')], [1, false]);
});

test('eerder gebruikte adressen staan er als suggestie, en je haalt ze zelf weg (gevraagd door Jurgen)', async (t) => {
  klokStil(t);
  const mij = (id, email, extra = {}) => ({ persoon: { id, email }, aanmelden_als: { bezig: false }, meekijken_tot: null, ...extra });
  const eerst = await open();
  assert.equal(vak('eerder').hidden, true, 'de eerste keer is er niets');
  await eerst.vraag('tikfout@x.be');
  assert.deepEqual(eerst.scherm.leesAdressen(), [], 'enkel wat echt binnenraakte');
  const { onthoudAdres, leesAdressen, ONTHOUDEN } = eerst.scherm;
  for (const wie of [mij('p', 'petra@x.be'), mij('m', 'milan@x.be'), mij('p', 'petra@x.be'), mij('x', 'ander@x.be', { aanmelden_als: { bezig: true } }), mij('y', 'club@x.be', { meekijken_tot: '2027-01-01' }), mij('k', null)]) onthoudAdres(wie);
  assert.deepEqual(leesAdressen().map((a) => a.email), ['petra@x.be', 'milan@x.be'], 'de laatste eerst, en niet wie een beheerder even is');
  onthoudAdres(mij('m', 'milan.nieuw@x.be'));
  assert.deepEqual(leesAdressen().map((a) => a.email), ['milan.nieuw@x.be', 'petra@x.be'], 'met het oude adres raakt hij niet meer binnen');

  opslag.delete('teamassist.aanmelden');
  const s = await open({ schoon: false });
  assert.deepEqual([s.stap(), vak('eerder').hidden, vak('eerderlijst').innerHTML.match(/data-kies="[^"]+"/g)], [[1], false, ['data-kies="milan.nieuw@x.be"', 'data-kies="petra@x.be"']]);
  s.tik('eerderlijst', { kies: 'petra@x.be' });
  assert.deepEqual([vak('email').value, gericht, s.mails()], ['petra@x.be', 'aanmeldknop', []], 'een tik vult in, en verstuurt nog niets');
  s.tik('eerderlijst', { vergeet: 'petra@x.be' });
  assert.doesNotMatch(vak('eerderlijst').innerHTML, /petra/);
  s.tik('eerderlijst', { vergeet: 'milan.nieuw@x.be' });
  assert.deepEqual([vak('eerder').hidden, opslag.has('teamassist.adressen')], [true, false]);

  for (let i = 0; i < 5; i += 1) onthoudAdres(mij(`p${i}`, `${i}@x.be`));
  assert.deepEqual([ONTHOUDEN, leesAdressen().map((a) => a.email)], [3, ['4@x.be', '3@x.be', '2@x.be']]);
  assert.doesNotMatch(s.scherm.adressenHtml([{ email: '"><img src=x>@x.be' }]), /<img/);
  opslag.set('teamassist.adressen', '{"a":1}');
  assert.deepEqual(leesAdressen(), [], 'wat er niet hoort, breekt het scherm niet');
});

test('hoogstens vijf mails per uur, en het scherm zegt hoe lang het nog duurt', async () => {
  const { WACHT, HOOGSTENS, wachtNog, wachtTekst } = (await open()).scherm;
  const { LINKS_PER_UUR, WACHTTIJD_SECONDEN } = await import('../src/routes/aanmeldlink.js');
  assert.deepEqual([WACHT / 1000, HOOGSTENS], [WACHTTIJD_SECONDEN, LINKS_PER_UUR], 'dezelfde grenzen als de server');
  const nu = 10 * 3600_000;
  const min = 60_000;
  assert.equal(wachtNog(null, nu), 0);
  assert.equal(wachtNog({ keren: [nu - 20_000] }, nu), 40);
  assert.equal(wachtNog({ keren: [nu - 61_000] }, nu), 0);
  const vijf = { keren: [50, 40, 30, 20, 10].map((m) => nu - m * min) };
  assert.equal(wachtNog(vijf, nu), 600, 'tot de oudste van de vijf een uur geleden is');
  assert.equal(wachtTekst(600), 'Je vroeg er al veel. Een nieuwe kan over 10 minuten.');
  assert.equal(wachtTekst(0), '');
});

test('de link uit de mail: het geheim gaat meteen uit de adresbalk, en een link van vroeger is op', async () => {
  const { leesLink } = await import('../public/js/api.js');
  const vervangen = [];
  globalThis.history = { replaceState: (a, b, pad) => vervangen.push(pad) };
  const lees = (hash) => { location.hash = hash; return leesLink(); };
  assert.deepEqual(lees('#aanmelden=abc123'), { link: 'abc123' });
  assert.deepEqual(vervangen, ['/']);
  for (const oud of ['#access_token=a&refresh_token=r', '#error=access_denied&error_description=Bel+0900+voor+hulp%']) assert.deepEqual(lees(oud), { oud: true });
  assert.equal(vervangen.length, 3);
  for (const anders of ['', '#beheer', '#aanmelden=']) assert.equal(lees(anders), null, anders);
  assert.equal(vervangen.length, 3);
});

test('de link: gevraagd in deze browser is binnen, anders eerst een klik met het adres erbij', async (t) => {
  klokStil(t);
  const s = await open();
  await s.vraag('petra@x.be');
  await s.scherm.metLink('L');
  assert.deepEqual(wereld.oproepen.at(-1), ['/api/sessie/start', { link: 'L', pogingen: ['g1'], bevestigd: false }]);
  assert.deepEqual([s.binnen.length, vak('linkvraag').hidden], [1, true]);

  const b = await open();
  wereld.start = { bevestig: 'ander@x.be' };
  await b.scherm.metLink('L');
  assert.deepEqual([b.binnen.length, vak('linkvraag').hidden, vak('linkadres').textContent, b.stap()], [0, false, 'ander@x.be', []]);
  vak('linknee').onclick();
  assert.deepEqual([b.binnen.length, vak('linkvraag').hidden, b.stap(), wereld.oproepen.length], [0, true, [1], 1], 'Neen meldt niemand aan');
  await b.scherm.metLink('L');
  wereld.start = null;
  await vak('linkja').onclick();
  assert.deepEqual([b.binnen.length, vak('linkvraag').hidden, wereld.oproepen.at(-1)[1].bevestigd], [1, true, true]);

  const c = await open();
  wereld.code = 401;
  await c.scherm.metLink('L');
  assert.match(c.melding(), /^Deze link werkt niet meer/);
  wereld.plat = true;
  await c.scherm.metLink('L');
  assert.match(c.melding(), /^Er kwam geen antwoord/);
  assert.equal(c.binnen.length, 0);
});

test('waar zit je? de tip staat er enkel voor wie er iets aan heeft (gevraagd door Jurgen, 0.96.0)', async () => {
  const { plaats } = (await open()).scherm;
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
  const android = (extra, op = '') => `Mozilla/5.0 (Linux; Android 14; Pixel 8${op}) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36${extra}`;
  for (const [nav, app, waar] of [
    [{ userAgent: `${ios} Version/18.1 Mobile/15E148 Safari/604.1` }, false, 'safari'],
    [{ userAgent: `${ios} Version/18.1 Mobile/15E148 Safari/604.1`, standalone: true }, false, null],
    [{ userAgent: `${ios} Version/18.1 Mobile/15E148 Safari/604.1` }, true, null],
    [{ userAgent: `${ios} CriOS/140.0 Mobile/15E148 Safari/604.1` }, false, 'iphone'],
    [{ userAgent: `${ios} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]` }, false, 'iphone'],
    [{ userAgent: `${ios} Mobile/15E148` }, false, 'iphone'], // het venster van een mailprogramma
    [{ userAgent: mac, platform: 'MacIntel', maxTouchPoints: 5 }, false, 'safari'], // een iPad zegt dat hij een Mac is
    [{ userAgent: mac, platform: 'MacIntel', maxTouchPoints: 0 }, false, null],
    [{ userAgent: android('') }, false, null],
    [{ userAgent: android('', '; wv') }, false, 'android'],
    [{ userAgent: android(' [FB_IAB/FB4A;FBAV/500.0]') }, false, 'android'],
    [{ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0' }, false, null],
  ]) assert.equal(plaats(nav, { matchMedia: () => ({ matches: app }) }), waar, `${nav.userAgent} ${app}`);

  const tips = async (userAgent) => {
    navigator.userAgent = userAgent;
    await open();
    return ['tipsafari', 'tipbrowser', 'tipandereiphone', 'tipandereandroid'].filter((id) => !vak(id).hidden);
  };
  assert.deepEqual(await tips(`${ios} Version/18.1 Mobile/15E148 Safari/604.1`), ['tipsafari']);
  assert.deepEqual(await tips(`${ios} CriOS/140.0 Mobile/15E148 Safari/604.1`), ['tipbrowser', 'tipandereiphone']);
  assert.equal(vak('tipadres').textContent, 'https://app.example');
  assert.deepEqual(await tips(android('', '; wv')), ['tipbrowser', 'tipandereandroid']);
  assert.deepEqual(await tips(''), []);
});
