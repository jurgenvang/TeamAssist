// Leden van de bond in een ploeg zetten (S40, 0.90.0). Onder Ploegen > Spelers, enkel
// voor wie de leden beheert. Voor de U8, de U10 en elke ploeg zonder spelerslijst bij de bond.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';

const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;

let team = null;
let herlaad = () => {};

const SOORT = { speler: 'Speler', lid: 'Lid', 'r-bab': 'R-BAB' };
const registratie = (r) => (r?.soort ? `${SOORT[r.soort]}${r.sinds ? ` sinds ${r.sinds.split('-').reverse().map(Number).join('/')}` : ''}` : '');
const alsWat = () => el('toewijsals').value;

const rij = (l) => `<li><label class="vinkje"><input type="checkbox" value="${veilig(l.rel_guid)}"${l.al ? ' checked disabled' : l.mag ? '' : ' disabled'}>
  <span>${veilig(l.naam)}<span class="klein overzicht-extra">${veilig([l.jaar, l.categorie, registratie(l.registratie), l.ploegen.length ? `nu in ${l.ploegen.join(', ')}` : ''].filter(Boolean).join(' · '))}</span></span></label></li>`;

/** De lijst: eerst wie nog nergens speelt, want die zoek je. */
export function kandidatenHtml({ als = 'SPELER', ploeg, leden, meer, zelf_toegevoegd: zelf }, zoek = '') {
  const speler = als === 'SPELER';
  const kan = leden.filter((l) => !l.al && l.mag);
  // Voor een ploegverantwoordelijke doet het er niet toe of hij zelf ergens speelt.
  const vrij = speler ? kan.filter((l) => !l.ploegen.length) : kan;
  const elders = speler ? kan.filter((l) => l.ploegen.length) : [];
  const nooit = leden.filter((l) => !l.al && !l.mag);
  const al = leden.filter((l) => l.al);
  const lijst = (l) => `<ul class="lijst-rijen toewijslijst">${l.map(rij).join('')}</ul>`;
  const groep = (titel, l, open) => (l.length ? `<details${open ? ' open' : ''}><summary>${titel} (${l.length})</summary>${lijst(l)}</details>` : '');
  const niets = !speler && !zoek ? 'Zoek de ploegverantwoordelijke op naam.' : zoek ? `Niemand gevonden voor ${veilig(zoek)} op de ledenlijst van de bond.` : 'De bond geeft voor deze leeftijd geen leden. Zoek op naam.';
  return `${ploeg.gevolgd ? '' : '<p class="melding fout">De app volgt deze ploeg niet. Vink ze eerst aan bij Ploegen.</p>'}
    ${leden.length ? '' : `<p class="melding">${niets}</p>`}
    ${groep(speler ? 'Nog zonder ploeg' : 'Gevonden', vrij, true)}${groep('Al in een andere ploeg', elders, Boolean(zoek))}${groep(speler ? 'Al in deze ploeg' : 'Al ploegverantwoordelijke van deze ploeg', al, false)}
    ${groep('Aangesloten als Lid: kan geen speler zijn', nooit, false)}
    ${meer ? `<p class="klein">En nog ${meer}. Typ meer letters.</p>` : ''}
    ${vrij.length || elders.length ? `<div class="knoppenrij"><button type="button" data-doe="bekijk"${ploeg.gevolgd ? '' : ' disabled'}>Toevoegen</button> <span class="klein" id="toewijsaantal" role="status"></span></div>` : ''}
    ${speler && zelf.length ? `<h4>Zelf toegevoegd aan deze ploeg</h4><ul class="lijst-rijen toewijslijst">${zelf.map((p) => `<li class="toewijsrij"><span>${veilig(p.naam)}</span><button type="button" class="stil" data-weg="${veilig(p.id)}" data-naam="${veilig(p.naam)}">Weghalen</button></li>`).join('')}</ul>` : ''}`;
}

/** Wat er zou gebeuren, of wat er gebeurde. */
export function voorstelHtml(p) {
  const zin = (namen, tekst) => (namen.length ? `<li><b>${tekst}</b>: ${namen.map(veilig).join(', ')}</li>` : '');
  const erbij = p.nieuw.length + p.gekend.length;
  return `<ul>${zin(p.nieuw, 'Nieuw in de app')}${zin(p.gekend, 'Al in de app')}${zin(p.al, p.als === 'PLOEGV' ? 'Was het al' : 'Zat al in deze ploeg')}
    ${zin(p.geen_speler, 'Aangesloten als Lid, kan geen speler zijn')}
    ${zin(p.inactief, 'Staat op te verwijderen; zet die persoon eerst terug bij Personen')}
    ${zin(p.twijfel.map((t) => `${t.naam} (${t.reden})`), 'Niet zeker wie dit is; kijk na bij Personen')}
    ${p.weg ? `<li>${aantal(p.weg, 'lid staat', 'leden staan')} niet meer op de lijst van de bond.</li>` : ''}</ul>
    ${p.droogloop ? `<div class="knoppenrij">${erbij ? `<button type="button" data-doe="uitvoeren">${p.als === 'PLOEGV' ? `Ploegverantwoordelijke van ${veilig(p.ploeg)} maken` : `${aantal(erbij, 'speler', 'spelers')} in ${veilig(p.ploeg)} zetten`}</button> ` : ''}<button type="button" class="stil" data-doe="terug">Annuleren</button></div>` : ''}`;
}

