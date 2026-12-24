// Aanmelden als iemand anders (T12, 0.51.0).
//
// Een beheerder werkt tijdelijk als een echte andere persoon, met diens rechten,
// ploegen en voorkeuren. Dat is iets anders dan de testrol (rechten.js), die
// enkel de eigen rechten versmalt.
//
// Vier voorwaarden, bij elk verzoek opnieuw nagekeken:
//  - de aanmelder heeft werkelijk systeem.beheren;
//  - hij zette het voor zichzelf aan (personen.aanmelden_als);
//  - de gekozen persoon bestaat en is actief;
//  - de keuze staat in het logboek, hoogstens GELDIG_UREN oud.
// Die laatste maakt het logboek onontkoombaar, en laat een vergeten sessie
// vanzelf aflopen. Klopt er iets niet, dan wordt het verzoek geweigerd: stil
// verdergaan als zichzelf zou de beheerder iets laten doen onder een andere
// naam dan hij denkt.

import { rechtenVoor } from './rechten-db.js';
import { logSchrijf } from './logboek.js';

export const GELDIG_UREN = 12;
export const LOGREGEL = 'aangemeld als iemand anders';

const omschrijving = (p) => `${p.voornaam} ${p.achternaam}`.trim() + ` (${p.id})`;

function doelpersoon(db, id) {
  return db.prepare(`SELECT * FROM personen WHERE id = ? AND actief = 1`).bind(id).first();
}

/** Legt de keuze vast. Zonder logregel geen sessie: dan volgt null. */
export async function startAls(db, beheerder, id) {
  const doel = await doelpersoon(db, id);
  if (!doel || doel.id === beheerder.id) return null;
  const gelukt = await logSchrijf(db, { soort: 'aanmelding', wie: beheerder.id, wat: LOGREGEL, details: omschrijving(doel) });
  return gelukt ? doel : null;
}

/**
 * Wie er handelt als `beheerder` de persoon `id` koos.
 *
 * @returns {Promise<{persoon, rechten} | null>} null: weigeren
 */
export async function neemAan(db, { beheerder, rechten, id, seizoen }) {
  if (!rechten.mag('systeem.beheren') || beheerder.aanmelden_als !== 1) return null;
  const doel = await doelpersoon(db, id);
  if (!doel) return null;
  const gekozen = await db
    .prepare(`SELECT 1 AS ja FROM logboek WHERE wie = ? AND wat = ? AND details = ? AND tijdstip >= datetime('now', ?) LIMIT 1`)
    .bind(beheerder.id, LOGREGEL, omschrijving(doel), `-${GELDIG_UREN} hours`)
    .first();
  if (!gekozen) return null;
  return { persoon: doel, rechten: await rechtenVoor(db, doel.id, seizoen) };
}
