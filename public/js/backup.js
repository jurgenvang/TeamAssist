// Een backup versleutelen, lezen en vergelijken (0.64.0). Enkel rekenwerk, geen
// scherm: zo draait alles hier ook in de tests en in tools/ontgrendel-backup.mjs.
//
// Versleutelen gebeurt op het toestel zelf. Het wachtwoord gaat nooit naar de
// server, en de server ziet het bestand niet terug.

export const MIN_WACHTWOORD = 12;
const KOP = 'teamassist-backup';
// Een gestolen bestand laat zich offline proberen; elke poging moet dus traag zijn.
const RONDES = 600000;

const naarBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
const vanBase64 = (tekst) => Uint8Array.from(atob(tekst), (t) => t.charCodeAt(0));
const door = async (bytes, stroom) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stroom)).arrayBuffer());

async function sleutelUit(wachtwoord, zout, rondes) {
  const basis = await crypto.subtle.importKey('raw', new TextEncoder().encode(wachtwoord.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: zout, iterations: rondes }, basis, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Eén leesbare regel die zegt wat het is, en daarna de versleutelde inhoud. */
export async function versleutel(tekst, wachtwoord) {
  const zout = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const kop = new TextEncoder().encode(`${JSON.stringify({ [KOP]: 'versleuteld', rondes: RONDES, zout: naarBase64(zout), iv: naarBase64(iv) })}\n`);
  const sleutel = await sleutelUit(wachtwoord, zout, RONDES);
  const inhoud = await door(new TextEncoder().encode(tekst), new CompressionStream('gzip'));
  const geheim = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: kop }, sleutel, inhoud));
  const uit = new Uint8Array(kop.length + geheim.length);
  uit.set(kop);
  uit.set(geheim, kop.length);
  return uit;
}

/** De kop van een versleuteld bestand, of null als het er geen is. */
function leesKop(bytes) {
  const einde = bytes.subarray(0, 1000).indexOf(10);
  if (einde < 0) return null;
  try {
    const kop = JSON.parse(new TextDecoder().decode(bytes.subarray(0, einde)));
    return kop[KOP] === 'versleuteld' ? { ...kop, einde: einde + 1 } : null;
  } catch {
    return null;
  }
}

export const isVersleuteld = (bytes) => leesKop(bytes) !== null;

/** De tekst van de backup. Gooit een fout in gewone taal. */
export async function leesBestand(bytes, wachtwoord) {
  const kop = leesKop(bytes);
  if (!kop) return new TextDecoder().decode(bytes);
  // Het aantal rondes komt uit het bestand: een onzinnig getal zou de browser vastzetten.
  if (!(kop.rondes >= 1 && kop.rondes <= 5000000)) throw new Error('dit bestand is beschadigd');
  const sleutel = await sleutelUit(wachtwoord, vanBase64(kop.zout), kop.rondes);
  let inhoud;
  try {
    inhoud = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: vanBase64(kop.iv), additionalData: bytes.subarray(0, kop.einde) }, sleutel, bytes.subarray(kop.einde));
  } catch {
    throw new Error('het wachtwoord klopt niet, of het bestand is beschadigd');
  }
  return new TextDecoder().decode(await door(inhoud, new DecompressionStream('gzip')));
}

/** Een backup van deze app, of een fout in gewone taal. */
export function ontleed(tekst) {
  let b;
  try {
    b = JSON.parse(tekst);
  } catch {
    throw new Error('dit is geen backup van TeamAssist');
  }
  if (b?.formaat === undefined && b?.tabellen) throw new Error('deze backup is van voor 0.64.0 en kan je niet terugzetten: ze weet niet wie intussen gewist is');
  if (b?.formaat !== 2 || !['club', 'volledig'].includes(b.soort) || !b.tabellen || typeof b.tabellen !== 'object') throw new Error('dit is geen backup van TeamAssist');
  return b;
}

const sleutelVan = (rij, kolommen) => JSON.stringify(kolommen.map((k) => rij[k] ?? null));
// Een tijdstip dat verschilt terwijl de rest gelijk is, is geen wijziging.
const TELT_NIET = ['gewijzigd', 'laatst_gezien'];
const MET_EIGEN_NUMMER = ['trainingsreeksen', 'trainingen', 'wedstrijden'];

/**
 * Wat er zou veranderen. `vorm` is het antwoord van de server (tabellen op
 * volgorde), `nu` en `backup` zijn { tabel: [rij] }.
 *
 * Er wordt nooit iets verwijderd. Een rij die van iemand is, komt enkel terug als
 * die persoon (of de activiteit) zelf terugkomt: anders krijgt wie zijn rol
 * verloor ze langs deze weg terug.
 */
