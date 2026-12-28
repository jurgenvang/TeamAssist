// Antwoorden vanuit een mail (0.66.0). Publiek: de link zelf is het bewijs
// (src/lib/antwoordlink.js). Hij komt in de body en nooit in het adres, zodat
// hij in geen enkel logboek van een server belandt.
//
// Bekijken en antwoorden zijn twee stappen. Een mailscanner die elke link
// opent, antwoordt dus nooit in iemands plaats.

import { json, fout, leesJson } from '../lib/http.js';
import { leesLink } from '../lib/antwoordlink.js';
import { activiteitNaam } from '../lib/opgaveherinnering.js';
import { magOpgaveZetten, bouwOpgave, opgaveSluit } from '../lib/aanwezigheidregels.js';
import { brusselDatum, brusselTijd, dagTekst } from '../lib/klok.js';
import { bewaarOpgave } from './aanwezigheid-opgave.js';

const WEG = 'Deze link werkt niet meer. Antwoord in de app.';
const MAX_TOELICHTING = 300;

async function activiteit(db, l) {
  const sql = l.soort === 'training'
    ? `SELECT 'training' AS soort, a.datum, a.begin, a.status, coalesce(z.naam, a.locatie_tekst) AS plaats, NULL AS tegenstander,
              t.naam AS ploeg_naam, t.naam_kort, t.opgave_toegelaten_training AS opgave_toegelaten, t.opgave_termijn_training_uren AS opgave_termijn_uren,
              h.opgave_status, h.uitgesloten, h.uitgesloten_reden
         FROM trainingen a
         JOIN teams t ON t.guid = a.team_guid AND t.seizoen = a.seizoen
         JOIN team_spelers ts ON ts.team_guid = a.team_guid AND ts.seizoen = a.seizoen AND ts.persoon_id = ?2
         LEFT JOIN zalen z ON z.id = a.zaal_id
         LEFT JOIN aanwezigheden h ON h.soort = 'training' AND h.activiteit_id = a.id AND h.persoon_id = ?2
        WHERE a.id = ?1`
    : `SELECT 'wedstrijd' AS soort, w.datum, w.begin, w.status, w.locatie_tekst AS plaats, w.tegenstander,
              t.naam AS ploeg_naam, t.naam_kort, t.opgave_toegelaten_wedstrijd AS opgave_toegelaten, t.opgave_termijn_wedstrijd_uren AS opgave_termijn_uren,
              h.opgave_status, h.uitgesloten, h.uitgesloten_reden
         FROM wedstrijden w
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
         JOIN team_spelers ts ON ts.team_guid = w.team_guid AND ts.seizoen = w.seizoen AND ts.persoon_id = ?2
         LEFT JOIN aanwezigheden h ON h.soort = 'wedstrijd' AND h.activiteit_id = w.id AND h.persoon_id = ?2
        WHERE w.id = ?1`;
  return db.prepare(sql).bind(l.id, l.persoon).first();
}

/** POST /api/antwoord/bekijken { link } — waarover gaat het, en kan het nog? */
export async function antwoordBekijken({ db, request }) {
  const l = await leesLink(db, (await leesJson(request))?.link);
  const a = l && (await activiteit(db, l));
  if (!a) return fout(404, WEG);
  const mag = magOpgaveZetten({ huidigeRij: a, activiteit: a, teamInstelling: a });
  const sluit = opgaveSluit(a, a.opgave_termijn_uren);
  // De reden van een afwezigheid staat er bewust niet bij: die hoort enkel in de app.
  return json({
    voornaam: l.voornaam,
    zelf: l.door === l.persoon,
    naam: activiteitNaam(a),
    wanneer: `${dagTekst(a.datum)} om ${a.begin}`,
    plaats: a.plaats,
    verplaatst: a.status === 'verplaatst',
    antwoord: a.opgave_status,
    kan: mag.mag,
    waarom: mag.reden ?? null,
    tot: `${dagTekst(brusselDatum(sluit))} om ${brusselTijd(sluit)}`,
    test: l.test,
    taal: l.taal ?? 'nl',
  });
}

/** POST /api/antwoord { link, status, reden?, toelichting? } */
export async function antwoordGeven(ctx) {
  const { db, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const l = await leesLink(db, body.link);
  if (!l) return fout(404, WEG);
  const { status, reden } = body;
  const toelichting = String(body.toelichting ?? '').trim().slice(0, MAX_TOELICHTING);
  if (l.test) {
    try {
      bouwOpgave({ status, reden, doorPersoonId: l.door });
    } catch (e) {
      return fout(400, e.message);
    }
    return json({ status, test: true });
  }
  const uit = await bewaarOpgave(ctx, { soort: l.soort, activiteit_id: l.id, voor: l.persoon, door: l.door, status, reden, toelichting, viaMail: true });
  return uit.ok ? json({ status }) : uit;
}
