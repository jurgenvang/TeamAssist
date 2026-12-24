// Navigatie.
//
// Welke tabbladen er staan, volgt uit de rechten die de backend teruggeeft —
// niet uit een rollijst in de frontend. Zo blijft er één plaats waar bepaald
// wordt wat iemand mag, en toont het scherm nooit iets waar de backend toch
// nee op zegt.
//
// Verbergen is een gemak, geen beveiliging: elke route controleert zelf.

import { el } from './hulp.js';

export const TABBLADEN = [
  // Overzicht altijd vooraan, ook voor een official (T22, Jurgen, 20 november
  // 2026): iedereen begint bij Mijn agenda, die al toont hoeveel er nog te
  // beantwoorden is en naar Aanduidingen linkt. Een bewuste afwijking van
  // YOAssist, waar een official bij Aanduidingen begint.
  { id: 'mij', naam: 'Overzicht', recht: null },
  // Mijn club (T7, Jurgen, 20 november 2026): voor iedereen, meteen na
  // Overzicht, standaard aan en zoals de andere uit te zetten.
  { id: 'mijnclub', naam: 'Mijn club', recht: null, verbergbaar: true },
  // Module Officials (0.38.0). Ook voor een ouder van een official, die zelf
  // geen recht heeft maar namens zijn kind invult (`ouder: true`).
  { id: 'aanduidingen', naam: 'Aanduidingen', recht: 'officials.opgeven', ouder: true, verbergbaar: true },
  // Het cluboverzicht van de officials (0.39.0): in de tabbalk, zoals in
  // YOAssist — een YOADM werkt er dagelijks in.
  { id: 'cluboverzicht', naam: 'Cluboverzicht', recht: 'officials.beheren', verbergbaar: true },
  // Regio (0.41.0): krappe wedstrijden bij clubs die de club volgt, zoals in
  // YOAssist. Standaard uit, zoals daar: wie de regio opvolgt, zet het zelf aan.
  { id: 'regio', naam: 'Regio', recht: 'officials.beheren', verbergbaar: true, standaardUit: true },
  // Het scherm van de begeleiding (spelers, wedstrijden, aanwezigheid). Een
  // speler of ouder heeft team.bekijken, maar geen van de routes erachter
  // geeft hem iets: tot 0.46.0 kreeg hij een leeg tabblad.
  { id: 'ploegen', naam: 'Ploegen', recht: 'team.spelers.bekijken', verbergbaar: true },
  { id: 'personen', naam: 'Personen', recht: 'personen.beheren', verbergbaar: true },
  // Logboek (0.48.0): in de tabbalk, zoals in YOAssist. Anders dan daar
  // standaard aan: een probleem dat openstaat, moet iemand zien.
  { id: 'logboek', naam: 'Logboek', recht: 'systeem.beheren', verbergbaar: true },
  // De beheerschermen staan enkel onder Beheer in het naammenu, niet in de
  // tabbalk — zoals in YOAssist (I1). De tabbalk is voor het dagelijkse werk
  // van iedereen; wat zelden of enkel door een beheerder geopend wordt, zou er
  // anders de helft van innemen. Ze blijven wel in deze lijst, zodat het
  // tonen en verbergen van de panelen op één plaats gebeurt.
  //
  // Zalen, periodes en de sjablonen staan samen onder Zaalbeheer — vakanties,
  // examens en feestdagen sturen rechtstreeks wat een zaal-gebonden
  // trainingsreeks genereert. Dagelijks beheer is voor wat je vaak even wil
  // checken (de bond bekijken), Configuratie voor wat zelden wijzigt.
  // Vergoedingen club (0.40.0): onder Beheer, zoals in YOAssist — het werk
  // van één keer per maand. Ook voor FINADM, die verder niets beheert.
  { id: 'vergoedingen', naam: 'Vergoedingen club', recht: 'officials.vergoedingen', inMenu: true },
  // Dagelijks beheer en Configuratie: ook voor wie enkel de officials beheert
  // (0.41.0). Die ziet er enkel de secties van de officials; welke sectie
  // voor wie is, staat op de sectie zelf (data-recht, app.js).
  { id: 'dagelijksbeheer', naam: 'Dagelijks beheer', recht: ['systeem.beheren', 'officials.beheren'], inMenu: true },
  { id: 'configuratie', naam: 'Configuratie', recht: ['systeem.beheren', 'officials.beheren'], inMenu: true },
  { id: 'zaalbeheer', naam: 'Zaalbeheer', recht: 'systeem.beheren', inMenu: true },
];

