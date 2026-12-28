// Meldingen over de app (S37, 0.89.0), bij Dagelijks beheer: status, prioriteit en
// een antwoord. Van wie een melding komt, staat er bewust niet bij.

import { api } from '../api.js';
import { el, rolNaam, toon, veilig } from '../hulp.js';
import { momentTekst } from '../kaart.js';
import { STATUS } from './melden.js';

const PRIORITEIT = { '': 'nog niet beslist', must: 'must', should: 'should', could: 'could', wont: 'won’t' };
const BELANG = { probleem: ['', 'klein', 'lastig', 'kan niet verder'], idee: ['', 'af en toe handig', 'vaak nuttig', 'heel nuttig'] };
const opties = (lijst, gekozen) => Object.entries(lijst).map(([c, n]) => `<option value="${c}"${c === gekozen ? ' selected' : ''}>${n}</option>`).join('');

export function meldingHtml(m) {
  const rollen = (m.rol ?? '').split(', ').filter(Boolean).map(rolNaam).join(', ');
  return `<li><details><summary><span class="chip">${m.soort}</span> ${veilig(m.titel)} <span class="klein">${BELANG[m.soort][m.belang]} · ${STATUS[m.status]}${m.prioriteit ? ` · ${PRIORITEIT[m.prioriteit]}` : ''}</span></summary>
    <p class="meldtekst">${veilig(m.uitleg)}</p>${m.gebeurd ? `<p class="meldtekst"><strong>${m.soort === 'idee' ? 'Hoe het nu gaat' : 'Wat er gebeurde'}</strong><br>${veilig(m.gebeurd)}</p>` : ''}
    <p class="klein">${[momentTekst(m.aangemaakt), m.scherm, m.toestel, rollen, m.versie ? `versie ${m.versie}` : null].filter(Boolean).map(veilig).join(' · ')}</p>
    <form class="gegevensform" data-melding="${m.id}">
      <label class="veld"><span>Status</span><select data-veld="status">${opties(STATUS, m.status)}</select></label>
      <label class="veld"><span>Prioriteit</span><select data-veld="prioriteit">${opties(PRIORITEIT, m.prioriteit ?? '')}</select></label>
      <label class="veld"><span>Antwoord aan de melder</span><textarea data-veld="antwoord" rows="2" maxlength="1000">${veilig(m.antwoord ?? '')}</textarea></label>
      <button type="submit">Bewaren</button></form></details></li>`;
}

export async function laadAppMeldingen() {
  const alles = el('appmeldingenfilter').value === 'alles';
  const uit = await api(`/api/admin/meldingen${alles ? '?alles=1' : ''}`).catch(() => ({ status: 0 }));
  if (uit.status !== 200) {
    el('appmeldingenlijf').innerHTML = '<p class="klein">Laden lukte niet.</p>';
    return;
  }
  const { meldingen } = uit.body;
  el('appmeldingenlijf').innerHTML = meldingen.length ? `<ul class="lijst-rijen">${meldingen.map(meldingHtml).join('')}</ul>` : `<p class="klein">${alles ? 'Nog geen meldingen.' : 'Er staat niets open.'}</p>`;
}

export function koppelAppMeldingen() {
  el('appmeldingenfilter').addEventListener('change', laadAppMeldingen);
  el('appmeldingenlijf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const waarde = (veld) => form.querySelector(`[data-veld="${veld}"]`).value;
    const uit = await api('/api/admin/meldingen', 'POST', { id: Number(form.dataset.melding), status: waarde('status'), prioriteit: waarde('prioriteit'), antwoord: waarde('antwoord') }).catch(() => ({ status: 0 }));
    if (uit.status !== 200) return toon('appmeldingenmelding', `Niet bewaard: ${uit.body?.fout ?? 'geen verbinding'}`, true);
    toon('appmeldingenmelding', uit.body.verwittigd ? 'Bewaard. De melder kreeg bericht.' : 'Bewaard.');
    return laadAppMeldingen();
  });
}
