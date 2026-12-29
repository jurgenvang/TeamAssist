// Waar ben je aangemeld? (S69, 0.96.0)
//
// Een aanmelding blijft een jaar geldig. Wie zijn gsm kwijt is, of zich ooit op de computer van een
// ander aanmeldde, meldt dat toestel hier zelf af. Enkel voor jezelf: de routes zijn `enkelZelf`.

import { fout, json, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { sluitSessies } from '../lib/sessies.js';

/** GET /api/mij/toestellen */
export async function toestellenTonen({ db, persoon, sessie }) {
  const { results = [] } = await db
    .prepare(
      `SELECT id, toestel, gemaakt AS sinds, laatst_gezien AS laatst, id = ?2 AS dit, push_endpoint IS NOT NULL AS meldingen
         FROM sessies WHERE persoon_id = ?1 AND geldig_tot > datetime('now') ORDER BY dit DESC, laatst_gezien DESC, id`
    )
    .bind(persoon.id, sessie ?? '')
    .all();
  return json({ toestellen: results.map((r) => ({ ...r, dit: r.dit === 1, meldingen: r.meldingen === 1 })) });
}

/** POST /api/mij/toestellen/afmelden  { id } één toestel, of { andere: true } alles behalve dit */
export async function toestelAfmelden({ db, persoon, sessie, request }) {
  const { id, andere } = (await leesJson(request)) ?? {};
  if (andere !== true && typeof id !== 'string') return fout(400, 'welk toestel?');
  // Diende daar Face ID of een vingerafdruk (0.98.0), dan mag ook dat er niet meer binnen.
  await (andere === true
    ? db.prepare(`DELETE FROM passkeys WHERE persoon_id = ?1 AND sessie_id IN (SELECT id FROM sessies WHERE persoon_id = ?1 AND id <> ?2)`).bind(persoon.id, sessie ?? '')
    : db.prepare(`DELETE FROM passkeys WHERE persoon_id = ?1 AND sessie_id = ?2`).bind(persoon.id, id)).run();
  const weg = andere === true
    ? await sluitSessies(db, 'persoon_id = ? AND id <> ?', persoon.id, sessie ?? '')
    : await sluitSessies(db, 'persoon_id = ? AND id = ?', persoon.id, id);
  if (weg) await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: 'toestel op afstand afgemeld', details: `${weg}` });
  return json({ afgemeld: weg });
}
