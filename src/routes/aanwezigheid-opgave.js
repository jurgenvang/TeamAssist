// Aanwezigheid opgeven: door een speler voor zichzelf, of door een ouder
// namens zijn kind.
//
// De gebruiker komt altijd uit het geverifieerde token (ctx.persoon), nooit
// uit de request body — namens wie er ingevuld wordt, staat wel in de body,
// maar wordt tegen ouder_kind gecontroleerd vóór er iets gebeurt.

import { magNamens } from '../lib/namens.js';
import { json, fout, leesJson } from '../lib/http.js';
import { FORFAIT, magOpgaveZetten, bouwOpgave, intussenNieuwer } from '../lib/aanwezigheidregels.js';
import { logSchrijf } from '../lib/logboek.js';
import { eigenTaak } from '../lib/taakaanwezig.js';
import { TAAKNAMEN } from './admin/wedstrijdtaken.js';
import { antwoordOpActiviteit } from './activiteiten.js';

async function haalActiviteit(db, soort, id) {
  const tabel = soort === 'training' ? 'trainingen' : 'wedstrijden';
  return db
    .prepare(`SELECT id, team_guid, seizoen, datum, begin, status FROM ${tabel} WHERE id = ?`)
    .bind(id)
    .first();
}

async function haalTeamInstelling(db, teamGuid, seizoen, soort) {
  const rij = await db
    .prepare(
      `SELECT opgave_toegelaten_training, opgave_toegelaten_wedstrijd,
              opgave_termijn_training_uren, opgave_termijn_wedstrijd_uren
         FROM teams WHERE guid = ? AND seizoen = ?`
    )
    .bind(teamGuid, seizoen)
    .first();
  if (!rij) return null;
  return soort === 'training'
    ? { opgave_toegelaten: rij.opgave_toegelaten_training, opgave_termijn_uren: rij.opgave_termijn_training_uren }
    : { opgave_toegelaten: rij.opgave_toegelaten_wedstrijd, opgave_termijn_uren: rij.opgave_termijn_wedstrijd_uren };
}

/**
 * Bepaalt namens wie er ingevuld wordt en met welke hoedanigheid, en
 * controleert dat de aanroeper daar recht toe heeft.
 *
 * @param {string} voorPersoonId  wie het opgeeft (de speler zelf of het kind)
 */
async function controleerNamens(db, door, voorPersoonId) {
  if (voorPersoonId === door) {
    return { ok: true, hoedanigheid: 'SPELER', doorPersoonId: door };
  }
  if (!(await magNamens(db, door, voorPersoonId))) {
    return { ok: false, status: 403, fout: 'je mag niet namens deze persoon invullen' };
  }
  return { ok: true, hoedanigheid: 'OUVO', doorPersoonId: door };
}

export async function opgaveZetten(ctx) {
  const { db, persoon: aanroeper, request } = ctx;
  const body = await leesJson(request);
  const { soort, activiteit_id, status, reden, toelichting } = body ?? {};
  return bewaarOpgave(ctx, { soort, activiteit_id, voor: body?.persoon_id ?? aanroeper.id, door: aanroeper.id, status, reden, toelichting, leeftijd: body?.leeftijd });
}

/**
 * Eén antwoord bewaren, met alle regels. `door` is nagekeken door de aanroeper:
 * uit het token, of uit een ondertekende link in een mail (antwoord.js).
 */
