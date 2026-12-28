// Andere activiteiten dan een training of wedstrijd (S4, 0.88.0): een ploegfeest,
// een stage, een vergadering, een tornooidag.
//
// Een begeleider maakt er een voor zijn eigen ploeg; clubbreed of voor een groep kan
// enkel wie het recht voor de hele club heeft (beslist door Jurgen, 28 december 2026).

export const DOELGROEPEN = ['ploegen', 'iedereen', 'begeleiding', 'officials'];

/** De voorwaarde dat persoon `p` bij activiteit `a` hoort (SQL). Een ouder hoort erbij via zijn kind. */
export function hoortBij(p, a) {
  return `(${a}.doelgroep = 'iedereen'
    OR (${a}.doelgroep = 'begeleiding' AND EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = ${p} AND r.seizoen = ${a}.seizoen AND r.rol IN ('COACH', 'COORD', 'PLOEGV')))
    OR (${a}.doelgroep = 'officials' AND EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = ${p} AND r.rol IN ('YO', 'YOPLUS')))
    OR (${a}.doelgroep = 'ploegen' AND (
          EXISTS (SELECT 1 FROM activiteit_ploegen ap JOIN team_spelers ts ON ts.team_guid = ap.team_guid AND ts.seizoen = ${a}.seizoen
                   WHERE ap.activiteit_id = ${a}.id AND ts.persoon_id = ${p})
          OR EXISTS (SELECT 1 FROM activiteit_ploegen ap JOIN rollen r ON r.team_guid = ap.team_guid AND r.seizoen = ${a}.seizoen
                      WHERE ap.activiteit_id = ${a}.id AND r.persoon_id = ${p} AND r.rol IN ('COACH', 'COORD', 'PLOEGV')))))`;
}

/** Iedereen die bij deze activiteit hoort, met zijn antwoord. */
export async function wieHoortBij(db, id) {
  return (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam, x.komt
           FROM activiteiten a JOIN personen p ON p.actief = 1 AND p.is_testpersoon = 0 AND ${hoortBij('p.id', 'a')}
           LEFT JOIN activiteit_antwoorden x ON x.activiteit_id = a.id AND x.persoon_id = p.id
          WHERE a.id = ? ORDER BY p.voornaam, p.achternaam`
      )
      .bind(id)
      .all()
  ).results ?? [];
}

/** Voor Mijn agenda: de activiteiten van deze mensen vanaf een dag, een rij per persoon. */
export async function activiteitenVan(db, personen, seizoen, vanaf) {
  return (
    await db
      .prepare(
        `SELECT a.id, a.naam, a.datum, a.tot, a.begin, a.einde, a.plaats, a.uitleg, a.antwoord, a.status, p.id AS persoon_id, x.komt
           FROM activiteiten a JOIN personen p ON p.id IN (SELECT value FROM json_each(?1)) AND p.actief = 1 AND ${hoortBij('p.id', 'a')}
           LEFT JOIN activiteit_antwoorden x ON x.activiteit_id = a.id AND x.persoon_id = p.id
          WHERE a.seizoen = ?2 AND coalesce(a.tot, a.datum) >= ?3 ORDER BY a.datum, a.begin`
      )
      .bind(JSON.stringify(personen), seizoen, vanaf)
      .all()
  ).results ?? [];
}
