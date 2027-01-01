// Het deel Spelers van een ploeg (0.58.0): wie erin zit, hoe vaak ze dit seizoen
// kwamen (0.57.0), en wie ze begeleidt. Tot 0.58.0 waren dat twee lijsten met
// dezelfde namen, ver uit elkaar op dezelfde pagina.

import { api, apiRuw, foutUit } from '../api.js';
import { aanwezigheidAfdruk, drukAf, spelersAfdruk } from '../afdruk.js';
import { bewaarAlsBestand } from '../bestand.js';
import { belLink } from '../contact.js';
import { el, toon, veilig } from '../hulp.js';
import { internationaal } from '../officials-hulp.js';
import { maandHtml } from './opkomst.js';
import { toonPersoon } from './persoon.js';
import { koppelToewijzen, zetToewijsploeg } from './ledentoewijzen.js';
import { koppelVrijeSpelers, zetVrijeploeg } from './vrijespelers.js';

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
  return `${r.rugnummer ? `<span class="rugnummer"><span class="alleen-voorlezen">nummer </span>${veilig(r.rugnummer)}</span> ` : ''}${magPersonen ? `<button type="button" class="alslink" data-persoon="${veilig(r.id)}">${veilig(n)}</button>` : veilig(n)}${klein ? `<span class="klein overzicht-extra">${veilig(klein)}</span>` : ''}${belRegels(r.nummers)}`;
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