export async function bewaarOpgave(ctx, { soort, activiteit_id, voor: voorPersoonId, door, status, reden, toelichting, leeftijd, viaMail = false }) {
  const { db } = ctx;
  if (!['training', 'wedstrijd', 'activiteit'].includes(soort)) return fout(400, 'soort moet training, wedstrijd of activiteit zijn');
  if (!activiteit_id) return fout(400, 'activiteit_id ontbreekt');

  const namens = await controleerNamens(db, door, voorPersoonId);
  if (!namens.ok) return fout(namens.status, namens.fout);

  // Een andere activiteit (S4): ja of nee, zonder reden en zonder termijn.
  if (soort === 'activiteit') {
    if (!['aanwezig', 'afwezig'].includes(status)) return fout(400, "status moet 'aanwezig' of 'afwezig' zijn");
    const uit = await antwoordOpActiviteit(ctx, { id: activiteit_id, voor: voorPersoonId, door, komt: status === 'aanwezig' });
    return uit.fout ? fout(uit.status, uit.fout) : json({ soort, activiteit_id, persoon_id: voorPersoonId, opgave_status: status, ...(uit.plaats ? { plaats: uit.plaats } : {}) });
  }

  const activiteit = await haalActiviteit(db, soort, activiteit_id);
  if (!activiteit) return fout(404, 'die activiteit bestaat niet');

  // Enkel spelers van het team zelf mogen opgeven — geen aanwezigheid voor een
  // ploeg waar iemand geen deel van uitmaakt.
  const inTeam = await db
    .prepare(`SELECT 1 AS ja FROM team_spelers WHERE persoon_id = ? AND team_guid = ? AND seizoen = ?`)
    .bind(voorPersoonId, activiteit.team_guid, activiteit.seizoen)
    .first();
  if (!inTeam) return fout(403, 'deze persoon speelt niet in dit team');

  const teamInstelling = await haalTeamInstelling(db, activiteit.team_guid, activiteit.seizoen, soort);
  if (!teamInstelling) return fout(404, 'dat team bestaat niet in dit seizoen');

  const huidigeRij = await db
    .prepare(`SELECT * FROM aanwezigheden WHERE soort = ? AND activiteit_id = ? AND persoon_id = ?`)
    .bind(soort, activiteit_id, voorPersoonId)
    .first();

  if (intussenNieuwer(huidigeRij?.opgave_tijdstip, leeftijd)) return fout(409, `voor ${activiteit.datum} is er intussen een nieuwer antwoord`);

  const toelating = magOpgaveZetten({ huidigeRij, activiteit, teamInstelling });
  if (!toelating.mag) return fout(403, toelating.reden);
  // Wie een taak doet, is er (0.98.6): eerst de taak, dan pas afzeggen.
  const taak = soort === 'wedstrijd' && status === 'afwezig' ? await eigenTaak(db, activiteit_id, voorPersoonId) : null;
  if (taak) return fout(409, `wie ${TAAKNAMEN[taak] ?? taak} doet, komt. Geef de taak eerst terug, of meld een probleem`);

  let velden;
  try {
    velden = bouwOpgave({ status, reden, toelichting, doorPersoonId: namens.doorPersoonId });
  } catch (e) {
    return fout(400, e.message);
  }

  if (huidigeRij) {
    await db
      .prepare(
        `UPDATE aanwezigheden
            SET opgave_status = ?, opgave_reden = ?, opgave_toelichting = ?,
                opgave_door = ?, opgave_tijdstip = datetime('now'), afwezigheid_id = NULL
          WHERE id = ?`
      )
      .bind(velden.opgave_status, velden.opgave_reden, velden.opgave_toelichting, velden.opgave_door, huidigeRij.id)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO aanwezigheden
               (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid,
                opgave_status, opgave_reden, opgave_toelichting, opgave_door, opgave_tijdstip)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
      )
      .bind(
        soort, activiteit_id, activiteit.team_guid, activiteit.seizoen, voorPersoonId, namens.hoedanigheid,
        velden.opgave_status, velden.opgave_reden, velden.opgave_toelichting, velden.opgave_door
      )
      .run();
  }

  await logSchrijf(db, {
    soort: 'beheer',
    wie: door,
    wat: 'aanwezigheid opgegeven',
    details: `${voorPersoonId}: ${soort} ${activiteit_id} → ${velden.opgave_status}${viaMail ? ' (vanuit een mail)' : ''}`,
  });

  return json({ soort, activiteit_id, persoon_id: voorPersoonId, ...velden });
}

// Genoeg voor twee maanden van een gezin met meerdere kinderen.
export const MAX_SAMEN = 200;

/**
 * POST /api/aanwezigheid/opgaven { status, reden, toelichting, items: [{ soort, activiteit_id, persoon_id }] } (0.59.0)
 *
 * Meerdere activiteiten in één keer beantwoorden, ook van meerdere kinderen.
 * Dezelfde regels als hierboven, met één verschil: wat al een antwoord heeft,
 * blijft staan. Het scherm vraagt enkel naar wat nog openstaat; antwoordde de
 * andere ouder intussen 'ziek', dan mag een oud scherm dat niet overschrijven.
 * Eén query om te lezen en één om te schrijven, hoeveel het er ook zijn.
 */
