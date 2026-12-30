// Langere afwezigheid (0.72.0): een vakantie of blessure van datum tot datum.
//
// De periode zelf staat in `afwezigheden`. Wat ze betekent, staat bij elke
// training en wedstrijd als een gewoon antwoord 'afwezig': zo hoeft geen enkel
// ander scherm, geen herinnering en geen telling iets van periodes te weten.
//
// Enkel de activiteiten invullen die er op dat moment staan, volstaat niet: een
// training wordt later nog gemaakt of verplaatst, en de bond verschuift
// wedstrijden. Daarom blijft de periode bestaan en vult werkAfwezighedenBij()
// ze elk uur aan. Een antwoord dat van een periode komt, draagt haar nummer
// (`afwezigheid_id`): enkel zo'n antwoord mag de app zelf weer weghalen. Wat
// iemand zelf antwoordde, ook 'aanwezig' op één dag in zijn vakantie, blijft.

import { GAAT_NIET_DOOR, magNogOpgeven } from './aanwezigheidregels.js';
import { brusselDatum } from './klok.js';

/** Trainingen en wedstrijden die er nog aankomen. `?2` is vandaag. */
const KOMEND = `act AS (
    SELECT 'training' AS soort, id, team_guid, seizoen, datum, begin, status FROM trainingen WHERE datum >= ?2
    UNION ALL
    SELECT 'wedstrijd', id, team_guid, seizoen, datum, begin, status FROM wedstrijden WHERE datum >= ?2 AND bij_bond = 1)`;
const TERMIJN = `tm.opgave_toegelaten_training, tm.opgave_termijn_training_uren, tm.opgave_toegelaten_wedstrijd, tm.opgave_termijn_wedstrijd_uren`;

const kanNog = (r, nu) => magNogOpgeven(r, {
  opgave_toegelaten: r[`opgave_toegelaten_${r.soort}`], opgave_termijn_uren: r[`opgave_termijn_${r.soort}_uren`],
}, nu).mag;

/**
 * Wat valt er in deze periodes, en hoe staat het ermee?
 *
 * @param {Array<{id, persoon_id, van, tot, opgegeven_op}>} perioden
 * @returns rijen met `stand`: 'open' (nog geen antwoord), 'aanwezig', 'al'
 *   (zelf al afgezegd) of 'dicht' (antwoorden kan niet meer, of de ploeg vraagt
 *   het niet), of 'taak' (hij doet iets bij die wedstrijd). Wat niet doorgaat en wie uitgesloten is, staat er niet bij.
 */
export async function inPerioden(db, perioden, vandaag = brusselDatum()) {
  if (!perioden.length) return [];
  const rijen = (
    await db
      .prepare(
        `WITH p AS (SELECT json_extract(value, '$.id') AS id, json_extract(value, '$.persoon_id') AS persoon_id,
                           json_extract(value, '$.van') AS van, json_extract(value, '$.tot') AS tot, json_extract(value, '$.opgegeven_op') AS op
                      FROM json_each(?1)), ${KOMEND}
         SELECT p.id AS periode, p.persoon_id, p.op, act.*, ${TERMIJN}, a.opgave_status, coalesce(a.uitgesloten, 0) AS uitgesloten,
                (act.soort = 'wedstrijd' AND EXISTS (SELECT 1 FROM wedstrijdtaken k WHERE k.wedstrijd_id = act.id AND k.persoon_id = p.persoon_id AND k.probleem_gemeld = 0)) AS taak
           FROM p
           JOIN team_spelers ts ON ts.persoon_id = p.persoon_id
           JOIN act ON act.team_guid = ts.team_guid AND act.seizoen = ts.seizoen AND act.datum BETWEEN p.van AND p.tot
           JOIN teams tm ON tm.guid = act.team_guid AND tm.seizoen = act.seizoen
           LEFT JOIN aanwezigheden a ON a.soort = act.soort AND a.activiteit_id = act.id AND a.persoon_id = p.persoon_id`
      )
      .bind(JSON.stringify(perioden), vandaag)
      .all()
  ).results ?? [];
  return rijen
    .filter((r) => !r.uitgesloten && !GAAT_NIET_DOOR.includes(r.status))
    .map((r) => {
      // De termijn geldt voor wanneer de afwezigheid gemeld werd, niet voor
      // wanneer de app ze invult: wie zijn vakantie een maand vooraf opgaf, is
      // op tijd voor een training die er pas de dag zelf bijkomt.
      const nu = new Date(`${r.op.replace(' ', 'T')}Z`);
      let stand = r.opgave_status ?? 'open';
      if (stand === 'afwezig') stand = 'al';
      // Wie een taak heeft, komt, tot hij ze teruggeeft (0.98.6). Het scherm zegt dat ze er nog staat.
      else if (r.taak) stand = 'taak';
      else if (!kanNog(r, nu)) stand = 'dicht';
      return { ...r, stand };
    });
}

