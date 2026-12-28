// Vanaf welke dag een ploeg traint (S36, 0.87.0).
//
// Zuivere functie, zoals trainingsgenerator.js: wat er met de reeksen en de al
// gemaakte trainingen gebeurt als die dag verandert.
//
// Een ploeg heeft vaak twee of drie reeksen die samen beginnen, en soms een die
// bewust later start (een extra uur vanaf januari). Die laatste blijft staan:
// enkel wat op de oude begindag startte, schuift mee naar voren. Naar achteren
// schuift alles wat anders te vroeg zou beginnen.

/** De dag die nu geldt: de gekozen dag, of anders het begin van de vroegste reeks. */
export const huidigeStart = (vanaf, reeksen) => vanaf ?? (reeksen.map((r) => r.van).sort()[0] ?? null);

/**
 * @param {string} datum      de nieuwe eerste dag
 * @param {string|null} vanaf wat er nu gekozen staat
 * @param {Array} reeksen     de actieve reeksen van de ploeg
 * @param {Array} trainingen  de komende trainingen uit die reeksen, met `antwoorden`
 */
export function planStart({ datum, vanaf, reeksen, trainingen }) {
  const oud = huidigeStart(vanaf, reeksen);
  const voorbij = reeksen.filter((r) => r.tot < datum);
  if (voorbij.length) return { fout: `een vaste training stopt al op ${voorbij[0].tot}` };
  const schuift = reeksen.filter((r) => r.van !== datum && (r.van < datum || r.van === oud));
  const teVroeg = trainingen.filter((t) => t.datum < datum);
  // Wat iemand zelf verzette of afgelastte, blijft zoals het is.
  const vast = teVroeg.filter((t) => t.handmatig_gewijzigd);
  const weg = teVroeg.filter((t) => !t.handmatig_gewijzigd);
  return {
    oud,
    schuift,
    // Naar voren: dan ontbreken er trainingen, als de reeks al uitgeschreven was.
    vervroegd: schuift.filter((r) => r.van > datum),
    // Zonder antwoord verdwijnt ze; wie al antwoordde, hoort te zien dat ze niet doorgaat.
    wissen: weg.filter((t) => !t.antwoorden),
    afgelasten: weg.filter((t) => t.antwoorden && t.status !== 'afgelast'),
    behouden: vast,
  };
}
