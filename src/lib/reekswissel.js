// Een vaste training wordt een andere: wat gebeurt er met de trainingen die er al staan?
//
// Eén plaats voor de regel, voor één ploeg (reekstoekennen.js, 0.89.0) en voor een hele planning
// tegelijk (trainingsplan.js, 0.101.0). Zuivere functies: ze kennen geen databank.

/**
 * Traint de ploeg al op die dag van de week, dan verhuist de training zelf mee, met de antwoorden.
 * Wat iemand zelf verzette, blijft staan.
 * @param {Array} nieuw    de nieuwe trainingen, uit genereerTrainingen()
 * @param {Array} bestaand de trainingen van de oude reeks vanaf de eerste dag van de nieuwe
 */
export function verhuis(nieuw, bestaand) {
  const opDag = new Map(bestaand.map((t) => [t.datum, t]));
  const mee = nieuw.filter((t) => opDag.has(t.datum));
  const verhuist = mee.filter((t) => !opDag.get(t.datum).handmatig_gewijzigd).map((t) => ({ ...t, id: opDag.get(t.datum).id }));
  const blijftBij = new Set(verhuist.map((t) => t.id));
  return {
    verzet: mee.filter((t) => opDag.get(t.datum).handmatig_gewijzigd),
    verhuist,
    erbij: nieuw.filter((t) => !opDag.has(t.datum)),
    over: bestaand.filter((t) => !blijftBij.has(t.id)),
  };
}

/** Zonder antwoord verdwijnt een training; wie al antwoordde, hoort te zien dat ze niet doorgaat. */
export function watVervalt(trainingen) {
  const weg = trainingen.filter((t) => !t.handmatig_gewijzigd);
  return {
    wissen: weg.filter((t) => !t.antwoorden),
    afgelasten: weg.filter((t) => t.antwoorden && t.status !== 'afgelast'),
    behouden: trainingen.length - weg.length,
  };
}
