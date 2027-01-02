// De rangschikking per ploeg (S8, 0.88.0).
//
// De bond geeft per reeks (poule) een lijst met de stand. De code van de reeks is die
// van de wedstrijd zonder de laatste twee tekens. Een oefenwedstrijd of een
// kwartfinale zit ook in zo'n reeks, maar zonder rang: die tonen we niet.
//
// De jeugd speelt twee rondes, en wordt na de eerste opnieuw ingedeeld. Zo'n nieuwe reeks
// heeft pas een rang als er gespeeld is, maar wie tegen wie speelt, wil iedereen vooraf weten.
// Een competitiereeks tonen we dus ook zonder rang (S112, 0.104.0).
//
// Een ophaling is één oproep per reeks, en een Worker mag er maar vijftig doen. Dus
// een paar keer per dag telkens twintig, de langst geleden opgehaalde eerst, en enkel
// waar er intussen gespeeld is.

import { haalVbl, VBL_BASIS } from './vbl.js';
import { brusselDatum } from './klok.js';

export const PER_RONDE = 20;

export const pouleUrl = (guid, basis = VBL_BASIS) => `${basis}/PouleByGuid?pouleguid=${encodeURIComponent(guid)}`;
// Een korte code vult de bond in de wedstrijd aan met spaties. Met die spaties erbij geeft hij een
// lege lijst, en zo mislukte de taak zodra er enkel nog zo'n reeks overbleef (0.99.0).
const POULE = `rtrim(substr(w.wedstrijd_guid, 1, length(w.wedstrijd_guid) - 2))`;

const getal = (v) => Number.parseInt(String(v ?? '').trim(), 10) || 0;

/** De code van een competitiereeks, of null bij een oefenwedstrijd (OR…) of een beker (B…). */
function competitie(pouleGuid) {
  const reeks = /^BVBL\d{8}([A-Z]{2}.*)$/.exec(String(pouleGuid ?? '').trim())?.[1];
  return !reeks || reeks.startsWith('OR') || reeks.startsWith('B') ? null : reeks;
}

/**
 * Een competitie waar de bond een stand van bijhoudt. Bij de U8, U10 en U12 doet hij dat niet:
 * nagekeken op 1 januari 2027, na een hele ronde stond alles daar nog op nul.
 */
export function heeftStand(pouleGuid) {
  const reeks = competitie(pouleGuid);
  if (!reeks) return false;
  const jeugd = /^IN[A-Z](\d\d)/.exec(reeks);
  return !jeugd || Number(jeugd[1]) >= 14;
}

/** Het antwoord van de bond, tot wat het scherm toont. De bond stuurt cijfers als tekst met spaties. */
export function leesStand(data) {
  const poule = Array.isArray(data) ? data[0] : data;
  if (!poule || !Array.isArray(poule.teams ?? [])) throw new Error('de bond gaf geen reeks terug');
  const rijen = (poule.teams ?? []).filter(Boolean).map((t) => ({
    guid: t.guid ?? null,
    naam: String(t.naam ?? '').trim(),
    rang: getal(t.rangNr) || null,
    gespeeld: getal(t.wedAant),
    gewonnen: getal(t.wedWinst),
    gelijk: getal(t.wedGelijk),
    verloren: getal(t.wedVerloren),
    punten: getal(t.wedPunt),
    voor: getal(t.ptVoor),
    tegen: getal(t.ptTegen),
  }));
  // Zonder rang blijft de volgorde die van de bond, zoals op hun eigen pagina.
  rijen.sort((a, b) => (a.rang ?? 999) - (b.rang ?? 999) || b.punten - a.punten);
  return { naam: String(poule.naam ?? '').trim() || null, rijen };
}

