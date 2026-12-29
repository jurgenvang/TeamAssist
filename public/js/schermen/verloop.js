// Het verloop van een gespeelde wedstrijd, onder de kaart zelf (T25, 0.94.0): de score per
// periode, wie scoorde, en de fouten.
//
// Komt van Basketbal Vlaanderen: bij de jeugd met het eigen account van wie kijkt, bij de
// senioren zonder (0.95.0). Van de tegenstander
// geeft de server enkel rugnummers. Pas opgehaald als iemand erop tikt.

import { api } from '../api.js';
import { veilig } from '../hulp.js';
import { netteUitslag } from '../kaart.js';

/** De knop op een kaart. Leeg als er niets te tonen is, of als er een account nodig is dat deze gebruiker niet heeft. */
export const verloopKnop = (w, team, stand) => (w.verloop === 'open' || (w.verloop === 'account' && stand === 'klaar')
  ? `<div class="vast"><span class="vast-knoppen"><button type="button" data-verloop="${Number(w.id)}" data-team="${veilig(team)}" aria-expanded="false">Verloop</button></span></div><div class="verloop" hidden></div>`
  : '');

/** Waarom de knop er niet staat, als daar zelf iets aan te doen is. */
export function verloopUitleg(wedstrijden, stand) {
  if (!wedstrijden.some((w) => w.verloop === 'account')) return '';
  if (stand === 'geen_account') return '<p class="klein">Het verloop van een gespeelde wedstrijd zien? Vul bij Mijn gegevens je account van Basketbal Vlaanderen in. Het is niet verplicht.</p>';
  if (stand === 'geweigerd') return '<p class="klein">Basketbal Vlaanderen aanvaardde je account niet meer, dus het wedstrijdverloop is er even niet. Zet het recht bij Mijn gegevens.</p>';
  return '';
}

const PERIODEN = 4;
const periodeNaam = (nr) => (nr > PERIODEN ? `Verlenging ${nr - PERIODEN}` : `Periode ${nr}`);
const FOUTEN = { P: 'persoonlijke fout', T: 'technische fout', U: 'onsportieve fout', C: 'technische fout', B: 'technische fout' };

/** 'P2' → 'persoonlijke fout' en '2 vrije worpen'. Wat we niet zeker kennen, staat er zoals de bond het schrijft. */
function foutTekst(code) {
  const m = /^([PTUCB])(\d?)$/.exec(code);
  if (!m) return code ? `<span>fout</span> <span translate="no">${veilig(code)}</span>` : '<span>fout</span>';
  const worpen = Number(m[2] || 0);
  return `<span>${FOUTEN[m[1]]}</span>${worpen ? ` <span class="klein">${worpen === 1 ? '1 vrije worp' : `${worpen} vrije worpen`}</span>` : ''}`;
}

const nummer = (nr) => (nr && nr !== 'coach' ? `<span class="rugnummer"><span class="alleen-voorlezen">nummer </span>${veilig(nr)}</span>` : '');
function wie(s) {
  if (s.naam) return `${nummer(s.nr)} <span translate="no">${veilig(s.naam)}</span>`;
  if (s.nr === 'coach') return '<span>coach</span>';
  return s.nr ? nummer(s.nr) : '<span>onbekend</span>';
}

const spelersTabel = (naam, spelers) => `<table class="verlooptabel"><thead><tr><th translate="no">${veilig(naam)}</th><th>Punten</th><th>Fouten</th></tr></thead>
  <tbody>${spelers.map((s) => `<tr><td>${wie(s)}</td><td>${Number(s.punten)}</td><td>${Number(s.fouten)}</td></tr>`).join('')}</tbody></table>`;

