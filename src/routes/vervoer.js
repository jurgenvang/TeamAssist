// Vervoer naar een uitwedstrijd (S3, 0.88.0).
//
// De ouders regelen het zelf: wie rijdt, zegt hoeveel plaatsen er zijn, en wie mee
// wil, neemt er een. De begeleiding kijkt mee en ziet wie nog niets heeft, maar deelt
// niemand in (beslist door Jurgen, 28 december 2026).
//
// Wie het ziet: wie de namen van de ploeg mag zien. Er staat geen telefoonnummer bij.
// Je rijdt altijd zelf, en neemt een plaats voor jezelf of voor je eigen kind.

import { json, fout, leesJson } from '../lib/http.js';
import { brusselMoment, dagTekst } from '../lib/klok.js';
import { GAAT_NIET_DOOR } from '../lib/aanwezigheidregels.js';
import { magBijActiviteit } from '../lib/rechten.js';
import { magNamens } from '../lib/namens.js';
import { totActiviteit } from '../lib/maildienst.js';
import { verwittigBundel } from '../lib/verwittigen.js';

export const PLAATSEN_MAX = 8;
export const NOTA_MAX = 120;
const NIET_DOOR = GAAT_NIET_DOOR.map((s) => `'${s}'`).join(', ');
const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();

// Wie intussen niet meer komt, houdt geen plaats bezet. Op één plek, want een antwoord
// 'afwezig' kan langs drie wegen binnenkomen (app, mail, langere afwezigheid).
const KOMT = (persoon, wedstrijd) => `NOT EXISTS (SELECT 1 FROM aanwezigheden a WHERE a.soort = 'wedstrijd' AND a.activiteit_id = ${wedstrijd}
  AND a.persoon_id = ${persoon} AND (a.opgave_status = 'afwezig' OR a.uitgesloten = 1))`;

async function wedstrijdVan(db, id) {
  return db
    .prepare(
      `SELECT w.id, w.team_guid, w.seizoen, w.datum, w.begin, w.thuis, w.tegenstander, w.locatie_tekst, w.status, w.bij_bond, w.selectie_gepubliceerd,
              t.selectie_aan, coalesce(t.naam_kort, t.naam) AS ploeg
         FROM wedstrijden w JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen WHERE w.id = ?`
    )
    .bind(Number(id) || 0)
    .first();
}

/** De auto's bij een wedstrijd, met wie erin zit, en wie van de ploeg nog niets heeft. */
export async function vervoerVan(db, w) {
  const autos = (
    await db
      .prepare(
        `SELECT v.id, v.persoon_id, v.plaatsen, v.vertrek, v.nota, p.voornaam, p.achternaam FROM vervoer_autos v JOIN personen p ON p.id = v.persoon_id
          WHERE v.wedstrijd_id = ? AND p.actief = 1 AND p.is_testpersoon = 0 ORDER BY v.id`
      )
      .bind(w.id)
      .all()
  ).results ?? [];
  const mee = (
    await db
      .prepare(
        `SELECT m.auto_id, m.persoon_id, p.voornaam, p.achternaam FROM vervoer_passagiers m JOIN personen p ON p.id = m.persoon_id
          WHERE m.wedstrijd_id = ?1 AND p.actief = 1 AND p.is_testpersoon = 0 AND ${KOMT('p.id', '?1')} ORDER BY p.voornaam, p.achternaam`
      )
      .bind(w.id)
      .all()
  ).results ?? [];
  const spelers = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id
          WHERE ts.team_guid = ?1 AND ts.seizoen = ?2 AND p.actief = 1 AND p.is_testpersoon = 0 AND ${KOMT('p.id', '?3')}
            AND (?4 = 0 OR EXISTS (SELECT 1 FROM wedstrijdselecties s WHERE s.wedstrijd_id = ?3 AND s.persoon_id = p.id))
          ORDER BY p.voornaam, p.achternaam`
      )
      .bind(w.team_guid, w.seizoen, w.id, w.selectie_aan === 1 && w.selectie_gepubliceerd === 1 ? 1 : 0)
      .all()
  ).results ?? [];
  const geregeld = new Set([...mee.map((m) => m.persoon_id), ...autos.map((a) => a.persoon_id)]);
  return { autos: autos.map((a) => ({ ...a, mee: mee.filter((m) => m.auto_id === a.id) })), spelers, zonder: spelers.filter((s) => !geregeld.has(s.id)) };
}

/** Welke spelers van deze ploeg ben jij, of is jouw kind? */
async function eigenSpelers(db, persoon_id, w) {
  return (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id
          WHERE ts.team_guid = ?1 AND ts.seizoen = ?2 AND p.actief = 1
            AND (p.id = ?3 OR EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.ouder_id = ?3 AND ok.kind_id = p.id)) ORDER BY p.voornaam`
      )
      .bind(w.team_guid, w.seizoen, persoon_id)
      .all()
  ).results ?? [];
}

