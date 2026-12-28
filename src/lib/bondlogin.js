// Aanmelden bij Basketbal Vlaanderen met het account van een gebruiker (0.73.0).
//
// De bond gebruikt Azure AD B2C. Er is geen officiële weg voor een andere app,
// dus volgen we dezelfde stappen als de aanmeldpagina van vblweb.wisseq.eu:
//   1. de pagina openen: cookies, een csrf-token en een transactienummer;
//   2. gebruikersnaam en wachtwoord insturen. Fout: status '400' in een JSON
//      met HTTP-status 200;
//   3. bevestigen: de bond stuurt door naar vblweb met een `code`. Wij volgen die
//      doorverwijzing niet, en lezen enkel de code;
//   4. de code inwisselen voor een toegangsbewijs.
// Stap 1 en 2 zijn nagekeken op 27 december 2026, met een account dat niet
// bestaat. Stap 3 en 4 zijn dat pas als het eerste echte account slaagt.
//
// Wijzigt de bond zijn pagina, dan mislukt dit met `soort: 'onverwacht'`, nooit
// met 'verkeerd wachtwoord'. Niets van wat hier binnenkomt of buitengaat, komt in
// een foutmelding of het logboek: er zit een wachtwoord tussen.

const HUIS = 'https://basketbalvlaanderenvzw.b2clogin.com';
const TENANT = 'basketbalvlaanderenvzw.onmicrosoft.com';
const BELEID = 'b2c_1a_signuporsignin_splitemailverificationandsignup';
// Openbaar: ze staan in elke pagina van vblweb.
const CLIENT = 'b9b0e792-e48d-4e00-bcf5-ed0bd7a697be';
const SITE = 'https://vblweb.wisseq.eu';
const TERUG = `${SITE}/Home/login`;
const SCOPE = `openid profile offline_access https://${TENANT}/fc6791e9-b471-4165-a3c7-4602e83847ef/access`;
const WACHT_MS = 10000;

// 'Gebruikersnaam of wachtwoord incorrect', en 'die gebruiker bestaat niet'.
const VERKEERD = ['AADB2C90053', 'AADB2C90054', 'AADB2C90225'];

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const willekeurig = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

export class BondFout extends Error {
  /** @param {'verkeerd'|'geweigerd'|'extra'|'koppeling'|'onverwacht'|'onbereikbaar'} soort */
  constructor(soort, plaats) {
    super(`${soort}: ${plaats}`);
    this.soort = soort;
  }
}

/** Een oproep met tijdslimiet, die de cookies van de vorige meeneemt. */
function sessie(fetcher) {
  const koekjes = new Map();
  return async (url, o = {}) => {
    let r;
    try {
      r = await fetcher(url, {
        ...o, redirect: 'manual', signal: AbortSignal.timeout(WACHT_MS),
        headers: { ...o.headers, ...(koekjes.size ? { cookie: [...koekjes].map(([k, v]) => `${k}=${v}`).join('; ') } : {}) },
      });
    } catch {
      throw new BondFout('onbereikbaar', 'geen antwoord');
    }
    if (r.status >= 500 || r.status === 429) throw new BondFout('onbereikbaar', `status ${r.status}`);
    for (const regel of r.headers.getSetCookie?.() ?? []) {
      const eerste = regel.split(';')[0];
      const is = eerste.indexOf('=');
      if (is > 0) koekjes.set(eerste.slice(0, is).trim(), eerste.slice(is + 1));
    }
    return r;
  };
}

function leesInstellingen(html) {
  try {
    const s = JSON.parse(/var SETTINGS = (\{.*?\});/s.exec(html)[1]);
    // Het pad komt uit de pagina: het hoort op dezelfde server te blijven.
    if (s.csrf && s.transId && s.api && /^\/[\w.-]+\/[\w-]+$/.test(s.hosts?.tenant ?? '') && s.hosts.policy) return s;
  } catch { /* hieronder */ }
  throw new BondFout('onverwacht', 'de aanmeldpagina ziet er anders uit');
}

/**
 * Wie de bond zegt dat dit is. Zonder de handtekening na te kijken: het bewijs komt
 * rechtstreeks van de bond, niet langs een browser.
 */
function wieIn(idToken) {
  try {
    const deel = String(idToken).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(deel), (t) => t.charCodeAt(0))));
    const tekst = (v) => (v ? String(v) : null);
    return { gebruiker: tekst(c.userName), lid_nr: tekst(c.memberId), sub: tekst(c.sub) };
  } catch {
    return { gebruiker: null, lid_nr: null, sub: null };
  }
}

