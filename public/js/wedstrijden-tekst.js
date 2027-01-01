// Hoe de kalender op de clubwebsite eruitziet (C17, 0.88.0). Apart, zodat het te testen is.

import { veilig } from './hulp.js';

const dagTekst = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

const rij = (w) => {
  const [a, b] = w.thuis ? [w.ploeg, w.tegenstander] : [w.tegenstander, w.ploeg];
  const stand = w.status === 'afgelast' ? 'uitgesteld' : w.uitslag ? w.uitslag.replace(/\s/g, '').replace('-', ' - ') : '';
  return `<li><span class="website-uur">${veilig(w.begin)}</span><span><strong>${veilig(a ?? '')} - ${veilig(b ?? '')}</strong>${stand ? ` <span class="website-uitslag">${veilig(stand)}</span>` : ''}${w.plaats ? `<br><span class="klein">${veilig(w.plaats)}</span>` : ''}</span></li>`;
};

function lijst(titel, wedstrijden) {
  if (!wedstrijden.length) return '';
  const dagen = new Map();
  for (const w of wedstrijden) dagen.set(w.datum, [...(dagen.get(w.datum) ?? []), w]);
  return `<h2>${titel}</h2>${[...dagen].map(([dag, lijst]) => `<h3>${dagTekst(dag)}</h3><ul class="website-lijst">${lijst.map(rij).join('')}</ul>`).join('')}`;
}

export function kalenderHtml({ vandaag, wedstrijden }) {
  const straks = wedstrijden.filter((w) => w.datum >= vandaag);
  const voorbij = wedstrijden.filter((w) => w.datum < vandaag).reverse();
  return `${lijst('Komende wedstrijden', straks) || '<p>De komende weken zijn er geen wedstrijden.</p>'}${lijst('Vorige week', voorbij)}`;
}

/** Het stukje code voor de website. */
export const websiteCode = (oorsprong, ploeg = '') =>
  `<iframe src="${oorsprong}/wedstrijden.html${ploeg ? `?ploeg=${encodeURIComponent(ploeg)}` : ''}" title="Wedstrijden" width="100%" height="600" loading="lazy" frameborder="0"></iframe>`;
