// Aanmelden met Face ID of een vingerafdruk (C61, 0.98.0): een passkey, volgens WebAuthn.
//
// Het toestel maakt een sleutelpaar voor dit adres. De geheime helft verlaat het toestel nooit (of
// enkel naar je eigen iCloud of Google-account); hier staat enkel de publieke. Bij het aanmelden
// sturen we een getal dat het toestel ondertekent, en dat doet het pas na Face ID, een
// vingerafdruk of de code van het toestel. Er valt dus niets te ontfutselen of te hergebruiken.
//
// Een passkey hoort bij het adres van de app (de naam van de site). Verhuist een club naar een
// ander adres, dan stelt iedereen hem opnieuw in. De code per mail blijft altijd werken.
//
// De controles zijn die van https://www.w3.org/TR/webauthn-3/ §7.1 en §7.2. We vragen geen bewijs
// van het merk van het toestel (attestation): dat zegt enkel iets wat we niet hoeven te weten.

import { HOORT_BIJ, afdruk, nieuwGeheim } from './sessies.js';

export const MINUTEN = 5;
export const HOOGSTENS = 10;
/** Zoveel mensen kunnen in dezelfde vijf minuten beginnen. Zo kan niemand de tabel laten vollopen. */
export const OPEN_HOOGSTENS = 500;
const ES256 = -7;
const RS256 = -257;
export const ALGORITMES = [ES256, RS256];

