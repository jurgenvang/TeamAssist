// Vervoer naar een uitwedstrijd (S3, 0.88.0).
//
// De ouders regelen het zelf: wie rijdt, zegt hoeveel plaatsen er zijn, en wie mee
// wil, neemt er een. De begeleiding kijkt mee en ziet wie nog niets heeft, maar deelt
// niemand in (beslist door Jurgen, 28 december 2026).
//
// Wie het ziet: wie de namen van de ploeg mag zien. Er staat geen telefoonnummer bij.
// Je rijdt altijd zelf, en neemt een plaats voor jezelf of voor je eigen kind.
//
// Binnen het gezin (S100, 0.103.0) staat daar los van: welke ouder brengt het kind, ook
// bij een thuiswedstrijd. Dat ziet enkel het kind en zijn ouders. De begeleiding ziet enkel
// dat dit kind geen vervoer meer zoekt, niet wie brengt. Krijgt het kind een plaats in een
// auto van de ploeg, dan is de keuze in het gezin niet meer nodig en valt ze weg. Een ouder die
// voor de ploeg rijdt, staat er ook niet meer bij: zijn kind neemt dan een plaats in die auto.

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

// Wie een kind brengt, zolang hij nog een ouder is en nog in de app zit. Op één plek: een
// losgekoppelde ouder mag nergens blijven staan.
const BRENGT = `vervoer_gezin g JOIN ouder_kind ok ON ok.ouder_id = g.ouder_id AND ok.kind_id = g.kind_id
  JOIN personen o ON o.id = g.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0`;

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
  const gebracht = (await db.prepare(`SELECT g.kind_id FROM ${BRENGT} WHERE g.wedstrijd_id = ?`).bind(w.id).all()).results ?? [];
  const geregeld = new Set([...mee.map((m) => m.persoon_id), ...autos.map((a) => a.persoon_id), ...gebracht.map((g) => g.kind_id)]);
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

/** Per eigen speler met een ouder in de app: welke ouders, en wie van hen brengt. Nooit voor een ander dan het gezin zelf. */
async function gezinVan(db, w, eigen, kijker) {
  const ids = JSON.stringify(eigen.map((p) => p.id));
  const ouders = (
    await db
      .prepare(
        `SELECT ok.kind_id, o.id, o.voornaam, o.achternaam, g.ouder_id IS NOT NULL AS brengt
           FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0
            AND NOT EXISTS (SELECT 1 FROM vervoer_autos v WHERE v.wedstrijd_id = ?1 AND v.persoon_id = o.id)
           LEFT JOIN vervoer_gezin g ON g.wedstrijd_id = ?1 AND g.kind_id = ok.kind_id AND g.ouder_id = o.id
          WHERE ok.kind_id IN (SELECT value FROM json_each(?2)) ORDER BY o.id = ?3 DESC, lower(o.voornaam), o.id`
      )
      .bind(w.id, ids, kijker)
      .all()
  ).results ?? [];
  return eigen
    .map((p) => ({ ...p, ouders: ouders.filter((o) => o.kind_id === p.id) }))
    .filter((p) => p.ouders.length);
}

