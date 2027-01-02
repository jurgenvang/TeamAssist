// Eigen wedstrijden beheren (0.52.0, uit YOAssist): toevoegen, wijzigen,
// verwijderen, en een CSV-bestand inlezen.
//
// Ze krijgen `bron = 'handmatig'`. De synchronisatie met de bond laat ze met
// rust; voor de rest zijn het gewone wedstrijden: ze staan in de agenda, bij de
// ploeg, in Mijn club en — thuis, bij een ploeg met officials — in de
// aanduidingslijst.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { verwittigPloeg } from '../../lib/verwittigen.js';
import { bijAndereDag, meldWedstrijden, vraagtAandacht } from '../../lib/wedstrijdbericht.js';
import { csvLezen, csvSchrijven } from '../../lib/csv.js';
import { takenVoorWedstrijd } from '../../lib/wedstrijdtaken.js';
import {
  EIGEN_GUID, KOLOMMEN, VOORBEELD_TEGENSTANDER, beoordeel, beoordeelMoment, maakPlan, ploegZoeker,
} from '../../lib/eigenwedstrijd.js';
import { verwittigVolgers, wedstrijdBeschrijving } from './wedstrijden.js';
import { brusselDatum } from '../../lib/klok.js';
import { OP_WEDSTRIJD, VERWERKT } from '../../officials/mentor.js';

const MAX_RIJEN = 300;
const vandaag = () => brusselDatum();

async function ploegenVan(db, seizoen) {
  const r = await db
    .prepare(
      `SELECT guid, naam, naam_kort, categorie, gevolgd, officials FROM teams
        WHERE seizoen = ? AND bij_bond = 1 AND (gevolgd = 1 OR officials = 1)
        ORDER BY gevolgd DESC, coalesce(naam_kort, naam)`
    )
    .bind(seizoen)
    .all();
  return r.results ?? [];
}

/**
 * De gekende zalen, met hun GUID bij de bond: die van de club, en waar er dit
 * seizoen al gespeeld werd. De GUID telt mee bij het zoeken naar botsingen voor
 * een official — twee wedstrijden in dezelfde zaal kunnen dichter op elkaar.
 */
async function zalenVan(db, seizoen) {
  const r = await db
    .prepare(
      `SELECT naam, vbl_acc_guid AS guid FROM zalen WHERE actief = 1
        UNION ALL
       SELECT locatie_tekst, max(vbl_acc_guid) FROM wedstrijden
        WHERE seizoen = ? AND bron = 'vbl' AND locatie_tekst IS NOT NULL GROUP BY locatie_tekst`
    )
    .bind(seizoen)
    .all();
  const op = new Map();
  for (const z of r.results ?? []) {
    const s = z.naam.trim().toLowerCase();
    if (!op.get(s)?.guid) op.set(s, { naam: op.get(s)?.naam ?? z.naam.trim(), guid: z.guid ?? null });
  }
  return op;
}
const zaalGuid = (zalen, naam) => zalen.get(String(naam ?? '').toLowerCase())?.guid ?? null;

/** Wat er al staat. Een wedstrijd die niet meer bij de bond staat, bezet haar moment niet. */
async function bezetteMomenten(db, seizoen) {
  const r = await db
    .prepare(`SELECT id, team_guid, datum, begin, bron FROM wedstrijden WHERE seizoen = ? AND bij_bond = 1`)
    .bind(seizoen)
    .all();
  return r.results ?? [];
}

const bestaatAl = (w) => (w.bron === 'vbl'
  ? 'de bond heeft voor deze ploeg al een wedstrijd op dat moment'
  : 'deze ploeg heeft al een eigen wedstrijd op dat moment');

/**
 * Schrijft nieuwe wedstrijden weg, met hun open taken en hun plaats in de
 * aanduidingslijst. Drie opdrachten, hoeveel wedstrijden het er ook zijn: de
 * rijen gaan als JSON mee, want D1 beperkt parameters en opdrachten per verzoek.
 */
