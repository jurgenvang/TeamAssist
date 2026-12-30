// Een storing is geen 'er is niets' (0.95.1). Gevonden bij het nazicht van 29 december 2026: gaf de
// server een fout, dan zei Belangrijk nieuws 'Er staat nu geen nieuws' en bleef Ploegen gewoon leeg.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const vakken = new Map();
/** Enkel een id dat echt in index.html staat. */
function vak(id) {
  if (!vakken.has(id)) {
    assert.ok(html.includes(` id="${id}"`), `index.html heeft geen #${id}`);
    const v = {
      id, hidden: false, textContent: '', innerHTML: '', value: '', dataset: {}, klassen: {},
      querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, removeAttribute() {},
    };
    v.classList = { toggle: (n, aan) => { v.klassen[n] = aan; }, add: (n) => { v.klassen[n] = true; }, remove: (n) => { v.klassen[n] = false; } };
    vakken.set(id, v);
  }
  return vakken.get(id);
}
globalThis.document = { getElementById: vak, querySelector: () => null, querySelectorAll: () => [], body: { dataset: {}, classList: { toggle() {}, add() {}, remove() {} } } };
globalThis.window = { scrollTo() {}, addEventListener() {} };
const opslag = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.localStorage = opslag;
globalThis.sessionStorage = opslag;

/** Wat de server op elk pad antwoordt. */
let antwoorden = {};
globalThis.fetch = async (pad) => {
  if (pad === '/api/sessie/vernieuw') return Response.json({ access_token: 't' });
  const a = antwoorden[String(pad).split('?')[0]] ?? { status: 500, body: {} };
  return a.plat ? new Response('<html>502</html>', { status: 502 }) : Response.json(a.body, { status: a.status ?? 200 });
};
const { api, apiRuw, KAPOT, foutUit, netstand, vergeetGemist } = await import('../public/js/api.js');
const { balkHtml, koppelOffline } = await import('../public/js/schermen/offline.js');
const { laadPloegen } = await import('../public/js/schermen/ploegen.js');
const { laadMededelingBeheer, totWanneer } = await import('../public/js/schermen/mededeling-beheer.js');
const { laadThuisdagen } = await import('../public/js/schermen/thuisdag.js');
const { laadPeriodes } = await import('../public/js/schermen/trainingen.js');
const met = (wat) => { antwoorden = wat; vakken.clear(); };

test('Ploegen zegt dat het ophalen niet lukte, en noemt een lege lijst enkel leeg als ze dat is', async () => {
  met({});
  await laadPloegen();
  assert.equal(vak('ploegenleeg').hidden, false);
  assert.equal(vak('ploegenleeg').textContent, `Ophalen lukte niet: ${KAPOT}`);
  assert.equal(vak('ploegenleeg').klassen.fout, true);
  // Een antwoord dat van Cloudflare zelf komt, heeft geen uitleg.
  met({ '/api/ploegen': { plat: true } });
  await laadPloegen();
  assert.equal(vak('ploegenleeg').textContent, `Ophalen lukte niet: ${KAPOT}`);
  met({ '/api/ploegen': { body: { teams: [], mag: {} } } });
  await laadPloegen();
  assert.deepEqual([vak('ploegenleeg').hidden, vak('ploegenleeg').textContent, vak('ploegenleeg').klassen.fout], [false, 'Je begeleidt dit seizoen geen enkele ploeg.', false]);
  met({ '/api/ploegen': { body: { teams: [{ guid: 'a', naam: 'U12 A' }, { guid: 'b', naam: 'U14 A' }], mag: {} } } });
  await laadPloegen();
  assert.equal(vak('ploegenleeg').hidden, true);
});

test('Belangrijk nieuws zegt niet dat er niets staat als het ophalen mislukte', async () => {
  met({ '/api/admin/teams': { body: { teams: [] } } });
  await laadMededelingBeheer();
  assert.match(vak('mededelinghuidig').innerHTML, /Ophalen lukte niet: er ging iets mis aan onze kant/);
  assert.doesNotMatch(vak('mededelinghuidig').innerHTML, /geen nieuws/);
  met({ '/api/admin/teams': { body: { teams: [] } }, '/api/admin/mededeling': { body: { mededelingen: [] } } });
  await laadMededelingBeheer();
  assert.match(vak('mededelinghuidig').innerHTML, /Er staat nu geen nieuws/);
});

test('tot wanneer het nieuws staat, leest als elke andere datum in de app', () => {
  const nu = new Date('2026-12-29T10:00:00Z');
  const dit = totWanneer('2026-12-31T17:00:00Z', nu);
  assert.match(dit, /^do 31 december/);
  assert.doesNotMatch(dit, /2026|:\d\d:/);
  // Een ander jaar moet erbij staan: 'vr 1 januari' alleen is dan misleidend.
  assert.match(totWanneer('2027-06-15T17:00:00Z', nu), /15 juni 2027/);
});

