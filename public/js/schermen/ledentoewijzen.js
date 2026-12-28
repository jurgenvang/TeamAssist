// Leden van de bond in een ploeg zetten (S40, 0.90.0). Onder Ploegen > Spelers, enkel
// voor wie de leden beheert. Voor de U8, de U10 en elke ploeg zonder spelerslijst bij de bond.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;

let team = null;
let herlaad = () => {};
let gegevens = null; // de ledenlijst van deze ploeg
const gekozen = new Map(); // rel_guid → naam

const SOORT = { speler: 'Speler', lid: 'Lid', 'r-bab': 'R-BAB' };
const registratie = (r) => (r?.soort ? `${SOORT[r.soort]}${r.sinds ? ` sinds ${r.sinds.split('-').reverse().map(Number).join('/')}` : ''}` : '');
const alsWat = () => el('toewijsals').value;

const rij = (l, gekozen) => `<li><label class="vinkje"><input type="checkbox" value="${veilig(l.rel_guid)}"${l.al ? ' checked disabled' : !l.mag ? ' disabled' : gekozen.has(l.rel_guid) ? ' checked' : ''}>
  <span>${veilig(l.naam)}<span class="klein overzicht-extra">${veilig([l.jaar, l.categorie, registratie(l.registratie), l.ploegen.length ? `nu in ${l.ploegen.join(', ')}` : ''].filter(Boolean).join(' · '))}</span></span></label></li>`;

const zonderAccent = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const opLeeftijd = (a, b) => (a.leeftijd ?? 99) - (b.leeftijd ?? 99) || a.categorie.localeCompare(b.categorie);

/** De leeftijden om uit te kiezen, met hoeveel spelers er nog geen ploeg hebben. */
export function leeftijdenHtml({ ploeg, leden }) {
  const vrij = leden.filter((l) => l.mag && !l.al && !l.ploegen.length);
  const per = new Map();
  for (const l of [...vrij].sort(opLeeftijd)) per.set(l.categorie, (per.get(l.categorie) ?? 0) + 1);
  return `<option value="ploeg">Van deze ploeg: ${veilig(ploeg.categorie)} (${vrij.filter((l) => l.past).length})</option><option value="alle">Alle leeftijden (${vrij.length})</option>${
    [...per].map(([cat, n]) => `<option value="${veilig(cat)}">${veilig(cat)} (${n})</option>`).join('')}`;
}

/**
 * De keuzelijst. Zonder te typen: wie nog geen ploeg heeft, in de gekozen leeftijd (standaard die van de
 * ploeg). Wie typt, zoekt altijd in alle leeftijden: anders lijkt iemand die meespeelt met een oudere ploeg er niet te zijn.
 */