async function schrijf(db, seizoen, nieuw, ploegen, zalen) {
  const opGuid = new Map(ploegen.map((p) => [p.guid, p]));
  const rijen = nieuw.map((w) => ({
    ...w, thuis: w.thuis ? 1 : 0, guid: `${EIGEN_GUID}${crypto.randomUUID()}`, acc: zaalGuid(zalen, w.locatie_tekst),
  }));
  // Taken enkel voor een ploeg die TeamAssist beheert, zoals bij de bond.
  const taken = rijen.flatMap((w) => {
    const p = opGuid.get(w.team_guid);
    return p.gevolgd ? takenVoorWedstrijd({ categorie: p.categorie, thuis: w.thuis === 1 }).map((taak) => ({ guid: w.guid, taak })) : [];
  });
  await db.batch([
    db
      .prepare(
        `INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst, vbl_acc_guid, bron)
         SELECT json_extract(value, '$.guid'), json_extract(value, '$.team_guid'), ?, json_extract(value, '$.datum'),
                json_extract(value, '$.begin'), json_extract(value, '$.thuis'), json_extract(value, '$.tegenstander'),
                json_extract(value, '$.locatie_tekst'), json_extract(value, '$.acc'), 'handmatig'
           FROM json_each(?)`
      )
      .bind(seizoen, JSON.stringify(rijen)),
    db
      .prepare(
        `INSERT INTO wedstrijdtaken (wedstrijd_id, taak)
         SELECT w.id, json_extract(j.value, '$.taak') FROM json_each(?) j
           JOIN wedstrijden w ON w.wedstrijd_guid = json_extract(j.value, '$.guid')`
      )
      .bind(JSON.stringify(taken)),
    // De bond duidt hier nooit iemand aan. Dus meteen in de aanduidingslijst,
    // ook vanaf U14; een beheerder kan ze er zoals altijd uit halen.
    db
      .prepare(
        `INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code, scope, scope_reden, scope_op)
         SELECT w.id, t.categorie, c.code IS NOT NULL, CASE WHEN c.code IS NOT NULL THEN 'auto' END,
                CASE WHEN c.code IS NOT NULL THEN ? END
           FROM json_each(?) j
           JOIN wedstrijden w ON w.wedstrijd_guid = json_extract(j.value, '$.guid')
           JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
           LEFT JOIN officials_categorieen c ON c.code = t.categorie
          WHERE w.thuis = 1 AND t.officials = 1`
      )
      .bind(new Date().toISOString(), JSON.stringify(rijen)),
  ]);
}

/** GET /api/admin/eigen-wedstrijden — wat het scherm nodig heeft. */
export async function eigenTonen(ctx) {
  const { db, seizoen } = ctx;
  const r = await db
    .prepare(
      `SELECT w.id, w.team_guid, w.datum, w.begin, w.thuis, w.tegenstander, w.locatie_tekst,
              t.naam AS ploeg_naam, t.naam_kort, coalesce(o.scope, 0) AS in_lijst,
              (SELECT count(*) FROM ${OP_WEDSTRIJD} a WHERE a.wedstrijd_id = w.id AND a.status = 'toegewezen') AS aangeduid
         FROM wedstrijden w
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
         LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
        WHERE w.seizoen = ? AND w.bron = 'handmatig'
        ORDER BY w.datum, w.begin, t.naam`
    )
    .bind(seizoen.code)
    .all();
  const ploegen = await ploegenVan(db, seizoen.code);
  return json({
    ploegen: ploegen.map((p) => ({ guid: p.guid, naam: p.naam_kort || p.naam, gevolgd: p.gevolgd === 1 })),
    zalen: [...(await zalenVan(db, seizoen.code)).values()].map((z) => z.naam).sort((a, b) => a.localeCompare(b)),
    wedstrijden: r.results ?? [],
  });
}

/** POST /api/admin/eigen-wedstrijden  { ploeg, datum, uur, thuis, tegenstander, zaal } */
export async function eigenToevoegen(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const ploegen = await ploegenVan(db, seizoen.code);
  const b = beoordeel(body, ploegZoeker(ploegen), seizoen.code);
  if (b.fout) return fout(400, b.fout);
  const w = b.wedstrijd;
  const al = (await bezetteMomenten(db, seizoen.code)).find((x) => x.team_guid === w.team_guid && x.datum === w.datum && x.begin === w.begin);
  if (al) return fout(409, bestaatAl(al));

  await schrijf(db, seizoen.code, [w], ploegen, await zalenVan(db, seizoen.code));
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'eigen wedstrijd toegevoegd', details: `${w.ploeg}: ${wedstrijdBeschrijving(w)}` });
  return json({ toegevoegd: true });
}

/** Een eigen wedstrijd, of null. Wat van de bond komt, is hier onbestaande. */
function eigenVan(db, id, seizoen) {
  return db
    .prepare(
      `SELECT w.*, coalesce(t.naam_kort, t.naam) AS ploeg, t.naam, t.naam_kort, t.opgave_toegelaten_wedstrijd, t.selectie_aan FROM wedstrijden w
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
        WHERE w.id = ? AND w.seizoen = ? AND w.bron = 'handmatig'`
    )
    .bind(id, seizoen)
    .first();
}

