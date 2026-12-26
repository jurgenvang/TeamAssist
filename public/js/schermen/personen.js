// Personen zoeken.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { toonPersoon } from './persoon.js';

export async function zoekPersonen() {
  const term = el('zoekterm').value.trim();
  const uitkomst = await api(`/api/admin/personen?zoek=${encodeURIComponent(term)}`);

  if (uitkomst.status !== 200) {
    el('zoeklijf').innerHTML = '';
    el('zoekmelding').textContent = uitkomst.body?.fout ?? `Fout ${uitkomst.status}`;
    return;
  }

  const b = uitkomst.body;
  el('zoeklijf').innerHTML = b.personen
    .map(
      (p) => `<tr>
        <td><button type="button" class="alslink" data-persoon="${veilig(p.id)}">${veilig(p.voornaam)} ${veilig(p.achternaam)}</button>${p.actief ? '' : ' (inactief)'}</td>
        <td>${veilig(p.geboortedatum ?? '')}</td>
        <td>${veilig(p.lid_nr ?? '')}</td>
        <td class="ploegen">${veilig(p.ploegen.join(', '))}</td>
      </tr>`
    )
    .join('');

  for (const knop of el('zoeklijf').querySelectorAll('button[data-persoon]')) {
    knop.addEventListener('click', () => toonPersoon(knop.dataset.persoon));
  }

  el('zoekmelding').textContent = b.meer
    ? `Meer dan ${b.aantal} treffers — verfijn de zoekterm.`
    : `${b.aantal} gevonden.`;
}

// --- Wie hoort nergens meer bij? (0.63.0) ------------------------------------

export function zonderPloegHtml({ wacht, personen, meer }) {
  if (wacht) return '<p class="klein">Er zijn nog geen spelers opgehaald voor dit seizoen. Doe dat eerst bij Ploegen.</p>';
  if (!personen.length) return '<p class="klein">Iedereen hoort ergens bij.</p>';
  const rijen = personen.map((p) => {
    const uitleg = [p.vorig_seizoen ? `laatst in een ploeg in ${p.vorig_seizoen}` : 'nooit in een ploeg', p.laatst ? `laatst aangemeld op ${p.laatst}` : 'nooit aangemeld'];
    return `<li><label class="vinkje"><input type="checkbox" value="${veilig(p.id)}"> ${veilig(p.voornaam)} ${veilig(p.achternaam)}</label>` +
      `<span class="klein">${veilig(uitleg.join(', '))}</span></li>`;
  }).join('');
  return `<ul class="lijst-rijen">${rijen}</ul>${meer ? '<p class="klein">Er zijn er nog meer. Werk eerst deze lijst af.</p>' : ''}`;
}

async function laadZonderPloeg() {
  if (!el('zonderploeg').open) return;
  const uit = await api('/api/admin/personen/zonder-ploeg');
  if (uit.status !== 200) return toon('zonderploegmelding', `Laden lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  el('zonderploeglijst').innerHTML = zonderPloegHtml(uit.body);
  el('zonderploegweg').hidden = !uit.body.personen.length;
}

async function zetWeg() {
  const gekozen = [...el('zonderploeglijst').querySelectorAll('input:checked')].map((x) => x.value);
  if (!gekozen.length) return toon('zonderploegmelding', 'Vink eerst iemand aan.', true);
  const wie = gekozen.length === 1 ? 'Deze persoon' : `Deze ${gekozen.length} personen`;
  if (!confirm(`${wie} op te verwijderen zetten? Aanmelden kan dan niet meer.`)) return;
  el('zonderploegweg').disabled = true;
  let gelukt = 0;
  const fouten = new Set();
  for (const id of gekozen) {
    const uit = await api('/api/admin/persoon/actief', 'POST', { id, actief: false });
    if (uit.status === 200) gelukt += 1;
    else fouten.add(uit.body?.fout ?? `fout ${uit.status}`);
  }
  el('zonderploegweg').disabled = false;
  await laadZonderPloeg();
  toon('zonderploegmelding', `${gelukt} op te verwijderen gezet.${fouten.size ? ` ${gekozen.length - gelukt} niet: ${[...fouten].join('; ')}.` : ''}`, fouten.size > 0);
}

export function koppelZonderPloeg() {
  el('zonderploeg').addEventListener('toggle', laadZonderPloeg);
  el('zonderploegweg').addEventListener('click', zetWeg);
}
