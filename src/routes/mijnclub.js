// Mijn club (T7): alle wedstrijden van de gevolgde ploegen op één plek, en per
// persoon welke ploegen hij ziet en welke hij 'op de hoogte houdt'.
//
// Een bewuste afwijking van punt F (backlog): ook een speler of ouder ziet hier
// wedstrijden van andere ploegen. Datum, uur, zaal en uitslag zijn geen
// aanwezigheidsgegevens; elke andere plek in de app blijft strenger.
//
// Wie het is, komt uit het token; geen `namens` — het is een voorkeur van wie
// aangemeld is, ook een ouder die voor zijn kinderen kijkt.

import { FORFAIT } from '../lib/aanwezigheidregels.js';
import { json, fout, leesJson } from '../lib/http.js';
import { brusselDatum, brusselUur, isDatum } from '../lib/klok.js';
import { mijnclubVenster, toonPloegen, netteUitslag, WISSELUUR } from '../lib/mijnclub.js';
import { standenVan } from '../lib/standen.js';
import { ploegenVan } from './mij.js';
import { wedstrijdbladUrl } from '../officials/routes.js';

async function gevolgdePloegen(db, seizoen) {
  const r = await db
    .prepare(
      `SELECT guid, naam, naam_kort, categorie FROM teams
        WHERE seizoen = ? AND gevolgd = 1 AND bij_bond = 1
        ORDER BY categorie, naam`
    )
    .bind(seizoen)
    .all();
  return r.results ?? [];
}

async function keuzesVan(db, persoonId) {
  const r = await db
    .prepare(`SELECT team_guid, tonen, op_de_hoogte FROM mijnclub_ploegen WHERE persoon_id = ?`)
    .bind(persoonId)
    .all();
  return r.results ?? [];
}

/** De gevolgde ploegen met wat deze persoon er van ziet. */
async function ploegenVoor(ctx) {
  const { db, persoon, seizoen } = ctx;
  const ploegen = await gevolgdePloegen(db, seizoen.code);
  const eigen = new Set((await ploegenVan(db, persoon.id, seizoen.code, false)).map((p) => p.guid));
  const keuzes = await keuzesVan(db, persoon.id);
  return {
    ploegen: toonPloegen(ploegen, eigen, keuzes),
    gekozen: keuzes.some((k) => k.tonen === 0 || k.tonen === 1),
  };
}

const MOMENT = `w.datum || ' ' || w.begin`;

/**
 * GET /api/mijnclub[?van=&tot=] — de wedstrijden van maandagmiddag tot maandagmiddag, en de ploegen.
 * `eerder` en `later` zijn het venster waar er de vorige of de volgende wedstrijden staan: zo
 * springt het scherm over een vakantie in één tik. Null als er geen meer zijn.
 */
export async function mijnclubTonen(ctx) {
  const { db, request, seizoen } = ctx;
  const url = new URL(request.url);
  const standaard = mijnclubVenster(brusselDatum(), `${String(brusselUur()).padStart(2, '0')}:00`);
  const datum = (s) => (isDatum(s) ? s : null);
  const van = datum(url.searchParams.get('van')) ?? standaard.van;
  const tot = datum(url.searchParams.get('tot')) ?? standaard.tot;
  if (tot <= van) return fout(400, 'tot moet na van liggen');

  const { ploegen, gekozen } = await ploegenVoor(ctx);
  const getoond = new Set(ploegen.filter((p) => p.tonen).map((p) => p.guid));

  // Filteren op voorwaarden en daarna in JavaScript op de getoonde ploegen,
  // niet met een IN-lijst van GUID's: D1 staat honderd parameters toe.
  const r = await db
    .prepare(
      `SELECT w.id, w.wedstrijd_guid, w.team_guid, w.datum, w.begin, w.thuis, w.tegenstander,
              w.locatie_tekst, w.uitslag, w.status, ${FORFAIT} AS forfait
         FROM wedstrijden w
         JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
         LEFT JOIN officials_wedstrijd o ON o.wedstrijd_id = w.id
        WHERE w.seizoen = ?1 AND t.gevolgd = 1 AND w.bij_bond = 1 AND w.datum >= ?2 AND w.datum <= ?3
          AND (${MOMENT}) >= ?2 || ' ${WISSELUUR}' AND (${MOMENT}) < ?3 || ' ${WISSELUUR}'
        ORDER BY w.datum, w.begin`
    )
    .bind(seizoen.code, van, tot)
    .all();
  const naamVan = new Map(ploegen.map((p) => [p.guid, p.naam_kort || p.naam]));
  const wedstrijden = (r.results ?? [])
    .filter((w) => getoond.has(w.team_guid))
    .map((w) => ({
      id: w.id,
      datum: w.datum,
      uur: w.begin,
      ploeg: naamVan.get(w.team_guid),
      team_guid: w.team_guid,
      thuis: w.thuis === 1,
      tegenstander: w.tegenstander,
      locatie: w.locatie_tekst,
      uitslag: netteUitslag(w.uitslag),
      forfait: w.forfait ?? null,
      status: w.status,
      wedstrijdblad: wedstrijdbladUrl(w.wedstrijd_guid),
    }));

  const rand = await db
    .prepare(
      `SELECT max(CASE WHEN (${MOMENT}) < ?3 || ' ${WISSELUUR}' THEN (${MOMENT}) END) AS eerder,
              min(CASE WHEN (${MOMENT}) >= ?4 || ' ${WISSELUUR}' THEN (${MOMENT}) END) AS later
         FROM wedstrijden w
        WHERE w.seizoen = ?1 AND w.bij_bond = 1 AND w.team_guid IN (SELECT value FROM json_each(?2))`
    )
    .bind(seizoen.code, JSON.stringify([...getoond]), van, tot)
    .first();
  const venster = (moment) => (moment ? mijnclubVenster(...moment.split(' ')) : null);

  return json({ van, tot, gekozen, ploegen, wedstrijden, eerder: venster(rand?.eerder)?.van ?? null, later: venster(rand?.later)?.tot ?? null });
}

