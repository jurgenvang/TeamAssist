// Is dit e-mailadres, of dit gsm-nummer, echt van deze persoon? (S104, 0.108.0)
//
// Niemand moet iets bevestigen, en alles werkt ook zonder. Een beheerder ziet het op de fiche, en kan
// het vragen. Wie zich met een adres aanmeldt, bewees het daarmee al; hetzelfde voor een code per sms.
//
// Een antwoord hoort bij één adres of nummer (`waarde`). Wijzigt dat, langs welke weg ook, dan telt
// het oude antwoord vanzelf niet meer.

import { GSM_KAAL, gsmNummer } from './gsm.js';

export const DAGEN = 7;

const bewezen = (soort, waarde) =>
  `EXISTS (SELECT 1 FROM contactbewijzen cb WHERE cb.persoon_id = p.id AND cb.soort = '${soort}' AND cb.stand = 'ja' AND cb.waarde = ${waarde})`;
/** Voorwaarden voor een rij `p` uit personen. */
export const EMAIL_BEVESTIGD = bewezen('email', 'lower(p.email)');
export const GSM_BEVESTIGD = bewezen('gsm', GSM_KAAL);
/** 'Dit ben ik niet': het adres verdween van de fiche, en er kwam nog geen ander. */
export const ADRES_GEWEIGERD = `p.email IS NULL AND EXISTS (SELECT 1 FROM contactbewijzen cb WHERE cb.persoon_id = p.id AND cb.soort = 'email' AND cb.stand = 'nee')`;

const waardeVan = (persoon, soort) => (soort === 'email' ? String(persoon.email ?? '').toLowerCase() || null : gsmNummer(persoon.tel_gsm));

/** De opdracht die een adres of nummer als bevestigd zet. */
export const bevestigd = (db, persoonId, soort, waarde) => db
  .prepare(
    `INSERT INTO contactbewijzen (persoon_id, soort, waarde, stand, beantwoord_op) VALUES (?1, ?2, ?3, 'ja', datetime('now'))
     ON CONFLICT (persoon_id, soort) DO UPDATE SET waarde = excluded.waarde, stand = 'ja', beantwoord_op = excluded.beantwoord_op, link_hash = NULL, geldig_tot = NULL
      WHERE contactbewijzen.stand <> 'ja' OR contactbewijzen.waarde <> excluded.waarde`
  )
  .bind(persoonId, soort, waarde);

/**
 * Hoe staat het ervoor? Per soort { stand: 'ja'|'gevraagd'|null, op }, en `geweigerd` met het adres
 * dat niet van deze persoon bleek.
 */
export async function standVan(db, persoon) {
  const rijen = (await db.prepare(`SELECT soort, waarde, stand, gevraagd_op, beantwoord_op, geldig_tot > datetime('now') AS open FROM contactbewijzen WHERE persoon_id = ?`).bind(persoon.id).all()).results ?? [];
  const uit = { email: null, gsm: null, geweigerd: null };
  for (const r of rijen) {
    if (r.stand === 'nee') {
      if (!persoon.email) uit.geweigerd = { email: r.waarde, op: r.beantwoord_op };
    } else if (r.waarde === waardeVan(persoon, r.soort) && (r.stand === 'ja' || r.soort === 'gsm' || r.open)) {
      uit[r.soort] = { stand: r.stand, op: r.stand === 'ja' ? r.beantwoord_op : r.gevraagd_op };
    }
  }
  return uit;
}

/** Veel tegelijk als 'gevraagd' zetten: [{ id, waarde, link_hash? }]. Wat al bevestigd is, blijft dat. */
export const zetGevraagd = (db, soort, rijen, door) => db
  .prepare(
    `INSERT INTO contactbewijzen (persoon_id, soort, waarde, stand, gevraagd_op, gevraagd_door, link_hash, geldig_tot)
     SELECT json_extract(value, '$.id'), ?2, json_extract(value, '$.waarde'), 'gevraagd', datetime('now'), ?3, json_extract(value, '$.link_hash'), datetime('now', '+${DAGEN} days') FROM json_each(?1) WHERE true
     ON CONFLICT (persoon_id, soort) DO UPDATE SET waarde = excluded.waarde, stand = 'gevraagd', gevraagd_op = excluded.gevraagd_op, gevraagd_door = excluded.gevraagd_door,
       beantwoord_op = NULL, link_hash = excluded.link_hash, geldig_tot = excluded.geldig_tot
      WHERE contactbewijzen.stand <> 'ja' OR contactbewijzen.waarde <> excluded.waarde`
  )
  .bind(JSON.stringify(rijen), soort, door)
  .run();
