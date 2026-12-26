// De pagina om vanuit een mail te antwoorden (0.66.0): zuivere functies.

import { veilig } from './hulp.js';

/** '#j.<link>' of '#n.<link>': wat er in de mail getikt werd, en de link zelf. */
export function leesAdres(hash) {
  const m = /^#([jn])\.([\w-]+\.[\w-]+)$/.exec(hash);
  return m ? { keuze: m[1] === 'j' ? 'aanwezig' : 'afwezig', link: m[2] } : null;
}

export const titel = (a) => (a.zelf ? `Kom je, ${a.voornaam}?` : `Komt ${a.voornaam}?`);

export function watHtml(a) {
  const nu = a.antwoord ? `<p>Nu staat er: <b>${a.antwoord}</b>.</p>` : '';
  return `<p><b>${veilig(a.naam)}</b><br>${veilig(a.wanneer)}${a.plaats ? `<br>${veilig(a.plaats)}` : ''}</p>` +
    `${a.verplaatst ? '<p>Let op: dit is verplaatst. Hierboven staat het nieuwe moment.</p>' : ''}${nu}` +
    (a.kan ? `<p class="klein">Antwoorden kan tot ${veilig(a.tot)}.</p>` : `<p>Antwoorden kan niet meer: ${veilig(a.waarom)}. Is er iets veranderd? Laat het de coach weten.</p>`) +
    (a.test ? '<p class="klein">Dit is een testmail. Je antwoord wordt niet bewaard.</p>' : '');
}

export function klaarTekst(a, status, test) {
  if (test) return 'Testmail: dit werkt, maar er is niets bewaard.';
  const wie = a.zelf ? 'Je staat' : `${a.voornaam} staat`;
  return `Bewaard. ${wie} op ${status}.\nToch anders? Kies hierboven opnieuw, tot ${a.tot}.`;
}
