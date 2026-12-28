// Ouders om goed te keuren (C29, 0.88.0), bij Personen. Staat er niets, dan staat het er niet.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

export const vraagHtml = (v) => `<li data-vraag="${Number(v.id)}"><strong>${veilig(v.voornaam)} ${veilig(v.achternaam)}</strong> als ouder van <strong>${veilig(v.kind)}</strong>
  <br><span class="klein">gevraagd door ${veilig(v.aanvrager)} · ${veilig(v.email)}${v.gsm ? ` · ${veilig(v.gsm)}` : ''}</span>
  ${v.bestaat ? `<p class="klein">Dit adres staat al bij ${veilig(v.bestaat)}. Die persoon wordt gekoppeld.</p>` : ''}
  <div class="knoppenrij"><button type="button" data-goed="1">Goedkeuren</button><button type="button" class="stil" data-goed="0">Weigeren</button></div></li>`;

export async function laadOudervragen() {
  const uit = await api('/api/admin/oudervragen');
  const vragen = uit.body?.vragen ?? [];
  el('oudervragen').hidden = !vragen.length;
  el('oudervragenlijst').innerHTML = vragen.map(vraagHtml).join('');
}

export function koppelOudervragen() {
  el('oudervragenlijst').addEventListener('click', async (e) => {
    const knop = e.target.closest('[data-goed]');
    if (!knop) return;
    const rij = knop.closest('[data-vraag]');
    const goed = knop.dataset.goed === '1';
    if (!goed && !(await bevestig('Deze vraag weigeren? Wie het vroeg, krijgt daar bericht van.', { ja: 'Weigeren', gevaar: true }))) return;
    for (const k of rij.querySelectorAll('button')) k.disabled = true;
    const uit = await api('/api/admin/oudervragen', 'POST', { id: Number(rij.dataset.vraag), goed }).catch(() => ({ status: 0 }));
    await laadOudervragen();
    toon('oudervragenmelding', uit.status !== 200 ? `Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}`
      : goed ? 'Gekoppeld. Beide ouders krijgen bericht.' : 'Geweigerd. Wie het vroeg, krijgt bericht.', uit.status !== 200);
  });
}
