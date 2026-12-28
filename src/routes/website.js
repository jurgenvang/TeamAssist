// De kalender op de website van de club (C17, 0.88.0): publiek, en pas als een beheerder
// het aanzet. Enkel wat ook op de site van de bond staat: datum, ploegen, zaal en uitslag.
// Nooit iemand bij naam, en geen trainingen: waar kinderen wekelijks zijn, hoort niet op straat.

import { fout, json } from '../lib/http.js';
import { brusselDatum, plusDagen } from '../lib/klok.js';
import { instellingLezen } from './admin/instellingen.js';

export const TERUG = 7;
export const VOORUIT = 28;

/** GET /api/website/wedstrijden?ploeg= */
export async function websiteWedstrijden({ db, request }) {
  if ((await instellingLezen(db, 'website_kalender', '0')) !== '1') return fout(404, 'deze kalender staat uit');
  const ploeg = new URL(request.url).searchParams.get('ploeg');
  const vandaag = brusselDatum();
  const { results = [] } = await db.prepare(
    `SELECT w.datum, w.begin, w.thuis, w.tegenstander, w.locatie_tekst AS plaats, w.uitslag, w.status, coalesce(t.naam_kort, t.naam) AS ploeg
       FROM wedstrijden w
       JOIN seizoenen s ON s.code = w.seizoen AND s.actief = 1
       JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen AND t.gevolgd = 1
      WHERE w.bij_bond = 1 AND w.bron = 'vbl' AND w.datum BETWEEN ?1 AND ?2 AND (?3 IS NULL OR t.guid = ?3)
      ORDER BY w.datum, w.begin, ploeg LIMIT 500`
  ).bind(plusDagen(vandaag, -TERUG), plusDagen(vandaag, VOORUIT), ploeg).all();
  const uit = json({ club: await instellingLezen(db, 'clubnaam', ''), vandaag, wedstrijden: results });
  // Elke bezoeker van de clubwebsite haalt dit op: vijf minuten hetzelfde antwoord volstaat.
  uit.headers.set('cache-control', 'public, max-age=300');
  return uit;
}