const lijn = (l) => `<li data-kant="${l.kant === 'eigen' ? 'eigen' : 'tegen'}"><span class="minuut">${l.minuut ? `${Number(l.minuut)}'` : ''}</span>
  <span class="wat">${wie(l)} ${l.punten === undefined ? foutTekst(l.fout) : `<b>${l.punten > 0 ? '+' : ''}${Number(l.punten)}</b>`}</span>
  <span class="tussenstand">${l.stand ? `${Number(l.stand[0])}-${Number(l.stand[1])}` : ''}</span></li>`;

/** Zuiver, dus te testen zonder browser. */
export function verloopHtml({ ploeg, tegenstander, thuis, uitslag, verloop }) {
  if (!verloop) return '<p class="klein">Van deze wedstrijd heeft Basketbal Vlaanderen geen verloop.</p>';
  const { perioden, eigen, tegen, lijnen } = verloop;
  const tot = (kant) => perioden.reduce((n, p) => n + p[kant], 0);
  const ander = tegenstander || 'Tegenstander';
  const rij = (naam, kant) => `<tr><th scope="row" translate="no">${veilig(naam)}</th>${perioden.map((p) => `<td>${Number(p[kant])}</td>`).join('')}<td><b>${tot(kant)}</b></td></tr>`;
  const stand = `${tot('thuis')}-${tot('uit')}`;
  const officieel = netteUitslag(uitslag);
  const fouten = (p) => (thuis ? [p.fouten_eigen, p.fouten_tegen] : [p.fouten_tegen, p.fouten_eigen]).map(Number).join('-');
  return `<div class="breedvak"><table class="verlooptabel periodes"><thead><tr><th><span class="alleen-lezer">Ploeg</span></th>${perioden.map((p) => `<th title="${periodeNaam(p.nr)}">${p.nr > PERIODEN ? `V${p.nr - PERIODEN}` : p.nr}</th>`).join('')}<th>Totaal</th></tr></thead>
      <tbody>${rij(thuis ? ploeg : ander, 'thuis')}${rij(thuis ? ander : ploeg, 'uit')}</tbody></table></div>
    ${officieel && officieel !== stand ? `<p class="klein">Dit verloop komt uit op ${stand}. De officiële uitslag is ${veilig(officieel)}.</p>` : ''}
    <div class="verloopploegen">${spelersTabel(ploeg, eigen)}${spelersTabel(ander, tegen)}</div>
    <p class="klein">Wie niet scoorde en geen fout maakte, staat er niet bij. Van de tegenstander tonen we enkel rugnummers. Een groene streep is iets van de eigen ploeg.</p>
    ${perioden.map((p) => `<details class="verloopperiode"><summary><span>${periodeNaam(p.nr)}</span> <span class="klein"><span>Score ${Number(p.thuis)}-${Number(p.uit)}</span> · <span>Fouten ${fouten(p)}</span></span></summary>
      <ol class="verlooplijst">${lijnen.filter((l) => l.periode === p.nr).map(lijn).join('')}</ol></details>`).join('')}`;
}

async function open(knop) {
  const vak = knop.closest('.vast').nextElementSibling;
  const dicht = !vak.hidden;
  vak.hidden = dicht;
  knop.setAttribute('aria-expanded', String(!dicht));
  if (dicht || vak.dataset.geladen || vak.dataset.bezig) return;
  vak.dataset.bezig = '1';
  vak.innerHTML = '<p class="klein" role="status">Ophalen bij Basketbal Vlaanderen. Dat kan enkele seconden duren.</p>';
  const uit = await api(`/api/ploeg/verloop?team=${encodeURIComponent(knop.dataset.team)}&wedstrijd=${Number(knop.dataset.verloop)}`).catch(() => ({ status: 0 }));
  delete vak.dataset.bezig;
  // Mislukt: niet als geladen merken, dan probeert opnieuw openen het nog eens.
  if (uit.status === 200) vak.dataset.geladen = '1';
  vak.innerHTML = uit.status === 200 ? verloopHtml(uit.body) : `<p class="melding fout">Dat lukte niet: ${veilig(uit.body?.fout ?? 'geen verbinding')}.</p>`;
}

export function koppelVerloop() {
  document.addEventListener('click', (e) => {
    const knop = e.target.closest?.('[data-verloop]');
    if (knop) open(knop);
  });
}