/**
 * Zet deze activiteiten op afwezig. Wat iemand zelf op aanwezig zette, wijkt
 * enkel als `ookAanwezig` dat zegt: bij het opgeven zelf, nadat het scherm het
 * getoond heeft. Nooit bij het aanvullen achteraf.
 */
export async function vulIn(db, rijen, perioden, { ookAanwezig = false } = {}) {
  const per = new Map(perioden.map((p) => [p.id, p]));
  const goed = rijen
    .filter((r) => r.stand === 'open' || (ookAanwezig && r.stand === 'aanwezig'))
    .map((r) => {
      const p = per.get(r.periode);
      return {
        s: r.soort, i: r.id, t: r.team_guid, z: r.seizoen, p: r.persoon_id, h: p.door && p.door !== p.persoon_id ? 'OUVO' : 'SPELER',
        r: p.reden, u: p.toelichting, d: p.door, n: p.id,
      };
    });
  if (!goed.length) return 0;
  const uit = await db
    .prepare(
      `INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid,
                                  opgave_status, opgave_reden, opgave_toelichting, opgave_door, opgave_tijdstip, afwezigheid_id)
       SELECT json_extract(value, '$.s'), json_extract(value, '$.i'), json_extract(value, '$.t'), json_extract(value, '$.z'),
              json_extract(value, '$.p'), json_extract(value, '$.h'), 'afwezig', json_extract(value, '$.r'), json_extract(value, '$.u'),
              json_extract(value, '$.d'), datetime('now'), json_extract(value, '$.n')
         FROM json_each(?1) WHERE true
       ON CONFLICT (soort, activiteit_id, persoon_id) DO UPDATE
          SET opgave_status = excluded.opgave_status, opgave_reden = excluded.opgave_reden, opgave_toelichting = excluded.opgave_toelichting,
              opgave_door = excluded.opgave_door, opgave_tijdstip = excluded.opgave_tijdstip, afwezigheid_id = excluded.afwezigheid_id
        WHERE aanwezigheden.uitgesloten = 0
          AND (aanwezigheden.opgave_status IS NULL OR (?2 = 1 AND aanwezigheden.opgave_status = 'aanwezig'))`
    )
    .bind(JSON.stringify(goed), ookAanwezig ? 1 : 0)
    .run();
  return uit.meta?.changes ?? 0;
}

/**
 * Haalt de antwoorden weg die van een periode kwamen maar er niet meer in
 * vallen. Is de termijn van de activiteit voorbij, dan blijft het antwoord
 * staan, zoals een gewoon antwoord dan ook niet meer te wijzigen is.
 *
 * @param {number|null} periode  alles van deze ene periode, omdat ze verdwijnt
 */
export async function haalWeg(db, { periode = null, persoon_id = null } = {}, vandaag = brusselDatum()) {
  const rijen = (
    await db
      .prepare(
        `WITH ${KOMEND}
         SELECT a.id AS rij, act.*, ${TERMIJN}
           -- CROSS JOIN: eerst de periodes, dat zijn er weinig. Anders liep hij elk uur door alle
           -- aanwezigheden van het seizoen (M20, 0.96.0).
           FROM afwezigheden p
           CROSS JOIN aanwezigheden a ON a.afwezigheid_id = p.id
           JOIN act ON act.soort = a.soort AND act.id = a.activiteit_id
           JOIN teams tm ON tm.guid = act.team_guid AND tm.seizoen = act.seizoen
          WHERE (?1 IS NULL OR p.id = ?1) AND (?3 IS NULL OR p.persoon_id = ?3)
            AND (?1 IS NOT NULL OR act.datum NOT BETWEEN p.van AND p.tot)`
      )
      .bind(periode, vandaag, persoon_id)
      .all()
  ).results ?? [];
  const weg = rijen.filter((r) => kanNog(r, new Date())).map((r) => r.rij);
  if (!weg.length) return 0;
  const uit = await db
    .prepare(
      `UPDATE aanwezigheden SET opgave_status = NULL, opgave_reden = NULL, opgave_toelichting = NULL, opgave_door = NULL,
              opgave_tijdstip = NULL, afwezigheid_id = NULL
        WHERE id IN (SELECT value FROM json_each(?))`
    )
    .bind(JSON.stringify(weg))
    .run();
  return uit.meta?.changes ?? 0;
}

/**
 * Brengt de antwoorden in orde met de lopende en komende periodes: van iedereen
 * (elk uur, planner.js), of van één persoon meteen na een wijziging.
 */
export async function werkAfwezighedenBij(db, { persoon_id = null } = {}, vandaag = brusselDatum()) {
  const perioden = (
    await db
      .prepare(`SELECT * FROM afwezigheden WHERE tot >= ?1 AND (?2 IS NULL OR persoon_id = ?2)`)
      .bind(vandaag, persoon_id)
      .all()
  ).results ?? [];
  // Eerst weghalen: een training die van de ene periode naar de andere
  // verhuist, krijgt dan meteen het juiste antwoord.
  const weg = await haalWeg(db, { persoon_id }, vandaag);
  return { weg, ingevuld: await vulIn(db, await inPerioden(db, perioden, vandaag), perioden) };
}