/** Wie hoort dat een wedstrijd vervalt: de ploeg, de begeleiding en wie een taak heeft. Een official is dan al vrijgegeven. */
async function betrokkenen(db, w) {
  const r = await db
    .prepare(
      `SELECT p.id FROM personen p
        WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.id IN (
          SELECT persoon_id FROM rollen WHERE team_guid = ?1 AND seizoen = ?2 AND rol IN ('COORD', 'COACH', 'PLOEGV')
          UNION SELECT persoon_id FROM team_spelers WHERE team_guid = ?1 AND seizoen = ?2
          UNION SELECT persoon_id FROM wedstrijdtaken WHERE wedstrijd_id = ?3 AND persoon_id IS NOT NULL)`
    )
    .bind(w.team_guid, w.seizoen, w.id)
    .all();
  return (r.results ?? []).map((x) => x.id);
}

/** POST /api/admin/eigen-wedstrijden/wijzigen  { id, datum, uur, tegenstander, zaal } */
export async function eigenWijzigen(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const was = await eigenVan(db, Number(body.id) || 0, seizoen.code);
  if (!was) return fout(404, 'die eigen wedstrijd bestaat niet');
  const b = beoordeelMoment(body, seizoen.code);
  if (b.fout) return fout(400, b.fout);
  const w = { ...was, ...b.moment };
  if (['datum', 'begin', 'tegenstander', 'locatie_tekst'].every((v) => (was[v] ?? null) === (w[v] ?? null))) {
    return json({ gewijzigd: false, verwittigd: 0 });
  }
  const al = (await bezetteMomenten(db, seizoen.code))
    .find((x) => x.id !== was.id && x.team_guid === w.team_guid && x.datum === w.datum && x.begin === w.begin);
  if (al) return fout(409, bestaatAl(al));

  // Dezelfde zaal houdt haar GUID, ook als de zaal intussen anders heet.
  const acc = w.locatie_tekst === was.locatie_tekst ? was.vbl_acc_guid : zaalGuid(await zalenVan(db, seizoen.code), w.locatie_tekst);
  const ploeg = { guid: w.team_guid, naam: w.naam, naam_kort: w.naam_kort };
  const rij = { ...w, was, ploeg, antwoorden: was.opgave_toegelaten_wedstrijd === 1, selectie: was.selectie_aan === 1 && was.selectie_gepubliceerd === 1 };
  await db.batch([
    db
      .prepare(`UPDATE wedstrijden SET datum = ?, begin = ?, tegenstander = ?, locatie_tekst = ?, vbl_acc_guid = ? WHERE id = ? AND bron = 'handmatig'`)
      .bind(w.datum, w.begin, w.tegenstander, w.locatie_tekst, acc, was.id),
    ...bijAndereDag(db, rij),
  ]);
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: 'eigen wedstrijd gewijzigd',
    details: `${w.ploeg}: was ${wedstrijdBeschrijving(was)}, wordt ${wedstrijdBeschrijving(w)}`,
  });

  // Een rechtzetting achteraf vraagt niemands aandacht.
  if (!vraagtAandacht(rij)) return json({ gewijzigd: true, verwittigd: 0 });
  // De wijziging staat er al: een bericht dat niet lukt, maakt ze niet ongedaan.
  const { verstuurd: verwittigd } = await meldWedstrijden(ctx, [rij]).catch(() => ({ verstuurd: 0 }));
  // Wie de ploeg volgt in Mijn club, hoort het zoals bij een wedstrijd van de bond.
  await verwittigVolgers(ctx, [ploeg], [
    { ploeg: w.team_guid, gewijzigd: [{ ...w, was, meldbaar: true }] },
  ]);
  return json({ gewijzigd: true, verwittigd });
}

/**
 * POST /api/admin/eigen-wedstrijden/verwijderen  { id }
 * Niet als er iets aan hangt dat niet mag verdwijnen: een aanduiding (die
 * official moet eerst vrijgegeven worden, en krijgt dan bericht), een
 * vergoeding of een vastgestelde aanwezigheid.
 */
