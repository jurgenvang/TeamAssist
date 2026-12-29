// Een agendalink tonen, kopiëren en vernieuwen (0.57.0; tot dan enkel voor
// officials, in officials-voorkeuren.js). Eén keer geschreven, voor de link van
// een official en voor die met alles uit Mijn agenda.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

/**
 * @param {object} ids     de id's van knop, blok, tekst, kopieer, nieuw, weg en melding
 * @param {string} pad     de route die de link geeft
 * @param {function} body  wat er meegaat, bv. namens wie
 */
export function koppelAgendalink(ids, pad, body = () => ({})) {
  let url = null;

  /**
   * De link op het klembord. Na het ophalen lukt dat niet overal: Safari laat het
   * enkel toe rechtstreeks uit een tik, en dan zit de oproep naar de server
   * ertussen. Daarom is er ook een eigen knop (0.54.0). Lukt die ook niet, dan
   * staat de link geselecteerd, klaar om zelf te kopiëren.
   */
  const kopieer = async (viaKnop) => {
    try {
      await navigator.clipboard.writeText(url);
      toon(ids.melding, 'De link staat op je klembord. Voeg hem toe als agenda-abonnement.');
    } catch {
      if (!viaKnop) return; // de link en de knop staan er
      getSelection().selectAllChildren(el(ids.tekst));
      toon(ids.melding, 'Kopiëren lukte niet vanzelf. De link is geselecteerd: kopieer hem zelf.', true);
    }
  };
  const haal = async (vernieuw) => {
    if (vernieuw && !(await bevestig('Een nieuwe link maken? De oude stopt dan te werken, ook in je agenda-app.', { ja: 'Nieuwe link' }))) return;
    const uit = await api(pad, 'POST', { ...body(), vernieuw });
    if (uit.status !== 200) {
      toon(ids.melding, uit.body?.fout ?? `Fout ${uit.status}`, true);
      return;
    }
    url = `${location.origin}${uit.body.pad}`;
    el(ids.blok).hidden = false;
    el(ids.tekst).innerHTML = `<code>${veilig(url)}</code>`;
    await kopieer(false);
  };

  const zetUit = async () => {
    if (!(await bevestig('De link uitzetten? Je agenda-app krijgt dan niets meer. Een nieuwe maken kan altijd.', { ja: 'Uitzetten', gevaar: true }))) return;
    const uit = await api(pad, 'POST', { ...body(), uit: true });
    if (uit.status !== 200) return toon(ids.melding, uit.body?.fout ?? `Fout ${uit.status}`, true);
    url = null;
    el(ids.blok).hidden = true;
    toon(ids.melding, 'De link werkt niet meer.');
  };

  el(ids.knop).addEventListener('click', () => haal(false));
  el(ids.kopieer).addEventListener('click', () => kopieer(true));
  el(ids.nieuw).addEventListener('click', () => haal(true));
  el(ids.weg).addEventListener('click', zetUit);
}

/** De link met alles uit Mijn agenda, bij Mijn voorkeuren. */
export function koppelAllesAgenda() {
  koppelAgendalink(
    { knop: 'allesagendaknop', blok: 'allesagenda', tekst: 'allesagendatekst', kopieer: 'allesagendakopieer', nieuw: 'allesagendanieuw', weg: 'allesagendaweg', melding: 'allesagendamelding' },
    '/api/mij/agendalink'
  );
}
