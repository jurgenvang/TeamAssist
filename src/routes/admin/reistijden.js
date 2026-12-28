// De zalen waar er op verplaatsing gespeeld wordt, met de rijtijd (0.82.0).
//
// De app zoekt ze zelf op, maar een mens kan ze verbeteren: een brug die dicht is,
// een parking ver van de zaal, of gewoon geen sleutel voor de reisdienst. Wat een
// mens invult, blijft staan tot hij het leegmaakt.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { zoekReistijden } from '../../lib/reistijd.js';
import { instellingLezen } from './instellingen.js';

export const MAX_MINUTEN = 600;

/** GET /api/admin/reistijden */
export async function reistijdenTonen({ db, env, seizoen }) {
  const rijen = (
    await db
      .prepare(
        `SELECT r.acc_guid, r.naam, r.adres, r.minuten, r.bron, r.melding, count(DISTINCT w.wedstrijd_guid) AS wedstrijden
           FROM reistijden r JOIN wedstrijden w ON w.vbl_acc_guid = r.acc_guid AND w.thuis = 0 AND w.seizoen = ?
          GROUP BY r.acc_guid ORDER BY r.naam, r.acc_guid`
      )
      .bind(seizoen.code)
      .all()
  ).results ?? [];
  return json({ zalen: rijen, vertrekplaats: await instellingLezen(db, 'vertrekplaats', ''), sleutel: Boolean(env?.REISTIJD_SLEUTEL) });
}

/** POST /api/admin/reistijden { acc_guid, minuten } — null: de app mag ze weer zelf opzoeken. */
export async function reistijdBewaren({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const minuten = body.minuten ?? null;
  if (minuten !== null && !(Number.isInteger(minuten) && minuten >= 0 && minuten <= MAX_MINUTEN)) return fout(400, `geef een aantal minuten van 0 tot ${MAX_MINUTEN}`);
  const rij = await db.prepare(`SELECT naam, minuten FROM reistijden WHERE acc_guid = ?`).bind(String(body.acc_guid ?? '')).first();
  if (!rij) return fout(404, 'die zaal is niet gekend');
  await db
    .prepare(`UPDATE reistijden SET minuten = ?, bron = ?, vanaf = NULL, gezocht = NULL, melding = NULL WHERE acc_guid = ?`)
    .bind(minuten, minuten === null ? 'dienst' : 'club', body.acc_guid)
    .run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'rijtijd gewijzigd', details: `${rij.naam ?? body.acc_guid}: ${rij.minuten ?? 'onbekend'} → ${minuten ?? 'zelf opzoeken'}` });
  return json({ acc_guid: body.acc_guid, minuten });
}

/** POST /api/admin/reistijden/opzoeken — één ronde, zoals de geplande taak. */
export async function reistijdenOpzoeken({ db, env }) {
  try {
    return json({ uitslag: (await zoekReistijden({ db, env })).wacht });
  } catch (e) {
    return fout(502, String(e?.message ?? e));
  }
}
