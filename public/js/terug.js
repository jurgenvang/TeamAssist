// De terugknop van het toestel gaat één stap terug in de app (S43, 0.93.0).
//
// Tot dan had de app maar één plaats in de geschiedenis: wie een paneel of een ploeg
// open had en de terugknop gebruikte, was de app kwijt. Nu legt elke stap (een tabblad,
// een paneel, een ploeg) vast hoe je er weer uit raakt.
//
// Sluit iemand iets met de knop op het scherm, dan blijft er in de geschiedenis een lege
// plaats over. Die wordt niet weggehaald (history.back() loopt achter, en botst met een
// stap die er net bijkomt), maar hergebruikt, of bij het teruggaan overgeslagen.

let diepte = 0;
const stappen = []; // [diepte] → { sleutel, terug } of null

/** Een stap verder. `terug` maakt ze ongedaan als de terugknop gebruikt wordt. */
export function stap(sleutel, terug) {
  if (!diepte || stappen[diepte]) {
    diepte += 1;
    history.pushState({ stap: diepte }, '');
  }
  stappen[diepte] = { sleutel, terug };
}

/** Deze stap is al ongedaan gemaakt met een knop op het scherm. */
export function stapKlaar(sleutel) {
  for (let i = diepte; i > 0; i -= 1) if (stappen[i]?.sleutel === sleutel) { stappen[i] = null; return; }
}

function naar(nieuw) {
  if (nieuw >= diepte) { // de vooruitknop: er is niets om opnieuw te openen
    diepte = nieuw;
    return;
  }
  let iets = false;
  while (diepte > nieuw) {
    const s = stappen[diepte];
    stappen[diepte] = null;
    diepte -= 1;
    if (s) { iets = true; s.terug(); }
  }
  // Enkel een lege plaats: voor wie tikt, gebeurde er niets. Nog één verder.
  if (!iets) history.back();
}

/** Eén keer, bij het starten. Na een herlaadbeurt begint de telling opnieuw. */
export function koppelTerug() {
  history.replaceState({ stap: 0 }, '');
  window.addEventListener('popstate', (e) => {
    // Een anker (Naar de inhoud) maakt zelf een plaats, zonder nummer.
    if (typeof e.state?.stap === 'number') naar(e.state.stap);
  });
}
