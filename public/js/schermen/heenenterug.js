// Hoe gaat elk kind naar de training, en hoe komt het terug? (S119, 0.106.0) Bij Mijn voorkeuren.
//
// Dit is de standaard: ze geldt bij elke training, tot het gezin er bij één training iets anders
// kiest. Zonder kind of ouder in de app valt er niets te kiezen, en dan staat dit er niet.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bijSluitenVan } from '../paneel.js';
import { keuzesHtml } from './vervoer.js';

/** Zuiver, zodat het zonder browser te testen is. Met meer dan één kind staat de naam erboven. */
export const standaardHtml = (gezin) =>
  gezin.map((p) => `<div class="gezinslid">${gezin.length > 1 ? `<p><b translate="no">${veilig(p.naam)}</b></p>` : ''}${keuzesHtml(p)}</div>`).join('');

function zet(gezin) {
  el('heenterugdeel').hidden = !gezin.length;
  el('heenterug').innerHTML = standaardHtml(gezin);
}

export async function toonHeenEnTerug() {
  el('heenterugmelding').hidden = true;
  const uit = await api('/api/vervoer/standaard').catch(() => ({ status: 0 }));
  zet(uit.status === 200 ? uit.body.gezin : []);
}

/** `ververs` haalt de agenda opnieuw op: de trainingen daar volgen wat hier gekozen is. Eén keer, bij het sluiten. */
export function koppelHeenEnTerug(ververs) {
  let gewijzigd = false;
  bijSluitenVan('voorkeuren', () => {
    if (gewijzigd) ververs?.();
    gewijzigd = false;
  });
  el('heenterug').addEventListener('click', async (e) => {
    const knop = e.target.closest('[data-rit]');
    if (!knop) return;
    const { kind, rit, hoe, ouder } = knop.dataset;
    for (const k of el('heenterug').querySelectorAll('button')) k.disabled = true;
    const uit = await api('/api/vervoer/standaard', 'POST', { kind_id: kind, richting: rit, hoe: hoe || null, ouder_id: ouder || null }).catch(() => ({ status: 0 }));
    for (const k of el('heenterug').querySelectorAll('button')) k.disabled = false;
    if (uit.status !== 200) return toon('heenterugmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
    gewijzigd = true;
    zet(uit.body.gezin);
    toon('heenterugmelding', 'Bewaard.');
    // Dezelfde knop, opnieuw getekend: wie met het toetsenbord werkt, is zijn plaats niet kwijt.
    [...el('heenterug').querySelectorAll(`[data-rit="${rit}"]`)].find((k) => k.dataset.kind === kind && k.getAttribute('aria-pressed') === String(Boolean(hoe)))?.focus({ preventScroll: true });
  });
}
