// Zalen en hun blokken.
//
// Clubbrede infrastructuur: een blok verplaatsen raakt mogelijk andere ploegen.
// Dus enkel ADMIN en, sinds 0.83.0, de zaalbeheerder (recht zalen.beheren).

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { csvSchrijven } from '../../lib/csv.js';
import { brusselDatum, isDatum, plusDagen } from '../../lib/klok.js';
import { isoWeekdag } from '../../lib/trainingsgenerator.js';
import { ZAAL_TERREINEN, gevolgenSluiting, maandVan, stuurSluiting, tekstSluiting, terreinstand, weekVan } from '../../lib/zaalgebruik.js';
import { grenzenVanSeizoen } from './trainingsreeksen.js';

export const DAG = ['', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

function nieuwId() {
  return `z-${crypto.randomUUID()}`;
}

/**
 * Welke ploegen een blok gebruiken (T18): een actieve reeks in dezelfde zaal,
 * op dezelfde weekdag, die het blok overlapt. Niet enkel bij hetzelfde uur:
 * binnen zijn blok mag een coach het uur verfijnen (U2) — een training van
 * 18u30 tot 19u45 in een blok van 18 tot 20 uur gebruikt dat blok.
 * Eén plaats voor de regel, zodat de blokjes bij Zaalbeheer en
 * /api/admin/zalen/vrij hetzelfde zeggen.
 */
export function reeksenOpBlok(blok, reeksen) {
  return reeksen.filter((r) => r.zaal_id === blok.zaal_id && r.weekdag === blok.weekdag && r.begin < blok.einde && r.einde > blok.begin);
}

const ploegenOpBlok = (blok, reeksen) => [...new Set(reeksenOpBlok(blok, reeksen).map((r) => r.ploeg))];

/** De blokken van dezelfde zaal en dag: samen bepalen ze hoeveel terreinen er zijn. */
export const zelfdeDag = (blok, blokken) => blokken.filter((b) => b.zaal_id === blok.zaal_id && b.weekdag === blok.weekdag);

/** Een reeks die al stopte, houdt geen terrein meer bezet; in een seizoen dat voorbij is, telt alles. */
export async function actieveReeksen(db, seizoen, zaalId = null) {
  const vandaag = brusselDatum();
  const r = await db
    .prepare(
      `SELECT r.id, r.team_guid, r.zaal_id, r.weekdag, r.begin, r.einde, r.van, r.tot, coalesce(t.naam_kort, t.naam, r.team_guid) AS ploeg
         FROM trainingsreeksen r
         LEFT JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen
        WHERE r.seizoen = ?1 AND r.actief = 1 AND r.zaal_id IS NOT NULL AND r.tot >= ?2 ${zaalId ? 'AND r.zaal_id = ?3' : ''}
        ORDER BY r.begin, ploeg`
    )
    .bind(...[seizoen, vandaag > grenzenVanSeizoen(seizoen).tot ? '' : vandaag, zaalId].slice(0, zaalId ? 3 : 2))
    .all();
  return r.results ?? [];
}

export async function zalenTonen(ctx) {
  const { db, seizoen, rechten } = ctx;
  const zalen = await db
    .prepare(`SELECT * FROM zalen WHERE actief = 1 ORDER BY naam`)
    .all();
  const blokken = await db
    .prepare(`SELECT *, ${ZAAL_TERREINEN} FROM zaal_blokken WHERE seizoen = ? ORDER BY weekdag, begin`)
    .bind(seizoen.code)
    .all();
  const sluitingen = await db
    .prepare(`SELECT * FROM zaal_sluitingen WHERE tot >= date('now') ORDER BY van`)
    .all();

  // Per blok wie erop traint (T18): zo toont Zaalbeheer welke uren nog vrij
  // zijn in de blokjes zelf, zonder tweede lijst ernaast.
  const reeksen = await actieveReeksen(db, seizoen.code);
  const perZaal = new Map();
  for (const b of blokken.results ?? []) {
    if (!perZaal.has(b.zaal_id)) perZaal.set(b.zaal_id, []);
    const erop = reeksenOpBlok(b, reeksen);
    const ploegen = ploegenOpBlok(b, reeksen);
    perZaal.get(b.zaal_id).push({
      ...b, bezet: ploegen.length > 0, ploegen, stand: terreinstand(b, zelfdeDag(b, blokken.results), erop),
      reeksen: erop.map(({ id, ploeg, begin, einde, van, tot }) => ({ id, ploeg, begin, einde, van, tot })),
    });
  }

  return json({
    zalen: (zalen.results ?? []).map((z) => ({ ...z, blokken: perZaal.get(z.id) ?? [] })),
    sluitingen: sluitingen.results ?? [],
    // Een ploeg toekennen (S38) mag wie de trainingen plant; een zaalbeheerder enkel zalen en uren.
    toekennen: rechten?.mag('trainingen.plannen')
      ? {
        ploegen: (await db.prepare(`SELECT guid, coalesce(naam_kort, naam) AS naam, trainingen_vanaf AS vanaf FROM teams WHERE seizoen = ? AND gevolgd = 1 ORDER BY naam_kort, naam`).bind(seizoen.code).all()).results ?? [],
        grenzen: grenzenVanSeizoen(seizoen.code),
        vandaag: brusselDatum(),
      }
      : null,
  });
}

export async function zaalAanmaken(ctx) {
  const { db, persoon, request } = ctx;
  const body = await leesJson(request);
  const naam = (body?.naam ?? '').trim();
  if (!naam) return fout(400, 'naam ontbreekt');

  const id = nieuwId();
  await db
    .prepare(`INSERT INTO zalen (id, naam, adres, vbl_acc_guid) VALUES (?, ?, ?, ?)`)
    .bind(id, naam, body?.adres || null, body?.vbl_acc_guid || null)
    .run();

  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'zaal aangemaakt', details: naam });
  return json({ id, naam });
}

