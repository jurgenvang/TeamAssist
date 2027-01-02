// De Youth Official Mentor (S128, 0.113.0): iemand die tijdens een wedstrijd de
// youth officials begeleidt.
//
// Beslist door Jurgen op 2 januari 2027: een eigen rol, hoogstens één mentor per
// wedstrijd, en één bedrag per wedstrijd dat apart instelbaar is en apart in de
// berekening staat.
//
// In eigen tabellen en niet als derde official in `officials_aanduidingen`: overal
// waar geteld wordt hoeveel scheidsrechters er nog nodig zijn (het automatisch
// aanvullen, de woensdagregel, het bericht aan de ploegen), zou een mentor anders een
// plaats innemen. Waar een mentor wel meetelt (agenda, herinnering, botsing,
// vergoeding), leest de query OP_WEDSTRIJD hieronder.

//
// Hier enkel wat andere delen nodig hebben, zonder routes.js: anders wachten die twee op
// elkaar. De routes staan in mentor-routes.js.

/** De regel in officials_categorieen met het bedrag voor een mentor. */
export const MENTOR_CAT = 'MENTOR';

/** Wie er op een wedstrijd staat, official of mentor. Vrijgeven van een mentor wist zijn rij. */
export const OP_WEDSTRIJD = `(SELECT wedstrijd_id, persoon_id, status, 0 AS mentor FROM officials_aanduidingen
          UNION ALL SELECT wedstrijd_id, persoon_id, 'toegewezen', 1 FROM officials_mentors)`;

/** Het spoor van wat al in een afgesloten maand zat, van officials en mentors samen. */
export const VERWERKT = `(SELECT wedstrijd_guid, persoon_id, maand, cat_code, tarief_cent, aantal, 0 AS mentor FROM officials_vergoeding_verwerkt
          UNION ALL SELECT wedstrijd_guid, persoon_id, maand, '${MENTOR_CAT}', tarief_cent, aantal, 1 FROM officials_mentor_verwerkt)`;

export const naamVan = (p) => `${p.voornaam} ${p.achternaam}`.trim();

/** De mentor per komende wedstrijd, met zijn gsm als hij die deelt. */
export async function mentorsVanaf(db, seizoen, van, tot = '9999-12-31') {
  const r = await db
    .prepare(
      `SELECT m.wedstrijd_id, p.id, p.voornaam, p.achternaam, p.tel_gsm, coalesce(v.gsm_delen, 1) AS gsm_delen
         FROM officials_mentors m
         JOIN personen p ON p.id = m.persoon_id
         JOIN wedstrijden w ON w.id = m.wedstrijd_id
         LEFT JOIN officials_voorkeuren v ON v.persoon_id = p.id
        WHERE w.seizoen = ? AND w.datum BETWEEN ? AND ?`
    )
    .bind(seizoen, van, tot)
    .all();
  return new Map((r.results ?? []).map((x) => [x.wedstrijd_id, { id: x.id, naam: naamVan(x), gsm: x.gsm_delen === 1 ? x.tel_gsm || null : null }]));
}

/** Waar iemand rond die dag mentor is, in de vorm waarmee regels.js botsingen zoekt. */
export async function mentorRond(db, persoonId, datum) {
  const r = await db
    .prepare(
      `SELECT w.id, w.datum, w.begin AS uur, w.vbl_acc_guid AS accGuid, coalesce(t.naam_kort, t.naam) AS ploeg
         FROM officials_mentors m
         JOIN wedstrijden w ON w.id = m.wedstrijd_id
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
        WHERE m.persoon_id = ? AND w.bij_bond = 1 AND w.datum BETWEEN date(?, '-1 day') AND date(?, '+1 day')`
    )
    .bind(persoonId, datum, datum)
    .all();
  return (r.results ?? []).map(alsMentorBezetting);
}

// Een eigen id: conflicten() slaat de wedstrijd zelf over, en wie er mentor is, kan ze niet ook fluiten.
export const alsMentorBezetting = (x) => ({ ...x, id: `mentor-${x.id}`, ploeg: `${x.ploeg ?? ''} (als mentor)`.trim() });

/** Is deze persoon mentor van deze wedstrijd? */
export const isMentorVan = async (db, wedstrijdId, persoonId) =>
  Boolean(await db.prepare(`SELECT 1 AS ja FROM officials_mentors WHERE wedstrijd_id = ? AND persoon_id = ?`).bind(wedstrijdId, persoonId).first());

/** Fluit of begeleidt deze persoon? Dan heeft hij herinneringen en een agendalink in te stellen. */
export const heeftBeschikbaarheden = (rechten) => rechten.mag('officials.opgeven') || rechten.mag('officials.begeleiden');

/** De komende wedstrijden waar iemand mentor is, voor zijn agendalink. */
export async function mentorAgenda(db, persoonId, van) {
  const r = await db
    .prepare(
      `SELECT w.wedstrijd_guid AS guid, w.datum, w.begin AS uur, t.naam AS thuis, coalesce(w.tegenstander, '?') AS uit, w.locatie_tekst AS locatie
         FROM officials_mentors m
         JOIN wedstrijden w ON w.id = m.wedstrijd_id
         JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
         JOIN seizoenen s ON s.code = w.seizoen AND s.actief = 1
        WHERE m.persoon_id = ? AND w.bij_bond = 1 AND o.forfait IS NULL AND t.officials = 1 AND w.datum >= ?
        ORDER BY w.datum, w.begin`
    )
    .bind(persoonId, van)
    .all();
  return r.results ?? [];
}
