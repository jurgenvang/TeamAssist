// Iets versleuteld bewaren in de databank (0.73.0).
//
// AES-GCM, met een sleutel die enkel als secret bij de Worker staat
// (BOND_SLEUTEL). Wie enkel de databank of een kopie ervan heeft, kan er dus
// niets mee. `eigenaar` wordt mee verzegeld maar niet bewaard: een rij die naar
// iemand anders verhuist, gaat niet meer open.
//
// Wat dit niet is: een hash. De app moet het wachtwoord kunnen doorgeven, dus
// kan ze het ontcijferen, en wie haar code mag wijzigen ook.

const VERSIE = 'v1';
const naarTekst = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const naarBytes = (tekst) => Uint8Array.from(atob(tekst.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** De 32 bytes uit de secret, of null als ze ontbreekt of niet klopt. */
function ruweSleutel(env) {
  try {
    const bytes = naarBytes(String(env?.BOND_SLEUTEL ?? '').trim());
    return bytes.length === 32 ? bytes : null;
  } catch {
    return null;
  }
}

export const kluisKlaar = (env) => ruweSleutel(env) !== null;

async function sleutel(env, waarvoor) {
  const ruw = ruweSleutel(env);
  if (!ruw) throw new Error('BOND_SLEUTEL ontbreekt of is geen 32 bytes');
  return crypto.subtle.importKey('raw', ruw, 'AES-GCM', false, [waarvoor]);
}

const stempel = (eigenaar) => new TextEncoder().encode(`${VERSIE}|${eigenaar}`);

export async function vergrendel(env, eigenaar, waarde) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const uit = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: stempel(eigenaar) }, await sleutel(env, 'encrypt'), new TextEncoder().encode(JSON.stringify(waarde))
  );
  return `${VERSIE}.${naarTekst(iv)}.${naarTekst(new Uint8Array(uit))}`;
}

/** Null als het niet (meer) opengaat: een andere sleutel, een andere eigenaar, of geknoei. */
export async function ontgrendel(env, eigenaar, tekst) {
  const [versie, iv, inhoud] = String(tekst ?? '').split('.');
  if (versie !== VERSIE || !iv || !inhoud || !kluisKlaar(env)) return null;
  try {
    const uit = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: naarBytes(iv), additionalData: stempel(eigenaar) }, await sleutel(env, 'decrypt'), naarBytes(inhoud));
    return JSON.parse(new TextDecoder().decode(uit));
  } catch {
    return null;
  }
}
