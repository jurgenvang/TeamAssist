// Praten met de eigen API.
//
// Alles loopt hier langs, zodat wat er bij een verlopen aanmelding of een weggevallen net moet
// gebeuren, op één plaats staat.
//
// Sinds 0.96.0 zit de aanmelding in een HttpOnly-cookie van de Worker, en stuurt de browser die
// vanzelf mee. Deze pagina kent dus geen enkel geheim: een script kan er ook geen meenemen.

const TESTROL = 'teamassist.testrol';
const ALS = 'teamassist.als';

import {
  configBewaard, configBewaren, magWachten, metWachtrij, mislukt, onthoud, teOnthouden, uitGeheugen, uitWacht, wachtrij, wisOffline, zetInWacht,
} from './offline.js';
import { zetIcoon } from './teller.js';
import { bleefHangen, kwamToch, neemTraag, VROEG } from './traag.js';

export let config = null;

// Zo lang wacht een scherm op het net als er iets van de vorige keer is (0.98.2). Een verzoek op
// een iPhone blijft soms hangen terwijl het net werkt, en dan stond de app gewoon stil.
export const EERST_NET = 4000;
// Bij het openen korter: wat er de vorige keer stond, staat al op het toestel (vraag van Jurgen, 0.98.3).
export const BIJ_OPENEN = 1000;
// Zegt de balk pas daarna: komt het nieuwe er meteen achteraan, dan flitst er niets.
export const ZEG_LAAT = 2000;
// Blijft een verzoek hangen, dan lukt een nieuw vaak wel. Daarna nog enkele keren (0.98.3).
export const TWEEDE_POGING = 5000;
export const VOLGENDE_POGING = 15000;
const POGINGEN = ['eerste poging', 'tweede poging', 'derde poging', 'vierde poging', 'vijfde poging'];
const na = (ms) => new Promise((klaar) => setTimeout(klaar, ms));

/** Lezen, en opnieuw proberen als er niets komt. Enkel voor wat vlug hoort te gaan: iets van de bond twee keer ophalen helpt niemand. */
function leesMeerdereKeren(pad, opties) {
  const begin = Date.now();
  return new Promise((ok, mis) => {
    let open = 1;
    let gedaan = 1;
    const fout = (e) => {
      open -= 1;
      if (open) return;
      stop('fout');
      mis(e);
    };
    const goed = (poging) => (r) => { stop(poging); ok(r); };
    const opnieuw = () => {
      open += 1;
      fetch(pad, { ...opties, cache: 'no-store' }).then(goed(POGINGEN[gedaan]), fout);
      gedaan += 1;
      if (gedaan < POGINGEN.length) volgende = setTimeout(opnieuw, VOLGENDE_POGING);
    };
    let volgende = setTimeout(opnieuw, TWEEDE_POGING);
    const lang = setTimeout(() => bleefHangen(pad, begin), GEDULD);
    const stop = (uitkomst) => { clearTimeout(volgende); clearTimeout(lang); kwamToch(pad, begin, uitkomst); };
    fetch(metVooraf(pad), opties).then(goed('eerste poging'), fout);
  });
}

export async function haalConfig() {
  const oud = configBewaard();
  const vers = leesMeerdereKeren('/api/config').then((r) => r.json()).then((c) => {
    config = c;
    configBewaren(c);
    return c;
  });
  if (!oud) return vers;
  // Zonder internet volstaat die van de vorige keer (C23), en ook als het te lang duurt.
  const uit = await Promise.race([vers.catch(() => verbinding(false)), na(BIJ_OPENEN)]);
  config = uit ?? oud;
  return config;
}

/** Welke versie de server nu heeft, zonder iets te bewaren (schil.js). */
export const serverVersie = async () => (await (await fetch('/api/config', { cache: 'no-store', ...hoogstens(5) })).json()).versie;

let lopend = null;

/**
 * Wat index.html al vroeg vóór dit script er was (S125, 0.109.0): wie je bent en je agenda vertrekken
 * samen met de pagina, in plaats van na de laatste module. Onder een eigen adres, en daardoor nooit
 * het antwoord voor iemand anders: wie als een ander kijkt, stuurt een kop mee en vraagt het gewone adres.
 * Eén keer, en enkel bij het openen: daarna is het antwoord oud.
 */
