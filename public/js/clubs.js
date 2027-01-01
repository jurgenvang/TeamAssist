// Namen van clubs om uit te kiezen bij *Lid bij een andere club* (S117, 0.105.0), voor Mijn
// gegevens en voor de fiche. Eén lijst voor allebei, en pas opgehaald als iemand ze nodig heeft.

import { api } from './api.js';
import { el, veilig } from './hulp.js';

let bezig = null;

/** Lukt het niet, dan tik je de naam gewoon in: een foutmelding helpt dan niemand. */
export function clubsVoorstellen() {
  bezig ??= api('/api/mij/clubs').then(({ status, body }) => {
    if (status === 200) el('clubnamen').innerHTML = body.clubs.map((c) => `<option value="${veilig(c)}"></option>`).join('');
    else bezig = null;
  }, () => { bezig = null; });
  return bezig;
}
