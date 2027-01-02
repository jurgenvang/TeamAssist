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
    OR (${a}.doelgroep = 'officials' AND EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = ${p} AND r.rol IN ('YO', 'YOPLUS', 'MENTOR')))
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
        `SELECT p.id, p.voornaam, p.achternaam, x.komt, x.tijdstip, x.rowid AS volgorde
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
        `SELECT a.id, a.naam, a.datum, a.tot, a.begin, a.einde, a.plaats, a.uitleg, a.antwoord, a.status, p.id AS persoon_id, x.komt,
                a.plaatsen, a.inschrijven_tot, a.prijs,
                (SELECT count(*) FROM activiteit_antwoorden y JOIN personen q ON q.id = y.persoon_id AND q.actief = 1 AND q.is_testpersoon = 0
                  WHERE y.activiteit_id = a.id AND y.komt = 1) AS ingeschreven,
                (SELECT count(*) FROM activiteit_antwoorden y JOIN personen q ON q.id = y.persoon_id AND q.actief = 1 AND q.is_testpersoon = 0
                  WHERE y.activiteit_id = a.id AND y.komt = 1 AND (y.tijdstip < x.tijdstip OR (y.tijdstip = x.tijdstip AND y.rowid < x.rowid))) AS voor_mij
           FROM activiteiten a JOIN personen p ON p.id IN (SELECT value FROM json_each(?1)) AND p.actief = 1 AND ${hoortBij('p.id', 'a')}
           LEFT JOIN activiteit_antwoorden x ON x.activiteit_id = a.id AND x.persoon_id = p.id
          WHERE a.seizoen = ?2 AND coalesce(a.tot, a.datum) >= ?3 ORDER BY a.datum, a.begin`
      )
      .bind(JSON.stringify(personen), seizoen, vanaf)
      .all()
  ).results ?? [];
}

// ---------------------------------------------------------------------------
// Inschrijven met een beperkt aantal plaatsen (C44, 0.93.0)
// ---------------------------------------------------------------------------
// Wie een plaats heeft, staat nergens opgeslagen: het volgt uit de volgorde van
// inschrijven. Zo kan een plaats nooit dubbel weg zijn, en schuift de wachtlijst
// vanzelf op als iemand afzegt of als er plaatsen bijkomen.

/** Is dit iets om voor in te schrijven, in plaats van een gewone vraag wie er komt? */
export const metInschrijving = (a) => a.plaatsen != null || Boolean(a.inschrijven_tot);

/** Mag er vandaag nog ingeschreven worden? De laatste dag telt mee. */
export const inschrijvenKan = (a, vandaag) => !a.inschrijven_tot || vandaag <= a.inschrijven_tot;

/** Wie komt, in volgorde van inschrijven. Een testpersoon neemt geen plaats in. */
export async function ingeschreven(db, id) {
  return (
    await db
      .prepare(
        `SELECT x.persoon_id FROM activiteit_antwoorden x JOIN personen p ON p.id = x.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
          WHERE x.activiteit_id = ? AND x.komt = 1 ORDER BY x.tijdstip, x.rowid`
      )
      .bind(id)
      .all()
  ).results.map((r) => r.persoon_id);
}

/** Wie van de wachtlijst schoof, en wie er net op belandde (minder plaatsen dan voorheen). */
export function verschoven(voor, plaatsenVoor, na, plaatsenNa) {
  const met = (lijst, n) => new Set(n == null ? lijst : lijst.slice(0, n));
  const [had, heeft] = [met(voor, plaatsenVoor), met(na, plaatsenNa)];
  return {
    omhoog: voor.filter((id) => !had.has(id) && heeft.has(id)),
    omlaag: na.filter((id) => had.has(id) && !heeft.has(id)),
  };
}
