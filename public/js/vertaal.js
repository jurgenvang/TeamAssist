// Nederlands naar Frans of Engels (C11, 0.88.0). Zuivere functies: het scherm (taal.js)
// en de berichten (src/lib/verwittigen.js) gebruiken dezelfde.
//
// De Nederlandse tekst is de sleutel (src/lib/talen.js). Wat er niet in staat, blijft Nederlands:
// een naam, een zaal, of wat een coach zelf schreef. {} is een stuk dat ingevuld wordt.

export const TALEN = { nl: 'Nederlands', fr: 'Français', en: 'English' };
export const geldigeTaal = (t) => Object.hasOwn(TALEN, t ?? '');

const dagen = {
  fr: 'lun mar mer jeu ven sam dim lundi mardi mercredi jeudi vendredi samedi dimanche janvier février mars avril mai juin juillet août septembre octobre novembre décembre janv févr mars avr mai juin juil août sept oct nov déc mars à au et h du le',
  en: 'Mon Tue Wed Thu Fri Sat Sun Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec Mar at to and h from on',
};
const NL = 'ma di wo do vr za zo maandag dinsdag woensdag donderdag vrijdag zaterdag zondag januari februari maart april mei juni juli augustus september oktober november december jan feb mrt apr mei jun jul aug sep okt nov dec maa om tot en uur van op'.split(' ');
/** Woorden die enkel naast een cijfer een datum maken. */
const VOEG = new Set(['om', 'tot', 'en', 'uur', 'van', 'op']);

/** Staat even in de plaats van wat niet vertaald mag worden. */
const VAST = '\uE000';

const plat = (t) => t.replace(/\s+/g, ' ').trim();
const letters = (t) => t.replace(/[^\p{L}]/gu, '');
const ontsnap = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Alleen deze woorden rond een onbekend stuk zeggen niets: 'Jan van Damme' is geen zin.
const LEEG = new Set(['van', 'tot', 'en', 'om', 'in', 'op', 'uur', 'bij', 'voor']);

/** De woorden van een taal. Het scherm leert enkel de zijne (taal.js), de server alle (src/lib/vertalen.js). */
const geleerd = new Map();
export const leer = (taal, regels) => { geleerd.set(taal, regels); };

const klaar = new Map();
function woorden(taal) {
  if (klaar.has(taal)) return klaar.get(taal);
  const vast = new Map();
  const patronen = [];
  const bron = geleerd.get(taal);
  for (const regel of (typeof bron === 'function' ? bron() : bron).split('\n')) {
    const delen = regel.split('|');
    if (delen.length !== 2) continue;
    if (!delen[0].includes('{}')) { vast.set(delen[0], delen[1]); continue; }
    const kaal = delen[0].replace(/\{\}/g, ' ');
    patronen.push({ bron: delen[0], naar: delen[1], gewicht: letters(kaal).length, leeg: letters(kaal) === '' || !/[:?]/.test(kaal) && plat(kaal.replace(/[^\p{L}\s]/gu, '')).split(' ').every((w) => LEEG.has(w)) });
  }
  patronen.sort((a, b) => b.gewicht - a.gewicht || a.bron.split('{}').length - b.bron.split('{}').length);
  const datum = new Map(dagen[taal].split(' ').map((w, i) => [NL[i], w]));
  const uit = { frans: taal === 'fr', vast, patronen, datum, onthouden: new Map() };
  klaar.set(taal, uit);
  return uit;
}

/** 'vr 1 januari 19:30': alleen als elk woord bij een datum hoort. */
function datumTekst(t, w) {
  const stukken = t.match(/\p{L}+/gu) ?? [];
  if (!stukken.length || !stukken.every((s) => w.datum.has(s))) return null;
  // 'tot 22:00' alleen is 'jusqu'à', tussen twee uren is het 'à': het eerste staat in de lijst.
  if (t.startsWith('tot ')) return null;
  if (!/\d/.test(t) && (stukken.length > 1 || VOEG.has(stukken[0]))) return null;
  // Tussen twee uren is het in het Frans 'à', tussen twee dagen 'au'.
  return t.replace(/\p{L}+/gu, (s) => w.datum.get(s)).replace(/(\d:\d\d) au (?=\d?\d:)/, '$1 à ');
}

const DAG = '(?:ma|di|wo|do|vr|za|zo|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)';
const MAAND = '(?:januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december|jan|feb|mrt|apr|jun|jul|aug|sep|okt|nov|dec)';
const MOMENT = new RegExp(`(?<!\\p{L})(?:${DAG} )?(?:\\d{1,2} ${MAAND}(?: \\d{4})?|(?<=${DAG} )\\d{1,2}/\\d{1,2}|(?<=${DAG} )\\d{4}-\\d\\d-\\d\\d)(?: (?:om|van) \\d?\\d:\\d\\d(?: tot \\d?\\d:\\d\\d)?)?`, 'gu');
/** Een regel van een lijst, zoals 'do 7/01  U12 A - Tienen'. */
const BEGINT = new RegExp(`^(?:[-•] )?${DAG} \\d`);
/** In 'donderdag 7 januari om 15:00, Ter Bank' is de zaal onbekend, maar het moment niet. */
const metMoment = (t, w) => {
  const nieuw = t.replace(MOMENT, (m) => datumTekst(m, w) ?? m);
  return nieuw === t ? null : nieuw;
};