export function keuzelijstHtml({ als = 'SPELER', leden }, { zoek = '', leeftijd = 'ploeg', gekozen = new Set() } = {}) {
  const woorden = zonderAccent(zoek).split(/\s+/).filter(Boolean);
  const speler = als === 'SPELER';
  if (!speler && woorden.join('').length < 2) return '<p class="klein">Typ minstens twee letters van de naam.</p>';
  const inLeeftijd = (l) => leeftijd === 'alle' || (leeftijd === 'ploeg' ? l.past : l.categorie === leeftijd);
  const hier = leden.filter((l) => (woorden.length ? woorden.every((w) => zonderAccent(l.naam).includes(w)) : inLeeftijd(l)));
  const lijst = (l) => `<ul class="lijst-rijen toewijslijst">${l.map((x) => rij(x, gekozen)).join('')}</ul>`;
  const groep = (titel, l) => (l.length ? `<h4>${veilig(titel)} (${l.length})</h4>${lijst(l)}` : '');
  const dicht = (titel, l) => (l.length ? `<details${woorden.length ? ' open' : ''}><summary>${titel} (${l.length})</summary>${lijst(l)}</details>` : '');
  const kan = hier.filter((l) => l.mag && !l.al);
  const al = hier.filter((l) => l.al);
  let uit;
  if (!speler) uit = groep('Gevonden', kan) + dicht('Al ploegverantwoordelijke van deze ploeg', al);
  else {
    const vrij = kan.filter((l) => !l.ploegen.length);
    const perCat = new Map();
    for (const l of vrij.filter((x) => !inLeeftijd(x) || leeftijd === 'alle').sort(opLeeftijd)) perCat.set(l.categorie, [...(perCat.get(l.categorie) ?? []), l]);
    uit = (leeftijd === 'alle' ? '' : groep('Nog zonder ploeg', vrij.filter(inLeeftijd)))
      + [...perCat].map(([cat, l]) => groep(`${cat}, nog zonder ploeg`, l)).join('')
      + dicht('Al in een andere ploeg', kan.filter((l) => l.ploegen.length))
      + dicht('Al in deze ploeg', al)
      + (woorden.length ? dicht('Aangesloten als Lid: kan geen speler zijn', hier.filter((l) => !l.mag && !l.al)) : '');
  }
  return uit || `<p class="klein">${woorden.length ? `Niemand gevonden voor ${veilig(zoek.trim())} op de ledenlijst van de bond.` : 'Van deze leeftijd is er niemand zonder ploeg. Kies een andere leeftijd of typ een naam.'}</p>`;
}

/** Wie je al koos, ook als de lijst intussen iets anders toont. */
export function gekozenHtml(gekozen, ploeg) {
  const namen = [...gekozen].map(([guid, naam]) => `<button type="button" class="wie-knop" data-laat="${veilig(guid)}" aria-label="${veilig(naam)} niet toevoegen">${veilig(naam)} <span aria-hidden="true">×</span></button>`).join('');
  return `${ploeg.gevolgd ? '' : '<p class="melding fout">De app volgt deze ploeg niet. Vink ze eerst aan bij Ploegen.</p>'}
    ${gekozen.size ? `<div class="gekozen-namen">${namen}</div><div class="knoppenrij"><button type="button" data-doe="bekijk"${ploeg.gevolgd ? '' : ' disabled'}>Toevoegen (${gekozen.size})</button></div>` : ''}`;
}

export const zelfHtml = ({ als, zelf_toegevoegd: zelf }) => (als === 'SPELER' && zelf.length
  ? `<h4>Zelf toegevoegd aan deze ploeg</h4><ul class="lijst-rijen toewijslijst">${zelf.map((p) => `<li class="toewijsrij"><span>${veilig(p.naam)}</span><button type="button" class="stil" data-weg="${veilig(p.id)}" data-naam="${veilig(p.naam)}">Weghalen</button></li>`).join('')}</ul>` : '');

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

function tekenLijst() {
  if (gegevens) el('toewijslijst').innerHTML = keuzelijstHtml(gegevens, { zoek: el('toewijszoek').value, leeftijd: el('toewijsleeftijd').value || 'ploeg', gekozen });
}
function tekenKeuze() {
  el('toewijsplan').innerHTML = ''; // een voorstel voor een andere keuze klopt niet meer
  el('toewijskeuze').innerHTML = gegevens ? gekozenHtml(gekozen, gegevens.ploeg) : '';
}
function zetOpen(open) {
  if (open === !el('toewijslijst').hidden) return;
  if (open) tekenLijst();
  el('toewijslijst').hidden = !open;
  el('toewijsopen').setAttribute('aria-expanded', String(open));
}
function maakLeeg() {
  gegevens = null;
  gekozen.clear();
  zetOpen(false);
  el('toewijszoek').value = '';
  for (const id of ['toewijslijst', 'toewijskeuze', 'toewijsplan', 'toewijszelf', 'toewijsleeftijd']) el(id).innerHTML = '';
}

