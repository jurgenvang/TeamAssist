// Cijfers voor het bestuur (C31, 0.88.0): enkel aantallen. Balken in één kleur, met het
// getal er altijd naast.

import { api } from '../api.js';
import { drukAf } from '../afdruk.js';
import { el, veilig } from '../hulp.js';
import { maandLabel } from '../officials-hulp.js';

let laatst = null;

const tegel = (n, tekst) => `<div class="tegel"><b>${n}</b><span>${tekst}</span></div>`;
const balk = (n, max) => `<progress class="cijferbalk" max="${Math.max(max, 1)}" value="${n ?? 0}" aria-hidden="true"></progress>`;

const DIPLOMA = { trainer_a: 'Trainer A', trainer_b: 'Trainer B', instructeur_b: 'Instructeur B', initiator: 'Initiator', geen: 'Geen diploma', onbekend: 'Niet ingevuld' };

/** Wat de bond elk jaar vraagt voor Give & Go (C57, 0.98.0). */
export function giveEnGoHtml(g) {
  const rij = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const week = (n) => (n === null ? 'nog geen trainingen' : `${String(n).replace('.', ',')}${n < 2 ? ' (minder dan 2)' : ''}`);
  return `<h3>Voor Give &amp; Go</h3>
    <p class="klein">Dit vraagt de bond elk jaar aan de clubs.</p>
    <table class="cijfertabel"><thead><tr><th>Ploeg</th><th>Trainingen per week</th></tr></thead><tbody>${g.ploegen.map((p) => rij(veilig(p.ploeg), week(p.perWeek))).join('') || rij('Nog geen ploegen.', '')}</tbody></table>
    <p class="klein">Gemiddeld over het hele seizoen. Weken zonder training, zoals in een vakantie, tellen niet mee.</p>
    <table class="cijfertabel"><thead><tr><th>Meisjes en dames</th><th>Ploegen</th></tr></thead><tbody>${g.meisjes.map((m) => rij(veilig(m.categorie), m.ploegen)).join('') || rij('Geen aparte ploegen', 0)}</tbody></table>
    <table class="cijfertabel"><thead><tr><th>Diploma</th><th>Coaches</th></tr></thead><tbody>${Object.entries(DIPLOMA).filter(([k]) => g.diplomas[k]).map(([k, naam]) => rij(naam, g.diplomas[k])).join('') || rij('Nog geen coaches.', '')}</tbody></table>
    <p>${g.nieuwVanaf14 === null ? 'Hoeveel nieuwe spelers er vanaf U14 bijkwamen, weet de app pas als er twee seizoenen in staan.' : `Nieuwe spelers vanaf U14: <strong>${g.nieuwVanaf14}</strong>.`}</p>`;
}

export function cijfersHtml(c) {
  const v = c.vergelijk;
  const meeste = Math.max(0, ...c.categorieen.map((x) => x.spelers));
  return `<div class="tegels">${tegel(c.spelers, 'spelers')}${tegel(c.ploegen, 'ploegen')}${tegel(c.coaches, 'coaches')}${tegel(c.officials, 'youth officials')}${tegel(c.wedstrijden.gespeeld, 'wedstrijden gespeeld')}${
    tegel(c.gebruikers, 'gebruikten de app deze maand')}</div>
    ${v ? `<p>Vorig seizoen waren er <strong>${v.vorig}</strong> spelers. Daarvan ${v.bleven === 1 ? 'bleef er' : 'bleven er'} <strong>${v.bleven}</strong>, en er ${v.nieuw === 1 ? 'kwam' : 'kwamen'} er <strong>${v.nieuw}</strong> bij.</p>`
      : '<p class="klein">Van vorig seizoen staan er nog geen ploegen in de app, dus vergelijken kan nog niet.</p>'}
    <h3>Spelers per categorie</h3>
    <table class="cijfertabel"><thead><tr><th>Categorie</th><th>Ploegen</th><th>Spelers</th><th aria-hidden="true"></th></tr></thead><tbody>${
      c.categorieen.map((x) => `<tr><td>${veilig(x.categorie)}</td><td>${x.ploegen}</td><td>${x.spelers}</td><td>${balk(x.spelers, meeste)}</td></tr>`).join('') || '<tr><td colspan="4">Nog geen spelers.</td></tr>'}</tbody></table>
    <h3>Trainingen per maand</h3>
    <table class="cijfertabel"><thead><tr><th>Maand</th><th>Trainingen</th><th>Opkomst</th><th aria-hidden="true"></th></tr></thead><tbody>${
      c.maanden.map((m) => `<tr><td>${veilig(maandLabel(m.maand))}</td><td>${m.trainingen}</td><td>${m.opkomst === null ? 'niet bijgehouden' : `${m.opkomst}%`}</td><td>${m.opkomst === null ? '' : balk(m.opkomst, 100)}</td></tr>`).join('') || '<tr><td colspan="4">Nog geen trainingen.</td></tr>'}</tbody></table>
    <p class="klein">De opkomst telt enkel wat de coach aanduidde.</p>
    ${giveEnGoHtml(c.giveengo)}`;
}

export async function laadCijfers() {
  const uit = await api('/api/admin/cijfers');
  laatst = uit.status === 200 ? uit.body : null;
  el('cijferslijf').innerHTML = laatst ? cijfersHtml(laatst) : `<p class="melding fout">${veilig(uit.body?.fout)}</p>`;
  el('cijfersdruk').hidden = !laatst;
}

export function koppelCijfers() {
  el('cijfersdruk').addEventListener('click', () => {
    if (laatst) drukAf(`<h1>Cijfers ${veilig(laatst.seizoen)}</h1><p>Stand van ${new Date().toLocaleDateString('nl-BE')}</p>${cijfersHtml(laatst)}`);
  });
}