function bezwaar(ctx, w) {
  if (!w) return fout(404, 'die wedstrijd bestaat niet');
  if (!magBijActiviteit(ctx, 'team.spelers.namen', w)) return fout(403, 'geen recht op deze ploeg');
  if (w.thuis === 1) return fout(400, 'vervoer is er enkel bij een uitwedstrijd');
  return null;
}
/** Wie van deze ploeg reed dit seizoen al, zonder deze wedstrijd (S79, 0.97.0)? Wie het vaakst reed eerst. */
async function reedAl(db, w) {
  return (
    await db
      .prepare(
        `SELECT p.voornaam, p.achternaam, count(*) AS keer FROM vervoer_autos v
           JOIN wedstrijden x ON x.id = v.wedstrijd_id AND x.team_guid = ?1 AND x.seizoen = ?2 AND x.id <> ?3 AND x.datum <= ?4 AND x.bij_bond = 1 AND x.status NOT IN (${NIET_DOOR})
           JOIN personen p ON p.id = v.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
          GROUP BY p.id ORDER BY keer DESC, lower(p.voornaam), lower(p.achternaam)`
      )
      .bind(w.team_guid, w.seizoen, w.id, w.datum)
      .all()
  ).results ?? [];
}

const teLaat = (w) => (w.bij_bond !== 1 || GAAT_NIET_DOOR.includes(w.status) ? fout(409, 'deze wedstrijd gaat niet door')
  : brusselMoment(w.datum, w.begin) <= new Date() ? fout(409, 'deze wedstrijd is al begonnen of voorbij') : null);

async function antwoord(ctx, w) {
  const { db, persoon } = ctx;
  const { autos, spelers, zonder } = await vervoerVan(db, w);
  const eigen = await eigenSpelers(db, persoon.id, w);
  const mijn = new Set(eigen.map((p) => p.id));
  const begeleiding = magBijActiviteit(ctx, 'team.spelers.bekijken', w);
  const plaatsVan = (id) => autos.find((a) => a.mee.some((m) => m.persoon_id === id))?.id ?? null;
  return json({
    wedstrijd: { id: w.id, ploeg: w.ploeg, tegenstander: w.tegenstander, datum: w.datum, uur: w.begin, locatie: w.locatie_tekst },
    wijzigen: teLaat(w) === null && !persoon.is_testpersoon,
    autos: autos.map((a) => ({
      id: a.id, wie: naam(a), ik: a.persoon_id === persoon.id, plaatsen: a.plaatsen, vrij: Math.max(0, a.plaatsen - a.mee.length),
      vertrek: a.vertrek, nota: a.nota, mee: a.mee.map((m) => ({ naam: naam(m), id: mijn.has(m.persoon_id) ? m.persoon_id : null })),
    })),
    eigen: eigen.map((p) => ({ id: p.id, naam: p.id === persoon.id ? 'jij' : p.voornaam || naam(p), ik: p.id === persoon.id, auto_id: plaatsVan(p.id), komt: spelers.some((s) => s.id === p.id) })),
    // Enkel voor de begeleiding: een ouder hoeft niet te zien bij wie het nog niet rond is.
    zonder: begeleiding ? zonder.map(naam) : null,
    reed: begeleiding ? (await reedAl(db, w)).map((r) => ({ naam: naam(r), keer: r.keer })) : null,
  });
}

