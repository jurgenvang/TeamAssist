// De iconen op de kaarten (0.99.1): wat voor wedstrijd, welke taak, en wie rijdt.
//
// De tekeningen komen uit Lucide 1.98.0 (https://lucide.dev), behalve de 24 en de tablet.
// ISC License, Copyright (c) 2026 Lucide Icons and Contributors.
// Permission to use, copy, modify, and/or distribute this software for any purpose
// with or without fee is hereby granted, provided that the above copyright notice
// and this permission notice appear in all copies. THE SOFTWARE IS PROVIDED "AS IS"
// AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL
// IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE
// LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
// WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF
// CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH
// THE USE OR PERFORMANCE OF THIS SOFTWARE.

import { veilig } from './hulp.js';

const TEKENING = {
  competitie: '<path d="M11 5h10M11 12h10M11 19h10M4 4h1v5M4 9h2M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"/>',
  beker: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3M4 22h16M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1zM6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
  oefen: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8"/>',
  klok: '<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
  // De shotklok is het getal zelf (Jurgen, 31 december 2026). Als lijnen, zodat het in elk lettertype gelijk is.
  '24seconden': '<rect x="1" y="4" width="22" height="16" rx="3"/><path d="M5 9.5a2 2 0 0 1 4 0c0 2-4 3-4 5.5h4.5M16.8 16V8l-3.8 5.5h5.6"/>',
  // Een tablet, want daarop vult de aantekenaar het DWF in (gekozen door Jurgen, S90).
  tablet: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M18.5 12h.01M6 9h8M6 13h5"/>',
  ploegafgevaardigde: '<path d="m16 11 2 2 4-4M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
  gezin: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  fiets: '<path d="M12 17.5v-2.672a2 2 0 0 0-.586-1.414l-2.006-2.006a.5.5 0 0 1 .053-.754l3.116-2.337a.5.5 0 0 1 .716.123l1.113 1.67a2 2 0 0 0 1.664.89H17"/><circle cx="16" cy="5" r="1"/><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/>',
  bus: '<path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2s-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3M9 18h5"/><circle cx="7" cy="18" r="2"/><circle cx="16" cy="18" r="2"/>',
  voet: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0M16 17h4M4 13h4"/>',
  mensen: '<path d="M14 22v-1a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v1M22 16v-1a3 3 0 0 0-3-3h-4"/><circle cx="16" cy="5" r="3"/><circle cx="8" cy="11" r="3"/>',
  auto: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2M9 17h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
};

/** Een ander kader dan het gewone: het getal is breder dan hoog. */
const KADER = { '24seconden': '0 3 24 18' };

/** Een icoon als HTML, of niets als we het niet kennen. Een schermlezer slaat het over: de tekst staat ernaast. */
export const icoon = (naam) => (Object.hasOwn(TEKENING, naam) ? `<svg class="icoon" viewBox="${KADER[naam] ?? '0 0 24 24'}"${KADER[naam] ? ' data-breed' : ''} aria-hidden="true" focusable="false">${TEKENING[naam]}</svg>` : '');

const TAAK = { Tijdopnemer: 'klok', '24 seconden': '24seconden', 'DWF/aantekenaar': 'tablet', Ploegafgevaardigde: 'ploegafgevaardigde' };

/**
 * Een tafeltaak met haar icoon, op haar naam zoals de server ze geeft (TAAKNAMEN in
 * wedstrijdtaken.js). Bij de 24 seconden is het icoon zelf het getal: ernaast staat enkel
 * 'seconden', en een schermlezer krijgt het hele woord.
 */
export function taakHtml(naam, { erna = '', kort = false } = {}) {
  const tekst = naam === '24 seconden' ? '<span class="alleen-voorlezen">24 </span>seconden' : kort && KORT[naam] ? `<span class="alleen-voorlezen">${veilig(naam)}</span><span aria-hidden="true">${KORT[naam]}</span>` : veilig(naam);
  return `${icoon(TAAK[naam])}<span><span>${tekst}</span>${erna}</span>`;
}

/** Wat in een smal vak niet op één regel past (Jurgen, 0.99.3). */
const KORT = { Ploegafgevaardigde: 'Ploegafg.' };

export const TAAKVOLGORDE = Object.keys(TAAK);

/** Enkel het icoon, voor als erbij staat wie de taak doet. Een schermlezer krijgt de naam van de taak. */
export const taakIcoon = (naam) => `${icoon(TAAK[naam])}<span class="alleen-voorlezen">${veilig(naam)}: </span>`;

export const WEDSTRIJDTYPES = { competitie: 'Competitie', beker: 'Beker', oefen: 'Oefenwedstrijd', eigen: 'Oefenwedstrijd of toernooi' };

/**
 * Competitie, beker of oefenwedstrijd, uit de code van de bond.
 *
 * 'BVBL' + seizoen (2627) + regio (9140) + reeks (VBHSE21B) + wedstrijd. Een oefenreeks
 * begint met OR, een beker met B gevolgd door de regio (BL, BA, BO, BV, BW, BN, BR).
 * Nagekeken op 31 december 2026 op 4.667 wedstrijden van 21 clubs, tegen de naam van de
 * reeks. Past een code niet in dat patroon, of is het een peanuts-event, dan zeggen we niets.
 */
export function wedstrijdtype(guid) {
  const s = String(guid ?? '');
  if (s.startsWith('HAND-')) return 'eigen';
  const reeks = /^BVBL\d{4}\d{4}([A-Z]{2}.*)$/.exec(s)?.[1];
  if (!reeks || /^IN[A-Z]\d\dP/.test(reeks)) return null;
  return reeks.startsWith('OR') ? 'oefen' : reeks.startsWith('B') ? 'beker' : 'competitie';
}

/** Het type van een kaart, met zijn naam voor wie het icoon niet ziet of niet kent. */
export function typeIcoon(type) {
  if (!Object.hasOwn(WEDSTRIJDTYPES, type ?? '')) return '';
  const soort = type === 'eigen' ? 'oefen' : type;
  return `<span class="type-icoon" data-type="${soort}" role="img" aria-label="${WEDSTRIJDTYPES[type]}" title="${WEDSTRIJDTYPES[type]}">${icoon(soort)}</span>`;
}