const UUR = /^([01]\d|2[0-3]):[0-5]\d$/;

const isAantal = (n) => Number.isInteger(n) && n >= 1 && n <= 6;

/** Waarom dit geen geldig blok is, of null. */
function bezwaarTegenBlok({ weekdag, begin, einde, terreinen } = {}) {
  if (!weekdag || !begin || !einde) return 'weekdag, begin en einde zijn verplicht';
  if (!Number.isInteger(weekdag) || weekdag < 1 || weekdag > 7) return 'weekdag moet 1 (maandag) tot 7 (zondag) zijn';
  if (!UUR.test(begin) || !UUR.test(einde)) return 'begin en einde moeten een uur zijn, zoals 18:30';
  if (einde <= begin) return 'einde moet na begin liggen';
  if (terreinen != null && !isAantal(terreinen)) return 'het aantal terreinen moet 1 tot 6 zijn';
  return null;
}

/**
 * POST /api/admin/zalen/blok/wijzigen  { id, weekdag, begin, einde, terreinen? }
 *
 * De trainingsuren van een ploeg blijven staan (zie blokVerwijderen). `los`
 * zegt welke ploegen op het oude blok trainden en niet op het nieuwe, zodat
 * wie wijzigt weet dat daar nog werk is.
 */
export async function blokWijzigen(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const body = (await leesJson(request)) ?? {};
  if (!body.id) return fout(400, 'id ontbreekt');
  const bezwaar = bezwaarTegenBlok(body);
  if (bezwaar) return fout(400, bezwaar);

  const oud = await db
    .prepare(`SELECT b.*, z.naam, z.terreinen AS zaal_terreinen FROM zaal_blokken b JOIN zalen z ON z.id = b.zaal_id WHERE b.id = ? AND b.seizoen = ?`)
    .bind(body.id, seizoen.code)
    .first();
  if (!oud) return fout(404, 'dat blok bestaat niet meer');
  const { weekdag, begin, einde } = body;
  // null: zoals de zaal (S89). Niets meegegeven: laten wat er staat.
  const terreinen = body.terreinen === undefined ? oud.terreinen : body.terreinen ?? oud.zaal_terreinen ?? 1;
  await db.prepare(`UPDATE zaal_blokken SET weekdag = ?, begin = ?, einde = ?, terreinen = ? WHERE id = ?`).bind(weekdag, begin, einde, terreinen, oud.id).run();

  const reeksen = await actieveReeksen(db, seizoen.code, oud.zaal_id);
  const erop = new Set(ploegenOpBlok({ ...oud, weekdag, begin, einde }, reeksen));
  const los = [...new Set(ploegenOpBlok(oud, reeksen))].filter((p) => !erop.has(p));
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: 'zaalblok gewijzigd',
    details: `${oud.naam}: ${DAG[oud.weekdag]} ${oud.begin}-${oud.einde} → ${DAG[weekdag]} ${begin}-${einde}${terreinen === oud.terreinen ? '' : `, ${terreinen} ${terreinen === 1 ? 'terrein' : 'terreinen'}`}`,
  });
  return json({ id: oud.id, los });
}