function bezwaar(ctx, w) {
  if (!w) return fout(404, 'die wedstrijd bestaat niet');
  if (!magBijActiviteit(ctx, 'team.spelers.namen', w)) return fout(403, 'geen recht op deze ploeg');
  return null;
}
/** Een auto met plaatsen voor de ploeg is er enkel bij een uitwedstrijd. */
const nietThuis = (w) => (w.thuis === 1 ? fout(400, 'vervoer is er enkel bij een uitwedstrijd') : null);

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
  // Heeft het kind een plaats, dan valt er in het gezin niets meer af te spreken.
  const gezin = (await gezinVan(db, w, eigen, persoon.id)).filter((p) => spelers.some((s) => s.id === p.id) && !plaatsVan(p.id));
  return json({
    wedstrijd: { id: w.id, ploeg: w.ploeg, tegenstander: w.tegenstander, datum: w.datum, uur: w.begin, locatie: w.locatie_tekst },
    wijzigen: teLaat(w) === null && !persoon.is_testpersoon,
    ploeg: w.thuis !== 1,
    gezin: gezin.map((p) => ({
      id: p.id, naam: roepnaam(p), ik: p.id === persoon.id,
      ouders: p.ouders.map((o) => ({ id: o.id, naam: roepnaam(o), ik: o.id === persoon.id, brengt: o.brengt === 1 })),
    })),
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
 * POST /api/vervoer/gezin { wedstrijd_id, kind_id, ouder_id } — `ouder_id: null` haalt de keuze weg.
 * Een ouder mag ook de andere ouder aanduiden, en het kind zelf mag het ook: het gezin spreekt
 * dit onderling af. Daarom ook geen bericht.
 */
export async function vervoerGezin(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const w = await wedstrijdVan(db, body.wedstrijd_id);
  const nee = bezwaar(ctx, w) ?? teLaat(w);
  if (nee) return nee;
  if (persoon.is_testpersoon) return fout(400, 'de testpersoon rijdt niet: die komt in de echte lijsten');
  const kind = String(body.kind_id ?? '');
  if (!(await magNamens(db, persoon.id, kind))) return fout(403, 'je kan dit enkel voor jezelf of je kind regelen');
  if (!(await eigenSpelers(db, persoon.id, w)).some((p) => p.id === kind)) return fout(400, 'die speelt niet in deze ploeg');
  if (body.ouder_id === null || body.ouder_id === undefined) {
    await db.prepare(`DELETE FROM vervoer_gezin WHERE wedstrijd_id = ? AND kind_id = ?`).bind(w.id, kind).run();
    return antwoord(ctx, w);
  }
  const ouder = String(body.ouder_id);
  const isOuder = await db
    .prepare(`SELECT 1 AS ja FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0 WHERE ok.ouder_id = ? AND ok.kind_id = ?`)
    .bind(ouder, kind)
    .first();
  if (!isOuder) return fout(400, 'dat is geen ouder van dit kind');
  // In de opdracht zelf: de andere ouder kan intussen een plaats bij de ploeg genomen hebben.
  const uit = await db
    .prepare(
      `INSERT INTO vervoer_gezin (wedstrijd_id, kind_id, ouder_id)
       SELECT ?1, ?2, ?3 WHERE NOT EXISTS (SELECT 1 FROM vervoer_passagiers m WHERE m.wedstrijd_id = ?1 AND m.persoon_id = ?2)
          AND NOT EXISTS (SELECT 1 FROM vervoer_autos v WHERE v.wedstrijd_id = ?1 AND v.persoon_id = ?3)
       ON CONFLICT (wedstrijd_id, kind_id) DO UPDATE SET ouder_id = excluded.ouder_id`
    )
    .bind(w.id, kind, ouder)
    .run();
  if (!uit.meta?.changes) return fout(409, 'dat is intussen al geregeld met een auto van de ploeg');
  return antwoord(ctx, w);
}

/**
 * POST /api/vervoer/auto { wedstrijd_id, plaatsen, vertrek?, nota? } — `plaatsen: 0`: ik rijd niet meer.
 * Je eigen kinderen krijgen vanzelf een plaats, als ze er nog geen hadden.
 */
export async function vervoerAuto(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const w = await wedstrijdVan(db, body.wedstrijd_id);
  const nee = bezwaar(ctx, w) ?? nietThuis(w) ?? teLaat(w);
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
  await db.prepare(`DELETE FROM vervoer_gezin WHERE wedstrijd_id = ? AND ouder_id = ?`).bind(w.id, persoon.id).run();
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
  const gelukt = Boolean(uit.meta?.changes);
  if (gelukt) await db.prepare(`DELETE FROM vervoer_gezin WHERE wedstrijd_id = ? AND kind_id = ?`).bind(wedstrijd_id, persoon_id).run();
  return gelukt;
}

/** POST /api/vervoer/plaats { wedstrijd_id, persoon_id, auto_id } — `auto_id: null` geeft de plaats terug. */
export async function vervoerPlaats(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const w = await wedstrijdVan(db, body.wedstrijd_id);
  const nee = bezwaar(ctx, w) ?? nietThuis(w) ?? teLaat(w);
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

/**
 * Per wedstrijd de auto's met wie rijdt en hoeveel plaatsen er vrij zijn, in welke auto deze
 * personen zitten, en welke ouder hen brengt. Zonder personen komt er niets van het gezin mee.
 */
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
  const spelers = JSON.stringify(personen);
  const [brengt, metOuder] = !personen.length ? [[], []] : (await Promise.all([
    db.prepare(`SELECT g.wedstrijd_id AS w, g.kind_id, o.id, o.voornaam, o.achternaam FROM ${BRENGT}
                 WHERE g.wedstrijd_id IN (SELECT value FROM json_each(?1)) AND g.kind_id IN (SELECT value FROM json_each(?2))`).bind(lijst, spelers).all(),
    db.prepare(`SELECT k.id, k.voornaam, k.achternaam, o.id AS ouder FROM ouder_kind ok JOIN personen k ON k.id = ok.kind_id
                  JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0 WHERE ok.kind_id IN (SELECT value FROM json_each(?1))`).bind(spelers).all(),
  ])).map((r) => r.results ?? []);
  return new Map(wedstrijdIds.map((id) => [id, {
    autos: autos.filter((a) => a.w === id), mee: mee.filter((m) => m.w === id), brengt: brengt.filter((g) => g.w === id),
    metOuder: metOuder.filter((k) => !autos.some((a) => a.w === id && a.persoon_id === k.ouder)),
  }]));
}

/**
 * Kort voor op de kaart (S93): rijd je zelf, met wie rijdt deze speler mee, en anders hoeveel auto's en plaatsen er zijn.
 * `gezin` (S100): welke ouder hem brengt, of dat dit nog open staat. Enkel voor een speler van het
 * eigen gezin die komt en nog geen plaats heeft. Thuis is er niets anders: dan `thuis: true`.
 */
export function vervoerVoor(v, kijker, speler = null, { thuis = false, komt = true } = {}) {
  if (!v) return null;
  const auto = v.autos.find((a) => a.id === v.mee.find((m) => m.persoon_id === speler)?.auto_id);
  const kind = speler && komt && !auto ? v.metOuder.find((k) => k.id === speler) : null;
  const ouder = kind && v.brengt.find((g) => g.kind_id === speler);
  const gezin = kind ? [gezinKort(kind, ouder, kijker)] : [];
  if (thuis) return gezin.length ? { thuis: true, gezin } : null;
  return { autos: v.autos.length, vrij: v.autos.reduce((n, a) => n + a.vrij, 0), ik: v.autos.some((a) => a.persoon_id === kijker), met: auto ? naam(auto) : null, ...(speler ? { gezin } : {}) };
}

const roepnaam = (p) => p.voornaam || naam(p);
const gezinKort = (kind, ouder, kijker) => ({ kind: kind.id === kijker ? null : roepnaam(kind), wie: ouder ? roepnaam(ouder) : null, ik: ouder?.id === kijker });
