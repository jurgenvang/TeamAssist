// Wie een taak doet bij een wedstrijd van zijn eigen ploeg, is er (Jurgen, 0.98.6).
//
// Dat staat als gewoon antwoord 'aanwezig' bij de wedstrijd: zo hoeft geen lijst van de
// coach, geen herinnering en geen telling iets van taken te weten. Een ouder die niet in
// de ploeg zit, krijgt geen vraag en dus ook geen antwoord.
//
// Een antwoord dat van de taak komt, draagt haar tijdstip. Enkel zo'n antwoord gaat weer weg
// als de taak weggaat; wat iemand zelf antwoordde, blijft. Wie een probleem met zijn taak
// meldde, mag weer zelf zeggen dat hij niet komt.

import { BEKENDE_CATEGORIEEN } from './categorie.js';
import { takenVoorWedstrijd } from './wedstrijdtaken.js';

const INVOEGEN = `INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_door, opgave_tijdstip)
  SELECT 'wedstrijd', w.id, w.team_guid, w.seizoen, k.persoon_id, 'SPELER', 'aanwezig', k.persoon_id, k.toegewezen_tijdstip
    FROM wedstrijden w JOIN wedstrijdtaken k ON k.wedstrijd_id = w.id AND k.probleem_gemeld = 0
    JOIN team_spelers ts ON ts.persoon_id = k.persoon_id AND ts.team_guid = w.team_guid AND ts.seizoen = w.seizoen`;
const BIJWERKEN = `ON CONFLICT (soort, activiteit_id, persoon_id) DO UPDATE
    SET opgave_status = 'aanwezig', opgave_reden = NULL, opgave_toelichting = NULL,
        opgave_door = excluded.opgave_door, opgave_tijdstip = excluded.opgave_tijdstip, afwezigheid_id = NULL`;

/** Na het opnemen of aanduiden: ook wie eerst afzei, komt nu. */
export const zetAanwezig = (db, taakId) =>
  db.prepare(`${INVOEGEN} WHERE k.id = ? ${BIJWERKEN} WHERE aanwezigheden.opgave_status IS NOT 'aanwezig'`).bind(taakId).run();

/** Voor de taak weggaat: het antwoord dat van haar kwam, gaat mee, en de vraag staat weer open. */
export const haalAanwezigWeg = (db, taakId) =>
  db
    .prepare(
      `UPDATE aanwezigheden SET opgave_status = NULL, opgave_door = NULL, opgave_tijdstip = NULL
        WHERE soort = 'wedstrijd' AND opgave_status = 'aanwezig'
          AND (activiteit_id, persoon_id, opgave_tijdstip) = (SELECT wedstrijd_id, persoon_id, toegewezen_tijdstip FROM wedstrijdtaken WHERE id = ?)`
    )
    .bind(taakId)
    .run();

/** De taak die iemand bij deze wedstrijd doet, of null. */
export const eigenTaak = async (db, wedstrijdId, persoonId) =>
  (await db.prepare(`SELECT taak FROM wedstrijdtaken WHERE wedstrijd_id = ? AND persoon_id = ? AND probleem_gemeld = 0`).bind(wedstrijdId, persoonId).first())?.taak ?? null;

/**
 * Na elke ophaling: klopt wat er bij de komende wedstrijden staat?
 *  - thuis wordt uit, of omgekeerd: dan zijn er andere taken nodig. Enkel een taak waar
 *    niemand voor staat, verdwijnt; over de rest beslist de begeleiding;
 *  - wie een taak heeft en nog niet antwoordde, staat op aanwezig.
 */
export async function werkTakenBij(db, seizoen, guids, vandaag) {
  const nodig = BEKENDE_CATEGORIEEN.flatMap((c) => [0, 1].flatMap((thuis) => takenVoorWedstrijd({ categorie: c, thuis: thuis === 1 }).map((t) => ({ c, thuis, t }))));
  const DEEL = `FROM json_each(?1)`;
  const KOMEND = `w.seizoen = ?2 AND w.team_guid IN (SELECT value FROM json_each(?3)) AND w.datum >= ?4 AND w.bij_bond = 1`;
  const uit = await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO wedstrijdtaken (wedstrijd_id, taak)
         SELECT w.id, json_extract(n.value, '$.t') ${DEEL} n
           JOIN teams tm ON tm.categorie = json_extract(n.value, '$.c') AND tm.seizoen = ?2 AND tm.gevolgd = 1
           JOIN wedstrijden w ON w.team_guid = tm.guid AND w.thuis = json_extract(n.value, '$.thuis')
          WHERE ${KOMEND}`
      )
      .bind(JSON.stringify(nodig), seizoen, JSON.stringify(guids), vandaag),
    db
      .prepare(
        `DELETE FROM wedstrijdtaken WHERE persoon_id IS NULL AND id IN (
           SELECT k.id FROM wedstrijden w JOIN teams tm ON tm.guid = w.team_guid AND tm.seizoen = w.seizoen JOIN wedstrijdtaken k ON k.wedstrijd_id = w.id
            WHERE ${KOMEND} AND tm.categorie IN (SELECT json_extract(value, '$.c') ${DEEL})
              AND NOT EXISTS (SELECT 1 ${DEEL} n WHERE json_extract(n.value, '$.c') = tm.categorie AND json_extract(n.value, '$.thuis') = w.thuis AND json_extract(n.value, '$.t') = k.taak))`
      )
      .bind(JSON.stringify(nodig), seizoen, JSON.stringify(guids), vandaag),
    db
      .prepare(`${INVOEGEN} WHERE w.seizoen = ?1 AND w.team_guid IN (SELECT value FROM json_each(?2)) AND w.datum >= ?3 AND w.bij_bond = 1 ${BIJWERKEN} WHERE aanwezigheden.opgave_status IS NULL`)
      .bind(seizoen, JSON.stringify(guids), vandaag),
  ]);
  const [erbij, weg, aanwezig] = uit.map((u) => u.meta?.changes ?? 0);
  return { erbij, weg, aanwezig };
}
