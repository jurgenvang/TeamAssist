// De ploeggenoten (T23): wie zit er in de ploeg, en wie begeleidt ze?
//
// Voor spelers en ouders, op het Overzicht. Namen en rugnummers (punt F in de
// backlog): geen geboortedatum, geen adres, geen aanwezigheden — en
// ook geen id's, want met een naam alleen valt er elders niets op te vragen.
// Het verschil met /api/admin/team-leden is dus bewust: die is er voor de
// begeleiding. Eén query die meer ophaalt en daarna weglaat, zou bij de
// eerste vergetelheid gegevens van minderjarigen tonen.
//
// Een gsm-nummer staat er enkel bij als die persoon het zelf aanzette (C8, 0.88.0).
// Het nummer van een minderjarige komt er nooit op, enkel dat van zijn ouders.
//
// Het recht (team.spelers.namen, voor deze ploeg) staat in de routetabel.

import { FORFAIT } from '../lib/aanwezigheidregels.js';
import { json, fout } from '../lib/http.js';
import { isMinderjarig } from '../lib/namens.js';
import { isHuidigSeizoen } from '../lib/seizoen.js';
import { wedstrijdbladUrl } from '../officials/routes.js';
import { kanVerloop, verloopStand } from './verloop.js';

const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();

const GEDEELD = `CASE WHEN p.gsm_delen = 'team' THEN p.tel_gsm END`;

/** GET /api/ploeg/namen?team=… */
export async function ploeggenoten(ctx) {
  const { db, request, seizoen } = ctx;
  const guid = new URL(request.url).searchParams.get('team');
  if (!guid) return fout(400, 'team ontbreekt');

  const ploeg = await db
    .prepare(`SELECT naam FROM teams WHERE guid = ? AND seizoen = ?`)
    .bind(guid, seizoen.code)
    .first();
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  // Een nummer is van nu: wie vorig jaar in de ploeg zat, ziet het niet meer (0.95.1).
  const nu = await isHuidigSeizoen(db, seizoen);
  const metNummers = (lijst) => (nu ? lijst : []);

  // Wie de bond niet meer in de ploeg heeft, is geen ploeggenoot meer. De
  // begeleiding ziet hem nog wel, met die melding erbij (bekijken.js). Wie de club zelf
  // toevoegde, hoort er wel bij (0.77.1).
  const spelers = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam, p.geboortedatum, ts.rugnummer, ${GEDEELD} AS gsm
         FROM team_spelers ts
         JOIN personen p ON p.id = ts.persoon_id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND (ts.bij_bond = 1 OR ts.bron = 'club') AND p.actief = 1 AND p.is_testpersoon = 0
        ORDER BY lower(p.voornaam), lower(p.achternaam)`
    )
    .bind(guid, seizoen.code)
    .all();

  const staf = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam, p.geboortedatum, r.rol, ${GEDEELD} AS gsm
         FROM rollen r
         JOIN personen p ON p.id = r.persoon_id
        WHERE r.team_guid = ? AND r.seizoen = ? AND p.actief = 1 AND p.is_testpersoon = 0
        ORDER BY CASE r.rol WHEN 'COACH' THEN 1 WHEN 'COORD' THEN 2 ELSE 3 END, lower(p.voornaam), lower(p.achternaam)`
    )
    .bind(guid, seizoen.code)
    .all();

  // Eén regel per persoon, met al zijn functies.
  const begeleiding = new Map();
  for (const r of staf.results ?? []) {
    // Een coach zonder geboortedatum is volwassen: enkel een gekende minderjarige valt weg.
    const nummers = r.gsm && !(r.geboortedatum && isMinderjarig(r.geboortedatum)) ? [{ gsm: r.gsm }] : [];
    if (!begeleiding.has(r.id)) begeleiding.set(r.id, { naam: naam(r), functies: [], nummers: metNummers(nummers) });
    begeleiding.get(r.id).functies.push(r.rol);
  }

  const ouders = await db
    .prepare(
      `SELECT ok.kind_id, p.voornaam, p.achternaam, p.tel_gsm AS gsm
         FROM team_spelers ts
         JOIN ouder_kind ok ON ok.kind_id = ts.persoon_id
         JOIN personen p ON p.id = ok.ouder_id AND p.actief = 1 AND p.is_testpersoon = 0
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND p.gsm_delen = 'team' AND p.tel_gsm IS NOT NULL
        ORDER BY lower(p.voornaam), p.id`
    )
    .bind(guid, seizoen.code)
    .all();
  const vanOuders = (id) => (ouders.results ?? []).filter((o) => o.kind_id === id).map((o) => ({ ouder: naam(o), gsm: o.gsm }));

  return json({
    ploeg: ploeg.naam,
    spelers: (spelers.results ?? []).map((p) => ({
      naam: naam(p),
      rugnummer: p.rugnummer ?? null,
      nummers: metNummers(isMinderjarig(p.geboortedatum) ? vanOuders(p.id) : p.gsm ? [{ gsm: p.gsm }] : []),
    })),
    begeleiding: [...begeleiding.values()],
  });
}

/**
 * GET /api/ploeg/seizoen?team=… — alle wedstrijden van de ploeg dit seizoen, met de
 * uitslagen (S54, 0.93.0). Voor wie in de ploeg zit; in Mijn agenda staat enkel wat nog komt.
 */
export async function ploegSeizoen(ctx) {
  const { db, request, seizoen } = ctx;
  const guid = new URL(request.url).searchParams.get('team');
  if (!guid) return fout(400, 'team ontbreekt');
  const { results = [] } = await db
    .prepare(
      `SELECT w.id, w.wedstrijd_guid, w.team_guid, w.bron, w.datum, w.begin, w.thuis, w.tegenstander, w.locatie_tekst AS locatie, w.uitslag, w.status, ${FORFAIT} AS forfait, coalesce(t.naam_kort, t.naam) AS ploeg
         FROM wedstrijden w
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
         LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
        WHERE w.team_guid = ? AND w.seizoen = ? AND w.bij_bond = 1
        ORDER BY w.datum, w.begin`
    )
    .bind(guid, seizoen.code)
    .all();
  return json({
    verloop: await verloopStand(ctx),
    wedstrijden: results.map(({ wedstrijd_guid, team_guid, bron, thuis, ...w }) => ({ ...w, thuis: thuis === 1, blad: wedstrijdbladUrl(wedstrijd_guid), verloop: kanVerloop({ ...w, team_guid, bron }) })),
  });
}
