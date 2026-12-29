// Het weekoverzicht van alle zalen naast elkaar (S9, 0.88.0): trainingen,
// thuiswedstrijden en wat er nog vrij is. Op een telefoon schuif je opzij; de dag
// blijft staan.

import { api, apiRuw } from '../api.js';
import { bewaarAlsBestand } from '../bestand.js';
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

// --- een maand, om de factuur na te kijken (C59, 0.98.0) ---

const uren = (n) => String(n).replace('.', ',');

export function maandHtml({ zalen }) {
  if (!zalen.length) return '<p class="klein">In die maand staan er geen zaaluren in de app.</p>';
  const buiten = zalen.some((z) => z.buiten);
  const open = zalen.some((z) => z.zaaluren !== z.gehuurd);
  return `<table class="cijfertabel"><thead><tr><th scope="col">Zaal</th><th scope="col">Gehuurd</th><th scope="col">Gebruikt</th><th scope="col">Leeg</th>${buiten ? '<th scope="col">Erbuiten</th>' : ''}</tr></thead><tbody>${
    zalen.map((z) => `<tr><th scope="row">${veilig(z.naam)}${z.zaaluren !== z.gehuurd ? `<br><span class="klein">${uren(z.zaaluren)} uur open</span>` : ''}</th><td>${uren(z.gehuurd)}</td><td>${uren(z.gebruikt)}</td><td>${uren(z.leeg)}</td>${buiten ? `<td>${uren(z.buiten)}</td>` : ''}</tr>`).join('')}</tbody></table>
    <p class="klein">In uren${open ? ' per terrein: twee ploegen samen een uur, dat is twee uur' : ''}. Gehuurd is wat je bij de zaal invulde, zonder de dagen dat ze dicht is.${buiten ? ' Erbuiten is wat er buiten die uren stond.' : ''} Een wedstrijd telt voor twee uur en neemt de hele zaal in.</p>`;
}

async function laadMaand() {
  const maand = el('zaalmaandkeuze').value;
  if (!maand) return;
  const uit = await api(`/api/admin/zalen/maand?maand=${maand}`).catch(() => ({ status: 0 }));
  if (el('zaalmaandkeuze').value !== maand) return;
  el('zaalmaandmelding').hidden = true;
  el('zaalmaandbestand').hidden = uit.status !== 200 || !uit.body.zalen.length;
  if (uit.status !== 200) return toon('zaalmaandmelding', `Ophalen lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  el('zaalmaandlijf').innerHTML = maandHtml(uit.body);
}

async function maandBestand() {
  const maand = el('zaalmaandkeuze').value;
  const uit = await apiRuw(`/api/admin/zalen/maand?maand=${maand}&bestand=1`, 'GET');
  if (uit.status !== 200) return toon('zaalmaandmelding', 'Het bestand maken lukte niet.', true);
  bewaarAlsBestand(uit.tekst.startsWith('\uFEFF') ? uit.tekst : `\uFEFF${uit.tekst}`, `zaaluren-${maand}.csv`);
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
  el('zaalmaanddeel').addEventListener('toggle', () => {
    if (!el('zaalmaanddeel').open || el('zaalmaandkeuze').value) return;
    // De vorige maand: daar komt nu de factuur van.
    const nu = new Date();
    el('zaalmaandkeuze').value = new Date(Date.UTC(nu.getFullYear(), nu.getMonth() - 1, 1)).toISOString().slice(0, 7);
    laadMaand();
  });
  el('zaalmaandkeuze').addEventListener('change', laadMaand);
  el('zaalmaandbestand').addEventListener('click', maandBestand);
  // Pas ophalen als iemand het opent.
  el('zaalweekdeel').addEventListener('toggle', () => { if (el('zaalweekdeel').open && !week) laadZaalweek(); });
  el('zaalweekvorige').addEventListener('click', () => week && laadZaalweek(opgeschoven(-7)));
  el('zaalweekvolgende').addEventListener('click', () => week && laadZaalweek(opgeschoven(7)));
  el('zaalweeknu').addEventListener('click', () => laadZaalweek());
}
