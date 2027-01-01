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
import { csvSchrijven } from '../../lib/csv.js';
import { logSchrijf } from '../../lib/logboek.js';
import { FORFAIT, GAAT_NIET_DOOR } from '../../lib/aanwezigheidregels.js';
import { brusselDatum, brusselTijd, plusDagen } from '../../lib/klok.js';
import { isHuidigSeizoen } from '../../lib/seizoen.js';

const NIET_DOOR = GAAT_NIET_DOOR.map((s) => `'${s}'`).join(', ');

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

/** De spelers van een ploeg, wat voorbij is en doorging, en wie er was. */
async function ophalen(db, team, seizoen, nu) {
  const alle = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results ?? [];
  const vandaag = brusselDatum(nu);
  const uur = brusselTijd(nu);
  const spelers = await alle(
    `SELECT p.id, p.voornaam, p.achternaam FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id
      WHERE ts.team_guid = ? AND ts.seizoen = ? AND p.actief = 1 AND p.is_testpersoon = 0
      ORDER BY p.achternaam, p.voornaam`,
    team, seizoen
  );
  const activiteiten = await alle(
    `SELECT 'training' AS soort, id, datum, begin, status, 0 AS selectie, NULL AS tegenstander
       FROM trainingen WHERE team_guid = ?1 AND seizoen = ?2 AND datum <= ?3
     UNION ALL
     SELECT 'wedstrijd', w.id, w.datum, w.begin, w.status, CASE WHEN t.selectie_aan = 1 AND w.selectie_gepubliceerd = 1 THEN 1 ELSE 0 END, w.tegenstander
       FROM wedstrijden w
       JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
       LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
      WHERE w.team_guid = ?1 AND w.seizoen = ?2 AND w.datum <= ?3 AND w.bij_bond = 1 AND ${FORFAIT} IS NULL`,
    team, seizoen, vandaag
  );
  const rijen = await alle(
    `SELECT soort, activiteit_id, persoon_id, opgave_status, uitgesloten, vaststelling_status
       FROM aanwezigheden WHERE team_guid = ? AND seizoen = ? AND persoon_id IS NOT NULL`,
    team, seizoen
  );
  const selecties = await alle(
    `SELECT s.wedstrijd_id, s.persoon_id FROM wedstrijdselecties s JOIN wedstrijden w ON w.id = s.wedstrijd_id
      WHERE w.team_guid = ? AND w.seizoen = ?`,
    team, seizoen
  );
  const bij = new Map(rijen.map((r) => [`${r.soort}|${r.activiteit_id}|${r.persoon_id}`, r]));
  const gekozen = new Set(selecties.map((s) => `${s.wedstrijd_id}|${s.persoon_id}`));
  const voorbij = activiteiten.filter((a) => !GAAT_NIET_DOOR.includes(a.status) && (a.datum < vandaag || a.begin <= uur));

  return {
    spelers,
    voorbij,
    rij: (a, p) => bij.get(`${a.soort}|${a.id}|${p.id}`),
    geselecteerd: (a, p) => !a.selectie || gekozen.has(`${a.id}|${p.id}`),
  };
}

/** Zo vaak na elkaar niet geweest zonder iets te laten weten: dan een teken voor de coach (S56, 0.93.0). */
export const REEKS = 3;

/**
 * Hoeveel keer na elkaar was iemand er niet, zonder iets te laten weten? Van nu terug in de
 * tijd. Wie verwittigde (ook met een langere afwezigheid) of er was, breekt de reeks. Waar
 * niets ingevuld is, of waar iemand niet hoefde te zijn, telt niet mee en breekt niets.
 */
export function reeksGemist(voorbij, rijVan, geselecteerd = () => true) {
  let n = 0;
  for (const a of [...voorbij].sort((x, y) => `${y.datum} ${y.begin}`.localeCompare(`${x.datum} ${x.begin}`))) {
    const t = tel(leeg(), rijVan(a), { geselecteerd: geselecteerd(a) });
    if (t.niet_verwittigd) n += 1;
    else if (t.gekend) break;
  }
  return n;
}