async function openPagina(roep, uitdaging) {
  const vraag = new URLSearchParams({
    client_id: CLIENT, response_type: 'code', response_mode: 'query', redirect_uri: TERUG, scope: SCOPE,
    state: willekeurig(), nonce: willekeurig(), code_challenge: uitdaging, code_challenge_method: 'S256',
  });
  const pagina = await roep(`${HUIS}/${TENANT}/${BELEID}/oauth2/v2.0/authorize?${vraag}`);
  if (pagina.status !== 200) throw new BondFout('onverwacht', `de aanmeldpagina gaf ${pagina.status}`);
  const html = await pagina.text();
  return { html, s: leesInstellingen(html) };
}

/** De vakken op de aanmeldpagina, voor de dagelijkse controle (bondcontrole.js). Meldt niet aan. */
export async function bondPagina(fetcher = fetch) {
  const { html } = await openPagina(sessie(fetcher), willekeurig());
  try {
    return JSON.parse(/var SA_FIELDS = (\{.*?\});/s.exec(html)[1]).AttributeFields.map((v) => v.ID).sort();
  } catch {
    throw new BondFout('onverwacht', 'de vakken op de aanmeldpagina zijn niet te vinden');
  }
}

/**
 * Meldt aan, of gooit een BondFout.
 *
 * @returns {{toegang: string|null, lid_nr: string|null, wie: {gebruiker, lid_nr, sub}}}
 *   `toegang` is null als de aanmelding zelf lukte maar het inwisselen van de code niet.
 */
export async function meldAanBijBond({ gebruiker, wachtwoord }, fetcher = fetch) {
  const roep = sessie(fetcher);
  const geheim = willekeurig();
  const uitdaging = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(geheim))));
  const { s } = await openPagina(roep, uitdaging);
  const adres = `${HUIS}${s.hosts.tenant}`;
  const rest = `tx=${encodeURIComponent(s.transId)}&p=${encodeURIComponent(s.hosts.policy)}`;

  const antwoord = await roep(`${adres}/SelfAsserted?${rest}`, {
    method: 'POST',
    headers: { 'x-csrf-token': s.csrf, 'x-requested-with': 'XMLHttpRequest', 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: new URLSearchParams({ request_type: 'RESPONSE', signInName: gebruiker, password: wachtwoord }).toString(),
  });
  const uitslag = await antwoord.json().catch(() => null);
  if (!uitslag?.status) throw new BondFout('onverwacht', 'geen uitslag na het wachtwoord');
  if (String(uitslag.status) !== '200') {
    const code = /^AADB2C\d+$/.test(uitslag.errorCode ?? '') ? uitslag.errorCode : 'zonder code';
    throw new BondFout(VERKEERD.includes(code) ? 'verkeerd' : 'geweigerd', code);
  }

  const klaar = await roep(`${adres}/api/${encodeURIComponent(s.api)}/confirmed?rememberMe=false&csrf_token=${encodeURIComponent(s.csrf)}&${rest}`);
  const naar = klaar.headers.get('location') ?? '';
  // Geen doorverwijzing: de bond toont nog een pagina, bv. nieuwe voorwaarden.
  if (klaar.status === 200) throw new BondFout('extra', 'nog een pagina na het wachtwoord');
  if (!naar.startsWith(`${TERUG}?`)) throw new BondFout('onverwacht', 'geen doorverwijzing naar de bond');
  const code = new URL(naar).searchParams.get('code');
  if (!code) throw new BondFout('onverwacht', 'geen code in de doorverwijzing');

  // Vanaf hier is bewezen dat het wachtwoord klopt.
  let bewijs = {};
  try {
    const r = await roep(`${HUIS}/${TENANT}/${BELEID}/oauth2/v2.0/token`, {
      method: 'POST',
      // Zonder Origin weigert Azure een code van een website.
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: SITE },
      body: new URLSearchParams({ client_id: CLIENT, grant_type: 'authorization_code', code, redirect_uri: TERUG, scope: SCOPE, code_verifier: geheim }).toString(),
    });
    if (r.status === 200) bewijs = (await r.json()) ?? {};
  } catch { /* dan zonder */ }
  const wie = wieIn(bewijs.id_token);
  return { toegang: bewijs.access_token ?? null, lid_nr: wie.lid_nr, wie };
}
