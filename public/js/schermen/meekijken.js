// De platformbeheerder laten meekijken (0.86.0), bij Configuratie.
//
// Enkel als er een platform is. Hoe lang het mag, kiest de backend; de knoppen volgen.

import { api } from '../api.js';
import { el, toon } from '../hulp.js';
import { bevestig } from '../vraag.js';

/** '2026-12-29 10:00:00' (UTC, zoals SQLite) → 'dinsdag 29 december 11:00' */
export const dagTijd = (t) =>
  new Date(`${t.replace(' ', 'T')}Z`).toLocaleString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' });

const dagen = (n) => `${n} dag${n === 1 ? '' : 'en'}`;

export function meekijkHtml(s) {
  if (s.tot) return { stand: `Mag meekijken tot ${dagTijd(s.tot)}, toegestaan door ${s.door}.`, knoppen: '<button type="button" data-dagen="0">Nu stoppen</button>' };
  return { stand: 'Nu kijkt niemand mee.', knoppen: s.termijnen.map((n) => `<button type="button" class="stil" data-dagen="${n}">${dagen(n)} toelaten</button>`).join(' ') };
}

function teken(s) {
  el('meekijkblok').hidden = !s.platform;
  if (!s.platform) return;
  const { stand, knoppen } = meekijkHtml(s);
  el('meekijkstand').textContent = stand;
  el('meekijkform').innerHTML = knoppen;
}

export async function laadMeekijken() {
  el('meekijkblok').hidden = true;
  const uit = await api('/api/admin/meekijken').catch(() => ({ status: 0 }));
  if (uit.status === 200) teken(uit.body);
}

export function koppelMeekijken() {
  el('meekijkform').addEventListener('submit', (e) => e.preventDefault());
  el('meekijkform').addEventListener('click', async (e) => {
    const knop = e.target.closest('[data-dagen]');
    if (!knop) return;
    const n = Number(knop.dataset.dagen);
    if (n && !(await bevestig(`De platformbeheerder ${dagen(n)} laten meekijken? Diegene ziet dan wat jij ziet, ook gegevens van leden.`, { ja: 'Toelaten' }))) return;
    knop.disabled = true;
    const uit = await api('/api/admin/meekijken', 'POST', { dagen: n }).catch(() => ({ status: 0 }));
    knop.disabled = false;
    if (uit.status !== 200) return toon('meekijkmelding', `Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}`, true);
    teken(uit.body);
    toon('meekijkmelding', n ? 'Toegelaten.' : 'Gestopt.');
  });
}