/** Wie dat nu is in deze ploeg: [{ naam, keer }]. Enkel voor coach en coördinator. */
export async function stilWeg(db, team, seizoen, nu = new Date()) {
  const { spelers, voorbij, rij, geselecteerd } = await ophalen(db, team, seizoen, nu);
  return spelers.map((p) => ({ naam: volledig(p), keer: reeksGemist(voorbij, (a) => rij(a, p), (a) => geselecteerd(a, p)) })).filter((x) => x.keer >= REEKS);
}

/** Hoever vooruit het overzicht kijkt. */
export const WEG_DAGEN = 70;

/**
 * GET /api/admin/aanwezigheid/weg?team= — wie is er wanneer weg (C51, 0.93.0)?
 *
 * De langere afwezigheden, en wie zich voor één activiteit afmeldde. Zonder reden: om
 * een ploeg samen te stellen volstaat dat iemand er niet is.
 */
export async function wieIsWeg(ctx, { nu = new Date() } = {}) {
  const { team, fout: mis } = ploegUit(ctx);
  if (mis) return mis;
  const { db, seizoen } = ctx;
  // Dit gaat over straks: de coach van vorig seizoen heeft er niets meer mee te maken.
  if (!(await isHuidigSeizoen(db, seizoen))) return json({ periodes: [], los: [] });
  const vandaag = brusselDatum(nu);
  const tot = plusDagen(vandaag, WEG_DAGEN);
  const leden = `JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0`;
  const periodes = await db
    .prepare(
      `SELECT p.voornaam, p.achternaam, a.van, a.tot FROM team_spelers ts ${leden}
         JOIN afwezigheden a ON a.persoon_id = ts.persoon_id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND a.tot >= ? AND a.van <= ?
        ORDER BY a.van, a.tot, lower(p.voornaam)`
    )
    .bind(team, seizoen.code, vandaag, tot)
    .all();
  const los = await db
    .prepare(
      `SELECT p.voornaam, p.achternaam, x.soort, x.datum, x.begin FROM team_spelers ts ${leden}
         JOIN aanwezigheden a ON a.persoon_id = ts.persoon_id AND a.opgave_status = 'afwezig' AND a.afwezigheid_id IS NULL
         JOIN (SELECT 'training' AS soort, id, datum, begin, status, team_guid FROM trainingen
               UNION ALL SELECT 'wedstrijd', id, datum, begin, status, team_guid FROM wedstrijden WHERE bij_bond = 1) x
           ON x.soort = a.soort AND x.id = a.activiteit_id AND x.team_guid = ts.team_guid
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND x.datum >= ? AND x.datum <= ? AND x.status NOT IN (${NIET_DOOR})
        ORDER BY x.datum, x.begin, lower(p.voornaam)`
    )
    .bind(team, seizoen.code, vandaag, tot)
    .all();
  return json({
    periodes: (periodes.results ?? []).map((r) => ({ naam: volledig(r), van: r.van, tot: r.tot })),
    los: (los.results ?? []).map((r) => ({ naam: volledig(r), soort: r.soort, datum: r.datum, begin: r.begin })),
  });
}

