// Wie een bericht over een ploeg krijgt: de spelers en de begeleiding, behalve wie
// het zelf stuurt. De ouders volgen vanzelf (verwittigen.js); hier staat enkel
// hoeveel het er zijn, en wie geen enkele mail kan krijgen.
//
// Voor een gewijzigde training (0.56.0) en voor een bericht van de coach (0.70.0).

import { meelezenSql } from './namens.js';

export async function ploegOntvangers(db, { team_guid, seizoen }, doorWie) {
  const rijen = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam,
                EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.team_guid = ?1 AND ts.seizoen = ?2) AS speler,
                CASE WHEN ${meelezenSql('p')} THEN 1 ELSE 0 END AS leest_mee,
                CASE WHEN p.email IS NULL OR p.email = '' THEN 0 ELSE 1 END AS mail
           FROM personen p
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.id <> ?3
            AND (EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.team_guid = ?1 AND ts.seizoen = ?2)
              OR EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = p.id AND r.team_guid = ?1 AND r.seizoen = ?2
                          AND r.rol IN ('COACH', 'COORD', 'PLOEGV')))
          ORDER BY p.voornaam, p.achternaam`
      )
      .bind(team_guid, seizoen, doorWie)
      .all()
  ).results ?? [];
  const ouders = (
    await db
      .prepare(
        `SELECT ok.kind_id, ok.ouder_id FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id
          WHERE o.actief = 1 AND o.is_testpersoon = 0 AND o.email <> ''
            AND ok.kind_id IN (SELECT value FROM json_each(?))`
      )
      .bind(JSON.stringify(rijen.filter((r) => r.leest_mee).map((r) => r.id)))
      .all()
  ).results ?? [];
  return { rijen, ouders };
}

/** Hoeveel ouders er meelezen bij deze mensen, en wie van hen geen mail kan krijgen. */
export function bereik({ rijen, ouders }) {
  const ids = new Set(rijen.map((r) => r.id));
  const van = ouders.filter((o) => ids.has(o.kind_id));
  const metOuder = new Set(van.map((o) => o.kind_id));
  return { rijen, ouders: new Set(van.map((o) => o.ouder_id)).size, zonder: rijen.filter((r) => !r.mail && !metOuder.has(r.id)) };
}