export async function opgavenZetten(ctx) {
  const { db, persoon: aanroeper, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  let velden;
  try {
    velden = bouwOpgave({ status: body.status, reden: body.reden, toelichting: body.toelichting, doorPersoonId: aanroeper.id });
  } catch (e) {
    return fout(400, e.message);
  }
  if (!Array.isArray(body.items) || !body.items.length) return fout(400, 'items ontbreekt');
  if (body.items.length > MAX_SAMEN) return fout(400, `hoogstens ${MAX_SAMEN} in één keer`);
  const items = new Map();
  for (const i of body.items) {
    if (!['training', 'wedstrijd', 'activiteit'].includes(i?.soort) || !Number.isInteger(i.activiteit_id)) return fout(400, 'een item klopt niet');
    const persoon = i.persoon_id ?? aanroeper.id;
    if (typeof persoon !== 'string') return fout(400, 'een item klopt niet');
    items.set(`${i.soort}-${i.activiteit_id}-${persoon}`, { soort: i.soort, id: i.activiteit_id, persoon });
  }

  const kinderen = await db.prepare(`SELECT kind_id FROM ouder_kind WHERE ouder_id = ?`).bind(aanroeper.id).all();
  const gezin = new Set([aanroeper.id, ...(kinderen.results ?? []).map((r) => r.kind_id)]);
  if ([...items.values()].some((i) => !gezin.has(i.persoon))) return fout(403, 'je mag niet namens deze persoon invullen');

  const goed = [];
  const overgeslagen = [];
  let gezet = 0;
  // Een gezin heeft er hoogstens een handvol: één voor één, met dezelfde regels als hierboven.
  for (const [sleutel, i] of items) {
    if (i.soort !== 'activiteit') continue;
    items.delete(sleutel);
    const uit = await antwoordOpActiviteit(ctx, { id: i.id, voor: i.persoon, door: aanroeper.id, komt: velden.opgave_status === 'aanwezig', ookBeantwoord: false });
    if (uit.fout) overgeslagen.push({ soort: i.soort, activiteit_id: i.id, persoon_id: i.persoon, reden: uit.fout });
    else gezet += 1;
  }

  const rijen = (
    await db
      .prepare(
        `WITH vraag AS (SELECT json_extract(value, '$.soort') AS soort, json_extract(value, '$.id') AS id, json_extract(value, '$.persoon') AS persoon FROM json_each(?1)),
              act AS (
                SELECT v.soort, v.id, v.persoon, t.team_guid, t.seizoen, t.datum, t.begin, t.status FROM vraag v JOIN trainingen t ON v.soort = 'training' AND t.id = v.id
                UNION ALL
                SELECT v.soort, v.id, v.persoon, w.team_guid, w.seizoen, w.datum, w.begin, w.status FROM vraag v JOIN wedstrijden w ON v.soort = 'wedstrijd' AND w.id = v.id)
         SELECT act.*, tm.opgave_toegelaten_training, tm.opgave_termijn_training_uren, tm.opgave_toegelaten_wedstrijd, tm.opgave_termijn_wedstrijd_uren,
                a.opgave_status, a.uitgesloten, a.uitgesloten_reden
           FROM act
           JOIN team_spelers ts ON ts.persoon_id = act.persoon AND ts.team_guid = act.team_guid AND ts.seizoen = act.seizoen
           JOIN teams tm ON tm.guid = act.team_guid AND tm.seizoen = act.seizoen
           LEFT JOIN aanwezigheden a ON a.soort = act.soort AND a.activiteit_id = act.id AND a.persoon_id = act.persoon`
      )
      .bind(JSON.stringify([...items.values()]))
      .all()
  ).results ?? [];
  const gekend = new Map(rijen.map((r) => [`${r.soort}-${r.id}-${r.persoon}`, r]));

  for (const [sleutel, i] of items) {
    const r = gekend.get(sleutel);
    let reden = null;
    if (!r) reden = 'niet gevonden in een ploeg van deze persoon';
    else {
      const toelating = magOpgaveZetten({
        huidigeRij: r,
        activiteit: r,
        teamInstelling: { opgave_toegelaten: r[`opgave_toegelaten_${r.soort}`], opgave_termijn_uren: r[`opgave_termijn_${r.soort}_uren`] },
      });
      if (!toelating.mag) reden = toelating.reden;
      else if (r.opgave_status) reden = 'intussen al beantwoord';
    }
    if (reden) overgeslagen.push({ soort: i.soort, activiteit_id: i.id, persoon_id: i.persoon, reden });
    else goed.push({ ...i, team: r.team_guid, seizoen: r.seizoen, hoedanigheid: i.persoon === aanroeper.id ? 'SPELER' : 'OUVO' });
  }

  if (goed.length) {
    const uit = await db
      .prepare(
        `INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid,
                                    opgave_status, opgave_reden, opgave_toelichting, opgave_door, opgave_tijdstip)
         SELECT json_extract(value, '$.soort'), json_extract(value, '$.id'), json_extract(value, '$.team'), json_extract(value, '$.seizoen'),
                json_extract(value, '$.persoon'), json_extract(value, '$.hoedanigheid'), ?2, ?3, ?4, ?5, datetime('now')
           FROM json_each(?1) WHERE true
         ON CONFLICT (soort, activiteit_id, persoon_id) DO UPDATE
            SET opgave_status = excluded.opgave_status, opgave_reden = excluded.opgave_reden, opgave_toelichting = excluded.opgave_toelichting,
                opgave_door = excluded.opgave_door, opgave_tijdstip = excluded.opgave_tijdstip, afwezigheid_id = NULL
          WHERE aanwezigheden.opgave_status IS NULL AND aanwezigheden.uitgesloten = 0`
      )
      .bind(JSON.stringify(goed), velden.opgave_status, velden.opgave_reden, velden.opgave_toelichting, velden.opgave_door)
      .run();
    gezet += uit.meta.changes ?? 0;
    await logSchrijf(db, {
      soort: 'beheer',
      wie: aanroeper.id,
      wat: 'aanwezigheid opgegeven',
      details: `${velden.opgave_status}, ${goed.length} samen: ${goed.map((g) => `${g.persoon} ${g.soort} ${g.id}`).join(', ')}`,
    });
  }
  return json({ gezet, overgeslagen });
}

/**
 * Geeft de eerstvolgende trainingen en wedstrijden van de aanroeper zelf en
 * zijn kinderen, met de bestaande opgave erbij.
 *
 * Eén rij per (activiteit, specifieke persoon) — niet per activiteit met een
 * los-gekoppelde 'iemand van deze ouder'. Bij twee kinderen in dezelfde ploeg
 * zou een simpele LEFT JOIN met 'persoon_id IN (...)' niet kunnen zeggen van
 * welk kind de opgave is; de join hieronder loopt daarom over team_spelers,
 * zodat elk kind zijn eigen rij krijgt.
 */
export async function mijnOpgaven(ctx) {
  const { db, persoon, seizoen } = ctx;

  const kinderen = await db
    .prepare(`SELECT kind_id FROM ouder_kind WHERE ouder_id = ?`)
    .bind(persoon.id)
    .all();
  const ids = [persoon.id, ...(kinderen.results ?? []).map((r) => r.kind_id)];

  // Een vaste bovengrens is veiliger dan te vertrouwen op 'dat gebeurt toch
  // niet' — bij veel kinderen zou de lijst anders de honderd-parametergrens
  // van D1 kunnen raken.
  const veilig = ids.slice(0, 40);
  const plekhouders = veilig.map(() => '?').join(',');

  const trainingen = await db
    .prepare(
      `SELECT t.id, 'training' AS soort, t.datum, t.begin, t.team_guid, ts.persoon_id AS voor_persoon_id,
              p.voornaam AS voor_voornaam, p.achternaam AS voor_achternaam,
              a.opgave_status, a.uitgesloten, a.uitgesloten_reden
         FROM trainingen t
         JOIN team_spelers ts
           ON ts.team_guid = t.team_guid AND ts.seizoen = t.seizoen AND ts.persoon_id IN (${plekhouders})
         JOIN personen p ON p.id = ts.persoon_id
         LEFT JOIN aanwezigheden a
           ON a.soort = 'training' AND a.activiteit_id = t.id AND a.persoon_id = ts.persoon_id
        WHERE t.seizoen = ? AND t.status IN ('gepland', 'verplaatst') AND t.datum >= date('now')`
    )
    .bind(...veilig, seizoen.code)
    .all();

  const wedstrijden = await db
    .prepare(
      `SELECT w.id, 'wedstrijd' AS soort, w.datum, w.begin, w.team_guid, ts.persoon_id AS voor_persoon_id,
              p.voornaam AS voor_voornaam, p.achternaam AS voor_achternaam,
              a.opgave_status, a.uitgesloten, a.uitgesloten_reden
         FROM wedstrijden w
         JOIN team_spelers ts
           ON ts.team_guid = w.team_guid AND ts.seizoen = w.seizoen AND ts.persoon_id IN (${plekhouders})
         JOIN personen p ON p.id = ts.persoon_id
         LEFT JOIN aanwezigheden a
           ON a.soort = 'wedstrijd' AND a.activiteit_id = w.id AND a.persoon_id = ts.persoon_id
         LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
        WHERE w.seizoen = ? AND w.status IN ('gepland', 'verplaatst') AND w.datum >= date('now') AND w.bij_bond = 1 AND ${FORFAIT} IS NULL`
    )
    .bind(...veilig, seizoen.code)
    .all();

  const alles = [...(trainingen.results ?? []), ...(wedstrijden.results ?? [])].sort(
    (a, b) => `${a.datum}${a.begin}`.localeCompare(`${b.datum}${b.begin}`)
  );

  return json({ activiteiten: alles });
}
