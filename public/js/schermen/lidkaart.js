// De digitale lidkaart (C32, 0.88.0): van jezelf en van je kinderen. Werkt ook zonder internet.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { openPaneel } from '../paneel.js';

export function kaartenHtml({ club, seizoen, kaarten }, logo = null) {
  if (!kaarten.length) return '<p>Er is geen lidkaart: dit seizoen speel je bij geen ploeg.</p>';
  return kaarten.map((k) => `<article class="lidkaart">
      <header>${logo ? `<img src="${veilig(logo)}" alt="">` : ''}<span>${veilig(club)}</span></header>
      <h3>${veilig(k.naam)}</h3>
      <dl><div><dt>Lidnummer</dt><dd>${k.lid_nr ? veilig(k.lid_nr) : 'nog niet gekend'}</dd></div>
      <div><dt>${k.ploegen.length === 1 ? 'Ploeg' : 'Ploegen'}</dt><dd>${k.ploegen.map(veilig).join(', ')}</dd></div>
      <div><dt>Seizoen</dt><dd>${veilig(seizoen)}</dd></div></dl>
    </article>`).join('');
}

export async function toonLidkaart() {
  openPaneel('lidkaartscherm');
  el('lidkaarten').innerHTML = '<p class="klein">Ophalen…</p>';
  const uit = await api('/api/mij/lidkaart');
  const logo = el('clublogo').hidden ? null : el('clublogo').src;
  el('lidkaarten').innerHTML = uit.status === 200 ? kaartenHtml(uit.body, logo) : `<p class="melding fout">Dat lukte niet: ${veilig(String(uit.body?.fout ?? uit.status))}</p>`;
}