/** De geplande taak: de reeksen van de gevolgde ploegen waar er sinds de vorige keer gespeeld is. */
export async function haalStanden({ db, seizoen }, fetcher = fetch) {
  const poules = (
    await db
      .prepare(
        `SELECT ${POULE} AS guid, max(s.opgehaald) AS opgehaald
           FROM wedstrijden w
           JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen AND t.gevolgd = 1 AND t.bij_bond = 1
           LEFT JOIN standen s ON s.poule_guid = ${POULE}
          WHERE w.seizoen = ?1 AND w.bij_bond = 1 AND w.bron = 'vbl' AND length(w.wedstrijd_guid) > 10
            -- Een uitslag komt soms pas een paar dagen later binnen.
            AND (s.opgehaald IS NULL OR (w.datum <= ?2 AND w.datum >= date(s.opgehaald, '-3 days') AND s.opgehaald < datetime('now', '-5 hours')))
          GROUP BY 1 ORDER BY max(s.opgehaald) IS NOT NULL, max(s.opgehaald), 1 LIMIT ?3`
      )
      .bind(seizoen.code, brusselDatum(), PER_RONDE)
      .all()
  ).results ?? [];
  const fouten = [];
  const nieuw = [];
  // Per vijf tegelijk: snel genoeg, en we overvallen de bond niet.
  for (let i = 0; i < poules.length; i += 5) {
    await Promise.all(poules.slice(i, i + 5).map(async ({ guid }) => {
      try {
        nieuw.push({ guid, ...leesStand(await haalVbl(pouleUrl(guid), (u, o) => fetcher(u, { ...o, signal: AbortSignal.timeout(15000) }))) });
      } catch (e) {
        fouten.push(`${guid}: ${String(e?.message ?? e).slice(0, 100)}`);
      }
    }));
  }
  if (nieuw.length) {
    await db.batch(nieuw.map((p) =>
      db
        .prepare(
          `INSERT INTO standen (poule_guid, seizoen, naam, rijen) VALUES (?, ?, ?, ?)
           ON CONFLICT (poule_guid) DO UPDATE SET naam = excluded.naam, rijen = excluded.rijen, opgehaald = datetime('now')`
        )
        .bind(p.guid, seizoen.code, p.naam, JSON.stringify(p.rijen))));
  }
  return { opgehaald: nieuw.length, fouten };
}

/**
 * De standen van deze ploegen: elke competitiereeks met een rang, en elke die nog moet beginnen.
 * Geen beker: een rang in een poule van drie zegt niets over het seizoen (S132).
 * De reeks met de laatste wedstrijd eerst, dus de tweede ronde boven de eerste, zoals bij de bond.
 *
 * `voorbij`: de ploeg speelde er haar laatste wedstrijd, en er is een nieuwere reeks. Na het
 * seizoen is er geen nieuwere, en dan blijft de laatste stand gewoon de huidige.
 */
export async function standenVan(db, seizoen, guids, vandaag) {
  const rijen = (
    await db
      .prepare(
        `SELECT w.team_guid, s.poule_guid, s.naam, s.rijen, s.opgehaald, max(w.datum) AS laatste
           FROM wedstrijden w JOIN standen s ON s.poule_guid = ${POULE}
          WHERE w.seizoen = ?1 AND w.bij_bond = 1 AND w.team_guid IN (SELECT value FROM json_each(?2))
          GROUP BY w.team_guid, s.poule_guid ORDER BY max(w.datum) DESC`
      )
      .bind(seizoen, JSON.stringify(guids))
      .all()
  ).results ?? [];
  const gezien = new Set();
  return rijen
    .map((r) => ({ ...r, rijen: JSON.parse(r.rijen) }))
    .filter((r) => competitie(r.poule_guid) && (r.rijen.some((x) => x.rang) || (r.rijen.length && heeftStand(r.poule_guid))))
    .map(({ laatste, ...r }) => {
      const voorbij = gezien.has(r.team_guid) && laatste < vandaag;
      gezien.add(r.team_guid);
      return { ...r, voorbij };
    });
}