test('het blad voor een thuisdag en de vakanties: een storing, of echt niets', async () => {
  met({});
  await laadThuisdagen();
  assert.match(vak('thuisdagkeuze').innerHTML, /Ophalen lukte niet/);
  met({ '/api/admin/wedstrijden/thuisdag': { body: { dagen: [] } }, '/api/admin/periodes': { body: { periodes: [] } } });
  await laadThuisdagen();
  assert.match(vak('thuisdagkeuze').innerHTML, /Geen thuiswedstrijden in de komende weken/);
  await laadPeriodes();
  assert.match(vak('periodeslijf').innerHTML, /Nog geen vakanties of examens/);
});

test('bellen, WhatsApp, vrijgeven en aanduiden zijn met een duim te raken', () => {
  const stijl = readFileSync(new URL('../public/stijl.css', import.meta.url), 'utf8');
  const blok = stijl.slice(stijl.indexOf('@media (max-width: 40rem), (pointer: coarse) {'));
  const einde = blok.indexOf('\n}');
  assert.ok(einde > 0);
  const regels = blok.slice(0, einde);
  for (const wat of ['.ref-plaats .contact a', '.ref-plaats button', '.chip.klik', 'button.mini', '.sluit-klein']) {
    const regel = regels.split('\n').find((r) => r.split('{')[0].split(',').some((s) => s.trim() === wat));
    assert.ok(regel, `${wat} staat niet bij wat groter moet op een telefoon`);
    assert.ok(Number(/min-height: (\d+)px/.exec(regel)?.[1]) >= 36, wat);
  }
});

test('een storing staat er in gewone woorden, nooit als een nummer (S71, 0.96.0)', async () => {
  met({ '/api/a': { plat: true }, '/api/b': { status: 500, body: null }, '/api/c': { status: 409, body: { fout: 'dat uur is bezet' } }, '/api/d': { status: 404, body: {} } });
  for (const [pad, tekst] of [['/api/a', KAPOT], ['/api/b', KAPOT], ['/api/c', 'dat uur is bezet'], ['/api/d', KAPOT]]) {
    assert.equal((await api(pad)).body.fout, tekst, pad);
    assert.equal(foutUit((await apiRuw(pad, 'GET')).tekst), tekst, pad);
  }
  // De server gebruikt dezelfde zin: daaraan herkent de app een storing.
  assert.ok(readFileSync(new URL('../src/index.js', import.meta.url), 'utf8').includes(`const KAPOT = '${KAPOT}';`));
  const map = new URL('../public/js/', import.meta.url);
  for (const f of readdirSync(map, { recursive: true }).filter((n) => n.endsWith('.js') && !/talen|(^|\/)api\.js/.test(n))) {
    assert.doesNotMatch(readFileSync(new URL(f, map), 'utf8'), /\$\{(uit|proef|echt|r|res|uitkomst|leden|v)\.status\}|fout \?\? \w+\.status\b/, f);
  }
});

test("wat niet opgehaald raakte, geeft een knop 'Opnieuw proberen' die het opnieuw ophaalt", async () => {
  vergeetGemist();
  met({ '/api/c': { status: 409, body: { fout: 'dat uur is bezet' } }, '/api/bond': { status: 502, body: { fout: 'de bond antwoordt niet' } } });
  await api('/api/c');
  await api('/api/bond');
  await api('/api/iets', 'POST', {});
  assert.equal(netstand().gemist, false, 'een uitleg, of iets dat je zelf bewaart: geen knop');
  await api('/api/lijst?week=1');
  assert.equal(netstand().gemist, true);
  assert.match(balkHtml(netstand()), /Niet alles kon opgehaald worden.*Opnieuw proberen/);
  assert.match(balkHtml({ ...netstand(), net: false, zonderInternet: true }), /Geen internet\..*Opnieuw proberen/);
  assert.doesNotMatch(balkHtml({ net: false, mislukt: [], gemist: false }), /Opnieuw/);
  met({ '/api/lijst': { body: { ok: 1 } } });
  await api('/api/lijst?week=2');
  assert.equal(netstand().gemist, false, 'intussen gelukt');

  const balk = vak('offlinebalk');
  let klik;
  let keren = 0;
  balk.addEventListener = (soort, doe) => { if (soort === 'click') klik = doe; };
  koppelOffline(() => { keren += 1; });
  met({});
  await api('/api/lijst');
  // Ook de vraag of er internet is, moet eerst lukken.
  const knop = { dataset: { opnieuw: '' }, disabled: false };
  const echt = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await klik({ target: knop });
  assert.equal(keren, 0);
  globalThis.fetch = echt;
  await klik({ target: knop });
  assert.deepEqual([keren, netstand().gemist], [1, false]);
});
