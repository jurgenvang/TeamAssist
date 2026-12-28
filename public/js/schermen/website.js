// Het stukje code voor de website van de club (C17, 0.88.0), bij Configuratie.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { websiteCode } from '../wedstrijden-tekst.js';

function teken() {
  const ploeg = el('websiteploeg').value;
  el('websitecode').value = websiteCode(location.origin, ploeg);
  el('websitevoorbeeld').href = `/wedstrijden.html${ploeg ? `?ploeg=${encodeURIComponent(ploeg)}` : ''}`;
}

export function koppelWebsite() {
  el('website').addEventListener('toggle', async () => {
    if (!el('website').open || el('websiteploeg').options.length) return;
    const uit = await api('/api/admin/teams');
    const ploegen = uit.status === 200 ? uit.body.teams.filter((t) => t.gevolgd) : [];
    el('websiteploeg').innerHTML = `<option value="">Alle ploegen</option>${ploegen.map((t) => `<option value="${veilig(t.guid)}">${veilig(t.naam_kort || t.naam)}</option>`).join('')}`;
    teken();
  });
  el('websiteploeg').addEventListener('change', teken);
  el('websitekopie').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(el('websitecode').value);
      toon('websitemelding', 'Gekopieerd.');
    } catch {
      el('websitecode').select();
      toon('websitemelding', 'Kopiëren lukte niet. De code is geselecteerd: kopieer ze zelf.', true);
    }
  });
}
