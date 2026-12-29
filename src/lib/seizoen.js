// Het actieve seizoen.
//
// Alles gaat over één seizoen: elke koppeling, elke activiteit, elke
// aanwezigheid. Een query zonder seizoensfilter is een bug, dus is er één
// plaats die zegt welk seizoen bedoeld wordt.

export async function actiefSeizoen(db) {
  const rij = await db
    .prepare(`SELECT code, naam FROM seizoenen WHERE actief = 1 LIMIT 1`)
    .first();
  return rij ?? null;
}

/**
 * Gaat dit verzoek over het seizoen van nu? Rechten van vorig seizoen blijven bestaan, om na te
 * lezen. Wat van nu of van straks is, vraagt dus altijd dit na: anders ziet of wijzigt de
 * coördinator van vorig jaar het nog met `?seizoen=` (0.93.0).
 */
export const isHuidigSeizoen = async (db, seizoen) => Boolean(seizoen?.code) && (await actiefSeizoen(db))?.code === seizoen.code;

// Een verzoek mag een ander seizoen vragen, maar enkel een bestaand, en enkel van een
// beheerder (dat laatste kijkt src/index.js na, want daar zijn de rechten bekend). Een
// onbekende code stil laten doorgaan zou lege lijsten opleveren die eruitzien
// als 'er is niets', terwijl er een tikfout in de URL staat.
export async function seizoenUitVerzoek(db, url) {
  const gevraagd = url.searchParams.get('seizoen');
  if (!gevraagd) return actiefSeizoen(db);
  const rij = await db
    .prepare(`SELECT code, naam FROM seizoenen WHERE code = ?`)
    .bind(gevraagd)
    .first();
  return rij ?? null;
}
