// Meldingen aanzetten op een toestel, en kinderen zonder ploeg (0.76.2).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { b64urlNaarBytes, maakVapidSleutels } from '../src/lib/push.js';
import { pushNaarToestellen } from '../src/lib/verwittigen.js';
import { agendaVan } from '../src/routes/agenda.js';
import { pushMislukt, pushToestellen, toestelFout } from '../src/routes/push.js';
import { haalConfig } from '../public/js/api.js';
import { spelersTabel } from '../public/js/schermen/ploeg-spelers.js';
import { teamLeden } from '../src/routes/admin/bekijken.js';
import { ploeggenoten } from '../src/routes/ploeggenoten.js';
import { blokHtml, vormHtml } from '../public/js/schermen/afwezig.js';
import { personenIn } from '../public/js/schermen/gezin.js';
import { juisteSleutel, kanMeldingenVragen, metGrens, stuurTestbericht, testberichtTekst, toonMeldingenstatus, zetMeldingenAan, zetMeldingenUit } from '../public/js/schermen/meldingen.js';

const { publiek } = await maakVapidSleutels();
const ander = await maakVapidSleutels();

/** Een browser met een nagemaakte pushdienst. `faal`: hoeveel keer inschrijven eerst mislukt. */
async function browser({ faal = 0, bestaand = null, bewaar = 200, toestemming = 'granted' } = {}) {
  const vakken = new Map();
  const vak = (id) => vakken.get(id) ?? vakken.set(id, { id, hidden: false, textContent: '', classList: { toggle() {} } }).get(id);
  const oproepen = [];
  const gezien = [];
  vakken.set('meldingenmelding', { classList: { toggle() {} }, set textContent(t) { gezien.push(t); }, get textContent() { return gezien.at(-1) ?? ''; } });
  const abonnement = (sleutel) => ({
    endpoint: `https://web.push.apple.com/${sleutel.slice(0, 5)}`,
    options: { applicationServerKey: b64urlNaarBytes(sleutel).buffer },
    getKey: () => new Uint8Array([1, 2]).buffer,
    unsubscribe: async () => { if (!stand.klem) stand.nu = null; stand.uitgeschreven += 1; return !stand.klem; },
  });
  const stand = { nu: bestaand && abonnement(bestaand), pogingen: 0, uitgeschreven: 0, vakken, vak, oproepen, gezien };
  const registratie = {
    pushManager: {
      getSubscription: async () => stand.nu,
      subscribe: async () => {
        stand.pogingen += 1;
        if (stand.pogingen <= faal) throw new DOMException('dienst weigert', 'AbortError');
        stand.nu = abonnement(publiek);
        return stand.nu;
      },
    },
  };
  const zet = (naam, waarde) => Object.defineProperty(globalThis, naam, { value: waarde, configurable: true, writable: true });
  zet('document', { getElementById: vak });
  zet('navigator', { userAgent: 'iPhone', serviceWorker: { register: async () => registratie, ready: Promise.resolve(registratie), getRegistration: async () => registratie } });
  zet('window', { PushManager: class {}, Notification: class {}, matchMedia: () => ({ matches: true }), navigator: {} });
  zet('Notification', { permission: 'granted', requestPermission: async () => toestemming });
  zet('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
  zet('sessionStorage', { getItem: () => null, setItem() {}, removeItem() {} });
  zet('fetch', async (pad, o = {}) => {
    const body = o.body ? JSON.parse(o.body) : null;
    oproepen.push({ pad, body });
    const antwoord = {
      '/api/config': { vapid_publiek: publiek },
      '/api/sessie/vernieuw': { access_token: 't' },
      '/api/push/toestellen': { toestellen: stand.server ?? (stand.nu ? [{ endpoint: stand.nu.endpoint }] : []) },
    }[pad] ?? { kanaal_voorkeur: 'beide' };
    const status = pad === '/api/push/abonneer' ? bewaar : 200;
    return new Response(JSON.stringify(status === 200 ? antwoord : { fout: 'databank bezet' }), { status });
  });
  await haalConfig();
  return stand;
}
const melding = (s) => s.vak('meldingenmelding').textContent;

test('aanzetten: een eerste weigering van Apple wordt nog eens geprobeerd', async () => {
  const s = await browser({ faal: 1 });
  await zetMeldingenAan();
  assert.equal(s.pogingen, 2);
  assert.match(melding(s), /^Gelukt: de meldingen staan aan op dit toestel/);
  assert.deepEqual(s.gezien.map((t) => t.match(/stap \d van 3/)?.[0] ?? 'klaar'), ['stap 1 van 3', 'stap 2 van 3', 'stap 3 van 3', 'klaar']);
  assert.match(s.gezien[0], /kan een minuut duren\. Hou de app open/);
  assert.equal(s.vak('meldingenaan').textContent, 'Meldingen aanzetten');
  assert.deepEqual([s.vak('meldingenaan').hidden, s.vak('meldingenuit').hidden, s.vak('meldingenaan').disabled], [true, false, false]);
});

test('aanzetten mislukt: het scherm zegt bij welke stap, en de beheerder ziet het ook', async () => {
  const s = await browser({ faal: 9 });
  await zetMeldingenAan();
  assert.match(melding(s), /^Niet gelukt: de meldingen staan nog uit\. Het liep mis bij het inschrijven bij Apple of Google: AbortError: dienst weigert\./);
  assert.deepEqual(s.oproepen.find((o) => o.pad === '/api/push/mislukt').body, { stap: 'inschrijven', fout: 'AbortError: dienst weigert' });
  assert.equal(s.vak('meldingenaan').disabled, false, 'je kan het opnieuw proberen');

  const b = await browser({ bewaar: 500 });
  await zetMeldingenAan();
  assert.match(melding(b), /bij het bewaren: databank bezet/);

  const nee = await browser({ toestemming: 'denied' });
  await zetMeldingenAan();
  assert.match(melding(nee), /Zonder toestemming/);
  assert.equal(nee.pogingen, 0);
});

test('aanzetten vanuit Nog even aanvullen: de uitleg komt daar, en enkel wie nog niets koos krijgt de vraag (C47, 0.95.0)', async () => {
  const s = await browser({});
  Notification.permission = 'default';
  assert.equal(await kanMeldingenVragen(), true);
  const knop = { id: 'aanvulmeldingen', disabled: false, textContent: '' };
  const gezegd = [];
  assert.equal(await zetMeldingenAan(knop, (tekst) => gezegd.push(tekst)), true);
  assert.equal(gezegd.at(-1), 'Gelukt: de meldingen staan aan op dit toestel.', 'er is daar geen knop voor een testbericht');
  assert.equal(gezegd.length, 4);
  assert.ok(!s.gezien.length, 'niets in Mijn voorkeuren');
  assert.equal(await kanMeldingenVragen(), false, 'ze staan al aan');
  for (const permission of ['granted', 'denied']) {
    await browser({});
    Notification.permission = permission;
    assert.equal(await kanMeldingenVragen(), false, permission);
  }
  await browser({ toestemming: 'denied' });
  assert.equal(await zetMeldingenAan(knop, (tekst) => gezegd.push(tekst)), false);
  assert.match(gezegd.at(-1), /Zonder toestemming/);
  await browser({ faal: 9 });
  assert.equal(await zetMeldingenAan(knop, (tekst) => gezegd.push(tekst)), false);
});

test('een inschrijving met een oude sleutel van de club wordt vervangen', async () => {
  const s = await browser({ bestaand: ander.publiek });
  assert.equal(juisteSleutel(s.nu, publiek), false);
  assert.equal(juisteSleutel({}, publiek), true, 'zegt de browser het niet, dan niets kapotmaken');
  await toonMeldingenstatus();
  assert.equal(s.vak('meldingenaan').hidden, false, 'met een oude sleutel komt er niets toe, dus staat het niet aan');
  await zetMeldingenAan();
  assert.deepEqual([s.uitgeschreven, s.pogingen], [1, 1]);
  assert.equal(juisteSleutel(s.nu, publiek), true);
  // Een dode inschrijving ziet er op het toestel net zo uit als een goede (0.95.2).
  await zetMeldingenAan();
  assert.deepEqual([s.uitgeschreven, s.pogingen], [2, 2], 'aanzetten begint altijd opnieuw');
});

test("kent de server het toestel niet, dan staat er niet dat meldingen aanstaan", async () => {
  const s = await browser({ bestaand: publiek });
  s.server = [];
  await toonMeldingenstatus();
  assert.equal(s.vak('meldingenaan').hidden, false);
  assert.match(s.vak('meldingenstatus').textContent, /staan uit/);
});

test('uitzetten: bij de server en op het toestel, ook als de server niet antwoordt', async () => {
  const s = await browser({ bestaand: publiek });
  await zetMeldingenUit();
  assert.match(s.gezien[0], /^Bezig met uitzetten/);
  assert.match(melding(s), /^Gelukt: de meldingen staan uit/);
  assert.deepEqual(s.oproepen.find((o) => o.pad === '/api/push/afmelden').body, { endpoint: `https://web.push.apple.com/${publiek.slice(0, 5)}` });
  assert.deepEqual([s.nu, s.vak('meldingenaan').hidden, s.vak('meldingenuit').hidden], [null, false, true]);
  await zetMeldingenAan();
  assert.match(melding(s), /^Gelukt: de meldingen staan aan/, 'daarna kan het weer aan');

  const offline = await browser({ bestaand: publiek });
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await zetMeldingenUit();
  assert.equal(offline.nu, null);
  assert.match(melding(offline), /^Gelukt/);

  const vast = await browser({ bestaand: publiek });
  vast.klem = true;
  await zetMeldingenUit();
  assert.match(melding(vast), /^Niet gelukt: de meldingen staan nog aan/);
  assert.equal(vast.vak('meldingenuit').disabled, false);
});

test('elke melding komt er apart bij: geen vast label dat de vorige stil vervangt', async () => {
  const luister = {};
  const getoond = [];
  const self = {
    addEventListener: (naam, fn) => { luister[naam] = fn; }, skipWaiting() {},
    registration: { showNotification: async (titel, o) => getoond.push(o) }, clients: { matchAll: async () => [] },
  };
  new Function('self', readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'))(self);
  for (const tekst of ['een', 'twee']) {
    let klaar;
    luister.push({ data: { json: () => ({ titel: 't', tekst }) }, waitUntil: (p) => { klaar = p; } });
    await klaar;
  }
  assert.deepEqual(getoond.map((o) => o.body), ['een', 'twee']);
  assert.ok(getoond.every((o) => !o.tag));
});

test('een toestel dat niet antwoordt, houdt het andere niet op', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, email) VALUES ('p1', 'a@x.be')`);
  const paar = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = Buffer.from(await crypto.subtle.exportKey('raw', paar.publicKey)).toString('base64url');
  for (const n of ['oud', 'nieuw']) db._sqlite.prepare(`INSERT INTO push_abonnementen (persoon_id, endpoint, p256dh, auth) VALUES ('p1', ?, ?, ?)`).run(`https://push.example/${n}`, p256dh, Buffer.alloc(16, 1).toString('base64url'));
  let nieuw;
  const nieuwVertrok = new Promise((k) => { nieuw = k; });
  globalThis.fetch = async (url, o) => {
    assert.ok(o.signal instanceof AbortSignal, 'met een grens in tijd');
    if (String(url).endsWith('nieuw')) { nieuw(); return { ok: true, status: 201 }; }
    await nieuwVertrok; // antwoordt pas als het nieuwe al vertrokken is
    return { ok: false, status: 410 };
  };
  const uit = await pushNaarToestellen({ db, env: { VAPID_PUBLIEK: ander.publiek, VAPID_PRIVE: ander.prive } }, 'p1', { titel: 't', tekst: 'x' });
  assert.deepEqual([uit.verstuurd, uit.verlopen], [1, 1]);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM push_abonnementen`).get().n, 1);
});

test('twee keer testen geeft twee keer een ander uur', () => {
  const uit = { modus: 'normaal', mail: 'verstuurd', push: { verstuurd: 1, verlopen: 0, toestellen: 1 } };
  assert.match(testberichtTekst(uit, '14:32:10').tekst, /^Om 14:32:10: Mail: verstuurd/);
  assert.match(testberichtTekst(uit).tekst, /^Om \d\d:\d\d:\d\d: /);
});

test('geen testadres: de melding zegt waar het moet', () => {
  const { tekst, fout } = testberichtTekst({ modus: 'omleiden', mail: 'geen omleidadres', push: { verstuurd: 0, verlopen: 0, toestellen: 0 } });
  assert.match(tekst, /Beheer, Configuratie, Instellingen: Testadres/);
  assert.equal(fout, true);
});

test('testbericht zonder verbinding: dat staat er, en je kan het opnieuw proberen', async () => {
  const s = await browser();
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await stuurTestbericht();
  assert.match(s.vak('testberichtmelding').textContent, /Geen antwoord gekregen/);
  assert.equal(s.vak('testberichtknop').disabled, false);
});

test('een stap die nooit antwoordt, houdt het scherm niet vast', async () => {
  await assert.rejects(metGrens(new Promise(() => {}), 0.01), /geen antwoord/);
  assert.equal(await metGrens(Promise.resolve(3), 1), 3);
});

test('de server: mislukking noteren met een grens, en mailto: hoeft niet in het contact', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, email) VALUES ('p1', 'a@x.be')`);
  const vraag = (body) => pushMislukt({ db, persoon: { id: 'p1' }, request: new Request('https://x', { method: 'POST', body: JSON.stringify(body) }) });
  assert.equal((await vraag({ stap: 'onzin' })).status, 400);
  for (let i = 0; i < 7; i++) assert.equal((await vraag({ stap: 'inschrijven', fout: 'x'.repeat(500) })).status, 200);
  const regels = db._sqlite.prepare(`SELECT details FROM logboek WHERE wat = 'meldingen aanzetten mislukt'`).all();
  assert.equal(regels.length, 5);
  assert.ok(regels[0].details.startsWith('bij inschrijven: xxx') && regels[0].details.length < 230);

  const toestel = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = Buffer.from(await crypto.subtle.exportKey('raw', toestel.publicKey)).toString('base64url');
  db._sqlite.prepare(`INSERT INTO push_abonnementen (persoon_id, endpoint, p256dh, auth) VALUES ('p1', 'https://push.example/geheim', ?, ?)`).run(p256dh, Buffer.alloc(16, 1).toString('base64url'));
  let sub;
  globalThis.fetch = async (url, o) => {
    sub = JSON.parse(Buffer.from(o.headers.Authorization.match(/t=[^.]+\.([^.]+)/)[1], 'base64url')).sub;
    return new Response('{"reason":"BadJwtToken"}', { status: 403 });
  };
  const env = { VAPID_PUBLIEK: ander.publiek, VAPID_PRIVE: ander.prive, VAPID_CONTACT: ' mailto:club@x.be ' };
  const uit = await pushNaarToestellen({ db, env }, 'p1', { titel: 't', tekst: 'x' });
  assert.equal(sub, 'mailto:club@x.be');
  assert.equal(uit.geweigerd, 1);
  assert.equal(db._sqlite.prepare(`SELECT details FROM logboek WHERE wat LIKE 'melding geweigerd%'`).get().details, 'push.example: status 403 {"reason":"BadJwtToken"}', 'zonder het adres van het toestel');
  assert.match(testberichtTekst({ modus: 'normaal', mail: 'verstuurd', push: uit }).tekst, /geweigerd door Apple of Google/);
  assert.equal((await (await pushToestellen({ db, persoon: { id: 'p1' } })).json()).toestellen[0].endpoint, 'https://push.example/geheim');
});

