// Hulp voor de tests: iemand aanmelden zoals de app het doet, met een rij in `sessies`.
//
// `koekje(db, email)` geeft de waarde voor de kop `cookie`. Hoort het adres bij een actieve persoon,
// dan is de sessie van hem; anders is het er een zonder persoon (de platformbeheerder).

import { createHash } from 'node:crypto';
import { COOKIE } from '../src/lib/sessies.js';

export const hash = (tekst) => createHash('sha256').update(tekst).digest('hex');

export function koekje(db, email, { toestel = null } = {}) {
  const geheim = `geheim-van-${email}${toestel ?? ''}`;
  const persoon = db._sqlite.prepare(`SELECT id FROM personen WHERE lower(email) = ? AND actief = 1`).get(email);
  db._sqlite
    .prepare(`INSERT INTO sessies (id, sleutel_hash, email, persoon_id, toestel, geldig_tot) VALUES (?, ?, ?, ?, ?, datetime('now', '+1 day')) ON CONFLICT (id) DO UPDATE SET persoon_id = excluded.persoon_id`)
    .run(`s-${email}${toestel ?? ''}`, hash(geheim), email, persoon?.id ?? null, toestel);
  return `${COOKIE}=${geheim}`;
}