/**
 * GET /api/mijnclub/standen — de rangschikkingen van de ploegen die je toont (S8, 0.88.0), de huidige
 * apart van de voorbije (S132). Eén keer per reeks, ook als er twee ploegen van de club in zitten,
 * en die van je eigen ploegen eerst.
 */
export async function mijnclubStanden(ctx) {
  const { ploegen } = await ploegenVoor(ctx);
  const getoond = ploegen.filter((p) => p.tonen).sort((a, b) => b.eigen - a.eigen);
  const standen = await standenVan(ctx.db, ctx.seizoen.code, getoond.map((p) => p.guid), brusselDatum());
  const reeksen = new Map();
  for (const p of getoond) {
    for (const { team_guid, poule_guid, voorbij, ...stand } of standen.filter((s) => s.team_guid === p.guid)) {
      const reeks = reeksen.get(poule_guid) ?? { ...stand, voorbij: true, ploegen: [] };
      reeks.ploegen.push({ guid: p.guid, naam: p.naam_kort || p.naam });
      // Voor één ploeg nog bezig, dan is de reeks niet voorbij.
      if (!voorbij) reeks.voorbij = false;
      reeksen.set(poule_guid, reeks);
    }
  }
  const deel = (voorbij) => [...reeksen.values()].filter((r) => r.voorbij === voorbij).map(({ voorbij: _, ...r }) => r);
  return json({ huidig: deel(false), voorbij: deel(true), getoond: getoond.length });
}

/** GET /api/mijnclub/ploegen — enkel de keuze, voor Mijn voorkeuren. */
export async function mijnclubPloegen(ctx) {
  return json(await ploegenVoor(ctx));
}

/**
 * POST /api/mijnclub/keuze  { ploegen: [{ team_guid, tonen, op_de_hoogte }] }
 *
 * De volledige keuze, voor alle gevolgde ploegen samen: zo is ze daarna een
 * gemaakte keuze en geen standaard meer. Een ploeg die niet gevolgd wordt,
 * wordt geweigerd. In één batch: alles of niets.
 */
export async function mijnclubKeuzeBewaren(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const body = (await leesJson(request)) ?? {};
  if (!Array.isArray(body.ploegen)) return fout(400, 'ploegen ontbreekt');
  const gevolgd = new Set((await gevolgdePloegen(db, seizoen.code)).map((p) => p.guid));
  const bit = (v) => (v === true || v === 1 ? 1 : v === false || v === 0 ? 0 : null);
  const rijen = [];
  for (const k of body.ploegen) {
    if (!gevolgd.has(k?.team_guid)) return fout(400, `onbekende of niet gevolgde ploeg: ${k?.team_guid}`);
    const tonen = bit(k.tonen);
    const hoogte = bit(k.op_de_hoogte);
    if (tonen === null || hoogte === null) return fout(400, 'tonen en op_de_hoogte moeten ja of nee zijn');
    rijen.push([k.team_guid, tonen, hoogte]);
  }
  await db.batch([
    db.prepare(`DELETE FROM mijnclub_ploegen WHERE persoon_id = ?`).bind(persoon.id),
    ...rijen.map(([guid, tonen, hoogte]) =>
      db
        .prepare(`INSERT INTO mijnclub_ploegen (persoon_id, team_guid, tonen, op_de_hoogte) VALUES (?, ?, ?, ?)`)
        .bind(persoon.id, guid, tonen, hoogte)
    ),
  ]);
  return json(await ploegenVoor(ctx));
}