const VOORAF = 20000;
const vooraf = new Set(['/api/mij', '/api/mij/agenda']);
const vergeetVooraf = () => vooraf.clear();
const metVooraf = (pad) => (vooraf.delete(pad) && alsZichzelf() && performance.now() < VOORAF ? pad + VROEG : pad);

// --- zonder internet (C23 en C34, 0.88.0; zie offline.js) --------------------

let net = true;
let traag = 0; // hoeveel verzoeken er al te lang op antwoord wachten
let laat = 0; // hoeveel antwoorden er nog moeten komen terwijl er iets ouds staat (0.98.2)
let zegLaat = 0; // en hoeveel daarvan al lang genoeg om het te zeggen (0.98.3)
let anders = null; // het antwoord dat anders was dan wat er stond, tot alles er is
const pasBinnen = new Map(); // dat het scherm zich meteen daarna vernieuwt, vraagt niets extra aan de server
const PAS = 10000;
const TOESTELFOUT = '/api/mij/toestelfout';
const gevraagd = new Set(); // wat sinds het openen al eens gevraagd is
let getoondVan = null; // van wanneer is wat er nu uit het geheugen getoond wordt
let sturen = null;
const gemist = new Set(); // wat niet opgehaald raakte, en dus op het scherm ontbreekt (0.96.0)

const meldNet = () => globalThis.dispatchEvent?.(new Event('teamassist-net'));

function verbinding(is) {
  // Een antwoord dat nog onderweg was toen het net wegviel, is geen bewijs dat het er weer is (0.95.2).
  if (is && globalThis.navigator?.onLine === false) return;
  const was = net;
  net = is;
  if (is && !laat) getoondVan = null;
  if (was !== is) meldNet();
  if (is) stuurDoor();
}

/** Wat de balk toont (schermen/offline.js). */
export const netstand = () => ({ net, zonderInternet: globalThis.navigator?.onLine === false, traag: traag > 0, laat: zegLaat > 0, getoondVan, wacht: wachtrij().length, mislukt: mislukt(), gemist: gemist.size > 0 });

/**
 * Het toestel meldt dat het net wegviel of terug is (0.95.1). Weg is zeker. Terug niet: wifi
 * zonder internet heet ook 'online'. Dan vragen we eerst iets kleins.
 */
export async function kijkNet() {
  if (globalThis.navigator?.onLine === false) return verbinding(false);
  try {
    await fetch('/api/config', { cache: 'no-store', ...hoogstens(10) });
    verbinding(true);
  } catch {
    verbinding(false);
  }
}

/**
 * Wifi zonder internet geeft geen fout maar stilte: een verzoek hangt dan tot een minuut. Na acht
 * seconden zegt de balk dat er nog iets loopt. Afbreken doen we niet: een ophaling bij de bond mag lang duren.
 */
export const GEDULD = 8000;
async function metGeduld(oproep) {
  let telt = 0;
  const klok = setTimeout(() => { telt = 1; traag += 1; meldNet(); }, GEDULD);
  try {
    return await oproep();
  } finally {
    clearTimeout(klok);
    if (telt) {
      traag -= 1;
      meldNet();
    }
  }
}

/** Als wie kijkt iemand? Van een ander onthoudt dit toestel niets, en wacht er ook niets. */
const alsZichzelf = () => !alsKeuze()?.id && !testrol();

/** Geen verbinding: uit het geheugen, in de wachtrij, of eerlijk zeggen dat het niet gaat. */
function zonderNet(pad, methode, body) {
  verbinding(false);
  if (alsZichzelf()) {
    if (methode === 'POST' && magWachten(pad) && zetInWacht(pad, body)) {
      meldNet();
      return { status: 200, body: { wacht: true } };
    }
    const oud = methode === 'GET' ? uitGeheugen(pad) : null;
    if (oud) {
      getoondVan = oud.op;
      meldNet();
      return { status: 200, body: oud.body };
    }
  }
  return { status: 503, body: { fout: GEEN_NET } };
}

