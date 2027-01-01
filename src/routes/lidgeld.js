// Lidgeld, zoals een lid of een ouder het ziet (C65 en C66, 0.104.0).
//
// Enkel als de club het aanzette. Een lid ziet het zijne als het zeker achttien is, een ouder dat
// van elk gekoppeld kind. Wie minderjarig is, ziet hier niets: dat is voor zijn ouders.

import { json } from '../lib/http.js';
import { epcTekst, ibanMooi, lidgelden, zietHetZelf, zorgVoorRijen } from '../lib/lidgeld.js';
import { lidgeldStand } from './admin/lidgeld.js';

/** Voor wie deze persoon het lidgeld mag zien. */
async function voorWie(db, persoon) {
  const { results = [] } = await db.prepare(`SELECT kind_id FROM ouder_kind WHERE ouder_id = ?`).bind(persoon.id).all();
  return [...(zietHetZelf(persoon) ? [persoon.id] : []), ...results.map((r) => r.kind_id)];
}

/** GET /api/lidgeld */
export async function mijnLidgeld({ db, persoon, seizoen }) {
  const stand = await lidgeldStand(db);
  if (!stand.aan) return json({ aan: false, leden: [] });
  const ids = await voorWie(db, persoon);
  if (ids.length) await zorgVoorRijen(db, seizoen.code, ids);
  const rijen = ids.length ? await lidgelden(db, seizoen.code, ids) : [];
  return json({
    aan: true, seizoen: seizoen.naam, begunstigde: stand.begunstigde, iban: ibanMooi(stand.iban),
    leden: rijen
      .sort((a, b) => (b.persoon_id === persoon.id) - (a.persoon_id === persoon.id))
      .map((l) => {
        const open = Math.max(0, (l.bedrag_cent ?? 0) - l.betaald_cent);
        return {
          naam: l.naam, ploegen: l.ploegen, bedrag_cent: l.bedrag_cent, betaald_cent: l.betaald_cent, open_cent: open, status: l.status, mededeling: l.mededeling,
          betalingen: l.betalingen.map(({ datum, cent }) => ({ datum, cent })),
          // Het bedrag in de code komt van hier, nooit van het scherm.
          qr: open ? epcTekst({ begunstigde: stand.begunstigde, iban: stand.iban, cent: open, mededeling: l.mededeling }) : null,
        };
      }),
  });
}

/** Staat Lidgeld in het menu? */
export async function heeftLidgeld(db, persoon, seizoen) {
  if (!(await lidgeldStand(db)).aan) return false;
  return Boolean(await db.prepare(
    `SELECT 1 AS ja FROM lidgelden l WHERE l.seizoen = ?2
        AND (l.eigen_bedrag_cent IS NOT NULL OR EXISTS (SELECT 1 FROM lidgeld_betalingen b WHERE b.lidgeld_id = l.id))
        AND (l.persoon_id = ?1 AND ?3 OR l.persoon_id IN (SELECT kind_id FROM ouder_kind WHERE ouder_id = ?1))
     UNION ALL
     SELECT 1 FROM team_spelers ts JOIN lidgeld_bedragen b ON b.seizoen = ts.seizoen AND b.team_guid = ts.team_guid
      WHERE ts.seizoen = ?2 AND (ts.bij_bond = 1 OR ts.bron = 'club') AND (ts.persoon_id = ?1 AND ?3 OR ts.persoon_id IN (SELECT kind_id FROM ouder_kind WHERE ouder_id = ?1)) LIMIT 1`
  ).bind(persoon.id, seizoen, zietHetZelf(persoon) ? 1 : 0).first());
}
