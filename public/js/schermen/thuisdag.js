// Blad voor een thuisdag (C43, 0.93.0): wat je ziet, is wat er uit de printer komt.

import { api } from '../api.js';
import { drukAf } from '../afdruk.js';
import { el, veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';

const TAAK = { klok: 'Tijdopnemer', '24seconden': '24 seconden', tablet: 'DWF/aantekenaar', ploegafgevaardigde: 'Ploegafgevaardigde' };
const LEEG = '..................';

/** Eén rij per wedstrijd. Wat nog niet ingevuld is, blijft een lijntje om met een pen in te vullen. */
export function thuisdagHtml({ wedstrijden, met_officials: officials, met_taken: taken }) {
  if (!wedstrijden.length) return '<p class="klein">Geen thuiswedstrijden op deze dag.</p>';
  const cel = (w) => [
    `<b>${veilig(w.begin)}</b>`,
    `${veilig(w.ploeg)} – ${veilig(w.tegenstander ?? '?')}${w.forfait ? ' (forfait)' : ''}`,
    veilig(w.zaal ?? ''),
    officials && [...w.officials.map(veilig), ...Array(w.officials_open).fill(LEEG), ...(w.mentor ? [`Mentor: ${veilig(w.mentor)}`] : [])].join('<br>'),
    taken && w.taken.map((t) => `${veilig(TAAK[t.taak] ?? t.taak)}: ${t.naam ? veilig(t.naam) : LEEG}`).join('<br>'),
  ].filter((x) => x !== false);
  const koppen = ['Uur', 'Wedstrijd', 'Zaal', officials && 'Officials', taken && 'Taken'].filter(Boolean);
  return `<table><thead><tr>${koppen.map((k) => `<th>${k}</th>`).join('')}</tr></thead><tbody>${
    wedstrijden.map((w) => `<tr>${cel(w).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

let blad = null;

async function toonDag() {
  const datum = el('thuisdagkeuze').value;
  blad = null;
  el('thuisdagafdrukken').hidden = true;
  if (!datum) return;
  const uit = await api(`/api/admin/wedstrijden/thuisdag?datum=${encodeURIComponent(datum)}`);
  if (datum !== el('thuisdagkeuze').value) return;
  if (uit.status !== 200) {
    el('thuisdagblad').innerHTML = `<p class="melding fout">Dat lukte niet: ${veilig(uit.body?.fout)}</p>`;
    return;
  }
  blad = uit.body;
  el('thuisdagblad').innerHTML = thuisdagHtml(blad);
  el('thuisdagafdrukken').hidden = !blad.wedstrijden.length;
}

export async function laadThuisdagen() {
  const uit = await api('/api/admin/wedstrijden/thuisdag');
  const dagen = uit.body?.dagen ?? [];
  el('thuisdagkeuze').innerHTML = dagen.length
    ? dagen.map((d) => `<option value="${veilig(d.datum)}">${veilig(dagTitel(d.datum))} (${Number(d.aantal)})</option>`).join('')
    : `<option value="">${uit.status === 200 ? 'Geen thuiswedstrijden in de komende weken' : 'Ophalen lukte niet'}</option>`;
  if (el('thuisdag').open) toonDag();
}

export function koppelThuisdag() {
  el('thuisdag').addEventListener('toggle', () => { if (el('thuisdag').open) toonDag(); });
  el('thuisdagkeuze').addEventListener('change', toonDag);
  el('thuisdagafdrukken').addEventListener('click', () => {
    if (blad) drukAf(`<h1>${veilig(el('clubnaam').textContent)}</h1><p>Thuiswedstrijden van ${veilig(dagTitel(blad.datum))}</p>${thuisdagHtml(blad)}`);
  });
}