export async function blokAanmaken(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const body = await leesJson(request);
  const { zaal_id, weekdag, begin, einde } = body ?? {};
  if (!zaal_id) return fout(400, 'zaal_id ontbreekt');
  const bezwaar = bezwaarTegenBlok(body);
  if (bezwaar) return fout(400, bezwaar);

  const zaal = await db.prepare(`SELECT id, terreinen FROM zalen WHERE id = ?`).bind(zaal_id).first();
  if (!zaal) return fout(404, 'die zaal bestaat niet');
  const terreinen = body.terreinen ?? zaal.terreinen ?? 1;

  const uit = await db
    .prepare(
      `INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde, terreinen)
            VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(zaal_id, seizoen.code, weekdag, begin, einde, terreinen)
    .run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'zaalblok aangemaakt',
    details: `${zaal_id} dag ${weekdag} ${begin}-${einde}`,
  });
  return json({ id: uit.meta.last_row_id });
}

export async function blokVerwijderen(ctx) {
  const { db, persoon, request } = ctx;
  const body = await leesJson(request);
  const id = body?.id;
  if (!id) return fout(400, 'id ontbreekt');

  // Een reeks die dit blok gebruikte, blijft bestaan met haar eigen uur en
  // zaal — het blok is enkel een hulpmiddel om vrije uren te vinden, geen
  // vereiste voor een reeks om te draaien.
  await db.prepare(`DELETE FROM zaal_blokken WHERE id = ?`).bind(id).run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'zaalblok verwijderd', details: String(id) });
  return json({ id });
}

/** Welke blokken van een zaal nog een terrein vrij hebben. */
export async function vrijeBlokken(ctx) {
  const { db, request, seizoen } = ctx;
  const zaalId = new URL(request.url).searchParams.get('zaal');
  if (!zaalId) return fout(400, 'zaal ontbreekt');

  const blokken = await db
    .prepare(`SELECT *, ${ZAAL_TERREINEN} FROM zaal_blokken WHERE zaal_id = ? AND seizoen = ? ORDER BY weekdag, begin`)
    .bind(zaalId, seizoen.code)
    .all();

  const reeksen = await actieveReeksen(db, seizoen.code, zaalId);
  const vrij = (blokken.results ?? []).filter((b) => terreinstand(b, zelfdeDag(b, blokken.results), reeksenOpBlok(b, reeksen)).vrij > 0);

  return json({ vrij });
}

/** Wat de beheerder te zien krijgt voor hij bevestigt. */
const sluitingPlan = (plan, wat) => ({
  trainingen: plan.trainingen.map((t) => ({ ploeg: t.ploeg, datum: t.datum, begin: t.begin })),
  wedstrijden: plan.wedstrijden.map((w) => ({ ploeg: w.ploeg, tegenstander: w.tegenstander, datum: w.datum, begin: w.begin })),
  mensen: plan.perPersoon.size,
  bericht: plan.trainingen.length ? tekstSluiting(wat, plan.trainingen) : null,
});

/**
 * POST /api/admin/zalen/sluiting { zaal_id, van, tot, reden?, uitvoeren? }
 *
 * Sinds 0.88.0 (S27) meteen: de trainingen in die zaal gaan niet door, en de ploegen
 * horen het. Een thuiswedstrijd kunnen we niet verplaatsen; die staat in de droogloop.
 */
export async function sluitingAanmaken(ctx) {
  const { db, persoon, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const { zaal_id, van, tot } = body;
  if (!zaal_id || !van || !tot) return fout(400, 'zaal_id, van en tot zijn verplicht');
  if (!isDatum(van) || !isDatum(tot)) return fout(400, 'van en tot moeten een dag zijn');
  if (tot < van) return fout(400, 'tot moet na van liggen');
  const reden = String(body.reden ?? '').trim();
  if (reden.length > 200) return fout(400, 'houd de reden korter dan 200 tekens');
  const zaal = await db.prepare(`SELECT id, naam, vbl_acc_guid FROM zalen WHERE id = ?`).bind(zaal_id).first();
  if (!zaal) return fout(404, 'die zaal bestaat niet');

  const wat = { zaal, van, tot, reden, actie: 'sluiten' };
  const plan = await gevolgenSluiting(db, { ...wat, behalve: persoon.id });
  if (body.uitvoeren !== true) return json({ droogloop: true, ...sluitingPlan(plan, wat) });

  const [uit] = await db.batch([
    db.prepare(`INSERT INTO zaal_sluitingen (zaal_id, van, tot, reden) VALUES (?, ?, ?, ?)`).bind(zaal_id, van, tot, reden || null),
    db.prepare(`UPDATE trainingen SET status = 'zaal_niet_beschikbaar' WHERE id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(plan.trainingen.map((t) => t.id))),
  ]);
  const berichten = await stuurSluiting(ctx, plan, wat);
  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'zaalsluiting gemeld',
    details: `${zaal.naam} ${van} tot ${tot}${reden ? ` — ${reden}` : ''}: ${plan.trainingen.length} training(en), ${plan.perPersoon.size} mensen verwittigd`,
    // Onafgehandeld: iemand moet kijken of er een andere zaal nodig is.
    afgehandeld: 0,
  });
  return json({ droogloop: false, id: uit.meta.last_row_id, ...sluitingPlan(plan, wat), berichten });
}

