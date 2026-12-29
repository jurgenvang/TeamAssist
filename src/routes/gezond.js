// Leeft de app nog? (C35, 0.88.0) Voor een dienst van buitenaf die elke paar minuten
// kijkt en mailt als er geen antwoord komt: ligt de app plat, dan kan ze dat zelf niet
// meer zeggen. Zegt niets over de club of haar leden.

import { json } from '../lib/http.js';
import { HARTSLAG } from '../lib/hartslag.js';

/** GET /api/gezond: 200 als de databank antwoordt en de geplande taken nog lopen, anders 503. */
export async function gezond({ db }) {
  try {
    // De hartslag loopt elk uur. Twee gemiste uren is een storing, één kan een vertraging zijn.
    const laatste = await db.prepare(`SELECT max(gestart) >= datetime('now', '-150 minutes') AS ok, count(*) AS n FROM (SELECT gestart FROM taak_runs WHERE taak = '${HARTSLAG}' ORDER BY id DESC LIMIT 1)`).first();
    // Een verse installatie had nog geen enkele ronde.
    const taken = laatste.n === 0 || laatste.ok === 1;
    return json({ databank: true, geplande_taken: taken }, taken ? 200 : 503);
  } catch {
    return json({ databank: false }, 503);
  }
}
