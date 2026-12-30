// Het Overzicht voor een gezin (0.59.0): wie van de lijst wil je zien, wat
// wacht er nog op een antwoord, en meerdere trainingen in één keer beantwoorden.
//
// Zuivere functies die HTML of een lijst teruggeven; de toestand en de tikken
// zitten in agenda.js.

import { veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';

export const REDENEN = { ziek: 'ziek', gekwetst: 'gekwetst', ander: 'andere reden' };

/** Hoeveel er in één keer mee kunnen; de route weigert meer. */
export const MAX_SAMEN = 200;

export const redenKeuzes = () => Object.entries(REDENEN).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');

/** Bij wie hoort dit, kort: 'jij' of de voornaam. */
export const wieTekst = (voor) => (voor.ik ? 'jij' : voor.kort ?? voor.naam);

/** Jezelf als je iets hebt staan, en altijd al je kinderen (0.76.2), op naam. */
export function personenIn(agenda, teBeantwoorden = [], kinderen = []) {
  const per = new Map();
  for (const v of [...agenda.map((it) => it.voor), ...teBeantwoorden, ...kinderen]) if (!per.has(v.id)) per.set(v.id, v);
  return [...per.values()].sort((a, b) => Number(b.ik) - Number(a.ik) || wieTekst(a).localeCompare(wieTekst(b)));
}

/**
 * Dezelfde training, wedstrijd of activiteit voor twee van het gezin is één kaart, met `leden`
 * (S70, 0.97.0). Fluiten en een taak zijn altijd van één persoon. De volgorde blijft.
 */
export function perActiviteit(items) {
  const per = new Map();
  for (const it of items) {
    const sleutel = ['training', 'wedstrijd', 'activiteit'].includes(it.soort) ? `${it.soort}-${it.id}` : it.sleutel;
    if (per.has(sleutel)) per.get(sleutel).push(it);
    else per.set(sleutel, [it]);
  }
  return [...per.values()].map((leden) => (leden.length > 1 ? { ...leden[0], leden } : leden[0]));
}

/**
 * Een taak bij een wedstrijd die er ook staat, hoort op die kaart: anders staat dezelfde
 * wedstrijd er twee keer (Jurgen, 0.98.6). Staat de wedstrijd er niet (een taak bij een andere
 * ploeg, of gefilterd op taken), dan blijft de taak een eigen kaart.
 */
export function metTaken(items, alles = items) {
  const er = new Set(items.filter((it) => it.soort === 'wedstrijd').map((it) => it.id));
  return items
    .filter((it) => it.soort !== 'taak' || !er.has(it.wedstrijd_id))
    .map((it) => (it.soort !== 'wedstrijd' ? it : { ...it, taken: alles.filter((t) => t.soort === 'taak' && t.wedstrijd_id === it.id) }));
}

/** De keuze bovenaan. Met één naam valt er niets te kiezen. */
export function kiezerHtml(personen, gekozen) {
  if (personen.length < 2) return '';
  const knop = (id, tekst) => `<button type="button" class="wie-knop" data-wie="${veilig(id)}" aria-pressed="${(gekozen ?? '') === id}">${veilig(tekst)}</button>`;
  return `<div class="wie-kiezer" role="group" aria-label="Van wie">${knop('', 'Iedereen')}${personen.map((p) => knop(p.id, p.ik ? 'Jij' : wieTekst(p))).join('')}</div>`;
}

// Waarop je de agenda filtert (0.91.0). Fluiten voor de club, voor de bond en een taak aan
// de tafel samen: wie ze zoekt, wil weten waar de club of de bond op hem rekent.
const SOORTGROEPEN = [['training', 'Trainingen'], ['wedstrijd', 'Wedstrijden'], ['activiteit', 'Activiteiten'], ['fluiten', 'Fluiten en taken']];

export const groepVan = (it) => (it.bond || it.soort === 'taak' ? 'fluiten' : it.soort);

/** Hoort dit item bij de gekozen soort? Zonder keuze alles. */
export const vanSoort = (soort) => (it) => !soort || groepVan(it) === soort;

/** Welke soorten er staan, in vaste volgorde. */
export function soortenIn(items) {
  const er = new Set(items.map(groepVan));
  return SOORTGROEPEN.map(([k]) => k).filter((k) => er.has(k));
}

/** De keuze van de soort. Met één soort valt er niets te kiezen. */
export function soortHtml(soorten, gekozen) {
  if (soorten.length < 2) return '';
  const knop = (k, tekst) => `<button type="button" class="wie-knop" data-soortkeuze="${k}" aria-pressed="${(gekozen ?? '') === k}">${tekst}</button>`;
  return `<div class="wie-kiezer" role="group" aria-label="Soort activiteit">${knop('', 'Alles')}${SOORTGROEPEN.filter(([k]) => soorten.includes(k)).map(([k, t]) => knop(k, t)).join('')}</div>`;
}

/**
 * Eén knop die zegt wat er gekozen is, met de keuzes eronder (0.93.0). Twee rijen knoppen
 * boven de agenda duwden op een telefoon de eerste activiteit uit beeld.
 */
export function filterHtml({ personen, wie, soorten, soort, open }) {
  const metWie = personen.length > 1;
  const metSoort = soorten.length > 1;
  if (!metWie && !metSoort) return { knop: '', vak: '' };
  const p = personen.find((x) => x.id === wie);
  const nu = [
    metWie && (p ? (p.ik ? 'Jij' : wieTekst(p)) : 'Iedereen'),
    metSoort && (SOORTGROEPEN.find(([k]) => k === soort)?.[1] ?? 'Alles'),
  ].filter(Boolean).map((t) => `<span>${veilig(t)}</span>`).join(' · ');
  return {
    knop: `<button type="button" class="filterknop${wie || soort ? ' gekozen' : ''}" data-filter aria-expanded="${Boolean(open)}" aria-controls="agendafilter"><span class="alleen-voorlezen">Tonen:</span> ${nu} <span aria-hidden="true">${open ? '▴' : '▾'}</span></button>`,
    vak: open ? `<div id="agendafilter" class="agendafilter">${kiezerHtml(personen, wie)}${soortHtml(soorten, soort)}</div>` : '',
  };
}

/** Waarom er bij een kind niets staat. */
export const zonderPloegTekst = (p) => `${wieTekst(p)} zit dit seizoen nog in geen ploeg. Klopt dat niet, laat het de club weten.`;

const wat = (it) => (it.soort === 'activiteit' ? it.ploeg : it.soort === 'training' ? `Training ${it.ploeg}` : `${it.ploeg} – ${it.tegenstander ?? '?'}`);

/**
 * Wat nog op een antwoord wacht, met de knop om het samen te doen.
 *
 * @param {object[]} open     de onbeantwoorde items
 * @param {boolean} vraagt    is er iets waarop geantwoord kan worden, beantwoord of niet?
 * @param {object|null} samen { gekozen: Set van sleutels, afwezig: boolean } als het formulier openstaat
 * @param {boolean} metNaam   bij elke rij zeggen voor wie het is
 */
export function wachtendHtml(open, { vraagt, samen, metNaam }) {
  if (!open.length) return vraagt ? '<p class="teller klaar"><b>✓</b><span>Alles van deze en volgende maand is beantwoord.</span></p>' : '';
  const een = open.length === 1;
  const knop = `<button type="button" class="alslink" data-samen aria-expanded="${Boolean(samen)}">${samen ? 'sluiten' : 'samen beantwoorden'}</button>`;
  const kop = `<div class="teller open"><b>${open.length}</b>${een ? '<span>zonder antwoord</span>' : `<span>zonder antwoord — ${knop}</span>`}</div>`;
  if (!samen || een) return kop;
  const n = open.filter((it) => samen.gekozen.has(it.sleutel)).length;
  const rijen = open.map((it) => `<label class="vinkregel samen-rij"><input type="checkbox" data-samen-item="${veilig(it.sleutel)}"${samen.gekozen.has(it.sleutel) ? ' checked' : ''}>
      <span><b>${veilig(dagTitel(it.datum))}, ${veilig(it.uur)}</b>${metNaam ? ` <span class="voor-label">${veilig(wieTekst(it.voor))}</span>` : ''}<span class="klein samen-wat">${veilig(wat(it))}</span></span></label>`).join('');
  const uit = n ? '' : ' disabled';
  return `${kop}<div class="samen">
      <button type="button" class="alslink" data-samen-alles>${n === open.length ? 'Niets aanvinken' : 'Alles aanvinken'}</button>
      ${rijen}
      <p class="klein" aria-live="polite">${n} van ${open.length} aangevinkt.</p>
      <div class="wed-acties">
        <button type="button" class="keuze" data-keuze="ja" data-samen-ja${uit}>Aanwezig</button>
        <button type="button" class="keuze" data-keuze="nee" data-samen-nee aria-pressed="${samen.afwezig}"${uit}>Afwezig</button>
      </div>
      ${samen.afwezig ? `<div class="afwezig-vorm">
        <select data-reden aria-label="Reden">${redenKeuzes()}</select>
        <input type="text" data-toelichting placeholder="toelichting (bij een andere reden)">
        <button type="button" data-samen-bevestig${uit}>Bevestigen</button>
      </div>` : ''}
    </div>`;
}

/** Wat de route antwoordde, als zin. */
export function samenTekst({ gezet, overgeslagen }) {
  const klaar = `${gezet} ${gezet === 1 ? 'antwoord' : 'antwoorden'} bewaard.`;
  if (!overgeslagen.length) return klaar;
  const redenen = [...new Set(overgeslagen.map((o) => o.reden))].join('; ');
  return `${klaar} ${overgeslagen.length} niet: ${redenen}.`;
}