/** GET /api/vervoer?wedstrijd=… */
export async function vervoerTonen(ctx) {
  const w = await wedstrijdVan(ctx.db, new URL(ctx.request.url).searchParams.get('wedstrijd'));
  return bezwaar(ctx, w) ?? antwoord(ctx, w);
}

/**
 * POST /api/vervoer/auto { wedstrijd_id, plaatsen, vertrek?, nota? } — `plaatsen: 0`: ik rijd niet meer.
 * Je eigen kinderen krijgen vanzelf een plaats, als ze er nog geen hadden.
 */
export async function vervoerAuto(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const w = await wedstrijdVan(db, body.wedstrijd_id);
  const nee = bezwaar(ctx, w) ?? teLaat(w);
  if (nee) return nee;
  if (persoon.is_testpersoon) return fout(400, 'de testpersoon rijdt niet: die komt in de echte lijsten');
  const plaatsen = Number(body.plaatsen);
  if (!Number.isInteger(plaatsen) || plaatsen < 0 || plaatsen > PLAATSEN_MAX) return fout(400, `geef een aantal plaatsen van 1 tot ${PLAATSEN_MAX}`);
  const vertrek = String(body.vertrek ?? '').trim() || null;
  if (vertrek && !/^([01]\d|2[0-3]):[0-5]\d$/.test(vertrek)) return fout(400, 'het vertrekuur klopt niet');
  const nota = String(body.nota ?? '').replace(/\s+/g, ' ').trim() || null;
  if (nota && nota.length > NOTA_MAX) return fout(400, `houd de uitleg korter dan ${NOTA_MAX} tekens`);

  const { autos } = await vervoerVan(db, w);
  const mijn = autos.find((a) => a.persoon_id === persoon.id);
  if (plaatsen === 0) {
    if (!mijn) return antwoord(ctx, w);
    const eigen = new Set((await eigenSpelers(db, persoon.id, w)).map((p) => p.id));
    // De passagiers gaan mee weg met de auto (ON DELETE CASCADE).
    await db.prepare(`DELETE FROM vervoer_autos WHERE id = ?`).bind(mijn.id).run();
    const anderen = mijn.mee.filter((m) => !eigen.has(m.persoon_id));
    const waar = `${w.ploeg} bij ${w.tegenstander ?? '?'} op ${dagTekst(w.datum)}`;
    if (anderen.length) {
      await verwittigBundel(ctx, anderen.map((m) => ({
        persoon_id: m.persoon_id,
        onderwerp: `Geen vervoer meer: ${waar}`,
        inhoud: `${naam(persoon)} rijdt niet meer naar de wedstrijd van ${waar}. Je hebt dus geen plaats meer. Zoek in de app een andere auto, bij die wedstrijd in Mijn agenda.`,
        kort: `${naam(persoon)} rijdt niet meer naar ${w.tegenstander ?? 'de wedstrijd'}`,
        geldigTot: totActiviteit(w.datum, w.begin),
        activiteit: `wedstrijd:${w.id}`,
      })), { soort: 'wedstrijd' }).catch(() => null);
    }
    return antwoord(ctx, w);
  }
  if (mijn && mijn.mee.length > plaatsen) return fout(409, `er zitten al ${mijn.mee.length} mensen in je auto`);
  const auto = await db
    .prepare(
      `INSERT INTO vervoer_autos (wedstrijd_id, persoon_id, plaatsen, vertrek, nota) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (wedstrijd_id, persoon_id) DO UPDATE SET plaatsen = excluded.plaatsen, vertrek = excluded.vertrek, nota = excluded.nota RETURNING id`
    )
    .bind(w.id, persoon.id, plaatsen, vertrek, nota)
    .first('id');
  if (!mijn) for (const kind of (await eigenSpelers(db, persoon.id, w)).filter((p) => p.id !== persoon.id)) await neemPlaats(db, w.id, kind.id, auto, false);
  return antwoord(ctx, w);
}