/** Van wie mag er geen foto? Dat moet de begeleiding weten voor ze er een neemt (C27, 0.88.0). */
export function fotoHtml(spelers) {
  const namen = (welke) => spelers.filter(welke).map((s) => veilig(naam(s))).join(', ');
  const nee = namen((s) => s.foto === 0);
  const open = spelers.filter((s) => s.foto === null || s.foto === undefined);
  if (!spelers.length) return '';
  return `<h3>Foto's</h3>${nee ? `<p><b>Geen foto's van:</b> ${nee}.</p>` : ''}${
    open.length === spelers.length ? '<p class="klein">Nog niemand koos of foto\'s mogen. Dat kan bij Mijn gegevens.</p>'
      : open.length ? `<p class="klein">Nog niets gekozen: ${open.map((s) => veilig(naam(s))).join(', ')}. Vraag het eerst.</p>`
        : nee ? '' : '<p class="klein">Iedereen zegt ja.</p>'}`;
}

export const rugnummersHtml = (spelers) => `<p class="klein">Een nummer is 0, 00 of 1 tot 99. Laat leeg wie er geen heeft.</p>
  <div class="rugnummers">${spelers.map((s) => `<label><span>${veilig(naam(s))}</span><input inputmode="numeric" maxlength="2" autocomplete="off" data-speler="${veilig(s.id)}" value="${veilig(s.rugnummer ?? '')}"></label>`).join('')}</div>
  <div class="knoppen"><button type="submit">Bewaren</button><button type="button" class="stil" data-dicht>Annuleren</button></div>`;

let bezig = 0;
// Wat er op het scherm staat: voor het afdrukken en de rugnummers.
let nu = null;

/** @param {() => string[]} dagen  de datums van de komende trainingen, voor de aanwezigheidslijst */
export async function laadSpelers(team, { tellen = true, ploeg = '', dagen = () => nu?.dagen() ?? [] } = {}) {
  const beurt = (bezig += 1);
  const vraag = `team=${encodeURIComponent(team)}`;
  const [leden, overzicht] = await Promise.all([api(`/api/admin/team-leden?${vraag}`), tellen ? api(`/api/admin/aanwezigheid/overzicht?${vraag}`) : null]);
  if (beurt !== bezig) return; // intussen een andere ploeg gekozen
  if (leden.status !== 200) {
    el('spelerslijst').innerHTML = `<p class="melding fout">Dat lukte niet: ${veilig(leden.body?.fout)}</p>`;
    el('begeleidinglijst').innerHTML = '';
    return;
  }
  const { spelers, staf } = leden.body;
  nu = { team, spelers, staf, tellen, dagen, ploeg: ploeg || leden.body.ploeg.naam };
  zetToewijsploeg(team, () => laadSpelers(nu.team, nu));
  zetVrijeploeg(team, leden.body.mag_toevoegen, () => laadSpelers(nu.team, nu));
  el('fotostand').innerHTML = fotoHtml(spelers);
  el('rugnummersform').hidden = true;
  el('spelersmelding').hidden = true;
  for (const id of ['drukaanwezig', 'aanwezigbestand', 'maandopkomst', 'rugnummersknop']) el(id).hidden = !tellen;
  el('maandopkomstlijst').innerHTML = tellen ? maandHtml(overzicht.body?.spelers ?? []) : '';
  const magPersonen = el('tab-ploegen').dataset.personen === '1';
  el('spelersuitleg').hidden = !tellen;
  el('spelerskop').textContent = spelers.length === 1 ? '1 speler' : `${spelers.length} spelers`;
  el('spelerslijst').innerHTML = spelersTabel(spelers, tellen ? overzicht.body?.spelers ?? [] : null, magPersonen);
  el('begeleidinglijst').innerHTML = staf.length
    ? `<ul class="lijst-rijen">${staf.map((r) => `<li>${wie({ ...r, geboortedatum: null }, magPersonen, ROLLEN[r.rol] ?? r.rol.toLowerCase())}</li>`).join('')}</ul>`
    : '<p class="klein">Nog niemand.</p>';
}

async function bewaarRugnummers(e) {
  e.preventDefault();
  const nummers = Object.fromEntries([...el('rugnummersform').querySelectorAll('[data-speler]')].map((v) => [v.dataset.speler, v.value.trim()]));
  const uit = await api('/api/admin/ploeg/rugnummers', 'POST', { team: nu.team, nummers });
  if (uit.status !== 200) return toon('spelersmelding', `Niet bewaard: ${uit.body?.fout}`, true);
  await laadSpelers(nu.team, nu);
  toon('spelersmelding', 'Rugnummers bewaard.');
}

async function neemBestand() {
  const uit = await apiRuw(`/api/admin/aanwezigheid/bestand?team=${encodeURIComponent(nu.team)}`, 'GET');
  if (uit.status !== 200) return toon('spelersmelding', `Dat lukte niet: ${foutUit(uit.tekst)}.`, true);
  bewaarAlsBestand(uit.tekst.startsWith('\uFEFF') ? uit.tekst : `\uFEFF${uit.tekst}`, `aanwezigheden ${nu.ploeg}.csv`);
}

export function koppelSpelers() {
  koppelToewijzen();
  koppelVrijeSpelers();
  const vandaag = () => new Date().toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' });
  el('drukspelers').addEventListener('click', () => drukAf(spelersAfdruk({ ...nu, vandaag: vandaag() })));
  el('drukaanwezig').addEventListener('click', () => drukAf(aanwezigheidAfdruk({ ...nu, dagen: nu.dagen(), vandaag: vandaag() })));
  el('aanwezigbestand').addEventListener('click', neemBestand);
  el('rugnummersknop').addEventListener('click', () => {
    el('rugnummersform').innerHTML = rugnummersHtml(nu.spelers);
    el('rugnummersform').hidden = false;
    el('spelersmelding').hidden = true;
    el('rugnummersform').querySelector('input')?.focus();
  });
  el('rugnummersform').addEventListener('submit', bewaarRugnummers);
  el('rugnummersform').addEventListener('click', (e) => { if (e.target.closest('[data-dicht]')) el('rugnummersform').hidden = true; });
  el('deel-spelers').addEventListener('click', (e) => {
    const knop = e.target.closest('button[data-persoon]');
    if (knop) toonPersoon(knop.dataset.persoon);
  });
}
