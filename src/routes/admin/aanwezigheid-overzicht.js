// Hoe vaak kwam elke speler dit seizoen (0.57.0)?
//
// Voor de begeleiding van de ploeg. Enkel tellingen: waarom iemand afwezig was
// (ziek, gekwetst), staat bij de activiteit zelf en hoort niet opgeteld in een
// lijst per kind.
//
// De regels:
//  - enkel wat voorbij is en doorging;
//  - de vaststelling van de coach telt; is die er niet, dan de opgave;
//  - weten we niets, dan is dat 'niets ingevuld', nooit 'afwezig';
//  - wie uitgesloten was of niet op de gepubliceerde selectie stond, hoefde er
//    niet te zijn: apart geteld, en nooit als afwezig.

import { json, fout } from '../../lib/http.js';
import { GAAT_NIET_DOOR } from '../../lib/aanwezigheidregels.js';
import { brusselDatum, brusselTijd } from '../../lib/klok.js';

const leeg = () => ({ gekend: 0, aanwezig: 0, te_laat: 0, verwittigd: 0, niet_verwittigd: 0, uitgesloten: 0, niet_geselecteerd: 0, onbekend: 0 });

/** Telt één activiteit bij een speler. Zuiver, zodat elke regel apart te testen is. */
export function tel(t, rij, { geselecteerd = true } = {}) {
  const v = rij?.vaststelling_status ?? null;
  if (v === 'aanwezig' || v === 'te_laat') {
    t.gekend += 1;
    t.aanwezig += 1;
    if (v === 'te_laat') t.te_laat += 1;
  } else if (rij?.uitgesloten) t.uitgesloten += 1;
  else if (!geselecteerd) t.niet_geselecteerd += 1;
  else if (v === 'afwezig' || rij?.opgave_status === 'afwezig') {
    t.gekend += 1;
    if (rij.opgave_status === 'afwezig') t.verwittigd += 1;
    else t.niet_verwittigd += 1;
  } else if (rij?.opgave_status === 'aanwezig') {
    t.gekend += 1;
    t.aanwezig += 1;
  } else t.onbekend += 1;
  return t;
}

/** GET /api/admin/aanwezigheid/overzicht?team= */
export async function aanwezigheidOverzicht(ctx, { nu = new Date() } = {}) {
  const { db, rechten, seizoen } = ctx;
  const team = new URL(ctx.request.url).searchParams.get('team');
  if (!team) return fout(400, 'team ontbreekt');
  if (!rechten.mag('team.aanwezigheid.bekijken', team)) return fout(403, 'geen recht op deze ploeg');

  const alle = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results ?? [];
  const vandaag = brusselDatum(nu);
  const uur = brusselTijd(nu);
  const spelers = await alle(
    `SELECT p.id, p.voornaam, p.achternaam FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id
      WHERE ts.team_guid = ? AND ts.seizoen = ? AND p.actief = 1 AND p.is_testpersoon = 0
      ORDER BY p.achternaam, p.voornaam`,
    team, seizoen.code
  );
  const activiteiten = await alle(
    `SELECT 'training' AS soort, id, datum, begin, status, 0 AS selectie
       FROM trainingen WHERE team_guid = ?1 AND seizoen = ?2 AND datum <= ?3
     UNION ALL
     SELECT 'wedstrijd', w.id, w.datum, w.begin, w.status, CASE WHEN t.selectie_aan = 1 AND w.selectie_gepubliceerd = 1 THEN 1 ELSE 0 END
       FROM wedstrijden w
       JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
       LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
      WHERE w.team_guid = ?1 AND w.seizoen = ?2 AND w.datum <= ?3 AND w.bij_bond = 1 AND o.forfait IS NULL`,
    team, seizoen.code, vandaag
  );
  const rijen = await alle(
    `SELECT soort, activiteit_id, persoon_id, opgave_status, uitgesloten, vaststelling_status
       FROM aanwezigheden WHERE team_guid = ? AND seizoen = ? AND persoon_id IS NOT NULL`,
    team, seizoen.code
  );
  const selecties = await alle(
    `SELECT s.wedstrijd_id, s.persoon_id FROM wedstrijdselecties s JOIN wedstrijden w ON w.id = s.wedstrijd_id
      WHERE w.team_guid = ? AND w.seizoen = ?`,
    team, seizoen.code
  );
  const bij = new Map(rijen.map((r) => [`${r.soort}|${r.activiteit_id}|${r.persoon_id}`, r]));
  const gekozen = new Set(selecties.map((s) => `${s.wedstrijd_id}|${s.persoon_id}`));
  const voorbij = activiteiten.filter((a) => !GAAT_NIET_DOOR.includes(a.status) && (a.datum < vandaag || a.begin <= uur));

  return json({
    spelers: spelers.map((p) => {
      const uit = { id: p.id, naam: `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim(), training: leeg(), wedstrijd: leeg() };
      for (const a of voorbij) {
        tel(uit[a.soort], bij.get(`${a.soort}|${a.id}|${p.id}`), { geselecteerd: !a.selectie || gekozen.has(`${a.id}|${p.id}`) });
      }
      return uit;
    }),
  });
}