/**
 * @param {object} rechten   uit /api/mij
 * @param {{ouderVanOfficial?: boolean}} [extra]  een ouder van een official
 *   ziet de tabbladen met `ouder: true`, ook zonder het recht zelf
 */
export function zichtbareTabbladen(rechten, { ouderVanOfficial = false } = {}) {
  // Een lijst van rechten betekent: één ervan volstaat.
  const heeft = (recht) => [].concat(recht).some((r) => Object.hasOwn(rechten ?? {}, r));
  return TABBLADEN.filter((t) => !t.recht || heeft(t.recht) || (t.ouder && ouderVanOfficial));
}

/**
 * Wat in de tabbalk komt; de rest opent via het naammenu. Wat iemand zelf
 * verborg (`extra.verborgen`, 0.42.0) valt weg, maar enkel een tabblad dat
 * verbergbaar is: Overzicht blijft altijd staan.
 */
export function tabbalkTabbladen(rechten, extra = {}) {
  const verborgen = extra.verborgen ?? [];
  return zichtbareTabbladen(rechten, extra).filter((t) => !t.inMenu && !(t.verbergbaar && verborgen.includes(t.id)));
}

/** De tabbladen die iemand bij Mijn voorkeuren aan of uit kan zetten. */
export function verbergbareTabbladen(rechten, extra) {
  return zichtbareTabbladen(rechten, extra).filter((t) => t.verbergbaar && !t.inMenu);
}

/** Wat onder Beheer in het naammenu komt, in de volgorde van TABBLADEN. */
export function menuTabbladen(rechten, extra) {
  return zichtbareTabbladen(rechten, extra).filter((t) => t.inMenu);
}

export function bouwNavigatie(rechten, bijWissel, extra) {
  const tabs = tabbalkTabbladen(rechten, extra);
  const nav = el('navigatie');

  nav.innerHTML = tabs
    .map((t) => `<button type="button" data-tab="${t.id}">${t.naam}</button>`)
    .join('');

  const kies = (id) => {
    // Enkel de tabbladen zelf: wat onder Beheer staat, is een paneel
    // (paneel.js) en heeft hier niets mee te maken.
    for (const tab of TABBLADEN.filter((t) => !t.inMenu)) {
      const paneel = el(`tab-${tab.id}`);
      if (paneel) paneel.hidden = tab.id !== id;
    }
    for (const knop of nav.querySelectorAll('button[data-tab]')) {
      knop.setAttribute('aria-current', String(knop.dataset.tab === id));
      // T22: op een telefoon schuift de rij; het gekozen tabblad moet in beeld
      // staan, ook als het vanuit een ander scherm gekozen werd (Mijn agenda →
      // Aanduidingen). Enkel de rij schuift, niet de pagina.
      if (knop.dataset.tab === id && nav.scrollWidth > nav.clientWidth) {
        nav.scrollTo({ left: Math.max(0, knop.offsetLeft - (nav.clientWidth - knop.offsetWidth) / 2), behavior: 'smooth' });
      }
    }
    if (bijWissel) bijWissel(id);
  };

  for (const knop of nav.querySelectorAll('button[data-tab]')) {
    knop.addEventListener('click', () => kies(knop.dataset.tab));
  }

  nav.hidden = tabs.length < 2;
  // T22: een vervaging aan de kant waar nog tabbladen staan, zodat het zichtbaar
  // is dat de rij schuift. Opnieuw nagekeken bij elk schuiven en bij een
  // ander schermformaat (een telefoon die gedraaid wordt).
  const randen = () => {
    nav.classList.toggle('meer-rechts', nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2);
    nav.classList.toggle('meer-links', nav.scrollLeft > 2);
  };
  if (!nav.dataset.randen) {
    nav.dataset.randen = '1';
    nav.addEventListener('scroll', randen, { passive: true });
    window.addEventListener('resize', randen);
  }
  if (tabs.length) kies(tabs[0].id);
  randen();
  return kies;
}
