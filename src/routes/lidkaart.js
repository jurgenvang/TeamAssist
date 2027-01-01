// De digitale lidkaart (C32, 0.88.0): wie dit seizoen in een ploeg speelt, en de kinderen
// van een ouder. Naam, lidnummer, ploeg en seizoen; geen geboortedatum of adres, want een
// kaart toon je aan anderen.

import { json } from '../lib/http.js';
import { instellingLezen } from './admin/instellingen.js';

// Wie de bond uit de ploeg haalde, blijft in de tabel staan maar heeft geen kaart meer (0.96.0).
const IN_DE_PLOEG = `(ts.bij_bond = 1 OR ts.bron = 'club')`;

/** GET /api/mij/lidkaart */
export async function lidkaart({ db, persoon, seizoen }) {
  const { results = [] } = await db.prepare(
    `SELECT p.id, p.voornaam, p.achternaam, p.lid_nr, coalesce(t.naam_kort, t.naam) AS ploeg
       FROM team_spelers ts
       JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1
       JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
      WHERE ts.seizoen = ?2 AND ${IN_DE_PLOEG} AND (p.id = ?1 OR p.id IN (SELECT kind_id FROM ouder_kind WHERE ouder_id = ?1))
      ORDER BY p.id <> ?1, p.voornaam, p.id, ploeg`
  ).bind(persoon.id, seizoen.code).all();
  const kaarten = new Map();
  for (const r of results) {
    if (!kaarten.has(r.id)) kaarten.set(r.id, { naam: `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim(), lid_nr: r.lid_nr ?? null, ploegen: [] });
    kaarten.get(r.id).ploegen.push(r.ploeg);
  }
  return json({ club: await instellingLezen(db, 'clubnaam', ''), seizoen: seizoen.naam, kaarten: [...kaarten.values()] });
}

/** Staat de lidkaart in het menu? Enkel als de club ze aanzette (S105, 0.103.0). */
export async function heeftLidkaart(db, persoonId, seizoen) {
  if ((await instellingLezen(db, 'lidkaart_tonen', '0')) !== '1') return false;
  return Boolean(await db.prepare(
    `SELECT 1 AS ja FROM team_spelers ts WHERE seizoen = ?2 AND ${IN_DE_PLOEG} AND (persoon_id = ?1 OR persoon_id IN (SELECT kind_id FROM ouder_kind WHERE ouder_id = ?1)) LIMIT 1`
  ).bind(persoonId, seizoen).first());
}
