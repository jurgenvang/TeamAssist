// Een verzoek dat bleef hangen (0.98.2).
//
// Op 30 december 2026 bleef de app van Jurgen laden, terwijl de server antwoordde en zijn internet
// werkte. Wat er dan op een toestel van iemand anders gebeurt, ziet niemand. Dit onthoudt één zo'n
// verzoek, ook als de app dan gesloten wordt; api.js stuurt het naar het logboek zodra er weer
// iets lukt. Enkel technische gegevens: welk verzoek, hoelang, en langs welke weg.

/** Wat index.html al opvraagt voor er een script is, heeft dit achter zijn adres (metVooraf in api.js). */
export const VROEG = '?vooraf';

const OPSLAG = 'teamassist.traag';
const lading = () => globalThis.performance?.timeOrigin ?? 0;
let gewisseld = 0;
globalThis.document?.addEventListener?.('visibilitychange', () => { gewisseld = Date.now(); });

const bewaar = (w) => { try { localStorage.setItem(OPSLAG, JSON.stringify(w)); } catch { /* dan niet */ } };

/** Na acht seconden nog geen antwoord. `begin` is het uur waarop het vertrok. */
export const bleefHangen = (pad, begin) => bewaar({ pad: pad.split('?')[0], begin, lading: lading(), versie: globalThis.document?.querySelector?.('meta[name="versie"]')?.content ?? '?' });

/** Het antwoord kwam er toch, of er kwam een fout. */
export function kwamToch(pad, begin, uitkomst) {
  let w;
  try { w = JSON.parse(localStorage.getItem(OPSLAG) || 'null'); } catch { return; }
  if (!w || w.begin !== begin || w.pad !== pad.split('?')[0]) return;
  // Het eerste verzoek vertrok misschien al uit index.html (0.109.0).
  const meting = [pad, pad + VROEG].flatMap((p) => globalThis.performance?.getEntriesByName?.(new URL(p, globalThis.location?.href ?? 'https://x').href) ?? []).at(-1);
  bewaar({ ...w, uitkomst, seconden: Math.round((Date.now() - begin) / 1000), langs: meting?.nextHopProtocol || '', achtergrond: gewisseld > begin });
}

/** De regel voor het logboek, één keer. Null als er niets is, of als het nog bezig is. */
export function neemTraag() {
  let w;
  try { w = JSON.parse(localStorage.getItem(OPSLAG) || 'null'); } catch { return null; }
  if (!w || (!w.uitkomst && w.lading === lading())) return null;
  try { localStorage.removeItem(OPSLAG); } catch { return null; }
  return [
    w.pad,
    w.uitkomst ? `${w.uitkomst} na ${w.seconden} s` : 'nooit een antwoord',
    w.langs,
    w.achtergrond ? 'app was intussen weg' : '',
    globalThis.navigator?.standalone || globalThis.matchMedia?.('(display-mode: standalone)').matches ? 'op het beginscherm' : 'in de browser',
    globalThis.navigator?.serviceWorker?.controller ? 'met service worker' : '',
    `v${w.versie}`,
  ].filter(Boolean).join(' · ');
}
