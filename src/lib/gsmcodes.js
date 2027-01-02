// Een code per sms (S123, 0.108.0): om je aan te melden, of om je nummer te bevestigen.
//
// Zoals de code uit een mail (aanmeldcodes.js): zes cijfers, een half uur, vijf pogingen, één keer,
// en enkel in de browser die erom vroeg. Er is geen link: een sms met een link is net wat
// oplichters sturen, en zo leert niemand erop tikken.
//
// Wie er binnen mag, staat op één plaats: wieMetGsm().

import { MINUTEN, PER_KEER, POGINGEN, nieuweCode } from './aanmeldcodes.js';
import { EMAIL_BEVESTIGD } from './contactbewijs.js';
import { GSM_KAAL, schrijfwijzen } from './gsm.js';
import { isMinderjarig } from './namens.js';
import { BEHEERROLLEN } from './rechten.js';
import { afdruk } from './sessies.js';
import { TAAL_GEKEND } from './taal.js';

export const WACHTTIJD_SECONDEN = 60;

/** Geeft de code, of null als er voor dit nummer net nog een vertrok. In één opdracht: twee tikken geven één sms. */
export async function maakGsmcode(db, { gsm, doel, persoonId = null, poging }) {
  const code = nieuweCode();
  const uit = await db
    .prepare(
      `INSERT INTO gsmcodes (gsm, doel, persoon_id, poging_hash, code_hash, geldig_tot)
       SELECT ?1, ?2, ?3, ?4, ?5, datetime('now', '+${MINUTEN} minutes')
        WHERE NOT EXISTS (SELECT 1 FROM gsmcodes WHERE gsm = ?1 AND gemaakt > datetime('now', '-${WACHTTIJD_SECONDEN} seconds'))`
    )
    .bind(gsm, doel, persoonId, await afdruk(poging), await afdruk(`${poging}:${code}`))
    .run();
  return uit.meta.changes > 0 ? code : null;
}

/** De sms vertrok niet: dan mag iemand het meteen opnieuw proberen. */
export const vergeetGsmcode = async (db, poging) => db.prepare(`DELETE FROM gsmcodes WHERE poging_hash = ?`).bind(await afdruk(poging)).run();

/**
 * Klopt de code? Geeft { id, gsm }, of null. Telt eerst en kijkt dan, zoals gebruikCode().
 * De code blijft nog geldig: pas neemGsmcode() maakt ze op.
 */
export async function keurGsmcode(db, { code, pogingen, doel, persoonId = null }) {
  const lijst = (Array.isArray(pogingen) ? pogingen : []).filter((p) => typeof p === 'string' && p).slice(-PER_KEER);
  if (!/^\d{6}$/.test(String(code)) || !lijst.length) return null;
  const hashes = new Map(await Promise.all(lijst.map(async (p) => [await afdruk(p), p])));
  const rijen = (
    await db
      .prepare(
        `UPDATE gsmcodes SET pogingen = pogingen + 1
          WHERE poging_hash IN (SELECT value FROM json_each(?)) AND doel = ? AND persoon_id IS ? AND pogingen < ${POGINGEN} AND geldig_tot > datetime('now')
          RETURNING id, gsm, poging_hash, code_hash`
      )
      .bind(JSON.stringify([...hashes.keys()]), doel, persoonId)
      .all()
  ).results ?? [];
  for (const r of rijen) if (r.code_hash === (await afdruk(`${hashes.get(r.poging_hash)}:${code}`))) return { id: r.id, gsm: r.gsm };
  return null;
}

/** Eén keer: van twee verzoeken tegelijk wint er één. */
export const neemGsmcode = async (db, id) => (await db.prepare(`DELETE FROM gsmcodes WHERE id = ?`).bind(id).run()).meta.changes > 0;

/** De code klopte, maar eerst moet nog gekozen worden wie het is: dat telt niet als een poging. */
export const geefPogingTerug = (db, id) => db.prepare(`UPDATE gsmcodes SET pogingen = max(pogingen - 1, 0) WHERE id = ?`).bind(id).run();

/**
 * Wie mag zich met dit nummer aanmelden? Geeft { mensen, kiezen }.
 *
 * - Niet wie iets beheert: een nummer is over te nemen, en een sms mee te lezen op een vergrendeld
 *   scherm. Wie bij gegevens van anderen kan, meldt zich aan met zijn e-mail of Face ID.
 * - Niet wie zijn e-mailadres al gebruikte of bevestigde, of Face ID instelde: die heeft iets beters.
 * - Staat het nummer bij een volwassene, dan komt een kind er niet mee binnen. Zonder geboortedatum
 *   is iemand volwassen, tenzij hij als kind gekoppeld is.
 * - Bij meer kinderen met hetzelfde nummer weten we niet wie het is: dan niemand.
 */
export async function wieMetGsm(db, gsm) {
  const rijen = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam, p.geboortedatum, p.taal, ${TAAL_GEKEND} AS taal_gekend, ${EMAIL_BEVESTIGD} AS mail_ok,
                EXISTS (SELECT 1 FROM passkeys k WHERE k.persoon_id = p.id AND k.email IN (lower(p.email), 'gsm:' || ?2)) AS sleutel,
                EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = p.id AND r.rol IN (${BEHEERROLLEN.map((r) => `'${r}'`).join(', ')})) AS beheert,
                EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.kind_id = p.id) AS is_kind
           FROM personen p
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.tel_gsm IS NOT NULL AND ${GSM_KAAL} IN (SELECT value FROM json_each(?1))
          ORDER BY p.voornaam, p.achternaam`
      )
      .bind(JSON.stringify(schrijfwijzen(gsm)), gsm)
      .all()
  ).results ?? [];
  const minderjarig = (p) => (p.geboortedatum ? isMinderjarig(p.geboortedatum) : p.is_kind === 1);
  const groot = rijen.filter((p) => !minderjarig(p));
  const tellen = groot.length ? groot : rijen.length === 1 ? rijen : [];
  return { mensen: tellen.filter((p) => !p.mail_ok && !p.sleutel && !p.beheert), kiezen: tellen.length > 1 };
}