/** 'à' en 'le match' kwamen uit twee stukken: samen is dat 'au match'. */
const netjes = (t, w) => (w.frans ? t.replace(/\bde le /g, 'du ').replace(/(?<!\p{L})à le /gu, 'au ').replace(/\bde les /g, 'des ').replace(/(?<!\p{L})à les /gu, 'aux ').replace(/\bdu (?=\d?\d:\d\d)/g, 'de ').replace(/\bde (?=(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d)/g, 'du ') : t);

function patroon(t, w, diep, sterk) {
  for (const p of w.patronen) {
    if (sterk !== p.gewicht >= 9) continue;
    if (p.gewicht > t.length) continue;
    // Pas maken als het nodig is: de meeste worden nooit gebruikt.
    p.eerste ??= p.bron.split('{}').sort((a, b) => b.length - a.length)[0].trim();
    if (!t.includes(p.eerste)) continue;
    p.vorm ??= new RegExp(`^${p.bron.split('{}').map((s) => ontsnap(s).replace(/^ | $/g, '(?:^|\\s+|(?<=\\s)|$)')).join('(.*?)')}$`, 's');
    const m = p.vorm.exec(t);
    if (!m) continue;
    const delen = m.slice(1).map((d) => {
      const kern = d.trim();
      const nieuw = kern && /\p{L}/u.test(kern) ? vind(kern, w, diep + 1) ?? metMoment(kern, w) : kern;
      return { kern, uit: nieuw === null ? d : d.replace(kern, () => nieuw), kent: nieuw !== null };
    });
    if (p.gewicht < 9) {
      const goed = p.leeg ? delen.every((d) => d.kent) || (delen.length > 1 && delen.at(-1).kent && /\d/.test(delen.at(-1).kern)) : delen.every((d) => d.kent || (/^[\p{Lu}\d]/u.test(d.kern) && d.kern.split(' ').length <= 6));
      if (!goed) continue;
    }
    let i = 0;
    return netjes(plat(p.naar.replace(/\{(\d?)\}/g, (_, n) => delen[n ? n - 1 : i++]?.uit ?? '')), w);
  }
  return null;
}

/** null: hier is geen vertaling voor. */
function vind(t, w, diep = 0) {
  if (w.vast.has(t)) return w.vast.get(t);
  const d = datumTekst(t, w);
  if (d !== null) return d;
  if (diep > 5) return null;
  const p = patroon(t, w, diep, true) ?? perStuk(t, w, diep, ZINNEN) ?? patroon(t, w, diep, false);
  if (p !== null) return p;
  const punt = /^([-•] )(.+)$/.exec(t);
  if (punt) {
    const v = vind(punt[2], w, diep + 1);
    return v === null ? null : punt[1] + v;
  }
  // Meerdere zinnen, of stukken met een punt of streepje ertussen: elk apart.
  for (const [naad, alle] of [[/((?<=[.!?…:])\s+)/, false], [/( · )/, false], [/( — )/, false], [/(, |; )/, true]]) {
    const v = perStuk(t, w, diep, naad, alle);
    if (v !== null) return v;
  }
  return null;
}

const ZINNEN = /((?<=[.!?…])\s+)/;
/** `alle`: enkel als elk stuk een vertaling heeft. */
function perStuk(t, w, diep, naad, alle = false) {
  const delen = t.split(naad);
  if (delen.length < 3) return null;
  let raak = 0;
  let mis = 0;
  const uit = delen.map((s, i) => {
    if (i % 2 || !/\p{L}/u.test(s)) return s;
    const v = vind(s.trim(), w, diep + 1);
    if (v === null) { mis += 1; return s; }
    raak += 1;
    return v;
  });
  return raak && !(alle && mis) ? uit.join('') : null;
}

/** Eén stuk tekst. Witruimte vooraan en achteraan blijft: op het scherm staat er iets naast. */
export function vertaal(tekst, taal) {
  if (!geleerd.has(taal)) return tekst;
  const kern = String(tekst ?? '').trim();
  if (!/\p{L}{2}/u.test(kern)) return tekst;
  const w = woorden(taal);
  if (!w.onthouden.has(kern)) {
    if (w.onthouden.size > 5000) w.onthouden.clear();
    w.onthouden.set(kern, vind(plat(kern), w) ?? (BEGINT.test(kern) ? metMoment(kern, w) : null));
  }
  const v = w.onthouden.get(kern);
  return v === null ? tekst : String(tekst).replace(kern, () => v);
}

/**
 * Een bericht, regel per regel.
 * @param {string} [vrij]  wat iemand zelf schreef: dat blijft zoals het is.
 */
export function vertaalBericht(tekst, taal, vrij = '') {
  if (!tekst || !geleerd.has(taal)) return tekst;
  // Langste eerst: 'Zaal dicht, zie mail' gaat voor 'Zaal dicht'.
  const eigen = String(vrij ?? '').split('\n').map((r) => r.trim()).filter((r) => r.length > 1).sort((a, b) => b.length - a.length);
  return String(tekst).split('\n').map((r) => {
    const stuk = eigen.find((e) => r.includes(e));
    // Even een teken in de plaats: wat ervoor en erna staat, wordt wel vertaald.
    return stuk ? vertaal(r.replace(stuk, () => VAST), taal).replace(VAST, () => stuk) : vertaal(r, taal);
  }).join('\n');
}

/** Wat er langskwam en geen vertaling had: voor wie de woordenlijst aanvult. */
export const gemist = (taal) => [...woorden(taal).onthouden].filter(([, v]) => v === null).map(([t]) => t);