export async function eigenVerwijderen(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const w = await eigenVan(db, Number(body.id) || 0, seizoen.code);
  if (!w) return fout(404, 'die eigen wedstrijd bestaat niet');
  const vast = await db
    .prepare(
      `SELECT (SELECT count(*) FROM ${OP_WEDSTRIJD} WHERE wedstrijd_id = ? AND status = 'toegewezen') AS aangeduid,
              (SELECT count(*) FROM ${VERWERKT} WHERE wedstrijd_guid = ?) AS verrekend,
              (SELECT count(*) FROM aanwezigheden WHERE soort = 'wedstrijd' AND activiteit_id = ? AND vaststelling_status IS NOT NULL) AS vastgesteld`
    )
    .bind(w.id, w.wedstrijd_guid, w.id)
    .first();
  if (vast.aangeduid) return fout(409, 'geef eerst de aangeduide officials vrij; zij krijgen dan ook bericht');
  if (vast.verrekend) return fout(409, 'deze wedstrijd zit in een afgesloten vergoeding en blijft dus staan');
  if (vast.vastgesteld) return fout(409, 'de aanwezigheden zijn al genoteerd; de wedstrijd blijft dus staan');

  // Vóór het wissen: daarna is niet meer te achterhalen wie een taak had.
  const ids = w.datum < vandaag() ? [] : await betrokkenen(db, w);
  await db.batch([
    // Geen foreign key op aanwezigheden (één tabel voor twee soorten), en geen
    // cascade op de selectie en de taken: zelf wissen. De rest volgt vanzelf.
    db.prepare(`DELETE FROM aanwezigheden WHERE soort = 'wedstrijd' AND activiteit_id = ?`).bind(w.id),
    db.prepare(`DELETE FROM activiteit_notas WHERE soort = 'wedstrijd' AND activiteit_id = ?`).bind(w.id),
    db.prepare(`DELETE FROM wedstrijdselecties WHERE wedstrijd_id = ?`).bind(w.id),
    db.prepare(`DELETE FROM wedstrijdtaken WHERE wedstrijd_id = ?`).bind(w.id),
    db.prepare(`DELETE FROM wedstrijden WHERE id = ? AND bron = 'handmatig'`).bind(w.id),
  ]);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'eigen wedstrijd verwijderd', details: `${w.ploeg}: ${wedstrijdBeschrijving(w)}` });
  const uit = await verwittigPloeg(ctx, ids, {
    onderwerp: `Gaat niet door — ${w.ploeg}`,
    kort: `De wedstrijd van ${wedstrijdBeschrijving(w)} gaat niet door`,
    inhoud: `De wedstrijd van ${w.ploeg} van ${wedstrijdBeschrijving(w)} gaat niet door.`,
    soort: 'wedstrijd',
  }).catch(() => ({ verstuurd: 0 }));
  return json({ verwijderd: true, verwittigd: uit.verstuurd + (uit.omgeleid ?? 0) });
}

/** GET /api/admin/eigen-wedstrijden/sjabloon — de kolommen, met één voorbeeldrij. */
export async function eigenSjabloon(ctx) {
  const { db, seizoen } = ctx;
  const ploeg = (await ploegenVan(db, seizoen.code))[0];
  const csv = csvSchrijven(
    [{
      ploeg: ploeg?.naam_kort || ploeg?.naam || 'U12 A', datum: `${seizoen.code.slice(0, 4)}-09-05`, uur: '14:00',
      thuis: 'thuis', tegenstander: VOORBEELD_TEGENSTANDER, zaal: '',
    }],
    KOLOMMEN.map((k) => ({ sleutel: k, label: k }))
  );
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="sjabloon-eigen-wedstrijden-${seizoen.code}.csv"`,
    },
  });
}

/** POST /api/admin/eigen-wedstrijden/sjabloon — een droogloop, tenzij ?uitvoeren=1. */
export async function eigenInlezen(ctx) {
  const { db, persoon, seizoen, request } = ctx;
  const uitvoeren = new URL(request.url).searchParams.get('uitvoeren') === '1';
  const rijen = csvLezen(await request.text());
  if (!rijen.length) return fout(400, 'er staan geen wedstrijden in dit bestand');
  if (rijen.length > MAX_RIJEN) return fout(400, `hoogstens ${MAX_RIJEN} wedstrijden per bestand`);
  const ontbreekt = KOLOMMEN.filter((k) => k !== 'zaal' && !(k in rijen[0]));
  if (ontbreekt.length) return fout(400, `deze kolommen ontbreken: ${ontbreekt.join(', ')}`);

  const ploegen = await ploegenVan(db, seizoen.code);
  const plan = maakPlan(rijen, ploegen, await bezetteMomenten(db, seizoen.code), seizoen.code);
  if (uitvoeren && plan.nieuw.length) {
    await schrijf(db, seizoen.code, plan.nieuw, ploegen, await zalenVan(db, seizoen.code));
    await logSchrijf(db, {
      soort: 'beheer', wie: persoon.id, wat: 'eigen wedstrijden ingelezen',
      details: `${plan.nieuw.length} nieuw, ${plan.bestaat.length} stonden er al, ${plan.rijfouten.length} rijen met een fout`,
    });
  }
  return json({ droogloop: !uitvoeren, ...plan });
}
