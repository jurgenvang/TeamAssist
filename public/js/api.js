// Praten met de eigen API, en met Supabase Auth.
//
// Alles loopt hier langs, zodat het vernieuwen van een verlopen token op één
// plaats staat. Een kale fetch elders levert stille 401's op: een token is maar
// enkele minuten tot een uur geldig, en dan lijkt een knop het niet te doen.
//
// Sinds 0.39.2 (T20) staat het verversingstoken in een HttpOnly-cookie die de
// Worker zet, en het toegangstoken enkel in het geheugen van deze pagina. Bij
// het openen haalt de pagina een nieuw toegangstoken bij /api/sessie/vernieuw.

// Waar de sessie tot 0.39.1 stond. Enkel nog gelezen om ze één keer naar de
// cookie over te zetten, zodat niemand door de overstap opnieuw moet aanmelden.
const OUDE_OPSLAG = 'teamassist.sessie';
const TESTROL = 'teamassist.testrol';
const ALS = 'teamassist.als';

import {
  configBewaard, configBewaren, magWachten, metWachtrij, mislukt, onthoud, uitGeheugen, uitWacht, wachtrij, wisOffline, zetInWacht,
} from './offline.js';

export let config = null;

export async function haalConfig() {
  try {
    config = await (await fetch('/api/config')).json();
    configBewaren(config);
  } catch (e) {
    // Zonder internet volstaat die van de vorige keer (C23).
    config = configBewaard();
    if (!config) throw e;
    verbinding(false);
  }
  return config;
}

let toegang = null;
let lopend = null;

// --- zonder internet (C23 en C34, 0.88.0; zie offline.js) --------------------

let net = true;
let traag = 0; // hoeveel verzoeken er al te lang op antwoord wachten
let getoondVan = null; // van wanneer is wat er nu uit het geheugen getoond wordt
let sturen = null;

const meldNet = () => globalThis.dispatchEvent?.(new Event('teamassist-net'));

function verbinding(is) {
  // Een antwoord dat nog onderweg was toen het net wegviel, is geen bewijs dat het er weer is (0.95.2).
  if (is && globalThis.navigator?.onLine === false) return;
  const was = net;
  net = is;
  if (is) getoondVan = null;
  if (was !== is) meldNet();
  if (is) stuurDoor();
}

/** Wat de balk toont (schermen/offline.js). */
export const netstand = () => ({ net, traag: traag > 0, getoondVan, wacht: wachtrij().length, mislukt: mislukt() });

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
  return { status: 503, body: { fout: 'geen internet' } };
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
          antwoord = await voerUit(w.pad, (token) => ({ method: 'POST', headers: kopHeaders(token, { 'content-type': 'application/json' }), body: JSON.stringify({ ...w.body, leeftijd }) }));
        } catch {
          return;
        }
        // Aangemeld blijven lukt niet, of de server heeft het moeilijk: later opnieuw.
        if (typeof antwoord === 'string' || antwoord.status === 401 || antwoord.status >= 500) return;
        uitWacht(w, antwoord.ok ? null : (await antwoord.json().catch(() => null))?.fout ?? `fout ${antwoord.status}`);
      }
    })().finally(() => {
      sturen = null;
      meldNet();
    });
  }
  return sturen ?? Promise.resolve();
}

