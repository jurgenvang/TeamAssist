// Een nieuwe versie van de app, en de kopie voor zonder internet (0.95.2, herzien in 0.98.4).
//
// De app komt van het net en is bij elke start dus de nieuwste. Dit bestand doet de rest: sw.js
// op de achtergrond een kopie laten halen, en zeggen dat er een nieuwe versie is aan wie de app
// dagen laat openstaan, of ze zonder antwoord van het net uit de kopie opende.
// Nooit vanzelf herladen: enkel als iemand op Nu openen tikt.

import { el } from './hulp.js';
import { huidigeTaal } from './taal.js';

export const EIGEN_VERSIE = globalThis.document?.querySelector?.('meta[name="versie"]')?.content || null;

const kan = () => Boolean(globalThis.navigator && 'serviceWorker' in navigator);
// Kijken is één klein verzoek, dus mag het bij elk terugkeren.
const TUSSENPOOS = 60000;
// De app openen gaat voor: pas daarna de kopie.
const RUST = 5000;
let laatstGekeken = 0;

function toonBalk() {
  el('versiebalk').hidden = false;
  el('versieknop').onclick = () => { el('versieknop').disabled = true; location.reload(); };
}

/** Is er een nieuwe versie? Vlak na het terugkeren is er soms nog geen net: dan telt het niet, en nog één keer. */
export async function kijkVersie(serverVersie, nogEens = true) {
  if (!EIGEN_VERSIE || document.visibilityState !== 'visible' || Date.now() - laatstGekeken < TUSSENPOOS) return;
  laatstGekeken = Date.now();
  try {
    const server = await serverVersie();
    if (server && server !== EIGEN_VERSIE) toonBalk();
  } catch {
    laatstGekeken = 0;
    if (nogEens) setTimeout(() => kijkVersie(serverVersie, false), RUST);
  }
}

/** Na het laden, want de app openen gaat voor. */
export function koppelSchil(serverVersie) {
  const kijk = () => kijkVersie(serverVersie);
  document.addEventListener('visibilitychange', kijk);
  window.addEventListener('online', kijk);
  window.addEventListener('load', async () => {
    kijk();
    if (!kan()) return;
    // Niet aan de controller: die is er nog niet als de app opent terwijl sw.js net klaarkomt.
    // Wacht een nieuwe tot de vorige klaar is, dan haalt zij de kopie toch al (0.99.0): de vorige heeft
    // de hare en doet niets, en de kopie bleef dan oud. De vorige opent ook een kopie van de nieuwe.
    const vul = () => navigator.serviceWorker.ready.then((r) => (r.waiting ?? r.active)?.postMessage({ type: 'vul', taal: huidigeTaal() })).catch(() => {});
    // Neemt een nieuwe sw.js over, dan haalt die zijn eigen kopie.
    navigator.serviceWorker.addEventListener('controllerchange', () => setTimeout(vul, RUST));
    setTimeout(vul, RUST);
    try {
      await navigator.serviceWorker.register('/sw.js');
    } catch { /* Geen service worker: de app komt dan gewoon van het net. */ }
  });
}
