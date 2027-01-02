// Wie mag welke taak bij een wedstrijd doen? (S130, gevraagd door Jurgen, 2 januari 2027)
//
// - Een tafelfunctie (DWF/aantekenaar, tijdopnemer, 24 seconden): wie aangesloten is bij
//   Basketbal Vlaanderen, bij om het even welke club. Dat blijkt uit een lidnummer.
// - Ploegafgevaardigde: aangesloten bij de club zelf, en 18 op de dag van de wedstrijd.
//   Staat er geen geboortedatum, dan aanvaarden we en zeggen we wat de regel is.
//
// Een gewone functie zonder databank: opnemen, aanduiden en de keuzelijst van de coach geven
// zo altijd hetzelfde antwoord.

import { isMinderjarig } from './namens.js';

/** Uitleg van de bond over aansluiten. Elke club kan een andere pagina kiezen (`aansluiten_adres`). */
export const AANSLUITEN_STANDAARD = 'https://www.basketbal.vlaanderen/documenten/Clubondersteuning/Mutaties/Handleiding-elektronisch-aansluiten.pdf';

/**
 * @param {{lid_nr, lid_club, geboortedatum}} persoon
 * @param {string} taak   een code uit wedstrijdtaken.js
 * @param {string} datum  van de wedstrijd, 'jjjj-mm-dd'
 * @returns {{niet: null|'jong'|'lidnummer'|'andereclub', zonderDatum: boolean}}
 */
export function taakRegel(persoon, taak, datum) {
  const afgevaardigde = taak === 'ploegafgevaardigde';
  const zonderDatum = afgevaardigde && !persoon.geboortedatum;
  let niet = null;
  // Eerst de leeftijd: wie te jong is, helpt een lidnummer niet vooruit.
  if (afgevaardigde && !zonderDatum && isMinderjarig(persoon.geboortedatum, new Date(`${datum}T12:00:00Z`))) niet = 'jong';
  else if (!String(persoon.lid_nr ?? '').trim()) niet = 'lidnummer';
  else if (afgevaardigde && persoon.lid_club) niet = 'andereclub';
  return { niet, zonderDatum: zonderDatum && !niet };
}

/** Waarom het niet kan, aan wie de taak zelf opneemt. */
export const NIET_VOOR_JOU = {
  jong: 'een ploegafgevaardigde moet minstens 18 jaar zijn',
  lidnummer: 'voor deze taak moet je aangesloten zijn bij Basketbal Vlaanderen, en er staat bij jou geen lidnummer',
  andereclub: 'een ploegafgevaardigde moet aangesloten zijn bij onze club, en jij bent aangesloten bij een andere',
};

/** Waarom het niet kan, aan de begeleiding die iemand aanduidt. */
export const NIET_VOOR_HEM = {
  jong: 'een ploegafgevaardigde moet minstens 18 jaar zijn, en deze persoon is dat nog niet',
  lidnummer: 'deze persoon heeft geen lidnummer van Basketbal Vlaanderen en kan deze taak dus niet doen',
  andereclub: 'een ploegafgevaardigde moet aangesloten zijn bij onze club, en deze persoon is aangesloten bij een andere',
};

export const ACHTTIEN_JIJ = 'Een ploegafgevaardigde moet minstens 18 jaar zijn. Je geboortedatum staat niet in de app: ben je nog geen 18, geef de taak dan terug.';
export const ACHTTIEN_HEM = 'Een ploegafgevaardigde moet minstens 18 jaar zijn. Van deze persoon staat geen geboortedatum in de app.';
