// De sleutel van de nachtelijke backup maken, en een nacht weer openen (S25, 0.88.0).
// Enkel rekenwerk, zoals backup.js. De geheime sleutel verlaat dit toestel nooit
// onversleuteld en gaat nooit naar de server.

import { leesBestand, versleutel } from './backup.js';

const rsa = { name: 'RSA-OAEP', hash: 'SHA-256' };
const naarBase64 = (bytes) => { let t = ''; for (const b of new Uint8Array(bytes)) t += String.fromCharCode(b); return btoa(t); };
const vanBase64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

/** @returns {{publiek: string, bestand: Uint8Array}} de helft voor de app, en het bestand voor de club */
export async function maakSleutel(wachtwoord) {
  const paar = await crypto.subtle.generateKey({ ...rsa, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
  const publiek = naarBase64(await crypto.subtle.exportKey('spki', paar.publicKey));
  const prive = naarBase64(await crypto.subtle.exportKey('pkcs8', paar.privateKey));
  return { publiek, bestand: await versleutel(JSON.stringify({ 'teamassist-sleutel': 1, publiek, prive }), wachtwoord) };
}

export async function openSleutel(bytes, wachtwoord) {
  let s = null;
  const tekst = await leesBestand(bytes, wachtwoord);
  try { s = JSON.parse(tekst); } catch { /* geen sleutelbestand */ }
  if (s?.['teamassist-sleutel'] !== 1) throw new Error('dit is geen sleutelbestand van TeamAssist');
  return crypto.subtle.importKey('pkcs8', vanBase64(s.prive), rsa, false, ['decrypt']);
}

/** Eén stuk: de kop en de inhoud. */
export async function openStuk(bytes, prive) {
  const einde = bytes.indexOf(10) + 1;
  const kop = JSON.parse(new TextDecoder().decode(bytes.subarray(0, einde)));
  try {
    const sleutel = await crypto.subtle.importKey('raw', await crypto.subtle.decrypt(rsa, prive, vanBase64(kop.sleutel)), 'AES-GCM', false, ['decrypt']);
    const inhoud = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: vanBase64(kop.iv), additionalData: bytes.subarray(0, einde) }, sleutel, bytes.subarray(einde));
    return { kop, inhoud: JSON.parse(new TextDecoder().decode(inhoud)) };
  } catch {
    throw new Error('dit sleutelbestand hoort niet bij deze backup');
  }
}

/** De testpersoon komt niet terug (zoals in src/routes/admin/backup.js). */
function zonderTest(tabellen) {
  const test = new Set((tabellen.personen ?? []).filter((p) => p.is_testpersoon).map((p) => p.id));
  if (!test.size) return tabellen;
  return Object.fromEntries(Object.entries(tabellen).map(([naam, rijen]) => [naam, rijen
    .filter((r) => !r.is_testpersoon && !['persoon_id', 'kind_id', 'ouder_id'].some((k) => test.has(r[k])))
    .map((r) => Object.fromEntries(Object.entries(r).map(([k, w]) => [k, k.endsWith('_door') && test.has(w) ? null : w])))]));
}

/**
 * Een hele nacht, in de vorm van een gewone volledige backup.
 * @param {(deel: string) => Promise<Uint8Array>} haal
 */
export async function openNacht(haal, prive, vooruit = () => {}) {
  const { inhoud } = await openStuk(await haal('inhoud'), prive);
  const tabellen = {};
  for (const [i, deel] of inhoud.delen.entries()) {
    const { kop, inhoud: rijen } = await openStuk(await haal(deel), prive);
    if (`${String(i).padStart(4, '0')}-${kop.tabel}` !== deel) throw new Error('de stukken van deze backup horen niet samen');
    const lijst = tabellen[kop.tabel] ?? (tabellen[kop.tabel] = []);
    for (const rij of rijen) lijst.push(Object.fromEntries(rij.flat().map((w, k) => [kop.kolommen[k], w])));
    vooruit(i + 1, inhoud.delen.length);
  }
  return { formaat: 2, soort: 'volledig', versie: inhoud.versie, gemaakt: inhoud.gemaakt, gewist: inhoud.gewist, tabellen: zonderTest(tabellen) };
}