const meld = (tekst, fout = false) => {
  el('toewijsmelding').textContent = tekst;
  el('toewijsmelding').className = `melding${fout ? ' fout' : ''}`;
  el('toewijsmelding').hidden = !tekst;
};
const gekozen = () => [...el('toewijslijst').querySelectorAll('input:checked:not(:disabled)')].map((v) => v.value);

async function laad() {
  const voor = team;
  const zoek = el('toewijszoek').value.trim();
  el('toewijsplan').innerHTML = '';
  el('toewijslijst').innerHTML = '<p class="klein">De ledenlijst van de bond ophalen…</p>';
  const uit = await api(`/api/admin/leden/kandidaten?team=${encodeURIComponent(voor)}&als=${alsWat()}${zoek ? `&zoek=${encodeURIComponent(zoek)}` : ''}`);
  if (voor !== team) return; // intussen een andere ploeg gekozen
  if (uit.status !== 200) {
    el('toewijslijst').innerHTML = '';
    return meld(`Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  }
  el('toewijslijst').innerHTML = kandidatenHtml(uit.body, zoek);
}

async function wijsToe(uitvoeren) {
  const leden = gekozen();
  if (!leden.length) return meld('Vink eerst minstens één lid aan.', true);
  meld('');
  const uit = await api('/api/admin/leden/toewijzen', 'POST', { team_guid: team, leden, als: alsWat(), uitvoeren });
  if (uit.status !== 200) return meld(`Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  if (!uitvoeren) {
    el('toewijsplan').innerHTML = voorstelHtml(uit.body);
    el('toewijsplan').querySelector('button')?.focus();
    return;
  }
  const n = uit.body.nieuw.length + uit.body.gekend.length;
  await Promise.all([laad(), herlaad()]);
  if (uit.body.als === 'PLOEGV') return meld(`Bewaard voor ${uit.body.ploeg}. Aanmelden kan pas met een e-mailadres: vul dat in bij Personen.`);
  meld(`${aantal(n, 'speler', 'spelers')} toegevoegd aan ${uit.body.ploeg}. Vul nu hun e-mail en telefoon aan met het sjabloon hieronder, en koppel de ouders.`);
}

async function haalWeg(knop) {
  if (!confirm(`${knop.dataset.naam} uit deze ploeg halen?\n\nDe persoon blijft in de app.`)) return;
  const uit = await api('/api/admin/persoon/team-ontkoppelen', 'POST', { persoon_id: knop.dataset.weg, team_guid: team });
  if (uit.status !== 200) return meld(`Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  await Promise.all([laad(), herlaad()]);
  meld(`${knop.dataset.naam} is uit de ploeg gehaald.`);
}

/** Een andere ploeg: dicht en leeg, want de lijst ophalen kost een vraag aan de bond. */
export function zetToewijsploeg(guid, opnieuw) {
  herlaad = opnieuw;
  if (guid === team) return;
  team = guid;
  el('toewijsvak').open = false;
  el('toewijszoek').value = '';
  el('toewijsals').value = 'SPELER';
  el('toewijslijst').innerHTML = '';
  el('toewijsplan').innerHTML = '';
  meld('');
}

export function koppelToewijzen() {
  el('toewijsvak').addEventListener('toggle', () => { if (el('toewijsvak').open && !el('toewijslijst').innerHTML) laad(); });
  el('toewijszoekform').addEventListener('submit', (e) => { e.preventDefault(); meld(''); laad(); });
  el('toewijsvak').addEventListener('change', (e) => {
    if (e.target === el('toewijsals')) { meld(''); return laad(); }
    if (e.target.type !== 'checkbox') return;
    el('toewijsplan').innerHTML = '';
    const n = gekozen().length;
    if (document.getElementById('toewijsaantal')) el('toewijsaantal').textContent = n ? `${n} gekozen` : '';
  });
  el('toewijsvak').addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (knop?.dataset.weg) return haalWeg(knop);
    const doe = knop?.dataset.doe;
    if (doe === 'bekijk') wijsToe(false);
    if (doe === 'uitvoeren') wijsToe(true);
    if (doe === 'terug') el('toewijsplan').innerHTML = '';
  });
}
