// De app zelf op het toestel (0.95.2). sw.js bewaart en geeft ze; hier staat wanneer een
// nieuwe versie overneemt.
//
// Nooit midden in iets: een nieuwe versie opent bij de volgende start, of als iemand in de
// balk op Nu openen tikt. Lukt er iets niet, dan opent de app zoals ze is.

import { el } from './hulp.js';

export const EIGEN_VERSIE = globalThis.document?.querySelector?.('meta[name="versie"]')?.content || null;

const PROBEERSEL = 'teamassist.versie';
// Een aanmeldlink werkt één keer: dan niet herladen. Hier, want app.js wist het fragment.
const metLink = (globalThis.location?.hash ?? '').length > 1;
const kan = () => Boolean(globalThis.navigator && 'serviceWorker' in navigator);
const wacht = (ms) => new Promise((klaar) => setTimeout(klaar, ms));

// Een iPhone laat de app soms dagen openstaan. Kijken is één klein verzoek, dus mag het bij elk
// terugkeren (tot 0.98.0 één keer per uur, en dan zag je uren een oude versie).
const TUSSENPOOS = 60000;
// Zo lang krijgt een nieuwe versie om vanzelf binnen te komen.
const NIET_BINNEN = 15000;
let laatstGekeken = 0;

/** Geeft enkel terug als de pagina niet herlaadt. */
async function neemOver(registratie) {
  const over = new Promise((klaar) => navigator.serviceWorker.addEventListener('controllerchange', () => klaar(true), { once: true }));
  registratie.waiting.postMessage({ type: 'neem-over' });
  if (!(await Promise.race([over, wacht(3000)]))) return;
  location.reload();
  await wacht(10000);
}

export async function neemOverBijStart() {
  if (!kan() || metLink) return;
  try {
    const registratie = await Promise.race([navigator.serviceWorker.getRegistration('/'), wacht(500)]);
    if (registratie?.waiting && navigator.serviceWorker.controller) await neemOver(registratie);
  } catch { /* Dan opent de app zoals ze is. */ }
}

function toonBalk(registratie) {
  el('versiebalk').hidden = false;
  el('versieknop').onclick = async () => {
    el('versieknop').disabled = true;
    if (registratie.waiting) await neemOver(registratie);
    else {
      // Ze raakt niet binnen: dan de hele app van het net, en die is altijd de nieuwste.
      navigator.serviceWorker.controller?.postMessage({ type: 'wis' });
      await wacht(500);
    }
    location.reload();
  };
}

function volg(nieuw, registratie, serverVersie) {
  nieuw?.addEventListener('statechange', async () => {
    // Zonder controller is dit de allereerste keer, en geen nieuwe versie.
    if (nieuw.state !== 'installed' || !navigator.serviceWorker.controller) return;
    // Kwam de pagina van het net, dan is ze al de nieuwe (0.98.3).
    if ((await serverVersie?.().catch(() => null)) === EIGEN_VERSIE) return;
    toonBalk(registratie);
  });
}

/** Is er een nieuwe versie? Vlak na het terugkeren is er soms nog geen net: dan telt het niet, en nog één keer. */
async function kijk(registratie, nogEens = true) {
  if (document.visibilityState !== 'visible') return;
  if (registratie.waiting && navigator.serviceWorker.controller) toonBalk(registratie);
  if (Date.now() - laatstGekeken < TUSSENPOOS) return;
  laatstGekeken = Date.now();
  try {
    await registratie.update();
  } catch {
    laatstGekeken = 0;
    if (nogEens) setTimeout(() => kijk(registratie, false), 5000);
  }
}

/** Na het laden, want de app openen gaat voor. */
export function koppelSchil(serverVersie) {
  if (!kan()) return;
  window.addEventListener('load', async () => {
    try {
      const registratie = await navigator.serviceWorker.register('/sw.js');
      // Soms is ze al binnen voor de pagina geladen is.
      if (registratie.waiting && navigator.serviceWorker.controller) toonBalk(registratie);
      volg(registratie.installing, registratie, serverVersie);
      registratie.addEventListener('updatefound', () => volg(registratie.installing, registratie, serverVersie));
      laatstGekeken = Date.now();
      document.addEventListener('visibilitychange', () => kijk(registratie));
      window.addEventListener('online', () => kijk(registratie));
      (await navigator.serviceWorker.ready).active?.postMessage({ type: 'vul' });
    } catch { /* Geen service worker: de app komt dan gewoon van het net. */ }
  });
}

/**
 * Loopt dit toestel achter op de server, en raakt de nieuwe versie na drie keer openen niet
 * binnen, dan alles weer van het net. Anders kon een toestel voor altijd op een oude versie blijven.
 */
export async function vergelijkVersie(server, na = NIET_BINNEN) {
  if (!kan() || !server || !EIGEN_VERSIE) return;
  try {
    if (server === EIGEN_VERSIE) return localStorage.removeItem(PROBEERSEL);
    const al = JSON.parse(localStorage.getItem(PROBEERSEL) ?? 'null');
    const keren = al?.versie === server ? al.keren + 1 : 1;
    localStorage.setItem(PROBEERSEL, JSON.stringify({ versie: server, keren }));
    // Blijft één verzoek om sw.js hangen, dan houdt de browser elk volgend tegen, soms een hele tijd
    // (nagespeeld in Chromium en WebKit). Dan kan je de nieuwe versie toch zelf openen (0.98.2).
    setTimeout(async () => {
      try {
        const registratie = await navigator.serviceWorker.getRegistration('/');
        if (registratie && navigator.serviceWorker.controller) toonBalk(registratie);
      } catch { /* Dan blijft de weg hieronder. */ }
    }, na);
    if (keren >= 3) navigator.serviceWorker.controller?.postMessage({ type: 'wis' });
  } catch { /* Zonder opslag blijft enkel de gewone weg. */ }
}
