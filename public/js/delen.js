// Een activiteit doorsturen (C55, 0.97.0): ploeg, uur en zaal, naar WhatsApp of mail.
//
// Nooit wie er komt, en ook niet voor wie de kaart is: wat gedeeld wordt, gaat de
// club uit. De tekst staat op de knop zelf (kaart.js), zodat elke kaart hem kan hebben.

import { zeg } from './vraag.js';
import { meldKort } from './hulp.js';

export async function deel(tekst, nav = navigator) {
  if (nav.share) {
    try {
      await nav.share({ text: tekst });
      return 'gedeeld';
    } catch (e) {
      // Zelf weggetikt is geen fout; al de rest probeert het klembord.
      if (e?.name === 'AbortError') return 'weg';
    }
  }
  try {
    await nav.clipboard.writeText(tekst);
    // Op een computer is er geen deelvenster: zonder uitleg leek er niets te gebeuren (S94).
    meldKort('Ploeg, uur en zaal zijn gekopieerd. Plak ze in een bericht.');
    return 'gekopieerd';
  } catch {
    await zeg(tekst);
    return 'getoond';
  }
}

export function koppelDelen() {
  document.addEventListener('click', (e) => {
    // Een eigen naam: 'data-deel' is van de onderdelen van een ploeg, en die openden tot 0.99.3 mee het deelvenster.
    const knop = e.target.closest?.('[data-doorsturen]');
    if (knop) deel(knop.dataset.doorsturen);
  });
}
