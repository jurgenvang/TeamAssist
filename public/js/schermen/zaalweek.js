// Het weekoverzicht van alle zalen naast elkaar (S9, 0.88.0): trainingen,
// thuiswedstrijden en wat er nog vrij is. Op een telefoon schuif je opzij; de dag
// blijft staan.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';

let week = null;

const SOORT = { training: 'training', wedstrijd: 'wedstrijd', vrij: 'vrij' };

const itemHtml = (i) => `<li data-soort="${i.soort}"${i.botst ? ' class="botst"' : ''}><span class="uur">${i.begin}–${i.einde}</span> ${
  i.soort === 'vrij' ? (i.vrij === i.terreinen && i.terreinen ? `${i.terreinen} terreinen vrij` : i.terreinen ? `nog ${i.vrij} van ${i.terreinen} vrij` : 'vrij') : veilig(i.wie)}${i.soort === 'wedstrijd' ? ` <span class="klein">${SOORT.wedstrijd}</span>` : ''}${i.botst ? ' <strong>botst met een training</strong>' : ''}</li>`;

export function weekHtml({ zalen, dagen, elders }) {
  if (!zalen.length) return '<p class="klein">Nog geen zalen.</p>';
  const cel = (z) => `<td>${z.gesloten ? `<p class="gaat-niet-door">dicht: ${veilig(z.gesloten)}</p>` : ''}${z.items.length ? `<ul class="zaaldag">${z.items.map(itemHtml).join('')}</ul>` : z.gesloten ? '' : '<span class="klein">—</span>'}</td>`;
  return `<table class="zaalweek"><thead><tr><th scope="col">Dag</th>${zalen.map((z) => `<th scope="col">${veilig(z.naam)}</th>`).join('')}</tr></thead>
    <tbody>${dagen.map((d) => `<tr><th scope="row">${dagTitel(d.datum)}${d.feestdag ? `<br><span class="klein">${veilig(d.feestdag)}</span>` : ''}</th>${d.zalen.map(cel).join('')}</tr>`).join('')}</tbody></table>
    ${elders.length ? `<p class="klein">Thuiswedstrijden in een zaal die hier niet staat: ${elders.map((w) => `${dagTitel(w.datum)} ${w.begin}, ${veilig(w.wie)}${w.plaats ? ` (${veilig(w.plaats)})` : ''}`).join('; ')}.</p>` : ''}`;
}

export async function laadZaalweek(van = '') {
  const uit = await api(`/api/admin/zalen/week${van ? `?van=${van}` : ''}`).catch(() => ({ status: 0 }));
  if (uit.status !== 200) return toon('zaalweekmelding', `Het overzicht ophalen lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  week = uit.body;
  el('zaalweekmelding').hidden = true;
  el('zaalweektitel').textContent = `${dagTitel(week.van)} – ${dagTitel(week.tot)}`;
  el('zaalweeklijf').innerHTML = weekHtml(week);
}

const opgeschoven = (n) => new Date(Date.parse(`${week.van}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export function koppelZaalweek() {
  // Pas ophalen als iemand het opent.
  el('zaalweekdeel').addEventListener('toggle', () => { if (el('zaalweekdeel').open && !week) laadZaalweek(); });
  el('zaalweekvorige').addEventListener('click', () => week && laadZaalweek(opgeschoven(-7)));
  el('zaalweekvolgende').addEventListener('click', () => week && laadZaalweek(opgeschoven(7)));
  el('zaalweeknu').addEventListener('click', () => laadZaalweek());
}