/** POST /api/admin/zalen/sluiting/intrekken { id, uitvoeren? }: wat door deze sluiting niet doorging, gaat weer door. */
export async function sluitingIntrekken(ctx) {
  const { db, persoon, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const s = await db
    .prepare(`SELECT s.*, z.naam, z.vbl_acc_guid FROM zaal_sluitingen s JOIN zalen z ON z.id = s.zaal_id WHERE s.id = ?`)
    .bind(Number(body.id) || 0)
    .first();
  if (!s) return fout(404, 'die sluiting bestaat niet meer');
  const wat = { zaal: { id: s.zaal_id, naam: s.naam }, van: s.van, tot: s.tot, reden: s.reden, actie: 'openen' };
  const plan = await gevolgenSluiting(db, { ...wat, behalve: persoon.id, sluitingId: s.id });
  if (body.uitvoeren !== true) return json({ droogloop: true, ...sluitingPlan(plan, wat) });
  await db.batch([
    db.prepare(`DELETE FROM zaal_sluitingen WHERE id = ?`).bind(s.id),
    db.prepare(
      `UPDATE trainingen SET status = CASE WHEN oorspronkelijke_datum IS NULL THEN 'gepland' ELSE 'verplaatst' END WHERE id IN (SELECT value FROM json_each(?))`
    ).bind(JSON.stringify(plan.trainingen.map((t) => t.id))),
  ]);
  const berichten = await stuurSluiting(ctx, plan, wat);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'zaalsluiting ingetrokken', details: `${s.naam} ${s.van} tot ${s.tot}: ${plan.trainingen.length} training(en) gaan toch door` });
  return json({ droogloop: false, ...sluitingPlan(plan, wat), berichten });
}

/** GET /api/admin/zalen/week?van=jjjj-mm-dd: alle zalen naast elkaar (S9), altijd vanaf de maandag. */
export async function zaalweek(ctx) {
  const gevraagd = new URL(ctx.request.url).searchParams.get('van');
  const dag = isDatum(gevraagd) ? gevraagd : brusselDatum();
  return json(await weekVan(ctx.db, plusDagen(dag, 1 - isoWeekdag(dag)), ctx.seizoen.code));
}

const MAANDKOLOMMEN = [
  ['zaal', 'Zaal'], ['datum', 'Datum'], ['zaaluren', 'Zaal open (uren)'], ['gehuurd', 'Gehuurd (uren per terrein)'], ['gebruikt', 'Gebruikt'], ['leeg', 'Leeg'], ['buiten', 'Buiten de zaaluren'], ['gesloten', 'Gesloten'],
];

/**
 * GET /api/admin/zalen/maand?maand=jjjj-mm, met &bestand=1 als CSV (C59, 0.98.0): gehuurd, gebruikt en
 * leeg. In het bestand staat elke dag, met per zaal een totaal erna.
 */
