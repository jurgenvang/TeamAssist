// Het deel Spelers van een ploeg (0.58.0): wie erin zit, hoe vaak ze dit seizoen
// kwamen (0.57.0), en wie ze begeleidt. Tot 0.58.0 waren dat twee lijsten met
// dezelfde namen, ver uit elkaar op dezelfde pagina.

import { api } from '../api.js';
import { belLink } from '../contact.js';
import { el, veilig } from '../hulp.js';
import { internationaal } from '../officials-hulp.js';
import { toonPersoon } from './persoon.js';

const ROLLEN = { COACH: 'coach', COORD: 'coördinator', PLOEGV: 'ploegverantwoordelijke' };

/** Eén telling als zin: '12 van 15', met eronder wat er bijzonder aan is. */
export function telling(t) {
  if (!t) return '';
  if (!t.gekend && !t.onbekend) return '<span class="klein">nog geen</span>';
  const extra = [
    t.te_laat ? `${t.te_laat} te laat` : '',
    t.verwittigd ? `${t.verwittigd} afwezig, verwittigd` : '',
    t.niet_verwittigd ? `${t.niet_verwittigd} afwezig zonder verwittigen` : '',
    t.uitgesloten ? `${t.uitgesloten} uitgesloten` : '',
    t.niet_geselecteerd ? `${t.niet_geselecteerd} niet geselecteerd` : '',
    t.onbekend ? `${t.onbekend} niets ingevuld` : '',
  ].filter(Boolean);
  return `<b>${t.gekend ? `${t.aanwezig} van ${t.gekend}` : '—'}</b>${extra.length ? `<span class="klein overzicht-extra">${extra.join(', ')}</span>` : ''}`;
}

const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();

/** Wie je kan bellen: de speler zelf, en bij een minderjarige zijn ouders. */
export function belRegels(nummers) {
  if (!nummers) return ''; // geen recht, of een vorig seizoen
  if (!nummers.length) return '<span class="klein overzicht-extra">geen gsm-nummer</span>';
  return nummers
    .map((n) => `<span class="belrij">${n.ouder ? `<span>${veilig(n.ouder)} (ouder)</span>` : ''}<span class="nummer">${veilig(n.gsm)}</span>
      <a href="${veilig(belLink(n.gsm))}">bellen</a><a href="https://wa.me/${internationaal(n.gsm)}" target="_blank" rel="noopener noreferrer">WhatsApp</a></span>`)
    .join('');
}

/**
 * Eén lid. Het persoonsscherm vraagt personen.beheren: voor een coach is de naam
 * gewone tekst, geen knop die een 403 geeft. De naam van de bond staat er enkel
 * bij als ze verschilt, zodat een foute splitsing opvalt.
 */
function wie(r, magPersonen, extra = '') {
  const n = naam(r);
  const klein = [
    extra,
    r.geboortedatum ? r.geboortedatum.split('-').reverse().map(Number).join('/') : '',
    magPersonen && r.naam_vbl && r.naam_vbl.toLowerCase() !== n.toLowerCase() ? `bij de bond: ${r.naam_vbl}` : '',
    // Wie de club zelf toevoegde, stond er bij de bond nooit bij (0.77.1).
    r.bij_bond !== 0 ? '' : r.bron === 'club' ? 'zelf toegevoegd' : 'niet meer bij de bond',
  ].filter(Boolean).join(' · ');
  return `${magPersonen ? `<button type="button" class="alslink" data-persoon="${veilig(r.id)}">${veilig(n)}</button>` : veilig(n)}${klein ? `<span class="klein overzicht-extra">${veilig(klein)}</span>` : ''}${belRegels(r.nummers)}`;
}

/** @param {Array|null} tellingen  null: de club houdt geen aanwezigheden bij, dus enkel de namen */
export function spelersTabel(spelers, tellingen, magPersonen) {
  if (!spelers.length) return '<p class="melding">Deze ploeg heeft geen spelers.</p>';
  if (!tellingen) return `<ul class="lijst-rijen">${spelers.map((s) => `<li>${wie(s, magPersonen)}</li>`).join('')}</ul>`;
  const per = new Map(tellingen.map((t) => [t.id, t]));
  return `<table class="stapel"><thead><tr><th>Naam</th><th>Trainingen</th><th>Wedstrijden</th></tr></thead><tbody>${spelers
    .map((s) => `<tr><td>${wie(s, magPersonen)}</td><td data-kop="Trainingen">${telling(per.get(s.id)?.training)}</td><td data-kop="Wedstrijden">${telling(per.get(s.id)?.wedstrijd)}</td></tr>`)
    .join('')}</tbody></table>`;
}

let bezig = 0;

export async function laadSpelers(team, { tellen = true } = {}) {
  const beurt = (bezig += 1);
  const vraag = `team=${encodeURIComponent(team)}`;
  const [leden, overzicht] = await Promise.all([api(`/api/admin/team-leden?${vraag}`), tellen ? api(`/api/admin/aanwezigheid/overzicht?${vraag}`) : null]);
  if (beurt !== bezig) return; // intussen een andere ploeg gekozen
  if (leden.status !== 200) {
    el('spelerslijst').innerHTML = `<p class="melding fout">Dat lukte niet: ${veilig(String(leden.body?.fout ?? leden.status))}</p>`;
    el('begeleidinglijst').innerHTML = '';
    return;
  }
  const { spelers, staf } = leden.body;
  const magPersonen = el('tab-ploegen').dataset.personen === '1';
  el('spelersuitleg').hidden = !tellen;
  el('spelerskop').textContent = spelers.length === 1 ? '1 speler' : `${spelers.length} spelers`;
  el('spelerslijst').innerHTML = spelersTabel(spelers, tellen ? overzicht.body?.spelers ?? [] : null, magPersonen);
  el('begeleidinglijst').innerHTML = staf.length
    ? `<ul class="lijst-rijen">${staf.map((r) => `<li>${wie({ ...r, geboortedatum: null }, magPersonen, ROLLEN[r.rol] ?? r.rol.toLowerCase())}</li>`).join('')}</ul>`
    : '<p class="klein">Nog niemand.</p>';
}

export function koppelSpelers() {
  el('deel-spelers').addEventListener('click', (e) => {
    const knop = e.target.closest('button[data-persoon]');
    if (knop) toonPersoon(knop.dataset.persoon);
  });
}
