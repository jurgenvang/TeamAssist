// Wie heeft welke rol? (0.76.0)

import { json } from '../../lib/http.js';

/**
 * GET /api/admin/rollen — de gegeven rollen van dit seizoen, met wie ze heeft.
 *
 * Speler en ouder zijn geen rollen die iemand geeft: die volgen uit de ploeg en
 * uit de koppeling met een kind. Van hen enkel het aantal; de namen staan bij
 * Personen. Wie op te verwijderen staat, kan niet aanmelden en telt niet mee.
 */
export async function rollenTonen({ db, seizoen }) {
  const [gegeven, telling] = await Promise.all([
    db.prepare(
      `SELECT r.rol, p.id, p.voornaam, p.achternaam, ifnull(t.naam_kort, t.naam) AS ploeg
         FROM rollen r
         JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
         LEFT JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen
        WHERE r.seizoen IS NULL OR r.seizoen = ?1
        ORDER BY ploeg, lower(p.achternaam), lower(p.voornaam), p.id`
    ).bind(seizoen.code).all(),
    db.prepare(
      `SELECT (SELECT count(DISTINCT ts.persoon_id) FROM team_spelers ts
                 JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
                WHERE ts.seizoen = ?1 AND (ts.bij_bond = 1 OR ts.bron = 'club')) AS spelers,
              (SELECT count(DISTINCT ok.ouder_id) FROM ouder_kind ok
                 JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0
                 JOIN personen k ON k.id = ok.kind_id AND k.actief = 1 AND k.is_testpersoon = 0) AS ouders`
    ).bind(seizoen.code).all(),
  ]);
  return json({ rollen: gegeven.results ?? [], tellingen: { SPELER: telling.results[0].spelers, OUVO: telling.results[0].ouders } });
}