/** De plaats enkel als ze nog vrij is, in de opdracht zelf: twee ouders tikken soms tegelijk. */
async function neemPlaats(db, wedstrijd_id, persoon_id, auto_id, verhuis = true) {
  const uit = await db
    .prepare(
      `INSERT INTO vervoer_passagiers (wedstrijd_id, persoon_id, auto_id)
       SELECT ?1, ?2, v.id FROM vervoer_autos v
        WHERE v.id = ?3 AND v.wedstrijd_id = ?1
          AND v.plaatsen > (SELECT count(*) FROM vervoer_passagiers m WHERE m.auto_id = v.id AND m.persoon_id <> ?2 AND ${KOMT('m.persoon_id', '?1')})
       ON CONFLICT (wedstrijd_id, persoon_id) DO ${verhuis ? 'UPDATE SET auto_id = excluded.auto_id' : 'NOTHING'}`
    )
    .bind(wedstrijd_id, persoon_id, auto_id)
    .run();
  return Boolean(uit.meta?.changes);
}

/** POST /api/vervoer/plaats { wedstrijd_id, persoon_id, auto_id } — `auto_id: null` geeft de plaats terug. */
export async function vervoerPlaats(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const w = await wedstrijdVan(db, body.wedstrijd_id);
  const nee = bezwaar(ctx, w) ?? teLaat(w);
  if (nee) return nee;
  const wie = String(body.persoon_id ?? persoon.id);
  if (!(await magNamens(db, persoon.id, wie))) return fout(403, 'je kan enkel een plaats nemen voor jezelf of je kind');
  if (!(await eigenSpelers(db, persoon.id, w)).some((p) => p.id === wie)) return fout(400, 'die speelt niet in deze ploeg');
  if (body.auto_id === null || body.auto_id === undefined) {
    await db.prepare(`DELETE FROM vervoer_passagiers WHERE wedstrijd_id = ? AND persoon_id = ?`).bind(w.id, wie).run();
    return antwoord(ctx, w);
  }
  if (!(await neemPlaats(db, w.id, wie, Number(body.auto_id) || 0))) return fout(409, 'die auto is intussen vol of rijdt niet meer');
  return antwoord(ctx, w);
}

/** Per uitwedstrijd de auto's met wie rijdt en hoeveel plaatsen er vrij zijn, en in welke auto deze personen zitten. */
export async function vervoerKort(db, wedstrijdIds, personen) {
  if (!wedstrijdIds.length) return new Map();
  const lijst = JSON.stringify(wedstrijdIds);
  const autos = (
    await db
      .prepare(
        `SELECT v.wedstrijd_id AS w, v.id, v.persoon_id, p.voornaam, p.achternaam, max(0, v.plaatsen - (SELECT count(*) FROM vervoer_passagiers m WHERE m.auto_id = v.id AND ${KOMT('m.persoon_id', 'v.wedstrijd_id')})) AS vrij
           FROM vervoer_autos v JOIN personen p ON p.id = v.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
          WHERE v.wedstrijd_id IN (SELECT value FROM json_each(?)) ORDER BY v.id`
      )
      .bind(lijst)
      .all()
  ).results ?? [];
  const mee = (
    await db
      .prepare(`SELECT wedstrijd_id AS w, persoon_id, auto_id FROM vervoer_passagiers WHERE wedstrijd_id IN (SELECT value FROM json_each(?1)) AND persoon_id IN (SELECT value FROM json_each(?2))`)
      .bind(lijst, JSON.stringify(personen))
      .all()
  ).results ?? [];
  return new Map(wedstrijdIds.map((id) => [id, { autos: autos.filter((a) => a.w === id), mee: mee.filter((m) => m.w === id) }]));
}

/** Kort voor op de kaart (S93): rijd je zelf, met wie rijdt deze speler mee, en anders hoeveel auto's en plaatsen er zijn. */
export function vervoerVoor(v, kijker, speler = null) {
  if (!v) return null;
  const auto = v.autos.find((a) => a.id === v.mee.find((m) => m.persoon_id === speler)?.auto_id);
  return { autos: v.autos.length, vrij: v.autos.reduce((n, a) => n + a.vrij, 0), ik: v.autos.some((a) => a.persoon_id === kijker), met: auto ? naam(auto) : null };
}
