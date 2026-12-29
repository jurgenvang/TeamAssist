// Het cijfer op het icoon van de app (C54, 0.97.0): hoeveel berichten je nog niet las.
//
// Een iPhone toont het vanaf iOS 16.4, als de app op het beginscherm staat en de
// meldingen aanstaan. Elders gebeurt er niets, of zorgt het toestel er zelf voor.
//
// De stand staat ook in een cache, want sw.js moet ze kennen: komt er een melding
// binnen terwijl de app dicht is, dan telt die er één bij. Opent iemand de app, dan
// klopt ze weer, ook als hij het bericht op een ander toestel las.

export const TELLER = 'teller';

export async function zetIcoon(n, { nav = navigator, opslag = globalThis.caches } = {}) {
  try {
    await (n > 0 ? nav.setAppBadge?.(n) : nav.clearAppBadge?.());
    await (await opslag?.open(TELLER))?.put('/teller', new Response(String(n)));
  } catch {
    // Zonder toestemming voor meldingen weigert een iPhone het: dan geen cijfer.
  }
}