const SOORT = {
  [ES256]: [{ name: 'ECDSA', namedCurve: 'P-256' }, { name: 'ECDSA', hash: 'SHA-256' }],
  [RS256]: [{ name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, { name: 'RSASSA-PKCS1-v1_5' }],
};
// De vlaggen in authenticatorData: er was iemand, het toestel herkende hem, en er zit een sleutel bij.
const AANWEZIG = 0x01;
const HERKEND = 0x04;
const MET_SLEUTEL = 0x40;

export const naarB64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** base64url naar bytes, of null als het dat niet is. */
export function uitB64(tekst, langst = 4000) {
  if (typeof tekst !== 'string' || !tekst || tekst.length > langst || !/^[\w-]+$/.test(tekst)) return null;
  try {
    return Uint8Array.from(atob(tekst.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

const sha256 = async (bytes) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const gelijk = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Een getal om te ondertekenen. Geeft null als er te veel openstaan. */
export async function maakUitdaging(db, persoonId = null) {
  const getal = naarB64(crypto.getRandomValues(new Uint8Array(32)));
  const [, uit] = await db.batch([
    db.prepare(`DELETE FROM passkey_uitdagingen WHERE geldig_tot < datetime('now')`),
    db.prepare(
      `INSERT INTO passkey_uitdagingen (hash, persoon_id, geldig_tot) SELECT ?1, ?2, datetime('now', '+${MINUTEN} minutes')
        WHERE (SELECT count(*) FROM passkey_uitdagingen WHERE persoon_id IS ?2) < ${OPEN_HOOGSTENS}`
    ).bind(await afdruk(getal), persoonId),
  ]);
  return uit.meta.changes > 0 ? getal : null;
}

/** Eén keer, en enkel voor wie het kreeg. */
const neemUitdaging = async (db, getal, persoonId) =>
  (await db.prepare(`DELETE FROM passkey_uitdagingen WHERE hash = ? AND persoon_id IS ? AND geldig_tot > datetime('now')`).bind(await afdruk(getal), persoonId).run()).meta.changes > 0;

/**
 * Wat bij instellen en aanmelden hetzelfde is: gemaakt door onze eigen pagina, voor een getal van
 * ons, op dit adres, en na Face ID of iets dergelijks. Geeft { client, auth } of null.
 */
async function keurAntwoord(db, request, body, { type, persoonId }) {
  const client = uitB64(body.client);
  const auth = uitB64(body.auth);
  if (!client || !auth || auth.length < 37) return null;
  let gezegd;
  try {
    gezegd = JSON.parse(new TextDecoder().decode(client));
  } catch {
    return null;
  }
  const { origin, hostname } = new URL(request.url);
  if (gezegd?.type !== type || gezegd.origin !== origin || gezegd.crossOrigin === true || typeof gezegd.challenge !== 'string') return null;
  if (!gelijk(auth.slice(0, 32), await sha256(new TextEncoder().encode(hostname)))) return null;
  if (!(auth[32] & AANWEZIG) || !(auth[32] & HERKEND)) return null;
  if (!(await neemUitdaging(db, gezegd.challenge, persoonId))) return null;
  return { client, auth };
}

const leesSleutel = (alg, bytes) => crypto.subtle.importKey('spki', bytes, SOORT[alg][0], false, ['verify']);

/**
 * Een nieuwe sleutel. Geeft { id, sleutel, alg, teller }, of null als er iets niet klopt.
 * `body`: { client, auth, sleutel, alg }, alles in base64url behalve `alg`.
 */
export async function keurNieuweSleutel(db, request, body, persoonId) {
  const goed = await keurAntwoord(db, request, body, { type: 'webauthn.create', persoonId });
  const sleutel = uitB64(body.sleutel);
  if (!goed || !sleutel || !ALGORITMES.includes(body.alg) || !(goed.auth[32] & MET_SLEUTEL) || goed.auth.length < 56) return null;
  // Na 37 bytes: 16 voor het soort toestel, 2 voor de lengte van het nummer, en dan het nummer.
  const lengte = goed.auth[53] * 256 + goed.auth[54];
  if (!lengte || lengte > 1023 || goed.auth.length < 55 + lengte) return null;
  try {
    await leesSleutel(body.alg, sleutel);
  } catch {
    return null;
  }
  return { id: naarB64(goed.auth.slice(55, 55 + lengte)), sleutel: body.sleutel, alg: body.alg, teller: tellerUit(goed.auth) };
}

const tellerUit = (auth) => new DataView(auth.buffer, auth.byteOffset).getUint32(33);

/** Een toestel ondertekent in DER: twee getallen met hun lengte. WebCrypto wil ze elk op 32 bytes. */
export function uitDer(der) {
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  const uit = new Uint8Array(64);
  let i = 2;
  for (const einde of [32, 64]) {
    const lengte = der[i + 1];
    if (der[i] !== 0x02 || !lengte || i + 2 + lengte > der.length) return null;
    let getal = der.slice(i + 2, i + 2 + lengte);
    while (getal.length > 1 && getal[0] === 0) getal = getal.slice(1);
    if (getal.length > 32) return null;
    uit.set(getal, einde - getal.length);
    i += 2 + lengte;
  }
  return i === der.length ? uit : null;
}

/**
 * Wie meldt zich aan? Geeft { sleutel, persoon }, { onbekend: true } voor een sleutel die hier niet
 * (meer) bestaat, of null. `body`: { id, client, auth, handtekening }.
 *
 * Wie het is, volgt uit de sleutel en nooit uit wat het toestel erbij zegt. Net als een sessie telt
 * hij enkel zolang het adres nog dat van de persoon is.
 */
export async function keurAanmelding(db, request, body) {
  const goed = await keurAntwoord(db, request, body, { type: 'webauthn.get', persoonId: null });
  const handtekening = uitB64(body.handtekening);
  if (!goed || !handtekening || !uitB64(body.id)) return null;
  const rij = await db
    .prepare(
      `SELECT k.id, k.email, k.sleutel, k.alg, k.teller, p.id AS persoon_id
         FROM passkeys k JOIN personen p ON p.id = k.persoon_id AND p.actief = 1 AND ${HOORT_BIJ('k.email')} WHERE k.id = ?`
    )
    .bind(body.id)
    .first();
  if (!rij) return { onbekend: true };

  const vorm = rij.alg === ES256 ? uitDer(handtekening) : handtekening;
  const inhoud = new Uint8Array([...goed.auth, ...(await sha256(goed.client))]);
  if (!vorm || !(await crypto.subtle.verify(SOORT[rij.alg][1], await leesSleutel(rij.alg, uitB64(rij.sleutel)), vorm, inhoud))) return null;

  // Een teller die terugloopt, wijst op een kopie van de sleutel. Apple en Google laten hem op nul.
  const teller = tellerUit(goed.auth);
  const sessieId = nieuwGeheim(8);
  const uit = await db
    .prepare(`UPDATE passkeys SET teller = ?1, sessie_id = ?2, laatst_gebruikt = datetime('now') WHERE id = ?3 AND ((teller = 0 AND ?1 = 0) OR teller < ?1)`)
    .bind(teller, sessieId, rij.id)
    .run();
  return uit.meta.changes > 0 ? { email: rij.email, persoon: { id: rij.persoon_id }, sessieId } : null;
}
