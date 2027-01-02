// Een gsm-nummer vergelijken (0.108.0): '+32470123456', zonder spaties.
//
// Op de fiche staat het als '+32 470 12 34 56' (public/js/contact.js), maar wat er van vóór 0.76.0
// staat, kan nog anders geschreven zijn. Daarom zoeken we op elke manier waarop een Belgisch nummer
// geschreven wordt, en zetten we het bij het bevestigen zelf recht.

import { telefoon } from '../../public/js/contact.js';

/** '+32470123456', of null als het geen nummer is waar een sms naartoe kan. */
export function gsmNummer(tekst) {
  const uit = telefoon(tekst).waarde?.replace(/ /g, '') ?? null;
  // Een vast nummer in België krijgt geen sms. Van een ander land weten we het niet.
  return uit && (!uit.startsWith('+32') || /^\+324[5-9]\d{7}$/.test(uit)) ? uit : null;
}

/** '+32 470 12 34 56' */
export const gsmTekst = (gsm) => telefoon(gsm).waarde ?? gsm;

/** In SQL: het nummer van de fiche zonder scheidingstekens. `p` is de rij uit personen. */
export const GSM_KAAL = ["' '", "'/'", "'.'", "'-'", "'('", "')'"].reduce((sql, teken) => `replace(${sql}, ${teken}, '')`, 'p.tel_gsm');

/** Hoe ditzelfde nummer er kaal nog kan staan. */
export function schrijfwijzen(gsm) {
  const cijfers = gsm.slice(1);
  return [gsm, `00${cijfers}`, ...(cijfers.startsWith('32') ? [`0${cijfers.slice(2)}`, cijfers, cijfers.slice(2)] : [])];
}
