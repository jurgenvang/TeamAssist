// Herinner wie nog niet antwoordde, bij één training of wedstrijd (0.71.0).
//
// De automatische herinnering (opgaveherinnering.js) vertrekt één keer, op de avond
// voor de termijn. Dit is de knop voor een coach die niet zo lang wil wachten: zelfde
// bericht, zelfde knoppen in de mail.
//
// Standaard een droogloop: ze zegt wie het krijgt. Hoogstens één keer per dag per
// activiteit, anders wordt een herinnering gezeur, en de mails van de club zijn geteld.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { magBijActiviteit } from '../../lib/rechten.js';
import { FORFAIT, magOpgaveZetten } from '../../lib/aanwezigheidregels.js';
import { activiteitNaam, stuurOpgave, wieNietAntwoordde } from '../../lib/opgaveherinnering.js';
import { brusselTijd, brusselDatum, dagTekst } from '../../lib/klok.js';
import { mailstand } from '../../lib/maildienst.js';

const LOGREGEL = 'herinnering aan wie niet antwoordde';

const haal = (db, soort, id) => (soort === 'training'
  ? db.prepare(
    `SELECT 'training' AS soort, a.id, a.team_guid, a.seizoen, a.datum, a.begin, a.status, coalesce(z.naam, a.locatie_tekst) AS plaats, NULL AS tegenstander,
            t.naam AS ploeg_naam, t.naam_kort, t.opgave_toegelaten_training AS opgave_toegelaten, t.opgave_termijn_training_uren AS opgave_termijn_uren,
            0 AS selectie, 0 AS weg
       FROM trainingen a JOIN teams t ON t.guid = a.team_guid AND t.seizoen = a.seizoen LEFT JOIN zalen z ON z.id = a.zaal_id
      WHERE a.id = ?`
  )
  : db.prepare(
    `SELECT 'wedstrijd' AS soort, w.id, w.team_guid, w.seizoen, w.datum, w.begin, w.status, w.locatie_tekst AS plaats, w.tegenstander,
            t.naam AS ploeg_naam, t.naam_kort, t.opgave_toegelaten_wedstrijd AS opgave_toegelaten, t.opgave_termijn_wedstrijd_uren AS opgave_termijn_uren,
            CASE WHEN t.selectie_aan = 1 AND w.selectie_gepubliceerd = 1 THEN 1 ELSE 0 END AS selectie,
            CASE WHEN w.bij_bond = 0 OR ${FORFAIT} IS NOT NULL THEN 1 ELSE 0 END AS weg
       FROM wedstrijden w JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
      WHERE w.id = ?`
  )).bind(id).first();

/** Wie kan er nu een herinnering krijgen? `reden`: waarom niemand. */
export async function teHerinneren(db, soort, id) {
  const rij = await haal(db, soort, id);
  if (!rij) return { rij: null, wie: [], reden: 'die activiteit bestaat niet' };
  if (rij.weg) return { rij, wie: [], reden: 'dit gaat niet door' };
  const kan = magOpgaveZetten({ activiteit: rij, teamInstelling: rij });
  if (!kan.mag) return { rij, wie: [], reden: kan.reden };
  const wie = await wieNietAntwoordde(db, [rij], rij.seizoen);
  return { rij, wie, sluit: kan.sluit, reden: wie.length ? null : 'iedereen antwoordde al' };
}

/** POST /api/admin/aanwezigheid/herinneren { soort, activiteit_id, uitvoeren? } */
export async function herinneren(ctx) {
  const { db, env, persoon } = ctx;
  const { soort, activiteit_id, uitvoeren } = (await leesJson(ctx.request)) ?? {};
  if (!['training', 'wedstrijd'].includes(soort)) return fout(400, 'soort moet training of wedstrijd zijn');
  if (!activiteit_id) return fout(400, 'activiteit_id is verplicht');
  const { rij, wie, sluit, reden } = await teHerinneren(db, soort, activiteit_id);
  if (!rij) return fout(404, reden);
  if (!magBijActiviteit(ctx, 'team.bericht.sturen', rij)) return fout(403, 'geen recht op deze ploeg');
  if (reden) return fout(409, reden);

  const sleutel = `[${soort}-${rij.id}]`;
  const al = await db
    .prepare(`SELECT 1 AS ja FROM logboek WHERE wat = ?1 AND instr(details, ?2) > 0 AND tijdstip > datetime('now', '-20 hours')`)
    .bind(LOGREGEL, sleutel)
    .first();
  if (al) return fout(429, 'er vertrok vandaag al een herinnering. Probeer het morgen opnieuw');

  const stand = await mailstand(db, env);
  const plan = {
    namen: wie.map((w) => `${w.voornaam ?? ''} ${w.achternaam ?? ''}`.trim()),
    later: stand.gebruikt + wie.length > stand.gewoon,
  };
  if (uitvoeren !== true) return json({ droogloop: true, ...plan });

  // De dag voluit en niet 'morgen': de mail kan op de daggrens wachten.
  const activiteit = { ...rij, naam: activiteitNaam(rij), moment: sluit, sluit: `voor ${dagTekst(brusselDatum(sluit))} om ${brusselTijd(sluit)}` };
  const berichten = await stuurOpgave(ctx, wie.map((w) => [w.persoon_id, { voornaam: w.voornaam, activiteiten: [activiteit] }]));
  // Een mislukking telt niet mee voor de grens: dan mag het opnieuw.
  if (berichten.verstuurd || berichten.omgeleid) {
    await logSchrijf(db, {
      soort: 'beheer', wie: persoon.id, wat: LOGREGEL,
      details: `${activiteit.naam}, ${rij.datum}: ${berichten.omgeleid ? 'naar het testadres' : `${berichten.verstuurd} van ${wie.length} verwittigd`} ${sleutel}`,
    });
  }
  return json({ droogloop: false, ...plan, berichten });
}
