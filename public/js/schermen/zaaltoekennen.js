// Een ploeg op een zaalblok zetten, verplaatsen of weghalen (S38, 0.89.0).
//
// Hoort bij Zaalbeheer: zaalbeheer.js tekent de zaal, dit het paneel van één blok.
// Enkel voor wie de trainingen plant; een zaalbeheerder ziet het niet.

import { veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';

const DAGNAMEN = ['', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const uren = (x) => `${x.begin}-${x.einde}`;

/** Wat er vrij is, in woorden: niets, 'vrij' of 'nog 1 van 2 vrij'. */
export function vrijTekst(b) {
  const s = b.stand;
  if (!s || s.terreinen < 2) return b.bezet ? '' : 'vrij';
  if (!s.vrij) return 'volzet';
  return s.vrij === s.terreinen ? `${s.terreinen} terreinen vrij` : `nog ${s.vrij} van ${s.terreinen} vrij`;
}

const later = (a, b) => (a > b ? a : b);

/** De velden: uren en van wanneer tot wanneer. */
const tijdvelden = (begin, einde, van, tot, t) => `
  <label class="veld">Van <input type="time" data-veld="begin" value="${veilig(begin)}" required></label>
  <label class="veld">Tot <input type="time" data-veld="einde" value="${veilig(einde)}" required></label>
  <label class="veld">Eerste dag <input type="date" data-veld="van" value="${veilig(van)}" min="${t.vandaag}" max="${t.grenzen.tot}" required></label>
  <label class="veld">Laatste dag <input type="date" data-veld="tot" value="${veilig(tot)}" min="${t.vandaag}" max="${t.grenzen.tot}" required></label>`;

function nieuwHtml(blok, t) {
  return `<form class="blokformulier" data-toekennen="${blok.id}">
    <label class="veld">Ploeg <select data-veld="ploeg" required><option value="">Kies een ploeg</option>${t.ploegen.map((p) => `<option value="${veilig(p.guid)}">${veilig(p.naam)}</option>`).join('')}</select></label>
    ${tijdvelden(blok.begin, blok.einde, later(t.vandaag, t.grenzen.van), t.grenzen.tot, t)}
    <div class="blokknoppen"><button type="submit">Toekennen</button><button type="button" class="stil" data-reeksdicht>Annuleren</button></div>
  </form>`;
}

function reeksHtml(r, blok, zalen, t) {
  const naar = zalen.flatMap((z) => z.blokken.map((b) => {
    const vrij = vrijTekst(b);
    return `<option value="${b.id}"${b.id === blok.id ? ' selected' : ''}>${veilig(z.naam)}, ${DAGNAMEN[b.weekdag]} ${uren(b)}${vrij ? ` (${vrij})` : ''}</option>`;
  }));
  return `<form class="blokformulier" data-verplaatsen="${r.id}">
    <label class="veld">Blok <select data-veld="blok">${naar.join('')}</select></label>
    ${tijdvelden(r.begin, r.einde, later(t.vandaag, r.van), r.tot, t)}
    <div class="blokknoppen"><button type="submit">Wijzigen</button>
      <button type="button" class="stil" data-reeksweg="${r.id}">Weghalen</button>
      <button type="button" class="stil" data-reeksdicht>Annuleren</button></div>
  </form>`;
}

/** Wie er op een blok staat, met de knoppen. `open` is het nummer van een reeks, of 'nieuw'. */
export function ploegenHtml(blok, zalen, t, open = null) {
  if (!t) return '';
  const rijen = (blok.reeksen ?? []).map((r) => `<li><span><strong>${veilig(r.ploeg)}</strong> ${uren(r)}${r.van > t.vandaag ? ` <span class="klein">vanaf ${dagTitel(r.van)}</span>` : ''}${r.tot < t.grenzen.tot ? ` <span class="klein">tot en met ${dagTitel(r.tot)}</span>` : ''}</span>
      <button type="button" class="stil" data-reeks="${r.id}" aria-expanded="${open === r.id}" aria-label="${veilig(`${r.ploeg} verplaatsen of weghalen`)}">Wijzigen</button>${open === r.id ? reeksHtml(r, blok, zalen, t) : ''}</li>`);
  const s = blok.stand;
  return `<div class="blokploegen"><h4>Wie traint hier${s?.terreinen > 1 ? ` <span class="klein">${s.terreinen} terreinen, ${s.vrij ? `nog ${s.vrij} vrij` : 'volzet'}</span>` : ''}</h4>
    ${rijen.length ? `<ul class="blokreeksen">${rijen.join('')}</ul>` : '<p class="klein">Nog geen ploeg.</p>'}
    ${open === 'nieuw' ? nieuwHtml(blok, t) : '<button type="button" class="stil" data-reeks="nieuw">Ploeg toekennen</button>'}</div>`;
}

const aantal = (n) => `${n} ${n === 1 ? 'training' : 'trainingen'}`;

/** Wat er met de oude trainingen gebeurt. */
function oudTekst(w) {
  const delen = [];
  if (w.vervallen) delen.push(`${aantal(w.vervallen)} ${w.vervallen === 1 ? 'verdwijnt' : 'verdwijnen'}.`);
  if (w.afgelast) delen.push(`${aantal(w.afgelast)} ${w.afgelast === 1 ? 'wordt' : 'worden'} afgelast, want er antwoordde al iemand.`);
  if (w.behouden) delen.push(`${aantal(w.behouden)} ${w.behouden === 1 ? 'blijft' : 'blijven'} staan, want die werd${w.behouden === 1 ? '' : 'en'} met de hand gewijzigd.`);
  return delen.join('\n');
}

/** De droogloop van toekennen of verplaatsen, als gewone tekst. */
export function planTekst(p) {
  const delen = [`${p.ploeg}: elke ${DAGNAMEN[p.weekdag]} van ${p.begin} tot ${p.einde}, ${p.zaal}.\nVan ${dagTitel(p.van)} tot en met ${dagTitel(p.tot)}: ${aantal(p.trainingen)}${p.gesloten ? ` (${p.gesloten} keer is de zaal dicht)` : ''}.`];
  if (p.volzet) {
    delen.push(p.volzet.terreinen > 1
      ? `Let op: alle ${p.volzet.terreinen} terreinen zijn al bezet door ${p.volzet.ploegen.join(', ')}.`
      : `Let op: ${p.volzet.ploegen.join(', ')} ${p.volzet.ploegen.length === 1 ? 'traint' : 'trainen'} dan ook al in deze zaal.`);
  }
  if (p.was) delen.push([`Nu: ${p.was.tekst}. Dat stopt.`, oudTekst(p.was)].filter(Boolean).join('\n'));
  delen.push('Er vertrekt geen bericht. Verwittig de ploeg zelf als dat nodig is.');
  return delen.join('\n\n');
}

export function wegTekst(p) {
  return [`${p.ploeg} stopt op dit blok: ${p.was}, vanaf ${dagTitel(p.vanaf)}.`, oudTekst(p) || 'Er staan geen trainingen meer.', 'Er vertrekt geen bericht. Verwittig de ploeg zelf als dat nodig is.'].join('\n\n');
}