export function vergelijk(vorm, nu, backup, gewisteInBackup = []) {
  const gewist = new Set([...vorm.gewist, ...gewisteInBackup]);
  // Hetzelfde nummer met een ander aanmaakmoment is een andere training. Dan
  // hoort de backup bij een andere databank en zou alles door elkaar lopen.
  for (const naam of MET_EIGEN_NUMMER) {
    const hier = new Map((nu[naam] ?? []).map((r) => [r.id, r.aangemaakt]));
    if ((backup[naam] ?? []).some((r) => hier.has(r.id) && hier.get(r.id) !== r.aangemaakt)) {
      throw new Error('deze backup hoort bij een andere databank; terugzetten zou gegevens door elkaar halen');
    }
  }

  const uit = [];
  const aanwezig = {}; // per tabel de rijen die er na het herstel staan
  const terug = {}; // per tabel de rijen die terugkomen
  for (const t of vorm.tabellen) {
    const hier = nu[t.naam] ?? [];
    aanwezig[t.naam] = [...hier];
    terug[t.naam] = [];
    if (!t.terug) continue;
    const perSleutel = new Map(hier.map((r) => [sleutelVan(r, t.sleutel), r]));
    const uniek = t.uniek.map((k) => ({ k, set: new Set(hier.map((r) => sleutelVan(r, k))) }));
    // De verwijzingen, als opzoeklijst. De tabellen staan op volgorde, dus die
    // van de ouder is al af.
    const ouders = t.ouders
      .filter((o) => aanwezig[o.tabel] && o.van.every((k) => t.kolommen.includes(k)))
      .map((o) => ({
        ...o,
        er: new Set(aanwezig[o.tabel].map((r) => sleutelVan(r, o.naar))),
        nieuw: new Set(terug[o.tabel].map((r) => sleutelVan(r, o.naar))),
      }));
    const vanIemand = ouders.some((o) => o.tabel === 'personen' && o.van.every((k) => t.verplicht.includes(k)));
    const deel = { naam: t.naam, nieuw: [], gewijzigd: [], over: 0 };

    for (const bron of backup[t.naam] ?? []) {
      const rij = Object.fromEntries(Object.entries(bron).filter(([k]) => t.kolommen.includes(k)));
      const sleutel = sleutelVan(rij, t.sleutel);
      const er = perSleutel.get(sleutel);
      if (er) {
        const anders = Object.keys(rij).some((k) => !TELT_NIET.includes(k) && (rij[k] ?? null) !== (er[k] ?? null));
        if (anders && t.bijwerken && !(t.naam === 'instellingen' && vorm.blijft.includes(rij.sleutel))) deel.gewijzigd.push(rij);
        continue;
      }
      if (t.naam === 'personen' && gewist.has(rij.id)) { deel.over += 1; continue; }
      // Wie gewist is, staat ook nergens meer als degene die iets deed.
      for (const k of Object.keys(rij)) if (k.endsWith('_door') && !t.verplicht.includes(k) && gewist.has(rij[k])) rij[k] = null;
      // Een seizoen dat terugkomt, wordt niet ongevraagd het actieve.
      if (t.naam === 'seizoenen' && aanwezig.seizoenen.some((s) => s.actief)) rij.actief = 0;

      let kan = true;
      let hoortBij = false;
      for (const o of ouders) {
        if (o.van.some((k) => rij[k] === null || rij[k] === undefined)) continue;
        const naar = sleutelVan(rij, o.van);
        if (o.nieuw.has(naar)) hoortBij = true;
        if (o.er.has(naar)) continue;
        if (o.van.some((k) => t.verplicht.includes(k))) kan = false;
        else for (const k of o.van) rij[k] = null;
      }
      if (t.verplicht.some((k) => rij[k] === null)) kan = false;
      if (vanIemand && !hoortBij) kan = false;
      if (uniek.some(({ k, set }) => k.every((x) => rij[x] !== null && rij[x] !== undefined) && set.has(sleutelVan(rij, k)))) kan = false;
      if (!kan) { deel.over += 1; continue; }

      perSleutel.set(sleutel, rij);
      for (const { k, set } of uniek) set.add(sleutelVan(rij, k));
      deel.nieuw.push(rij);
      aanwezig[t.naam].push(rij);
      terug[t.naam].push(rij);
    }
    if (deel.nieuw.length || deel.gewijzigd.length || deel.over) uit.push(deel);
  }
  return uit;
}

/** De stukken die naar de server gaan, op volgorde. */
export function stukken(delen, perKeer = 100) {
  const uit = [];
  for (const { naam, nieuw, gewijzigd } of delen) {
    for (const [soort, rijen] of [['nieuw', nieuw], ['gewijzigd', gewijzigd]]) {
      for (let i = 0; i < rijen.length; i += perKeer) uit.push({ tabel: naam, [soort]: rijen.slice(i, i + perKeer) });
    }
  }
  return uit;
}
