// De velden voor telefoon en adres: zodra iemand een vak verlaat, staat er wat er
// bewaard wordt (0.76.0). De regels staan in contact.js.

import { CONTACTVELDEN, maakGelijk } from './contact.js';

/**
 * @param {HTMLElement} houder   het formulier of het vak met de velden
 * @param {(vak: HTMLInputElement) => string|undefined} naamVan  welk gegeven in een vak zit
 */
export function koppelContactvelden(houder, naamVan) {
  houder.addEventListener('change', (e) => {
    if (!CONTACTVELDEN.includes(naamVan(e.target))) return;
    const vakken = new Map([...houder.querySelectorAll('input')].map((v) => [naamVan(v), v]).filter(([n]) => CONTACTVELDEN.includes(n)));
    const oud = Object.fromEntries([...vakken].map(([n, v]) => [n, v.defaultValue || null]));
    const { velden, fouten } = maakGelijk(Object.fromEntries([...vakken].map(([n, v]) => [n, v.value.trim() || null])), oud);
    for (const [naam, vak] of vakken) {
      const fout = fouten.find((f) => f.veld === naam);
      // De browser houdt het bewaren tegen en toont de uitleg bij het vak zelf.
      vak.setCustomValidity(fout?.tekst ?? '');
      vak.value = velden[naam] ?? '';
    }
    if (!e.target.checkValidity()) e.target.reportValidity();
  });
  // Tijdens het verbeteren hoort de oude fout weg, anders blijft de knop dicht.
  houder.addEventListener('input', (e) => e.target.setCustomValidity?.(''));
}