export async function zaalmaand(ctx) {
  const p = new URL(ctx.request.url).searchParams;
  const maand = p.get('maand') ?? brusselDatum().slice(0, 7);
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(maand)) return fout(400, 'kies een maand');
  const uit = await maandVan(ctx.db, maand, ctx.seizoen.code, grenzenVanSeizoen(ctx.seizoen.code));
  if (p.get('bestand') !== '1') return json({ maand, zalen: uit.zalen });
  // Een Belgische Excel leest een komma, geen punt.
  const uren = (rij) => ({ ...rij, ...Object.fromEntries(['zaaluren', 'gehuurd', 'gebruikt', 'leeg', 'buiten'].map((k) => [k, String(rij[k]).replace('.', ',')])) });
  const rijen = uit.zalen.flatMap((z) => [...uit.rijen.filter((x) => x.zaal_id === z.id), { ...z, zaal: z.naam, datum: 'Totaal' }]).map(uren);
  return new Response(`\uFEFF${csvSchrijven(rijen, MAANDKOLOMMEN.map(([sleutel, label]) => ({ sleutel, label })), ';')}`, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="zaaluren-${maand}.csv"` },
  });
}

/**
 * Zet of een zaal op feestdagen open is. Standaard uit (schema.sql) — een
 * fysieke eigenschap van de locatie, los van of een team door een vakantie
 * heen wil trainen (trainingsreeksen.vakantie_doorlopen).
 */
export async function zetOpenOpFeestdagen(ctx) {
  const { db, persoon, request } = ctx;
  const body = await leesJson(request);
  const { zaal_id, open } = body ?? {};
  if (!zaal_id) return fout(400, 'zaal_id ontbreekt');

  const zaal = await db.prepare(`SELECT id, naam FROM zalen WHERE id = ?`).bind(zaal_id).first();
  if (!zaal) return fout(404, 'die zaal bestaat niet');

  const waarde = open ? 1 : 0;
  await db.prepare(`UPDATE zalen SET open_op_feestdagen = ? WHERE id = ?`).bind(waarde, zaal_id).run();

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: waarde ? 'zaal open op feestdagen gezet' : 'zaal dicht op feestdagen gezet',
    details: zaal.naam,
  });
  return json({ zaal_id, open_op_feestdagen: Boolean(waarde) });
}

/**
 * POST /api/admin/zalen/terreinen  { zaal_id, terreinen }  (S89, vraag van Jurgen)
 *
 * Eén aantal voor de zaal. Elk blok dat het vorige aantal had, volgt mee; een blok
 * waar bewust iets anders staat, blijft. Een seizoen dat voorbij is, verandert niet:
 * daar hangen de uren per maand aan vast.
 */
export async function zetTerreinen(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const { zaal_id, terreinen } = (await leesJson(request)) ?? {};
  if (!zaal_id) return fout(400, 'zaal_id ontbreekt');
  if (!isAantal(terreinen)) return fout(400, 'het aantal terreinen moet 1 tot 6 zijn');
  const zaal = await db.prepare(`SELECT id, naam, terreinen FROM zalen WHERE id = ?`).bind(zaal_id).first();
  if (!zaal) return fout(404, 'die zaal bestaat niet');

  const [, volgden] = await db.batch([
    db.prepare(`UPDATE zalen SET terreinen = ? WHERE id = ?`).bind(terreinen, zaal_id),
    db.prepare(`UPDATE zaal_blokken SET terreinen = ?1 WHERE zaal_id = ?2 AND seizoen >= ?3 AND terreinen = ?4`).bind(terreinen, zaal_id, seizoen.code, zaal.terreinen ?? 1),
  ]);
  const anders = await db.prepare(`SELECT count(*) AS n FROM zaal_blokken WHERE zaal_id = ? AND seizoen = ? AND terreinen <> ?`).bind(zaal_id, seizoen.code, terreinen).first();
  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: 'aantal terreinen van een zaal gewijzigd',
    details: `${zaal.naam}: ${zaal.terreinen ?? 'niet ingevuld'} → ${terreinen}, ${volgden.meta?.changes ?? 0} blokken mee`,
  });
  return json({ zaal_id, terreinen, anders: anders.n });
}