async function laad() {
  const voor = `${team}|${alsWat()}`;
  const leeftijd = el('toewijsleeftijd').value;
  maakLeeg();
  const speler = alsWat() === 'SPELER';
  el('toewijsleeftijdveld').hidden = !speler;
  el('toewijszoeknaam').textContent = speler ? 'Kies een speler' : 'Zoek de ploegverantwoordelijke';
  el('toewijslijst').innerHTML = el('toewijskeuze').innerHTML = '<p class="klein">De ledenlijst van de bond ophalen…</p>';
  const uit = await api(`/api/admin/leden/kandidaten?team=${encodeURIComponent(team)}&als=${alsWat()}`);
  if (voor !== `${team}|${alsWat()}`) return; // intussen iets anders gekozen
  if (uit.status !== 200) {
    maakLeeg();
    return meld(`Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  }
  gegevens = uit.body;
  el('toewijsleeftijd').innerHTML = leeftijdenHtml(gegevens);
  if ([...el('toewijsleeftijd').options].some((o) => o.value === leeftijd)) el('toewijsleeftijd').value = leeftijd;
  el('toewijszelf').innerHTML = zelfHtml(gegevens);
  tekenKeuze();
  tekenLijst();
}

async function wijsToe(uitvoeren) {
  const leden = [...gekozen.keys()];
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
  if (!(await bevestig(`${knop.dataset.naam} uit deze ploeg halen?\n\nDe persoon blijft in de app.`, { ja: 'Weghalen' }))) return;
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
  el('toewijsals').value = 'SPELER';
  maakLeeg();
  meld('');
}

function kies(guid, aan) {
  const lid = gegevens?.leden.find((l) => l.rel_guid === guid);
  if (aan && lid) gekozen.set(guid, lid.naam);
  else gekozen.delete(guid);
  meld('');
  tekenKeuze();
}

export function koppelToewijzen() {
  const vak = el('toewijsvak');
  const zoek = el('toewijszoek');
  vak.addEventListener('toggle', () => { if (vak.open && !gegevens) laad(); });
  el('toewijszoekform').addEventListener('submit', (e) => e.preventDefault());
  zoek.addEventListener('click', () => zetOpen(true));
  zoek.addEventListener('input', () => { zetOpen(true); tekenLijst(); });
  el('toewijskeuzelijst').addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el('toewijslijst').hidden) {
      e.preventDefault();
      e.stopPropagation(); // enkel de lijst dicht, niet het hele paneel
      zetOpen(false);
      zoek.focus();
    }
    if (e.target !== zoek) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      zetOpen(true);
      el('toewijslijst').querySelector('input:not(:disabled)')?.focus();
    }
    // Blijft er één naam over, dan is Enter genoeg.
    const over = e.key === 'Enter' && zoek.value.trim() ? [...el('toewijslijst').querySelectorAll('input:not(:disabled)')] : [];
    if (over.length === 1 && !over[0].checked) over[0].click();
  });
  document.addEventListener('click', (e) => { if (e.target.isConnected && !e.target.closest('#toewijskeuzelijst')) zetOpen(false); });
  vak.addEventListener('change', (e) => {
    if (e.target === el('toewijsals')) { meld(''); return laad(); }
    if (e.target === el('toewijsleeftijd')) { zoek.value = ''; tekenLijst(); return zetOpen(true); }
    if (e.target.type === 'checkbox') kies(e.target.value, e.target.checked);
  });
  vak.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop === el('toewijsopen')) return zetOpen(el('toewijslijst').hidden);
    if (knop.dataset.weg) return haalWeg(knop);
    if (knop.dataset.laat) { kies(knop.dataset.laat, false); tekenLijst(); return (el('toewijskeuze').querySelector('button') ?? zoek).focus(); }
    const doe = knop.dataset.doe;
    if (doe === 'bekijk') wijsToe(false);
    if (doe === 'uitvoeren') wijsToe(true);
    if (doe === 'terug') el('toewijsplan').innerHTML = '';
  });
}
