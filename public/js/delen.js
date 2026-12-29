// Een activiteit delen (C55, 0.97.0): ploeg, uur en zaal, naar WhatsApp of mail.
//
// Nooit wie er komt, en ook niet voor wie de kaart is: wat gedeeld wordt, gaat de
// club uit. De tekst staat op de knop zelf (kaart.js), zodat elke kaart hem kan hebben.

import { zeg } from './vraag.js';

export async function deel(tekst, knop, nav = navigator) {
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
    const was = knop.textContent;
    knop.textContent = 'gekopieerd';
    setTimeout(() => { knop.textContent = was; }, 2500);
    return 'gekopieerd';
  } catch {
    await zeg(tekst);
    return 'getoond';
  }
}

export function koppelDelen() {
  document.addEventListener('click', (e) => {
    const knop = e.target.closest?.('[data-deel]');
    if (knop) deel(knop.dataset.deel, knop);
  });
}