/** Stuurt door wat wachtte, in volgorde. Nooit twee keer tegelijk. */
export function stuurDoor() {
  if (!sturen && wachtrij().length && alsZichzelf()) {
    sturen = (async () => {
      for (const w of wachtrij()) {
        // Hoe lang geleden, en niet hoe laat: de klok van een toestel kan verkeerd staan.
        const leeftijd = Math.max(1, Math.round((Date.now() - w.sinds) / 1000));
        let antwoord;
        try {
          antwoord = await voerUit(w.pad, { method: 'POST', headers: kopHeaders({ 'content-type': 'application/json' }), body: JSON.stringify({ ...w.body, leeftijd }) });
        } catch {
          return;
        }
        // Aangemeld blijven lukt niet, of de server heeft het moeilijk: later opnieuw.
        if (typeof antwoord === 'string' || antwoord.status === 401 || antwoord.status >= 500) return;
        uitWacht(w, antwoord.ok ? null : (await antwoord.json().catch(() => null))?.fout ?? KAPOT);
      }
    })().finally(() => {
      sturen = null;
      meldNet();
    });
  }
  return sturen ?? Promise.resolve();
}

const sessieOproep = (stap, body) => {
  vergeetVooraf();
  return fetch(`/api/sessie/${stap}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}), ...hoogstens(20) });
};

/**
 * Ben ik aangemeld? 'ok', 'weg' of 'storing'. Zet ook een aanmelding van voor 0.96.0 om naar de
 * nieuwe. Nooit twee tegelijk: die van vroeger is maar één keer in te ruilen.
 */
export function kijkSessie() {
  lopend ??= sessieOproep('vernieuw')
    .then((r) => (r.ok ? 'ok' : r.status === 401 ? 'weg' : 'storing'))
    .catch(() => {
      verbinding(false);
      return 'storing';
    })
    .finally(() => {
      lopend = null;
    });
  return lopend;
}

/**
 * Aanmelden met een code of een link. Geeft null, of { bevestig: adres } als er nog een klik
 * nodig is: de link werd dan in een andere browser gevraagd. Of { kies: [{ id, naam }] } als meer dan
 * één volwassene dat gsm-nummer heeft (S123, 0.108.0). Gooit met `status` als het niet lukt.
 */
export async function meldAan(bewijs) {
  const antwoord = await sessieOproep('start', bewijs);
  if (!antwoord.ok) throw metStatus(`status ${antwoord.status}`, antwoord.status);
  const uit = await antwoord.json().catch(() => null);
  return uit?.bevestig || uit?.kies ? uit : null;
}

/** Het getal dat het toestel ondertekent voor Face ID of een vingerafdruk (C61, 0.98.0). */
export async function vraagUitdaging() {
  const antwoord = await sessieOproep('uitdaging');
  if (!antwoord.ok) throw metStatus(`status ${antwoord.status}`, antwoord.status);
  return antwoord.json();
}

/** Aanmelden met wat het toestel ondertekende. Geeft 'ok' of 'onbekend'; gooit met `status` als het anders misloopt. */
export async function meldAanMetSleutel(bewijs) {
  const antwoord = await sessieOproep('sleutel', bewijs);
  if (antwoord.ok) return 'ok';
  if ((await antwoord.json().catch(() => null))?.onbekend) return 'onbekend';
  throw metStatus(`status ${antwoord.status}`, antwoord.status);
}

export async function afmelden() {
  try {
    await sessieOproep('stop');
  } catch {
    // Zonder net blijft de aanmelding staan; het scherm hieronder gaat wel dicht.
  }
  wisOffline();
  bewaarAls(null);
  zetIcoon(0);
}

/**
 * Aanmelden als (T12): `{ id }` van de gekozen persoon, `{ zelf: true }`, of null
 * als er nog niet gekozen is. In sessionStorage en niet in localStorage: de
 * keuze mag een gesloten venster niet overleven.
 */
export function alsKeuze() {
  try {
    return JSON.parse(sessionStorage.getItem(ALS) || 'null');
  } catch {
    return null;
  }
}

export function bewaarAls(keuze) {
  try {
    pasBinnen.clear();
    if (keuze) sessionStorage.setItem(ALS, JSON.stringify(keuze));
    else sessionStorage.removeItem(ALS);
  } catch {
    // Geen opslag: dan blijft hij gewoon zichzelf.
  }
}

/** De rol waarmee een beheerder wil kijken, of null. */
export function testrol() {
  try {
    return JSON.parse(localStorage.getItem(TESTROL) || 'null');
  } catch {
    return null;
  }
}

export function bewaarTestrol(keuze) {
  if (keuze) localStorage.setItem(TESTROL, JSON.stringify(keuze));
  else localStorage.removeItem(TESTROL);
}

function kopHeaders(extra = {}) {
  const als = alsKeuze()?.id;
  const rol = als ? null : testrol();
  return {
    // De gekozen rol gaat in een kop mee. De backend versmalt daarmee de
    // rechten; verbreden kan ze niet.
    ...(als ? { 'x-teamassist-als': als } : {}),
    ...(rol ? { 'x-teamassist-rol': rol.rol } : {}),
    ...(rol?.team ? { 'x-teamassist-team': rol.team } : {}),
    ...extra,
  };
}

/**
 * Een storing in gewone woorden (S71, 0.96.0). Tot dan stond er 'interne fout' of 'Fout 502' op het
 * scherm: daar kan niemand iets mee. Elk scherm toont `body.fout`, en die is er dus altijd, ook als
 * het antwoord van Cloudflare zelf komt en geen uitleg heeft. De server kent dezelfde zin (src/index.js).
 */
export const KAPOT = 'er ging iets mis aan onze kant; probeer het zo meteen opnieuw';
const GEEN_NET = 'geen internet';
const metUitleg = (body) => (body?.fout ? body : { ...body, fout: KAPOT });

/** Wat iemand moet zien maar er niet is, krijgt in de balk een knop 'Opnieuw proberen'. */
function noteer(pad, { status, body }) {
  const [kort] = pad.split('?');
  const weg = status >= 500 && [KAPOT, GEEN_NET].includes(body?.fout);
  if (weg === gemist.has(kort)) return;
  if (weg) gemist.add(kort);
  else gemist.delete(kort);
  meldNet();
}

/** Een ander scherm, of een nieuwe poging: wat ontbrak, wordt opnieuw geteld. */
export function vergeetGemist() {
  if (!gemist.size) return;
  gemist.clear();
  meldNet();
}

/**
 * Voert het verzoek uit. Zegt de server dat er niemand aangemeld is, dan één keer kijken of er nog
 * een aanmelding van vroeger is. Geeft het antwoord, of 'storing'.
 */
async function voerUit(pad, opties) {
  const antwoord = await (opties.method === 'GET' && teOnthouden(pad) ? leesMeerdereKeren(pad, opties) : fetch(pad, opties));
  if (antwoord.status !== 401) return antwoord;
  const uitkomst = await kijkSessie();
  return uitkomst === 'ok' ? fetch(pad, opties) : uitkomst === 'storing' ? 'storing' : antwoord;
}

export async function api(pad, methode = 'GET', body = null) {
  // Na een wijziging is wat pas binnenkwam misschien al oud.
  if (methode !== 'GET' && pad !== TOESTELFOUT) { pasBinnen.clear(); vergeetVooraf(); }
  const pas = alsZichzelf() ? pasBinnen.get(pad) : null;
  if (methode === 'GET' && pas && Date.now() - pas.op < PAS) return pas.uit;
  const vers = vraag(pad, methode, body);
  if (methode !== 'GET') return vers;
  const oud = alsZichzelf() ? uitGeheugen(pad) : null;
  const geduld = gevraagd.has(pad) ? EERST_NET : BIJ_OPENEN;
  gevraagd.add(pad);
  const uit = oud ? await Promise.race([vers, na(geduld)]) : await vers;
  if (!uit) return toonOud(pad, oud, vers);
  noteer(pad, uit);
  if (pad === '/api/mij' && uit.status === 200) meldTraag();
  return uit;
}

/** Het antwoord laat op zich wachten: wat er laatst stond, en het scherm opnieuw zodra het er is. */
function toonOud(pad, oud, vers) {
  laat += 1;
  getoondVan = Math.min(getoondVan ?? oud.op, oud.op);
  let gezegd = false;
  const zeg = setTimeout(() => { gezegd = true; zegLaat += 1; meldNet(); }, ZEG_LAAT);
  vers.then((uit) => {
    laat -= 1;
    clearTimeout(zeg);
    if (gezegd) zegLaat -= 1;
    noteer(pad, uit);
    if (!laat && net) getoondVan = null;
    meldNet();
    // Stond het er al zo, dan hoeft het scherm niet opnieuw. Anders wel, met wat er net binnenkwam:
    // het nog eens vragen kost tijd, en op een trage verbinding zou dat blijven duren.
    if (uit.status === 200 && net) pasBinnen.set(pad, { op: Date.now(), uit });
    if (net && (uit.status === 401 || (uit.status === 200 && JSON.stringify(uit.body) !== JSON.stringify(oud.body)))) anders = anders?.status === 401 ? anders : uit;
    if (laat || !net) return;
    const { status } = anders ?? {};
    anders = null;
    if (status) globalThis.dispatchEvent?.(Object.assign(new Event('teamassist-laat'), { status }));
    meldTraag();
  });
  return { status: 200, body: oud.body };
}

function meldTraag() {
  const uitleg = alsZichzelf() ? neemTraag() : null;
  if (uitleg) api(TOESTELFOUT, 'POST', { wat: 'traag', uitleg }).catch(() => {});
}

async function vraag(pad, methode, body) {
  const opties = {
    method: methode,
    headers: kopHeaders(body ? { 'content-type': 'application/json' } : {}),
    ...(body ? { body: JSON.stringify(body) } : {}),
  };

  let antwoord;
  try {
    antwoord = await metGeduld(() => voerUit(pad, opties));
  } catch {
    return zonderNet(pad, methode, body);
  }
  if (antwoord === 'storing') return net ? { status: 503, body: { fout: KAPOT } } : zonderNet(pad, methode, body);
  verbinding(true);
  const uit = { status: antwoord.status, body: await antwoord.json().catch(() => null) };
  if (!antwoord.ok) uit.body = metUitleg(uit.body);
  if (methode === 'GET' && uit.status === 200 && alsZichzelf()) {
    onthoud(pad, uit.body);
    uit.body = metWachtrij(pad, uit.body);
  }
  return uit;
}

/**
 * Zoals api(), maar met platte tekst in plaats van JSON — voor het CSV-
 * sjabloon. Een eigen functie in plaats van api() overladen: JSON.stringify()
 * op een CSV-string zou de aanhalingstekens verdubbelen en het bestand
 * onbruikbaar maken.
 */
export async function apiRuw(pad, methode, lichaam, contentType) {
  const opties = {
    method: methode,
    headers: kopHeaders(lichaam !== undefined ? { 'content-type': contentType } : {}),
    ...(lichaam !== undefined ? { body: lichaam } : {}),
  };

  let antwoord;
  try {
    antwoord = await metGeduld(() => voerUit(pad, opties));
  } catch {
    // Tot 0.95.0 een fout die niemand opving: het scherm bleef op 'Bezig …' staan.
    verbinding(false);
    return { status: 503, tekst: `{"fout":"${GEEN_NET}"}` };
  }
  if (antwoord === 'storing') return { status: 503, tekst: `{"fout":"${net ? KAPOT : GEEN_NET}"}` };
  const tekst = await antwoord.text().catch(() => '');
  if (antwoord.ok || foutUit(tekst)) return { status: antwoord.status, tekst };
  return { status: antwoord.status, tekst: `{"fout":"${KAPOT}"}` };
}

/** De uitleg uit een antwoord van apiRuw(), of null. */
export function foutUit(tekst) {
  try {
    return JSON.parse(tekst)?.fout ?? null;
  } catch {
    return null;
  }
}

/** Bytes in plaats van tekst: een versleuteld stuk van de nachtelijke backup (0.88.0). */
export async function apiBytes(pad) {
  const antwoord = await voerUit(pad, { method: 'GET', headers: kopHeaders() });
  if (antwoord.status === 401) throw new Error('je bent niet meer aangemeld');
  if (antwoord === 'storing') throw new Error(net ? KAPOT : GEEN_NET);
  if (!antwoord.ok) throw new Error((await antwoord.json().catch(() => null))?.fout ?? KAPOT);
  return new Uint8Array(await antwoord.arrayBuffer());
}

// Op het aanmeldscherm wacht iemand op een knop. Komt er geen antwoord, dan hoort hij dat te
// zien in plaats van te blijven kijken (0.95.1). Een oude browser kent de grens niet.
const hoogstens = (seconden) => (AbortSignal.timeout ? { signal: AbortSignal.timeout(seconden * 1000) } : {});
const metStatus = (tekst, status) => Object.assign(new Error(tekst), { status });

/** Vraagt een mail met een code. Geeft het geheim terug waarmee die code enkel hier werkt. */
export async function vraagAanmeldlink(email) {
  const antwoord = await fetch('/api/aanmeldlink', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
    ...hoogstens(20),
  });
  if (!antwoord.ok) throw metStatus(`status ${antwoord.status}`, antwoord.status);
  return (await antwoord.json()).poging;
}

/** Een code per sms (S123, 0.108.0). Het antwoord zegt nooit of de club dat nummer kent. */
export async function vraagAanmeldsms(gsm) {
  const antwoord = await fetch('/api/aanmeldsms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gsm }), ...hoogstens(20) });
  if (!antwoord.ok) throw metStatus(`status ${antwoord.status}`, antwoord.status);
  return (await antwoord.json()).poging;
}

/** Laat de club weten dat je niet binnenraakt (0.68.0). Geeft null, of wat er misging. */
export async function vraagAanmeldhulp(email, naam) {
  const antwoord = await fetch('/api/aanmeldhulp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, naam }),
  });
  if (antwoord.ok) return null;
  return (await antwoord.json().catch(() => null))?.fout ?? KAPOT;
}

/**
 * De huisstijl van de club: publiek, want het aanmeldscherm mag de clubkleur
 * en het logo al tonen vóór iemand een token heeft. Staat hier en niet in
 * huisstijl.js, om dezelfde reden als vraagAanmeldlink: elke publieke
 * pre-aanmeld-oproep hoort op één plaats te staan.
 */
export async function haalBranding() {
  // Een verzoek dat blijft hangen of mislukt, mag de clubkleur niet wegnemen (0.98.4).
  for (let poging = 1; ; poging += 1) {
    try {
      const antwoord = await fetch('/api/branding', hoogstens(8));
      if (!antwoord.ok) throw new Error(String(antwoord.status));
      return await antwoord.json();
    } catch (fout) {
      if (poging === 3) throw fout;
    }
  }
}

/**
 * De link uit een aanmeldmail, of null. Haalt ze meteen uit het adres, zodat ze niet in de
 * geschiedenis blijft staan. 'oud' is een link van voor 0.96.0: die werkt niet meer.
 */
export function leesLink() {
  const p = new URLSearchParams(location.hash.slice(1));
  const link = p.get('aanmelden');
  const oud = p.has('access_token') || p.has('error') || p.has('error_code');
  if (!link && !oud) return null;
  history.replaceState(null, '', location.pathname + location.search);
  return link ? { link } : { oud: true };
}

/** De privacyverklaring (0.65.0), publiek zoals de huisstijl. */
export async function haalPrivacy() {
  const antwoord = await fetch('/api/privacy');
  if (!antwoord.ok) throw new Error(String(antwoord.status));
  return antwoord.json();
}

/** De kalender op de website van de club (0.88.0), publiek. null als ze uit staat. */
export async function haalWebsitekalender(ploeg) {
  try {
    const antwoord = await fetch(`/api/website/wedstrijden${ploeg ? `?ploeg=${encodeURIComponent(ploeg)}` : ''}`);
    return antwoord.ok ? await antwoord.json() : null;
  } catch {
    return null;
  }
}

/** Antwoorden vanuit een mail (0.66.0): publiek, de link is het bewijs. */
export const antwoordLink = (deel, gegevens) => metLink(`/api/antwoord${deel}`, gegevens);
/** Je e-mailadres bevestigen vanuit een mail (S104, 0.108.0): ook zonder aanmelding. */
export const bevestigLink = (deel, gegevens) => metLink(`/api/bevestig${deel}`, gegevens);

async function metLink(pad, gegevens) {
  const antwoord = await fetch(pad, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(gegevens),
  });
  return { status: antwoord.status, body: await antwoord.json().catch(() => null) };
}
