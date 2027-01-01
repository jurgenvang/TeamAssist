// Een coach vult zelf zijn ploeg aan (S115, 0.105.0). Onder Ploegen > Spelers. Een beheerder heeft
// daar de volledige lijst (ledentoewijzen.js) en ziet dit deel niet. Wat er mag, beslist de server.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

let team = null;
let herlaad = () => {};

/** Zuiver, zodat het zonder browser te testen is. */
export function vrijHtml({ spelers, moeilijk, zelf_toegevoegd: zelf }) {
  const rij = (s) => `<li><label class="vinkje"><input type="checkbox" value="${veilig(s.rel_guid)}"> <span><span translate="no">${veilig(s.naam)}</span>${s.jaar ? `<span class="klein overzicht-extra">${veilig(s.jaar)}</span>` : ''}</span></label></li>`;
  return (spelers.length
    ? `<form data-vrijform><ul class="lijst-rijen toewijslijst">${spelers.map(rij).join('')}</ul><div class="knoppenrij"><button type="submit">Toevoegen aan mijn ploeg</button></div></form>`
    : '<p>Er is niemand van deze leeftijd zonder ploeg.</p>')
    + (moeilijk ? `<p class="klein">${moeilijk === 1 ? 'Nog 1 speler kan enkel een beheerder toevoegen.' : `Nog ${moeilijk} spelers kan enkel een beheerder toevoegen.`}</p>` : '')
    + (zelf.length ? `<h4>Met de hand toegevoegd</h4><ul class="lijst-rijen toewijslijst">${zelf.map((p) => `<li class="toewijsrij"><span translate="no">${veilig(p.naam)}</span><button type="button" class="stil" data-vrijweg="${veilig(p.id)}" data-naam="${veilig(p.naam)}">Weghalen</button></li>`).join('')}</ul>` : '');
}

async function laad() {
  const voor = team;
  el('vrijlijst').innerHTML = '<p class="klein">Even laden…</p>';
  const { status, body } = await api(`/api/admin/leden/vrij?team=${encodeURIComponent(team)}`);
  if (voor !== team) return;
  if (status !== 200) {
    el('vrijlijst').innerHTML = '';
    return toon('vrijmelding', `Dat lukte niet: ${body?.fout}`, true);
  }
  el('vrijlijst').innerHTML = vrijHtml(body);
}

async function voegToe() {
  const leden = [...el('vrijlijst').querySelectorAll('[data-vrijform] input:checked')].map((v) => v.value);
  if (!leden.length) return toon('vrijmelding', 'Vink eerst minstens één speler aan.', true);
  const stuur = (uitvoeren) => api('/api/admin/leden/vrij', 'POST', { team_guid: team, leden, uitvoeren });
  const niet = (n) => (!n ? '' : n === 1 ? '1 speler heeft intussen een ploeg.' : `${n} spelers hebben intussen een ploeg.`);
  const samen = (...zinnen) => zinnen.filter(Boolean).join(' ');
  const plan = await stuur(false);
  if (plan.status !== 200) return toon('vrijmelding', `Dat lukte niet: ${plan.body?.fout}`, true);
  if (!plan.body.erbij.length) { await laad(); return toon('vrijmelding', samen('Niemand toegevoegd.', niet(plan.body.niet)), true); }
  if (!(await bevestig([`${plan.body.erbij.join(', ')} toevoegen aan ${plan.body.ploeg}?`, niet(plan.body.niet), 'De coördinator of een beheerder krijgt bericht.'].filter(Boolean).join('\n\n'), { ja: 'Toevoegen' }))) return;
  const uit = await stuur(true);
  if (uit.status !== 200) return toon('vrijmelding', `Dat lukte niet: ${uit.body?.fout}`, true);
  await Promise.all([laad(), herlaad()]);
  toon('vrijmelding', samen(uit.body.erbij.length === 1 ? '1 speler toegevoegd.' : `${uit.body.erbij.length} spelers toegevoegd.`, niet(uit.body.niet)), !uit.body.erbij.length);
}

async function haalWeg({ vrijweg, naam }) {
  if (!(await bevestig(`${naam} uit deze ploeg halen?`, { ja: 'Weghalen' }))) return;
  const uit = await api('/api/admin/leden/vrij/weg', 'POST', { team_guid: team, persoon_id: vrijweg });
  if (uit.status !== 200) return toon('vrijmelding', `Dat lukte niet: ${uit.body?.fout}`, true);
  await Promise.all([laad(), herlaad()]);
  toon('vrijmelding', `${naam} is uit de ploeg gehaald.`);
}

/** Een andere ploeg: dicht en leeg. De lijst ophalen kost een vraag aan de bond, dus pas bij het openen. */
export function zetVrijeploeg(guid, mag, opnieuw) {
  herlaad = opnieuw;
  el('vrijvak').hidden = !mag;
  if (guid === team) return;
  team = guid;
  el('vrijvak').open = false;
  el('vrijlijst').innerHTML = '';
  el('vrijmelding').hidden = true;
}

export function koppelVrijeSpelers() {
  el('vrijvak').addEventListener('toggle', () => { if (el('vrijvak').open && !el('vrijlijst').innerHTML) laad(); });
  el('vrijlijst').addEventListener('submit', (e) => { e.preventDefault(); voegToe(); });
  el('vrijlijst').addEventListener('click', (e) => {
    const knop = e.target.closest('[data-vrijweg]');
    if (knop) haalWeg(knop.dataset);
  });
}
