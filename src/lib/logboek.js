// Vorm van een logregel.
//
// Loggen mag de actie zelf nooit laten mislukken. Vandaar de try/catch: een
// volle databank of een gewijzigd schema hoort een aanduiding niet tegen te
// houden.

export async function logSchrijf(db, { soort, wie = null, wat, details = null, afgehandeld = 1 }) {
  try {
    await db
      .prepare(
        `INSERT INTO logboek (soort, wie, wat, details, afgehandeld)
              VALUES (?, ?, ?, ?, ?)`
      )
      .bind(soort, wie, wat, details, afgehandeld)
      .run();
    return true;
  } catch {
    return false;
  }
}

export const HOOGSTENS_PER_UUR = 5;

/**
 * Voor regels die iemand zonder aanmelding kan uitlokken: hoogstens vijf
 * dezelfde per uur, en de vijfde zegt dat het daarbij blijft. Anders kan één
 * script het logboek vullen en de echte meldingen verdringen (0.55.0).
 */
export async function logBegrensd(db, regel) {
  let al = 0;
  try {
    al = await db
      .prepare(`SELECT count(*) AS n FROM logboek WHERE wat = ? AND tijdstip > datetime('now', '-1 hour')`)
      .bind(regel.wat)
      .first('n');
  } catch {
    // Tellen lukt niet: dan toch proberen te loggen.
  }
  if (al >= HOOGSTENS_PER_UUR) return false;
  const laatste = al === HOOGSTENS_PER_UUR - 1 ? 'dit gebeurt vaak; de volgende van dit uur staan er niet bij' : null;
  return logSchrijf(db, { ...regel, details: [regel.details, laatste].filter(Boolean).join(' — ') || null });
}
