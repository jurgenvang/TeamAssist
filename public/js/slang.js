// Het slangensysteem van de U10 (C56, 0.98.0), zoals in de spelregels van Basketbal Vlaanderen
// (Spelregels U10 2026-2027, punt 7). Vier tegen vier, vier quarters van twee periodes. Wie speelt,
// volgt uit de volgorde van de lijst. Eén vervanging per quarter, en de invaller is altijd de
// volgende in de slang. Speelt hij meer dan twee minuten, dan gaat de slang na hem verder; anders
// begint de volgende periode met hem.

export const OP_HET_VELD = 4;
export const PERIODES = [1, 2, 3, 4, 5, 6, 7, 8];
export const quarterVan = (periode) => Math.ceil(periode / 2);

/**
 * @param {string[]} volgorde wie er meespeelt, in volgorde
 * @param {object} [wat]
 * @param {Object<number, {uit: string, lang: boolean}>} [wat.wissels] per periode, hoogstens een per quarter
 * @param {Object<string, number>} [wat.weg] vanaf welke periode iemand niet meer meespeelt
 * @returns {Array<{periode: number, quarter: number, op: string[], volgende: string|null, uit?: string, in?: string, lang?: boolean}>}
 */
export function slang(volgorde, { wissels = {}, weg = {} } = {}) {
  let kop = 0;
  const n = volgorde.length;
  const verder = (vanaf, mag) => {
    for (let i = 0; i < n; i += 1) {
      const plek = (vanaf + i) % n;
      if (mag(volgorde[plek])) return plek;
    }
    return -1;
  };
  return PERIODES.map((periode) => {
    const op = [];
    for (let i = 0; i < OP_HET_VELD; i += 1) {
      const plek = verder(kop, (id) => !op.includes(id) && !(weg[id] <= periode));
      if (plek < 0) break;
      op.push(volgorde[plek]);
      kop = (plek + 1) % n;
    }
    const plek = verder(kop, (id) => !op.includes(id) && !(weg[id] <= periode));
    const uit = { periode, quarter: quarterVan(periode), op, volgende: volgorde[plek] ?? null };
    const wissel = wissels[periode];
    if (!wissel || !op.includes(wissel.uit) || plek < 0) return uit;
    kop = wissel.lang ? (plek + 1) % n : plek;
    return { ...uit, uit: wissel.uit, in: volgorde[plek], lang: wissel.lang };
  });
}

/** Een wissel zetten: een tweede in hetzelfde quarter vervangt de eerste. `wissel` null haalt hem weg. */
export function metWissel(wissels, periode, wissel) {
  const rest = Object.fromEntries(Object.entries(wissels).filter(([p]) => quarterVan(Number(p)) !== quarterVan(periode)));
  return wissel ? { ...rest, [periode]: wissel } : rest;
}

/** Hoeveel periodes elk speelt. Een korte invalbeurt telt niet mee, zoals in de slang zelf. */
export function beurten(volgorde, schema) {
  return Object.fromEntries(volgorde.map((id) => [id, schema.filter((p) => p.op.includes(id) || (p.in === id && p.lang)).length]));
}
