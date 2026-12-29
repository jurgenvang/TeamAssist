// De code en de link in een aanmeldmail (M19, 0.96.0).
//
// - De code (zes cijfers) werkt enkel in de browser die erom vroeg: die kreeg bij het vragen
//   een geheim, `poging`. Een code die iemand je aan de telefoon ontfutselt, is dus niets waard.
// - De link werkt overal, maar pas na een klik: een mailprogramma dat links vooraf opent, meldt
//   zo niemand aan. In de browser van de poging mag die klik weg.
// - Code en link zijn elk één keer geldig. Op een iPhone opent de link Safari; de code
//   dient dan nog altijd in de app op het beginscherm.
//
// Hier staan enkel afdrukken. Die van de code gaat samen met `poging`: zes cijfers alleen zijn
// uit een afdruk zo teruggerekend.

import { afdruk, nieuwGeheim } from './sessies.js';

export const MINUTEN = 30;
export const POGINGEN = 5;
export const PER_KEER = 5;

/** Zes cijfers, elk even waarschijnlijk: de rest van de deling mag niets bevoordelen. */
export function nieuweCode() {
  const grens = Math.floor(2 ** 32 / 1e6) * 1e6;
  let n;
  do [n] = crypto.getRandomValues(new Uint32Array(1)); while (n >= grens);
  return String(n % 1e6).padStart(6, '0');
}

/** @param {'aanmelden'|'adres'} doel  'adres': een lid bewijst zijn nieuwe adres, zonder link */
export async function maakCode(db, { email, doel, persoonId = null, poging }) {
  const code = nieuweCode();
  const link = doel === 'aanmelden' ? nieuwGeheim() : null;
  await db
    .prepare(
      `INSERT INTO aanmeldcodes (email, doel, persoon_id, poging_hash, code_hash, link_hash, geldig_tot)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now', '+${MINUTEN} minutes'))`
    )
    .bind(email, doel, persoonId, await afdruk(poging), await afdruk(`${poging}:${code}`), link && (await afdruk(link)))
    .run();
  return { code, link };
}

const alsLijst = (pogingen) => (Array.isArray(pogingen) ? pogingen : []).filter((p) => typeof p === 'string' && p).slice(-PER_KEER);

/**
 * Klopt de code? Geeft { email, persoon_id }, of null. Telt eerst en kijkt dan: wie honderd
 * verzoeken tegelijk stuurt, krijgt er toch maar vijf.
 */
export async function gebruikCode(db, { code, pogingen, doel, persoonId = null }) {
  const lijst = alsLijst(pogingen);
  if (!/^\d{6}$/.test(String(code)) || !lijst.length) return null;
  const hashes = new Map(await Promise.all(lijst.map(async (p) => [await afdruk(p), p])));
  const rijen = (
    await db
      .prepare(
        `UPDATE aanmeldcodes SET pogingen = pogingen + 1
          WHERE poging_hash IN (SELECT value FROM json_each(?)) AND doel = ? AND persoon_id IS ? AND pogingen < ${POGINGEN} AND geldig_tot > datetime('now')
          RETURNING id, email, persoon_id, poging_hash, code_hash`
      )
      .bind(JSON.stringify([...hashes.keys()]), doel, persoonId)
      .all()
  ).results ?? [];
  for (const r of rijen) {
    if (r.code_hash !== (await afdruk(`${hashes.get(r.poging_hash)}:${code}`))) continue;
    return (await neem(db, r.id)) ? { email: r.email, persoon_id: r.persoon_id } : null;
  }
  return null;
}

/** Eén keer: van twee verzoeken tegelijk wint er één. */
const neem = async (db, id) => (await db.prepare(`DELETE FROM aanmeldcodes WHERE id = ?`).bind(id).run()).meta.changes > 0;

/**
 * De link. Zonder `bevestigd` en in een andere browser gebeurt er niets, en komt enkel het
 * adres terug, om op het scherm te zetten: zo ziet iemand het als hij zich met een link van een
 * ander zou aanmelden.
 * @returns {Promise<null | {email: string, vraag: boolean}>}
 */
export async function gebruikLink(db, { link, pogingen, bevestigd = false }) {
  if (typeof link !== 'string' || !link) return null;
  const hash = await afdruk(link);
  const rij = await db.prepare(`SELECT id, email, poging_hash FROM aanmeldcodes WHERE link_hash = ? AND geldig_tot > datetime('now')`).bind(hash).first();
  if (!rij) return null;
  const zelfde = (await Promise.all(alsLijst(pogingen).map(afdruk))).includes(rij.poging_hash);
  if (zelfde) return (await neem(db, rij.id)) ? { email: rij.email, vraag: false } : null;
  if (!bevestigd) return { email: rij.email, vraag: true };
  // Enkel de link is op: de code dient nog waar ze gevraagd werd.
  const uit = await db.prepare(`UPDATE aanmeldcodes SET link_hash = NULL WHERE id = ? AND link_hash = ?`).bind(rij.id, hash).run();
  return uit.meta.changes > 0 ? { email: rij.email, vraag: false } : null;
}