const volledig = (p) => `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim();

function ploegUit(ctx) {
  const team = new URL(ctx.request.url).searchParams.get('team');
  if (!team) return { fout: fout(400, 'team ontbreekt') };
  if (!ctx.rechten.mag('team.aanwezigheid.bekijken', team)) return { fout: fout(403, 'geen recht op deze ploeg') };
  return { team };
}

/** GET /api/admin/aanwezigheid/overzicht?team= */
export async function aanwezigheidOverzicht(ctx, { nu = new Date() } = {}) {
  const { team, fout: mis } = ploegUit(ctx);
  if (mis) return mis;
  const { spelers, voorbij, rij, geselecteerd } = await ophalen(ctx.db, team, ctx.seizoen.code, nu);
  return json({
    spelers: spelers.map((p) => {
      const uit = { id: p.id, naam: volledig(p), training: leeg(), wedstrijd: leeg(), maanden: {} };
      for (const a of voorbij) {
        tel(uit[a.soort], rij(a, p), { geselecteerd: geselecteerd(a, p) });
        // Per maand enkel de trainingen (C4, 0.88.0): bij een wedstrijd beslist de selectie mee.
        if (a.soort === 'training') tel((uit.maanden[a.datum.slice(0, 7)] ??= leeg()), rij(a, p));
      }
      uit.maanden = Object.fromEntries(Object.entries(uit.maanden).map(([m, t]) => [m, [t.aanwezig, t.gekend]]));
      return uit;
    }),
  });
}

/** Wat er bij één speler en één activiteit staat, in gewone woorden. */
export function uitkomstTekst(rij, geselecteerd = true) {
  const t = tel(leeg(), rij, { geselecteerd });
  if (t.te_laat) return 'te laat';
  if (t.aanwezig) return 'aanwezig';
  if (t.verwittigd) return 'afwezig, verwittigd';
  if (t.niet_verwittigd) return 'afwezig, niet verwittigd';
  if (t.uitgesloten) return 'uitgesloten';
  return t.niet_geselecteerd ? 'niet geselecteerd' : 'niets ingevuld';
}

const KOLOMMEN = [['naam', 'Naam'], ['soort', 'Soort'], ['datum', 'Datum'], ['begin', 'Uur'], ['tegenstander', 'Tegenstander'], ['uitkomst', 'Aanwezigheid']];

/**
 * GET /api/admin/aanwezigheid/bestand?team= — alles van dit seizoen als CSV (S13, 0.88.0).
 *
 * Eén rij per speler per activiteit: daar maakt een rekenblad elke telling van. De
 * reden van een afwezigheid staat er niet in: ziek zijn hoort niet in een bestand
 * dat rondgaat. Wie het nam, staat in het logboek.
 */
export async function aanwezigheidBestand(ctx, { nu = new Date() } = {}) {
  const { team, fout: mis } = ploegUit(ctx);
  if (mis) return mis;
  const { db, persoon, seizoen } = ctx;
  const ploeg = await db.prepare(`SELECT naam FROM teams WHERE guid = ? AND seizoen = ?`).bind(team, seizoen.code).first();
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  const { spelers, voorbij, rij, geselecteerd } = await ophalen(db, team, seizoen.code, nu);
  const activiteiten = [...voorbij].sort((a, b) => `${a.datum} ${a.begin}`.localeCompare(`${b.datum} ${b.begin}`));
  const rijen = spelers.flatMap((p) => activiteiten.map((a) => ({
    naam: volledig(p), soort: a.soort, datum: a.datum, begin: a.begin, tegenstander: a.tegenstander, uitkomst: uitkomstTekst(rij(a, p), geselecteerd(a, p)),
  })));
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'aanwezigheden als bestand genomen', details: ploeg.naam });
  return new Response(`\uFEFF${csvSchrijven(rijen, KOLOMMEN.map(([sleutel, label]) => ({ sleutel, label })), ';')}`, {
    status: 200,
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="aanwezigheden.csv"' },
  });
}

export const WEKEN = 4;
// Eén keer missen zegt niets. Drie trainingen na elkaar waarvan we iets weten, wel.
const GENOEG = 3;

/**
 * GET /api/admin/aanwezigheid/ploegen — de opkomst van al je ploegen (C26, 0.88.0).
 *
 * Voor een coördinator: hoe loopt het, en wie zien we al een tijd niet? Enkel de
 * trainingen van de laatste vier weken; dezelfde regels als tel(), maar in SQL,
 * want een beheerder heeft twintig ploegen.
 */
export async function ploegenOpkomst(ctx, { nu = new Date() } = {}) {
  const { db, rechten, seizoen } = ctx;
  const van = rechten.ploegenMet('team.aanwezigheid.bekijken');
  const ploegen = van === '*' ? null : [...(van ?? [])];
  const vandaag = brusselDatum(nu);
  const r = await db
    .prepare(
      `WITH per AS (
         SELECT ts.team_guid, ts.persoon_id, t.id,
                CASE WHEN a.vaststelling_status IN ('aanwezig', 'te_laat') THEN 'ja'
                     WHEN a.uitgesloten = 1 THEN NULL
                     WHEN a.vaststelling_status = 'afwezig' OR a.opgave_status = 'afwezig' THEN CASE WHEN a.opgave_status = 'afwezig' THEN 'verwittigd' ELSE 'nee' END
                     WHEN a.opgave_status = 'aanwezig' THEN 'ja' END AS was
           FROM trainingen t
           JOIN teams g ON g.guid = t.team_guid AND g.seizoen = t.seizoen AND g.gevolgd = 1
           JOIN team_spelers ts ON ts.team_guid = t.team_guid AND ts.seizoen = t.seizoen AND (ts.bij_bond = 1 OR ts.bron = 'club')
           LEFT JOIN aanwezigheden a ON a.soort = 'training' AND a.activiteit_id = t.id AND a.persoon_id = ts.persoon_id
          WHERE t.seizoen = ?1 AND t.datum >= ?2 AND t.datum < ?3 AND t.status NOT IN (${NIET_DOOR})
            AND (?4 IS NULL OR t.team_guid IN (SELECT value FROM json_each(?4)))
       )
       SELECT per.team_guid, g.naam AS ploeg, p.voornaam, p.achternaam, per.persoon_id,
              count(DISTINCT per.id) AS trainingen, count(was) AS gekend, sum(coalesce(was = 'ja', 0)) AS aanwezig, sum(coalesce(was = 'verwittigd', 0)) AS verwittigd
         FROM per
         JOIN teams g ON g.guid = per.team_guid AND g.seizoen = ?1
         JOIN personen p ON p.id = per.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
        GROUP BY per.team_guid, per.persoon_id
        ORDER BY g.categorie, g.naam, lower(p.achternaam), lower(p.voornaam)`
    )
    .bind(seizoen.code, plusDagen(vandaag, -7 * WEKEN), vandaag, ploegen && JSON.stringify(ploegen))
    .all();

  const per = new Map();
  const weg = [];
  for (const x of r.results ?? []) {
    const p = per.get(x.team_guid) ?? { guid: x.team_guid, naam: x.ploeg, trainingen: x.trainingen, gekend: 0, aanwezig: 0 };
    p.gekend += x.gekend;
    p.aanwezig += x.aanwezig;
    per.set(x.team_guid, p);
    if (x.gekend >= GENOEG && !x.aanwezig) weg.push({ id: x.persoon_id, team: x.team_guid, naam: volledig(x), ploeg: x.ploeg, gemist: x.gekend, verwittigd: x.verwittigd });
  }
  if (weg.length) {
    const laatst = await db
      .prepare(
        `SELECT a.persoon_id, a.team_guid, max(t.datum) AS datum
           FROM aanwezigheden a JOIN trainingen t ON t.id = a.activiteit_id
          WHERE a.soort = 'training' AND a.seizoen = ?1 AND a.persoon_id IN (SELECT value FROM json_each(?2))
            AND (a.vaststelling_status IN ('aanwezig', 'te_laat') OR (a.vaststelling_status IS NULL AND a.opgave_status = 'aanwezig' AND a.uitgesloten = 0)) AND t.datum < ?3 AND t.status NOT IN (${NIET_DOOR})
          GROUP BY a.persoon_id, a.team_guid`
      )
      .bind(seizoen.code, JSON.stringify(weg.map((w) => w.id)), vandaag)
      .all();
    const op = new Map((laatst.results ?? []).map((l) => [`${l.persoon_id}|${l.team_guid}`, l.datum]));
    for (const w of weg) w.laatst = op.get(`${w.id}|${w.team}`) ?? null;
  }
  return json({ weken: WEKEN, ploegen: [...per.values()], weg: weg.map(({ id, team, ...rest }) => rest) });
}