// --- Gezin ----------------------------------------------------------------------

test('een kind zonder ploeg staat bij de keuze, met uitleg, en telt niet als speler', async () => {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('s', 's', 1);
    INSERT INTO teams (guid, seizoen, naam, categorie) VALUES ('T', 's', 'U12', 'G12');
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('o', 'Olga', 'K'), ('a', 'Ann', 'K'), ('b', '<Bo>', 'K'), ('w', 'Weg', 'K');
    UPDATE personen SET actief = 0 WHERE id = 'w';
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('o', 'a'), ('o', 'b'), ('o', 'w');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('a', 'T', 's');
  `);
  const persoon = { id: 'o', voornaam: 'Olga', achternaam: 'K' };
  const uit = await agendaVan({ db, persoon, rechten: await rechtenVoor(db, 'o', 's'), seizoen: { code: 's' } });
  assert.deepEqual(uit.spelers.map((p) => p.id), ['a']);
  assert.deepEqual(uit.zonder_ploeg.map((p) => p.id), ['b']);
  assert.deepEqual(uit.kinderen.map((p) => p.id).sort(), ['a', 'b']);
  assert.deepEqual(personenIn(uit.agenda, uit.te_beantwoorden, uit.kinderen).map((p) => p.id).sort(), ['a', 'b']);

  const html = blokHtml(uit, { vorm: true, periode: null, wie: null }, '2027-01-01');
  assert.match(html, /&lt;Bo&gt; zit dit seizoen nog in geen ploeg/);
  assert.doesNotMatch(html, /<Bo>|<option value="b"/);
  assert.match(vormHtml([{ id: 'x', ik: true }, { id: 'a', kort: 'Ann' }], '2027-01-01', { gekozen: 'a' }), /value="a" selected/);
});

test('de langere afwezigheid staat onder de agenda, met een link bij Afwezig', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('id="agendalijst"') < html.indexOf('id="afwezigblok"'));
  const agenda = readFileSync(new URL('../public/js/schermen/agenda.js', import.meta.url), 'utf8');
  assert.match(agenda, /data-langer="\$\{veilig\(it\.voor\.id\)\}"/);
  assert.match(agenda, /openAfwezig\(knop\.dataset\.langer\)/);
});

test('wie de club zelf toevoegde, is niet "niet meer bij de bond", en hoort bij de ploeggenoten', async () => {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('s', 's', 1);
    INSERT INTO teams (guid, seizoen, naam, categorie) VALUES ('T', 's', 'U12', 'G12');
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('a', 'Zelf', 'Club'), ('b', 'Weg', 'Bond'), ('c', 'Gewoon', 'Lid');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond) VALUES ('a', 'T', 's', 'club', 0), ('b', 'T', 's', 'vbl', 0), ('c', 'T', 's', 'vbl', 1);
  `);
  const ctx = { db, persoon: { id: 'c' }, rechten: { mag: () => true }, seizoen: { code: 's' }, request: new Request('https://x/?team=T') };
  const { spelers } = await (await teamLeden(ctx)).json();
  const rij = (naam) => spelersTabel(spelers.filter((s) => s.voornaam === naam), [], true);
  assert.match(rij('Zelf'), /zelf toegevoegd/);
  assert.doesNotMatch(rij('Zelf'), /niet meer/);
  assert.match(rij('Weg'), /niet meer bij de bond/);
  assert.doesNotMatch(rij('Gewoon'), /zelf|niet meer/);
  const genoten = JSON.stringify(await (await ploeggenoten(ctx)).json());
  assert.match(genoten, /Zelf/);
  assert.doesNotMatch(genoten, /Weg/);
});

test('een toestel dat bleef hangen of Face ID weigerde: in het logboek, met een grens (0.98.2)', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, email) VALUES ('p1', 'a@x.be')`);
  const vraag = (body) => toestelFout({ db, persoon: { id: 'p1' }, request: new Request('https://x', { method: 'POST', body: JSON.stringify(body) }) });
  for (const wat of ['onzin', 'constructor', undefined]) assert.equal((await vraag({ wat })).status, 400);
  for (let i = 0; i < 7; i += 1) assert.equal((await vraag({ wat: 'traag', uitleg: 'x'.repeat(900) })).status, 200);
  await vraag({ wat: 'sleutel', uitleg: 'bij toestel: NotAllowedError' });
  const regels = db._sqlite.prepare(`SELECT wat, details, wie FROM logboek ORDER BY id`).all().map((r) => ({ ...r }));
  assert.equal(regels.length, 6);
  assert.deepEqual([regels[0].wat, regels[0].details.length], ['openen duurde lang', 250]);
  assert.deepEqual(regels[5], { wat: 'Face ID instellen mislukt', details: 'bij toestel: NotAllowedError', wie: 'p1' });
});
