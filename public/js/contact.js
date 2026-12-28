// Telefoon en adres in één vaste vorm (0.76.0).
//
// Zuivere functies, zonder DOM. De Worker gebruikt dit bestand ook
// (src/lib/persoonwijzigen.js): zo toont het veld meteen wat er bewaard wordt,
// en bestaat de regel maar één keer. De backend beslist.

export const CONTACTVELDEN = ['tel_gsm', 'tel_vast', 'straat', 'nummer', 'bus', 'postcode', 'gemeente'];

// Landnummers van één en twee cijfers (ITU); al de rest heeft er drie.
const KORT = /^(1|7|20|27|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58])/;

/** '470123456' → '470 12 34 56', '16123456' → '16 12 34 56', '21234567' → '2 123 45 67'. Null als het niet klopt. */
function belgisch(n) {
  if (/^4[5-9]\d{7}$/.test(n)) return n.replace(/^(\d{3})(\d\d)(\d\d)(\d\d)$/, '$1 $2 $3 $4');
  // Luik (04) heeft acht cijfers, maar 045 tot 049 is altijd een gsm: daar ontbreekt er dan één.
  if (/^([239]\d|4[0-4])\d{6}$/.test(n)) return n.replace(/^(\d)(\d{3})(\d\d)(\d\d)$/, '$1 $2 $3 $4');
  if (/^[15678]\d{7}$/.test(n)) return n.replace(/^(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1 $2 $3 $4');
  return null;
}

/**
 * Een nummer als '+32 470 12 34 56'. Zonder landnummer is het Belgisch.
 * @returns {{waarde: string|null} | {fout: string}}
 */
export function telefoon(tekst) {
  const ruw = String(tekst ?? '').trim();
  if (!ruw) return { waarde: null };
  const fout = { fout: `'${ruw}' is geen telefoonnummer: vul één nummer in, zoals +32 470 12 34 56` };
  // Iets anders dan cijfers en scheidingstekens is een naam of een tweede nummer.
  if (!/^\+?[\d\s().\/-]+$/.test(ruw)) return fout;
  let n = ruw.replace(/\(0\)/, '').replace(/[^\d+]/g, '');
  if (n.startsWith('00')) n = `+${n.slice(2)}`;
  if (!n.startsWith('+')) {
    if (n.startsWith('0')) n = `+32${n.slice(1)}`;
    // Excel laat de nul of de plus vooraan vallen: 470123456, 32470123456.
    else if (/^(32)?4[5-9]\d{7}$/.test(n)) n = `+32${n.slice(-9)}`;
    else return fout;
  }
  n = n.slice(1);
  if (n.startsWith('32')) {
    const be = belgisch(n.slice(2).replace(/^0/, ''));
    return be ? { waarde: `+32 ${be}` } : fout;
  }
  if (!/^[1-9]\d{7,14}$/.test(n)) return fout;
  const land = n.match(KORT)?.[0] ?? n.slice(0, 3);
  return { waarde: `+${land} ${n.slice(land.length)}` };
}

/** Voor een tel:-link: enkel de plus en de cijfers. */
export const belLink = (nummer) => `tel:${String(nummer ?? '').replace(/[^\d+]/g, '')}`;

const spaties = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const KLEIN = new Set(['van', 'de', 'der', 'den', 'het', 'ter', 'ten', 'te', 'op', 'aan', 'en', 'in', 'bij', 'la', 'le', 'les', 'du', 'des', 'et', 'sur', 'lez', 'aux']);

/**
 * Een straat of gemeente met hoofdletters. Enkel wat helemaal in hoofd- of kleine
 * letters staat, wordt herschreven: wie al koos ('De Smet de Naeyerlaan'), wist
 * het beter.
 */
export function plaatsnaam(tekst) {
  const t = spaties(tekst);
  if (!t) return null;
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/\p{L}+/gu, (woord, plek) => {
    // 's-Gravenwezel, d'Overschie: de losse letter blijft klein.
    if (woord.length === 1 && /['’]/.test((t[plek - 1] ?? '') + (t[plek + 1] ?? ''))) return woord;
    if (plek > 0 && KLEIN.has(woord)) return woord;
    return woord[0].toUpperCase() + woord.slice(1);
  });
}

/** '12 a' → '12A'. Iets anders blijft staan zoals het is. */
const huisnummer = (t) => (/^\d+\s?[a-z]$/i.test(t) ? t.replace(/\s/g, '').toUpperCase() : t);
const BUS = /^(?:bus|bte|boîte|b\.)\s*/i;

function postcode(tekst) {
  const p = spaties(tekst).toUpperCase().replace(/^B[- ]?(?=\d{4}$)/, '');
  if (!p) return { waarde: null };
  if (/^[1-9]\d{3}$/.test(p)) return { waarde: p };
  if (/^\d{4} ?[A-Z]{2}$/.test(p)) return { waarde: `${p.slice(0, 4)} ${p.slice(-2)}` };
  // Een ander buitenland: vijf cijfers (Frankrijk, Duitsland), of met een letter erin.
  if (/^\d{5}$/.test(p) || (/^[A-Z0-9][A-Z0-9 -]{2,9}$/.test(p) && /[A-Z]/.test(p) && /\d/.test(p))) return { waarde: p };
  return { fout: `'${p}' is geen postcode: in België zijn het vier cijfers` };
}

/**
 * Brengt de aangeboden velden in de vaste vorm. Een veld dat niet klopt, blijft
 * zoals het was en staat bij de fouten — behalve als het niet veranderd is: een
 * oud nummer mag niemand tegenhouden die enkel zijn straat wijzigt.
 *
 * @param {object} velden    enkel wat aangeboden wordt
 * @param {object} bestaand  wat er nu staat
 * @returns {{velden: object, fouten: Array<{veld: string, tekst: string}>}}
 */
export function maakGelijk(velden, bestaand = {}) {
  const uit = { ...velden };
  const fouten = [];
  const heeft = (veld) => Object.hasOwn(velden, veld);
  for (const [veld, regel] of [['tel_gsm', telefoon], ['tel_vast', telefoon], ['postcode', postcode]]) {
    if (!heeft(veld)) continue;
    const r = regel(velden[veld]);
    if (!r.fout) uit[veld] = r.waarde;
    else if (velden[veld] !== (bestaand[veld] ?? null)) fouten.push({ veld, tekst: r.fout });
  }
  if (heeft('gemeente')) uit.gemeente = plaatsnaam(velden.gemeente);
  if (heeft('straat')) uit.straat = plaatsnaam(velden.straat);
  if (heeft('nummer')) uit.nummer = spaties(velden.nummer) || null;
  if (heeft('bus')) uit.bus = spaties(velden.bus) || null;

  // 'Kerkstraat 5 bus 2' bij Straat, of '5 bus 2' bij Nummer: enkel verdelen als
  // de vakken ernaast leeg zijn. Vier cijfers kunnen een jaartal zijn, en '12/14' kan
  // twee huizen betekenen: dat blijft staan.
  const nu = (veld) => (heeft(veld) ? uit[veld] : bestaand[veld]) || null;
  const samen = uit.straat && !nu('nummer') && uit.straat.match(/^(.*?\p{L}.*?),?\s+(\d{1,3}(?:\s?[a-z])?)(?:,?\s*(?:bus|bte|b\.)\s*(\w+))?$/iu);
  if (samen && (!samen[3] || !nu('bus'))) {
    [, uit.straat, uit.nummer] = samen;
    // Pas nu te zien: in 'KERKSTRAAT 5 bus 2' stond er een klein woord bij.
    uit.straat = plaatsnaam(uit.straat);
    if (samen[3]) uit.bus = samen[3];
  }
  const metBus = uit.nummer && !nu('bus') && uit.nummer.match(/^(\d+\s?[a-z]?),?\s*(?:bus|bte|b\.)\s*(\w+)$/i);
  if (metBus) [, uit.nummer, uit.bus] = metBus;
  if (uit.nummer) uit.nummer = huisnummer(uit.nummer);
  if (uit.bus) uit.bus = uit.bus.replace(BUS, '').toUpperCase() || null;
  return { velden: uit, fouten };
}
