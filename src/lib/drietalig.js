// De eerste berichten in drie talen (0.108.0, gevraagd door Jurgen).
//
// Zolang niemand een taal koos, weten we niet wat iemand leest. De welkomstmail, de mail met een
// aanmeldcode, de vraag om te bevestigen en elke sms vertrekken dan in het Nederlands, het Frans en
// het Engels. Zodra de taal gekend is (taal.js), is het er weer één.

import { TALEN, vertaal, vertaalBericht } from '../../public/js/vertaal.js';

/** Waar elke taal begint. Het eerste deel heeft geen kop: daar staat waar de andere staan. */
const KOP = { fr: '— Français —', en: '— English —' };
export const WIJZER = 'Français plus bas · English below';
const CODES = Object.keys(TALEN);

/** Het onderwerp, met elke taal één keer. */
export const onderwerpDrie = (onderwerp, vrij = '') => [...new Set(CODES.map((t) => vertaalBericht(onderwerp, t, vrij)))].join(' · ');

/** De stukken, om er een mail met knoppen van te maken (mailhtml.js). De tekst is nog Nederlands. */
export const stukkenDrie = (tekst) => CODES.map((taal) => ({ taal, kop: KOP[taal] ?? null, tekst }));

/** Dezelfde tekst drie keer onder elkaar. */
export const tekstDrie = (tekst, vrij = '') =>
  [WIJZER, ...stukkenDrie(tekst).flatMap((s) => [s.kop, vertaalBericht(s.tekst, s.taal, vrij)])].filter(Boolean).join('\n\n');

/** De sms met een code. Zonder gekende taal kort in drie talen, want alles moet in één sms. */
export function smsTekst(code, club, taal) {
  const naam = String(club ?? '').trim().slice(0, 30);
  if (taal) return vertaal(`${code} is je code voor ${naam ? `TeamAssist (${naam})` : 'TeamAssist'}. Ze werkt een half uur. Geef ze aan niemand door.`, taal);
  return `${code} = code TeamAssist${naam ? ` (${naam})` : ''}, 30 min. Geef ze aan niemand. Ne la donnez à personne. Do not share it.`;
}
