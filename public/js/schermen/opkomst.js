// De opkomst: per maand voor één ploeg (C4), en van al je ploegen samen (C26, 0.88.0).

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';

const maandNaam = (m, vorm) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('nl-BE', { month: vorm });
const dag = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' });
export const procent = (aanwezig, gekend) => (gekend ? Math.round((100 * aanwezig) / gekend) : null);

/** Vijf tinten van één kleur: hoe voller, hoe vaker iemand er was. Het getal staat er altijd bij. */
export const tint = (p) => (p === null ? '' : Math.min(4, Math.floor(p / 20)));

/**
 * Een raster: een rij per speler, een kolom per maand. Geen lijnen: met vijftien
 * spelers door elkaar lees je daar niemand meer in terug.
 */
export function maandHtml(spelers) {
  const maanden = [...new Set(spelers.flatMap((s) => Object.keys(s.maanden ?? {})))].sort();
  const iets = spelers.some((s) => Object.values(s.maanden ?? {}).some(([, gekend]) => gekend));
  if (!iets) return '<p class="klein">Nog geen aanwezigheden op training dit seizoen.</p>';
  const vak = (naam, m, [aanwezig, gekend] = [0, 0]) => {
    const p = procent(aanwezig, gekend);
    const uitleg = `${naam}, ${maandNaam(m, 'long')}: ${p === null ? 'niets ingevuld' : `${aanwezig} van ${gekend} trainingen`}`;
    return `<td data-tint="${tint(p)}" title="${veilig(uitleg)}">${p === null ? '<span aria-hidden="true">·</span>' : p}</td>`;
  };
  const som = (m) => spelers.reduce(([a, g], s) => [a + (s.maanden[m]?.[0] ?? 0), g + (s.maanden[m]?.[1] ?? 0)], [0, 0]);
  return `<p class="klein">Hoeveel op de honderd trainingen iemand kwam. Hoe voller de kleur, hoe vaker. Een punt: niets ingevuld.</p>
    <div class="breed"><table class="maandraster"><thead><tr><th scope="col">Naam</th>${maanden.map((m) => `<th scope="col"><abbr title="${maandNaam(m, 'long')}">${maandNaam(m, 'short').replace('.', '')}</abbr></th>`).join('')}</tr></thead>
    <tbody>${spelers.map((s) => `<tr><th scope="row">${veilig(s.naam)}</th>${maanden.map((m) => vak(s.naam, m, s.maanden[m])).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">Ploeg</th>${maanden.map((m) => vak('De ploeg', m, som(m))).join('')}</tr></tfoot></table></div>`;
}

export function ploegenHtml({ weken, ploegen, weg }) {
  if (!ploegen.length) return `<p class="klein">Geen trainingen in de laatste ${weken} weken.</p>`;
  const rij = (p) => {
    const deel = procent(p.aanwezig, p.gekend);
    return `<li><span class="opkomstnaam">${veilig(p.naam)}</span><progress max="100" value="${deel ?? 0}" aria-hidden="true"></progress>
      <span class="opkomstgetal">${deel === null ? '<span class="klein">niets ingevuld</span>' : `<b>${deel}%</b>`}<span class="klein"> ${p.trainingen === 1 ? '1 training' : `${p.trainingen} trainingen`}</span></span></li>`;
  };
  const weggebleven = weg.map((w) => `<li>${veilig(w.naam)} <span class="klein">${veilig(w.ploeg)} · ${w.gemist} keer niet${w.verwittigd ? `, waarvan ${w.verwittigd} verwittigd` : ''} · ${w.laatst ? `laatst op ${dag(w.laatst)}` : 'dit seizoen nog niet'}</span></li>`);
  return `<p class="klein">Trainingen van de laatste ${weken} weken. Wie niets invulde, telt niet mee.</p><ul class="opkomstlijst">${ploegen.map(rij).join('')}</ul>
    <h3>Al een tijd niet gezien</h3>${weg.length ? `<ul class="lijst-rijen">${weggebleven.join('')}</ul>` : '<p class="klein">Niemand. Iedereen kwam de laatste weken minstens één keer.</p>'}`;
}

/** Enkel voor wie meer dan één ploeg volgt; pas opgehaald als het opengaat. */
export function toonOpkomst(meer) {
  el('opkomst').hidden = !meer;
  el('opkomst').open = false;
}

export function koppelOpkomst() {
  el('opkomst').addEventListener('toggle', async () => {
    if (!el('opkomst').open) return;
    el('opkomstlijst').innerHTML = '<p class="klein">Ophalen…</p>';
    const uit = await api('/api/admin/aanwezigheid/ploegen');
    el('opkomstlijst').innerHTML = uit.status === 200 ? ploegenHtml(uit.body) : `<p class="melding fout">Dat lukte niet: ${veilig(String(uit.body?.fout ?? uit.status))}</p>`;
  });
}