async function sessieOproep(stap, body) {
  return fetch(`/api/sessie/${stap}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(toegang ? { authorization: `Bearer ${toegang}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
}

/** 'ok', 'weg' (opnieuw aanmelden) of 'storing' (de sessie blijft). */
async function alsUitkomst(antwoord) {
  if (antwoord.ok) {
    toegang = (await antwoord.json()).access_token;
    return 'ok';
  }
  if (antwoord.status === 401) {
    toegang = null;
    return 'weg';
  }
  return 'storing';
}

/**
 * Een nieuw toegangstoken uit de cookie. Nooit twee tegelijk: twee
 * verversingen met hetzelfde token kunnen de sessie bij Supabase laten
 * intrekken (T20). Wie vraagt terwijl er een loopt, wacht op die.
 */
export function vernieuw() {
  if (!lopend) {
    lopend = (async () => {
      try {
        return await alsUitkomst(await sessieOproep('vernieuw'));
      } catch {
        verbinding(false);
        return 'storing';
      } finally {
        lopend = null;
      }
    })();
  }
  return lopend;
}

/** Na de link of de code: de Worker zet de cookie. */
export async function startSessie(verversToken) {
  try {
    return await alsUitkomst(await sessieOproep('start', { refresh_token: verversToken }));
  } catch {
    return 'storing';
  }
}

function oudeSessie() {
  try {
    return JSON.parse(localStorage.getItem(OUDE_OPSLAG) || 'null');
  } catch {
    return null;
  }
}

function wisOudeSessie() {
  try {
    localStorage.removeItem(OUDE_OPSLAG);
  } catch {
    // Geen opslag, dan valt er ook niets te wissen.
  }
}

/** Bij het openen van de app: de cookie, en anders eenmalig de oude opslag. */
export async function herneemSessie() {
  const uitkomst = await vernieuw();
  if (uitkomst !== 'weg') return uitkomst;
  const oud = oudeSessie();
  if (!oud?.refresh_token) return 'weg';
  const overgezet = await startSessie(oud.refresh_token);
  // Bij een storing blijft ze staan, voor een volgende poging.
  if (overgezet !== 'storing') wisOudeSessie();
  return overgezet;
}

export async function afmelden() {
  try {
    await sessieOproep('stop');
  } catch {
    // De cookie gaat dan bij de volgende 401 weg; het toegangstoken nu al.
  }
  toegang = null;
  wisOudeSessie();
  wisOffline();
  bewaarAls(null);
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

function kopHeaders(token, extra = {}) {
  const als = alsKeuze()?.id;
  const rol = als ? null : testrol();
  return {
    authorization: `Bearer ${token}`,
    // De gekozen rol gaat in een kop mee. De backend versmalt daarmee de
    // rechten; verbreden kan ze niet.
    ...(als ? { 'x-teamassist-als': als } : {}),
    ...(rol ? { 'x-teamassist-rol': rol.rol } : {}),
    ...(rol?.team ? { 'x-teamassist-team': rol.team } : {}),
    ...extra,
  };
}

const STORING = { status: 503, fout: 'het aanmeldsysteem is even niet bereikbaar' };

/**
 * Voert het verzoek uit en vernieuwt eenmalig het token bij een 401. Geeft
 * het antwoord, of 'weg' / 'storing' als er geen bruikbaar token kwam.
 */
async function voerUit(pad, optiesVoorToken) {
  if (!toegang) {
    const uitkomst = await vernieuw();
    if (uitkomst !== 'ok') return uitkomst;
  }
  let antwoord = await fetch(pad, optiesVoorToken(toegang));
  if (antwoord.status === 401) {
    const uitkomst = await vernieuw();
    if (uitkomst !== 'ok') return uitkomst;
    antwoord = await fetch(pad, optiesVoorToken(toegang));
  }
  return antwoord;
}

export async function api(pad, methode = 'GET', body = null) {
  const opties = (token) => ({
    method: methode,
    headers: kopHeaders(token, body ? { 'content-type': 'application/json' } : {}),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  let antwoord;
  try {
    antwoord = await metGeduld(() => voerUit(pad, opties));
  } catch {
    return zonderNet(pad, methode, body);
  }
  if (antwoord === 'weg') return { status: 401 };
  if (antwoord === 'storing') return net ? { status: STORING.status, body: { fout: STORING.fout } } : zonderNet(pad, methode, body);
  verbinding(true);
  const uit = { status: antwoord.status, body: await antwoord.json().catch(() => null) };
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
  const opties = (token) => ({
    method: methode,
    headers: kopHeaders(token, lichaam !== undefined ? { 'content-type': contentType } : {}),
    ...(lichaam !== undefined ? { body: lichaam } : {}),
  });

  let antwoord;
  try {
    antwoord = await metGeduld(() => voerUit(pad, opties));
  } catch {
    // Tot 0.95.0 een fout die niemand opving: het scherm bleef op 'Bezig …' staan.
    verbinding(false);
    return { status: 503, tekst: '{"fout":"geen internet"}' };
  }
  if (antwoord === 'weg') return { status: 401, tekst: '' };
  if (antwoord === 'storing') return { status: STORING.status, tekst: `{"fout":"${net ? STORING.fout : 'geen internet'}"}` };
  return { status: antwoord.status, tekst: await antwoord.text().catch(() => '') };
}

/** Bytes in plaats van tekst: een versleuteld stuk van de nachtelijke backup (0.88.0). */
export async function apiBytes(pad) {
  const antwoord = await voerUit(pad, (token) => ({ method: 'GET', headers: kopHeaders(token, {}) }));
  if (antwoord === 'weg') throw new Error('je bent niet meer aangemeld');
  if (antwoord === 'storing') throw new Error(STORING.fout);
  if (!antwoord.ok) throw new Error(`fout ${antwoord.status}`);
  return new Uint8Array(await antwoord.arrayBuffer());
}

// Op het aanmeldscherm wacht iemand op een knop. Komt er geen antwoord, dan hoort hij dat te
// zien in plaats van te blijven kijken (0.95.1). Een oude browser kent de grens niet.
const hoogstens = (seconden) => (AbortSignal.timeout ? { signal: AbortSignal.timeout(seconden * 1000) } : {});
const metStatus = (tekst, status) => Object.assign(new Error(tekst), { status });

/** Vraagt een aanmeldlink via de eigen route, niet rechtstreeks bij Supabase. */
export async function vraagAanmeldlink(email) {
  const antwoord = await fetch('/api/aanmeldlink', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
    ...hoogstens(20),
  });
  if (!antwoord.ok) throw metStatus(`status ${antwoord.status}`, antwoord.status);
}

/** Laat de club weten dat je niet binnenraakt (0.68.0). Geeft null, of wat er misging. */
export async function vraagAanmeldhulp(email, naam) {
  const antwoord = await fetch('/api/aanmeldhulp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, naam }),
  });
  if (antwoord.ok) return null;
  return (await antwoord.json().catch(() => null))?.fout ?? `status ${antwoord.status}`;
}

/**
 * Bevestigt de zescijferige code uit de mail rechtstreeks bij Supabase, in
 * plaats van op de link te klikken.
 *
 * Nodig op een iPhone waar de app op het beginscherm staat: die 'app' is een
 * eigen browseromgeving die geen opslag deelt met Safari. Klik je op de link,
 * dan meldt Safari zich aan — de app op het beginscherm ziet daar niets van
 * en blijft op het aanmeldscherm staan. Een code intypen blijft wél volledig
 * binnen diezelfde omgeving: geen tweede browser, dus geen probleem.
 *
 * Dit gaat wél rechtstreeks naar Supabase, niet via de eigen route zoals
 * vraagAanmeldlink — de reden om die laatste af te schermen (misbruik om mails
 * te laten versturen naar willekeurige adressen) speelt hier niet: er wordt
 * niets meer verstuurd, enkel een code geverifieerd die al vertrokken is, en
 * Supabase begrenst zelf hoe vaak een code fout geraden mag worden.
 */
export async function verifieerCode(email, code) {
  if (!config?.supabase_url || !config?.supabase_publishable_key) {
    throw new Error('het aanmeldsysteem is niet ingesteld');
  }
  const basis = String(config.supabase_url).replace(/\/+$/, '');
  const antwoord = await fetch(`${basis}/auth/v1/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: config.supabase_publishable_key },
    body: JSON.stringify({ email, token: code, type: 'email' }),
    ...hoogstens(20),
  });
  const body = await antwoord.json().catch(() => null);
  if (!antwoord.ok || !body?.access_token) {
    throw metStatus(body?.error_description || body?.msg || `status ${antwoord.status}`, antwoord.status);
  }
  return { access_token: body.access_token, refresh_token: body.refresh_token };
}

/**
 * De huisstijl van de club: publiek, want het aanmeldscherm mag de clubkleur
 * en het logo al tonen vóór iemand een token heeft. Staat hier en niet in
 * huisstijl.js, om dezelfde reden als vraagAanmeldlink: elke publieke
 * pre-aanmeld-oproep hoort op één plaats te staan.
 */
export async function haalBranding() {
  const antwoord = await fetch('/api/branding');
  return antwoord.json();
}

/**
 * Leest de tokens uit het fragment na het klikken op een aanmeldlink, en haalt
 * ze daar meteen weg zodat ze niet in de geschiedenis blijven staan.
 */
export function leesTokensUitUrl() {
  if (!location.hash) return null;
  const p = new URLSearchParams(location.hash.slice(1));

  // Enkel de code, nooit de tekst erbij: die is Engels, en iedereen kan ze in een link zetten (0.95.1).
  const fout = p.get('error_code') || p.get('error');
  if (fout) {
    history.replaceState(null, '', location.pathname + location.search);
    return { fout };
  }

  if (!p.get('access_token')) return null;
  const uit = { access_token: p.get('access_token'), refresh_token: p.get('refresh_token') };
  history.replaceState(null, '', location.pathname + location.search);
  return uit;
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
export async function antwoordLink(deel, gegevens) {
  const antwoord = await fetch(`/api/antwoord${deel}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(gegevens),
  });
  return { status: antwoord.status, body: await antwoord.json().catch(() => null) };
}
