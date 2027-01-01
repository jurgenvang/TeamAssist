// Navigatie.
//
// Welke tabbladen er staan, volgt uit de rechten die de backend teruggeeft —
// niet uit een rollijst in de frontend. Zo blijft er één plaats waar bepaald
// wordt wat iemand mag, en toont het scherm nooit iets waar de backend toch
// nee op zegt.
//
// Verbergen is een gemak, geen beveiliging: elke route controleert zelf.

import { el } from './hulp.js';
import { sluitNaast } from './paneel.js';
import { stap } from './terug.js';

// De hoofdtabbladen (0.60.0). Tot dan stond elk scherm zelf in de tabbalk: wie
// alles is, had er acht, en die pasten zelfs op een laptop niet. Nu zijn het er
// hoogstens vijf; de schermen van een hoofdtabblad staan er als tweede rij onder.
// `pad` is het tekeningetje op een telefoon, waar de balk onderaan staat.
export const GROEPEN = [
  { id: 'overzicht', naam: 'Overzicht', pad: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z' },
  { id: 'club', naam: 'Club', pad: 'M12 3l8 3v6c0 4.5-3.3 7.7-8 9-4.7-1.3-8-4.5-8-9V6z' },
  { id: 'fluiten', naam: 'YO', pad: 'M3 9h11l7-2v4l-3.5 1A6 6 0 1 1 7 10M9 15h.01M10 6V3' },
  { id: 'ploegen', naam: 'Ploegen', pad: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.8 3.5 2.8 3.5 5.5' },
  { id: 'beheer', naam: 'Beheer', pad: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z' },
];

export const TABBLADEN = [
  // Overzicht altijd vooraan, ook voor een official (T22, Jurgen, 20 november
  // 2026): iedereen begint bij Mijn agenda, die al toont hoeveel er nog te
  // beantwoorden is en naar Beschikbaarheden linkt. Een bewuste afwijking van
  // YOAssist, waar een official bij zijn wedstrijden begint.
  { id: 'mij', groep: 'overzicht', naam: 'Overzicht', recht: null },
  // Mijn club (T7, Jurgen, 20 november 2026): voor iedereen, meteen na
  // Overzicht, standaard aan en zoals de andere uit te zetten.
  { id: 'mijnclub', groep: 'club', naam: 'Mijn club', recht: null, module: 'kalender', verbergbaar: true },
  // Module Officials (0.38.0). Ook voor een ouder van een official, die zelf
  // geen recht heeft maar namens zijn kind invult (`ouder: true`).
  // Namen gewijzigd door Jurgen (1 januari 2027, S109): hier geef je op wanneer je kan, en bij
  // Aanduidingen duidt de beheerder aan. De id's bleven, want ze staan in ieders voorkeuren.
  { id: 'aanduidingen', groep: 'fluiten', naam: 'Beschikbaarheden', recht: 'officials.opgeven', ouder: true, verbergbaar: true },
  // Het cluboverzicht van de officials (0.39.0): in de tabbalk, zoals in
  // YOAssist — een YOADM werkt er dagelijks in.
  { id: 'cluboverzicht', groep: 'fluiten', naam: 'Aanduidingen', recht: 'officials.beheren', verbergbaar: true },
  // Regio (0.41.0): krappe wedstrijden bij clubs die de club volgt, zoals in
  // YOAssist. Standaard uit, zoals daar: wie de regio opvolgt, zet het zelf aan.
  { id: 'regio', groep: 'fluiten', naam: 'Regio', recht: 'officials.beheren', verbergbaar: true, standaardUit: true },
  // Het scherm van de begeleiding (spelers, wedstrijden, aanwezigheid). Een
  // speler of ouder heeft team.bekijken, maar geen van de routes erachter
  // geeft hem iets: tot 0.46.0 kreeg hij een leeg tabblad.
  { id: 'ploegen', groep: 'ploegen', naam: 'Ploegen', recht: 'team.spelers.bekijken', verbergbaar: true },
  // De ploegen van volgend seizoen (C45, 0.93.0): enkel een paar weken per jaar in gebruik, dus zelf te verbergen.
  { id: 'indeling', groep: 'ploegen', naam: 'Volgend seizoen', recht: 'team.indeling.beheren', verbergbaar: true },
  // Beheer: in de volgorde van de delen (`deel`), zodat de knoppen op een computer dezelfde
  // volgorde hebben als de keuzelijst op een telefoon (0.99.0).
  // Tot 0.59.0 openden Dagelijks beheer, Vergoedingen, Configuratie en Zaalbeheer als paneel uit het naammenu. Nu er een
  // hoofdtabblad Beheer is, staan ze daar naast Personen en Logboek: al het
  // beheer op één plaats, en het naammenu blijft voor wat van jezelf is. Niet te
  // verbergen: wie ze nodig heeft, vindt ze anders nergens meer.
  //
  // Zalen, periodes en de sjablonen staan samen onder Zaalbeheer — vakanties,
  // examens en feestdagen sturen rechtstreeks wat een zaal-gebonden
  // trainingsreeks genereert. Berichten en Wedstrijden zijn voor wat je vaak even wil
  // checken (de bond bekijken), Configuratie voor wat zelden wijzigt.
  // Wat vraagt aandacht, zoeken en de eerste stappen (S58, S60 en C48, 0.93.0): vooraan, want
  // hier begint wie iets beheert. Wie enkel de vergoedingen of de zalen doet, heeft het niet nodig.
  { id: 'aandacht', groep: 'beheer', deel: 'Elke dag', naam: 'Aandacht', recht: ['systeem.beheren', 'personen.beheren', 'techniek.beheren', 'officials.beheren'] },
  // Wedstrijden en Configuratie: ook voor wie enkel de officials beheert
  // (0.41.0). Die ziet er enkel de secties van de officials; welke sectie
  // voor wie is, staat op de sectie zelf (data-recht, app.js).
  // Tot 0.98.6 samen als Dagelijks beheer: dertien delen door elkaar (S84, 0.99.0).
  { id: 'berichtenbeheer', groep: 'beheer', deel: 'Elke dag', naam: 'Berichten', recht: ['systeem.beheren', 'techniek.beheren', 'personen.beheren'] },
  { id: 'wedstrijdbeheer', groep: 'beheer', deel: 'Elke dag', naam: 'Wedstrijden', recht: ['systeem.beheren', 'officials.beheren', 'wedstrijden.beheren'] },
  // Logboek (0.48.0): in de tabbalk, zoals in YOAssist. Anders dan daar
  // standaard aan: een probleem dat openstaat, moet iemand zien.
  { id: 'logboek', groep: 'beheer', deel: 'Elke dag', naam: 'Logboek', recht: 'logboek.bekijken', verbergbaar: true },
  { id: 'personen', groep: 'beheer', deel: 'Leden', naam: 'Personen', recht: 'personen.beheren', verbergbaar: true },
  // Wie heeft welke rol (0.76.0). Enkel voor wie personen mag zien.
  { id: 'rollen', groep: 'beheer', deel: 'Leden', naam: 'Rollen', recht: 'personen.beheren' },
  // Vergoedingen club (0.40.0): onder Beheer, zoals in YOAssist — het werk
  // van één keer per maand. Ook voor FINADM, die verder niets beheert.
  { id: 'vergoedingen', groep: 'beheer', deel: 'Geld', naam: 'Vergoedingen club', recht: ['officials.vergoedingen', 'coaches.vergoedingen'] },
  // Lidgeld (C64 tot C67, 0.104.0): bedragen, wie betaalde, en het bankbestand.
  { id: 'lidgeld', groep: 'beheer', deel: 'Geld', naam: 'Lidgeld', recht: 'lidgeld.beheren' },
  // Cijfers voor het bestuur (C31, 0.88.0): enkel aantallen, voor wie de financiën ziet.
  { id: 'cijfers', groep: 'beheer', deel: 'Geld', naam: 'Cijfers', recht: 'financieel.bekijken' },
  { id: 'configuratie', groep: 'beheer', deel: 'Instellen', naam: 'Configuratie', recht: ['instellingen.wijzigen', 'officials.beheren'] },
  { id: 'zaalbeheer', groep: 'beheer', deel: 'Instellen', naam: 'Zaalbeheer', recht: ['zalen.beheren', 'trainingen.plannen'] },
  // Welke ploeg wanneer in welke zaal (S96, 0.101.0): een raster heeft de hele breedte nodig.
  { id: 'planning', groep: 'beheer', deel: 'Instellen', naam: 'Trainingen plannen', recht: 'trainingen.plannen' },
];

// De delen van Beheer, in de volgorde van de keuzelijst.
const DELEN = ['Elke dag', 'Leden', 'Geld', 'Instellen'];

/**
 * Wie alle ploegen mag openen, vindt ze bij Beheer: zo staat al het werk voor de club samen
 * (Jurgen, 1 januari 2027, S106). Een coach houdt Ploegen als eigen tabblad: dat is zijn
 * dagelijks werk, en hij heeft verder geen Beheer.
 */
function bijBeheer(tabs, rechten) {
  const clubbreed = (t) => t.groep === 'ploegen' && [].concat(t.recht).some((r) => rechten?.[r] === '*');
  const verhuisd = tabs.filter(clubbreed).map((t) => ({ ...t, groep: 'beheer', deel: 'Leden' }));
  const rest = tabs.filter((t) => !clubbreed(t));
  if (!verhuisd.length) return rest;
  const plek = rest.findIndex((t) => t.groep === 'beheer' && DELEN.indexOf(t.deel) >= DELEN.indexOf('Leden'));
  return plek < 0 ? [...rest, ...verhuisd] : [...rest.slice(0, plek), ...verhuisd, ...rest.slice(plek)];
}

/**
 * @param {object} rechten   uit /api/mij
 * @param {{ouderVanOfficial?: boolean}} [extra]  een ouder van een official
 *   ziet de tabbladen met `ouder: true`, ook zonder het recht zelf
 */
export function zichtbareTabbladen(rechten, { ouderVanOfficial = false, modulesUit = [] } = {}) {
  // Een lijst van rechten betekent: één ervan volstaat.
  const heeft = (recht) => [].concat(recht).some((r) => Object.hasOwn(rechten ?? {}, r));
  // Een tabblad zonder recht zegt zelf bij welke module het hoort (0.84.0).
  return bijBeheer(TABBLADEN.filter((t) => !modulesUit.includes(t.module)).filter((t) => !t.recht || heeft(t.recht) || (t.ouder && ouderVanOfficial)), rechten);
}

/**
 * Wat er in de tabbalk staat. Wat iemand zelf verborg (`extra.verborgen`,
 * 0.42.0) valt weg, maar enkel een tabblad dat verbergbaar is: Overzicht blijft
 * altijd staan.
 */
export function tabbalkTabbladen(rechten, extra = {}) {
  const verborgen = extra.verborgen ?? [];
  return zichtbareTabbladen(rechten, extra).filter((t) => !(t.verbergbaar && verborgen.includes(t.id)));
}

/** De tabbladen die iemand bij Mijn voorkeuren aan of uit kan zetten. */
export function verbergbareTabbladen(rechten, extra) {
  return zichtbareTabbladen(rechten, extra).filter((t) => t.verbergbaar);
}

/** De hoofdtabbladen met hun schermen; een groep zonder schermen valt weg. */
export function groepenVan(tabs) {
  return GROEPEN.map((g) => ({ ...g, tabs: tabs.filter((t) => t.groep === g.id) })).filter((g) => g.tabs.length);
}

// Waar iemand is, en welk scherm hij per hoofdtabblad laatst open had: wie van
// Beheer → Logboek naar Overzicht gaat en terug, komt weer bij het Logboek.
let huidig = null;
const laatst = new Map();

/** De naam van het scherm dat nu open staat, voor bij een melding over de app (S37). */
export const huidigScherm = () => TABBLADEN.find((t) => t.id === huidig)?.naam ?? null;

// Meer dan dit past op een telefoon niet op één rij: dan komt er een keuzelijst (S73, 0.97.0).
const OP_EEN_RIJ = 3;

/** De schermen van een hoofdtabblad als keuzelijst, in groepen. Op een breder scherm staan de knoppen er. */
export function schermkeuzeHtml(tabs, id) {
  if (tabs.length <= OP_EEN_RIJ) return '';
  const keuze = (t) => `<option value="${t.id}"${t.id === id ? ' selected' : ''}>${t.naam}</option>`;
  const delen = [...new Set(tabs.map((t) => t.deel))];
  return `<label class="schermkeuze"><span>Kies een scherm (${tabs.length})</span><select>${delen
    .map((d) => (d ? `<optgroup label="${d}">${tabs.filter((t) => t.deel === d).map(keuze).join('')}</optgroup>` : tabs.filter((t) => !t.deel).map(keuze).join('')))
    .join('')}</select></label>`;
}

/** Hoeveel er op Beheer aandacht vraagt (S58): een getal op de knop van Beheer. */
let teller = 0;
const tellerHtml = () => (teller ? `<b class="navteller"><span class="alleen-lezer">: vraagt aandacht: </span>${teller}</b>` : '');
export function zetBeheerTeller(n) {
  teller = Number(n) || 0;
  const knop = el('navigatie').querySelector('[data-groep="beheer"]');
  knop?.querySelector('.navteller')?.remove();
  knop?.insertAdjacentHTML('beforeend', tellerHtml());
}

export function bouwNavigatie(rechten, bijWissel, extra) {
  const tabs = tabbalkTabbladen(rechten, extra);
  const groepen = groepenVan(tabs);
  const nav = el('navigatie');
  const sub = el('subnavigatie');

  nav.innerHTML = groepen
    .map((g) => `<button type="button" data-groep="${g.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g.pad}"/></svg><span>${g.naam}</span>${g.id === 'beheer' ? tellerHtml() : ''}</button>`)
    .join('');
  nav.hidden = groepen.length < 2;
  // Op een telefoon hangt de balk onderaan over de pagina: die krijgt dan ruimte.
  document.body.classList.toggle('met-tabbalk', groepen.length > 1);

  const kies = (id, { terug = false } = {}) => {
    const verandert = huidig !== id;
    const vorige = huidig;
    // De terugknop van het toestel brengt je naar het tabblad waar je was (S43).
    if (verandert && vorige && !terug) stap('tab', () => kies(tabs.some((t) => t.id === vorige) ? vorige : tabs[0].id, { terug: true }));
    huidig = id;
    // Voor wat maar op één tabblad hoort: belangrijk nieuws staat enkel op Overzicht (S47).
    document.body.dataset.tab = id;
    const groep = (tabs.find((t) => t.id === id) ?? TABBLADEN.find((t) => t.id === id)).groep;
    laatst.set(groep, id);
    // De breedte op een computer hangt aan de groep, niet aan het scherm: anders springt alles (S73).
    document.body.dataset.groep = groep;
    for (const tab of TABBLADEN) {
      const vak = el(`tab-${tab.id}`);
      if (vak) vak.hidden = tab.id !== id;
    }
    for (const knop of nav.querySelectorAll('button[data-groep]')) {
      knop.setAttribute('aria-current', String(knop.dataset.groep === groep));
    }
    // De tweede rij enkel als er iets te kiezen valt. Bij Beheer altijd: 'Beheer'
    // alleen zegt niet welk scherm het is (wie enkel de vergoedingen doet).
    const g = groepen.find((x) => x.id === groep);
    const lijst = sub.contains?.(document.activeElement) && document.activeElement.matches('select');
    sub.hidden = !g || (g.tabs.length < 2 && groep !== 'beheer');
    sub.innerHTML = sub.hidden
      ? ''
      : schermkeuzeHtml(g.tabs, id) + g.tabs.map((t) => `<button type="button" data-tab="${t.id}" aria-current="${t.id === id}">${t.naam}</button>`).join('');
    sub.classList?.toggle('metkeuze', !sub.hidden && g.tabs.length > OP_EEN_RIJ);
    if (lijst) sub.querySelector('select')?.focus({ preventScroll: true });
    // De balk staat onderaan het scherm: zonder dit begint een nieuw scherm
    // halverwege, waar het vorige stond.
    if (verandert) window.scrollTo(0, 0);
    // De fiche naast Personen hoort bij dat scherm: op een ander tabblad gaat ze dicht.
    if (verandert) sluitNaast();
    if (bijWissel) bijWissel(id);
  };

  // Toewijzen in plaats van toevoegen: de balk wordt opnieuw gebouwd na een
  // wijziging bij Mijn voorkeuren, en mag dan niet twee keer luisteren.
  nav.onclick = (e) => {
    const knop = e.target.closest('button[data-groep]');
    if (!knop) return;
    const g = groepen.find((x) => x.id === knop.dataset.groep);
    const vorig = laatst.get(g.id);
    kies(g.tabs.some((t) => t.id === vorig) ? vorig : g.tabs[0].id);
  };
  sub.onchange = (e) => kies(e.target.value);
  sub.onclick = (e) => {
    const knop = e.target.closest('button[data-tab]');
    if (!knop) return;
    kies(knop.dataset.tab);
    // De rij is opnieuw getekend: de focus terug op de gekozen knop.
    sub.querySelector(`[data-tab="${huidig}"]`)?.focus({ preventScroll: true });
  };

  // Na een wijziging bij Mijn voorkeuren blijf je staan waar je was.
  if (tabs.length) kies(tabs.some((t) => t.id === huidig) ? huidig : tabs[0].id);
  return kies;
}
