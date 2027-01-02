// Vervoer naar een uitwedstrijd (S3, 0.88.0).
//
// De ouders regelen het zelf: wie rijdt, zegt hoeveel plaatsen er zijn, en wie mee
// wil, neemt er een. De begeleiding kijkt mee en ziet wie nog niets heeft, maar deelt
// niemand in (beslist door Jurgen, 28 december 2026).
//
// Wie het ziet: wie de namen van de ploeg mag zien. Er staat geen telefoonnummer bij.
// Je rijdt altijd zelf, en neemt een plaats voor jezelf of voor je eigen kind.
//
// Binnen het gezin (S100, 0.103.0) staat daar los van: hoe gaat het kind, en hoe komt het
// terug (S114, 0.105.0), ook bij een thuiswedstrijd en bij een training. Dat ziet enkel het kind
// en zijn ouders. De begeleiding ziet bij een wedstrijd enkel dat dit kind geen vervoer meer
// zoekt, niet hoe het komt. Krijgt het kind een plaats in een auto van de ploeg, dan is de keuze in
// het gezin niet meer nodig en valt ze weg. Een ouder die voor de ploeg rijdt, staat er ook niet
// meer bij: zijn kind neemt dan een plaats in die auto.

import { json, fout, leesJson } from '../lib/http.js';
import { brusselDatum, brusselMoment, dagTekst } from '../lib/klok.js';
import { RICHTINGEN, WIJZEN, ZAAL_VAN, busTekst, geregeldInGezin, gezinKort, inDatabank, metOuders, momentenVan, ritTekst, rittenVan, roepnaam, standaardVan, weekdagVan, wijzeVan, zelfde } from '../lib/gezinsvervoer.js';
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

/** Een training, in dezelfde vorm. De ploeg rijdt daar niet samen: er is enkel het deel van het gezin. */
export async function trainingVan(db, id) {
  const t = await db
    .prepare(
      `SELECT t.id, t.team_guid, t.seizoen, t.datum, t.begin, t.einde, t.status, ${ZAAL_VAN('t')} AS zaalsleutel, coalesce(z.naam, t.locatie_tekst) AS locatie_tekst, coalesce(tm.naam_kort, tm.naam) AS ploeg
         FROM trainingen t JOIN teams tm ON tm.guid = t.team_guid AND tm.seizoen = t.seizoen LEFT JOIN zalen z ON z.id = t.zaal_id WHERE t.id = ?`
    )
    .bind(Number(id) || 0)
    .first();
  return t && { ...t, soort: 'training', thuis: 1, tegenstander: null, bij_bond: 1 };
}
const soortVan = (w) => w.soort ?? 'wedstrijd';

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
  const geregeld = new Set([...mee.map((m) => m.persoon_id), ...autos.map((a) => a.persoon_id), ...(await geregeldInGezin(db, w.id))]);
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

/** Voor het scherm: wie het is, en welke ouders er te kiezen zijn. */
const wieEnOuders = (p, kijker) => ({ id: p.id, naam: roepnaam(p), ik: p.id === kijker, ouders: p.ouders.map((o) => ({ id: o.id, naam: roepnaam(o), ik: o.id === kijker })) });

/** Wie van deze mensen een ouder in de app heeft, met die ouders. De kijker staat eerst. */
async function metKeuzes(db, personen, kijker) {
  const ouders = (
    await db
      .prepare(
        `SELECT ok.kind_id, o.id, o.voornaam, o.achternaam FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0
          WHERE ok.kind_id IN (SELECT value FROM json_each(?1)) ORDER BY o.id = ?2 DESC, lower(o.voornaam), o.id`
      )
      .bind(JSON.stringify(personen.map((p) => p.id)), kijker)
      .all()
  ).results ?? [];
  return personen.map((p) => wieEnOuders({ ...p, ouders: ouders.filter((o) => o.kind_id === p.id) }, kijker)).filter((p) => p.ouders.length);
}

/** Per eigen speler met een ouder in de app: welke ouders kunnen rijden, en wat er afgesproken is. Nooit voor een ander dan het gezin zelf. */
async function gezinVan(db, w, eigen, kijker) {
  const ids = eigen.map((p) => p.id);
  const ouders = (
    await db
      .prepare(
        `SELECT ok.kind_id, o.id, o.voornaam, o.achternaam
           FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0
            AND NOT (?1 = 'wedstrijd' AND EXISTS (SELECT 1 FROM vervoer_autos v WHERE v.wedstrijd_id = ?2 AND v.persoon_id = o.id))
          WHERE ok.kind_id IN (SELECT value FROM json_each(?3)) ORDER BY o.id = ?4 DESC, lower(o.voornaam), o.id`
      )
      .bind(soortVan(w), w.id, JSON.stringify(ids), kijker)
      .all()
  ).results ?? [];
  const ritten = await rittenVan(db, soortVan(w), [w], ids);
  return eigen
    .map((p) => ({ ...p, ouders: ouders.filter((o) => o.kind_id === p.id), ...ritten.van(w, p.id) }))
    .filter((p) => p.ouders.length);
}

function bezwaar(ctx, w) {
  if (!w) return fout(404, 'die training of wedstrijd bestaat niet');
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

const nietDoor = (w) => (w.bij_bond !== 1 || GAAT_NIET_DOOR.includes(w.status) ? fout(409, soortVan(w) === 'training' ? 'deze training gaat niet door' : 'deze wedstrijd gaat niet door') : null);
const teLaat = (w) => nietDoor(w) ?? (brusselMoment(w.datum, w.begin) <= new Date() ? fout(409, 'deze wedstrijd is al begonnen of voorbij') : null);
/** Binnen het gezin kan het de hele dag nog: wie iemand komt halen, blijkt vaak pas tijdens de training. */
const teLaatGezin = (w) => nietDoor(w) ?? (w.datum < brusselDatum() ? fout(409, soortVan(w) === 'training' ? 'deze training is voorbij' : 'deze wedstrijd is voorbij') : null);

const beide = (x, kijker) => x && { heen: gekozen(x.heen, kijker), terug: gekozen(x.terug, kijker) };
const gekozen = (r, kijker) => r && { ...ritTekst(r, kijker), ouder_id: r.ouder_id ?? null };

/** Wie van de ploeg naar deze training komt: wie afzegde, hoeft geen vervoer. */
async function komen(db, t) {
  const r = await db
    .prepare(
      `SELECT ts.persoon_id AS id FROM team_spelers ts WHERE ts.team_guid = ?1 AND ts.seizoen = ?2
          AND NOT EXISTS (SELECT 1 FROM aanwezigheden a WHERE a.soort = 'training' AND a.activiteit_id = ?3 AND a.persoon_id = ts.persoon_id AND (a.opgave_status = 'afwezig' OR a.uitgesloten = 1))`
    )
    .bind(t.team_guid, t.seizoen, t.id)
    .all();
  return r.results ?? [];
}

export async function antwoord(ctx, w) {
  const { db, persoon } = ctx;
  const training = soortVan(w) === 'training';
  const { autos, spelers, zonder } = training ? { autos: [], spelers: await komen(db, w), zonder: [] } : await vervoerVan(db, w);
  const eigen = await eigenSpelers(db, persoon.id, w);
  const mijn = new Set(eigen.map((p) => p.id));
  const begeleiding = magBijActiviteit(ctx, 'team.spelers.bekijken', w);
  const plaatsVan = (id) => autos.find((a) => a.mee.some((m) => m.persoon_id === id))?.id ?? null;
  // Heeft het kind een plaats, dan valt er in het gezin niets meer af te spreken.
  // Wie aangemeld is als een ander of meekijkt, ziet het gezin niet.
  const gezin = (ctx.als ? [] : await gezinVan(db, w, eigen, persoon.id)).filter((p) => spelers.some((s) => s.id === p.id) && !plaatsVan(p.id));
  return json({
    [soortVan(w)]: { id: w.id, ploeg: w.ploeg, tegenstander: w.tegenstander, datum: w.datum, uur: w.begin, locatie: w.locatie_tekst },
    wijzigen: teLaat(w) === null && !persoon.is_testpersoon,
    gezin_wijzigen: teLaatGezin(w) === null && !persoon.is_testpersoon,
    ploeg: w.thuis !== 1,
    // Een bus kiezen kan enkel met de sleutel van De Lijn (S120, 0.107.0).
    bus: training && Boolean(ctx.env?.DELIJN_SLEUTEL),
    gezin: gezin.map((p) => ({
      ...wieEnOuders(p, persoon.id),
      heen: gekozen(p.heen, persoon.id), terug: gekozen(p.terug, persoon.id),
      // Enkel bij een training: gaat het elke week op deze dag zo, en wat is de standaard?
      ...(training ? { gewoonte: beide(p.gewoonte, persoon.id), standaard: beide(p.standaard, persoon.id) } : {}),
    })),
    autos: autos.map((a) => ({
      id: a.id, wie: naam(a), ik: a.persoon_id === persoon.id, plaatsen: a.plaatsen, vrij: Math.max(0, a.plaatsen - a.mee.length),
      vertrek: a.vertrek, nota: a.nota, mee: a.mee.map((m) => ({ naam: naam(m), id: mijn.has(m.persoon_id) ? m.persoon_id : null })),
    })),
    eigen: eigen.map((p) => ({ id: p.id, naam: p.id === persoon.id ? 'jij' : p.voornaam || naam(p), ik: p.id === persoon.id, auto_id: plaatsVan(p.id), komt: spelers.some((s) => s.id === p.id) })),
    // Enkel voor de begeleiding: een ouder hoeft niet te zien bij wie het nog niet rond is.
    zonder: begeleiding && !training ? zonder.map(naam) : null,
    reed: begeleiding && !training ? (await reedAl(db, w)).map((r) => ({ naam: naam(r), keer: r.keer })) : null,
  });
}

/** GET /api/vervoer?wedstrijd=… of ?training=… */
export async function vervoerTonen(ctx) {
  const vraag = new URL(ctx.request.url).searchParams;
  const w = vraag.has('training') ? await trainingVan(ctx.db, vraag.get('training')) : await wedstrijdVan(ctx.db, vraag.get('wedstrijd'));
  return bezwaar(ctx, w) ?? antwoord(ctx, w);
}

/** Mag deze persoon dit voor dit kind regelen? Een ouder mag ook de andere ouder aanduiden, en het kind zelf mag het ook. */
export async function gezinBezwaar(ctx, w, kind) {
  const { db, persoon } = ctx;
  const nee = bezwaar(ctx, w) ?? teLaatGezin(w);
  if (nee) return nee;
  if (persoon.is_testpersoon) return fout(400, 'de testpersoon rijdt niet: die komt in de echte lijsten');
  if (!(await magNamens(db, persoon.id, kind))) return fout(403, 'je kan dit enkel voor jezelf of je kind regelen');
  if (!(await eigenSpelers(db, persoon.id, w)).some((p) => p.id === kind)) return fout(400, 'die speelt niet in deze ploeg');
  return null;
}

/** Wat er gekozen is: { richting, hoe, ouder }, of { nee }. Een scherm van voor 0.106.0 stuurt nog fiets, bus of voet. */
async function leesKeuze(db, body, kind) {
  const { richting } = body;
  if (!RICHTINGEN.includes(richting)) return { nee: fout(400, 'kies heen of terug') };
  const hoe = wijzeVan(body.hoe ?? null);
  if (hoe !== null && !WIJZEN.includes(hoe)) return { nee: fout(400, 'zo kan je hier niet komen') };
  const ouder = hoe === 'ouder' ? String(body.ouder_id ?? '') : null;
  if (ouder !== null) {
    const isOuder = await db
      .prepare(`SELECT 1 AS ja FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0 WHERE ok.ouder_id = ? AND ok.kind_id = ?`)
      .bind(ouder, kind)
      .first();
    if (!isOuder) return { nee: fout(400, 'dat is geen ouder van dit kind') };
  }
  return { richting, hoe, ouder };
}

/**
 * POST /api/vervoer/gezin { soort, id, kind_id, richting, hoe, ouder_id? } — `hoe: null` haalt de keuze weg.
 * Het gezin spreekt dit onderling af: daarom geen bericht.
 */
export async function vervoerGezin(ctx) {
  const { db } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  if (!['training', 'wedstrijd'].includes(body.soort)) return fout(400, 'zeg of het een training of een wedstrijd is');
  const w = await (body.soort === 'training' ? trainingVan : wedstrijdVan)(db, body.id);
  const kind = String(body.kind_id ?? '');
  const nee = await gezinBezwaar(ctx, w, kind);
  if (nee) return nee;
  const keuze = await leesKeuze(db, body, kind);
  if (keuze.nee) return keuze.nee;
  const { richting, hoe, ouder } = keuze;
  // Is het wat altijd geldt, dan hoeft er voor deze dag niets te staan. Wie zijn gewoonte voor één
  // dag loslaat zonder iets anders te kiezen, laat 'open' achter.
  const geldt = (await rittenVan(db, body.soort, [w], [kind])).van(w, kind);
  const gewoon = geldt.gewoonte?.[richting] ?? geldt.standaard?.[richting] ?? null;
  const rij = hoe === null ? (gewoon ? { hoe: 'open', ouder: null } : null) : zelfde(gewoon, { hoe, ouder_id: ouder }) ? null : { hoe, ouder };
  if (!rij) {
    await db.prepare(`DELETE FROM gezinsritten WHERE soort = ? AND activiteit_id = ? AND kind_id = ? AND richting = ?`).bind(body.soort, w.id, kind, richting).run();
    return antwoord(ctx, w);
  }
  // In de opdracht zelf: de andere ouder kan intussen een plaats bij de ploeg genomen hebben.
  const uit = await db
    .prepare(
      `INSERT INTO gezinsritten (soort, activiteit_id, kind_id, richting, hoe, ouder_id)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE ?1 <> 'wedstrijd' OR (NOT EXISTS (SELECT 1 FROM vervoer_passagiers m WHERE m.wedstrijd_id = ?2 AND m.persoon_id = ?3)
          AND NOT EXISTS (SELECT 1 FROM vervoer_autos v WHERE v.wedstrijd_id = ?2 AND v.persoon_id = ?6))
       ON CONFLICT (soort, activiteit_id, kind_id, richting) DO UPDATE SET hoe = excluded.hoe, ouder_id = excluded.ouder_id`
    )
    .bind(body.soort, w.id, kind, richting, inDatabank(rij.hoe), rij.ouder)
    .run();
  if (!uit.meta?.changes) return fout(409, 'dat is intussen al geregeld met een auto van de ploeg');
  return antwoord(ctx, w);
}

/**
 * POST /api/vervoer/gewoonte { training_id, kind_id, aan, altijd? } — wat bij deze training staat, geldt
 * elke week op deze dag in deze zaal. Met `altijd: true` geldt het bij elke training: dan wordt het de standaard
 * (S119). `aan: false` stopt met elke week. Bij deze ene training blijft altijd staan wat er staat.
 */
export async function vervoerGewoonte(ctx) {
  const { db } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const t = await trainingVan(db, body.training_id);
  const kind = String(body.kind_id ?? '');
  const nee = await gezinBezwaar(ctx, t, kind);
  if (nee) return nee;
  if (typeof body.aan !== 'boolean') return fout(400, 'zeg of het elke week zo is');
  const nu = (await rittenVan(db, 'training', [t], [kind])).van(t, kind);
  const gekozenRijen = RICHTINGEN.filter((r) => nu[r]).map((r) => ({ richting: r, ...nu[r] }));
  if (body.aan && !gekozenRijen.length) return fout(400, 'kies eerst hoe het heen of terug gaat');
  const altijd = body.aan && body.altijd === true;
  const sleutel = [kind, t.team_guid, t.seizoen, weekdagVan(t.datum), t.zaalsleutel];
  // Wat er na deze wijziging vanzelf geldt. Enkel waar dat iets anders is dan wat er nu staat, komt er een regel bij deze dag.
  const straks = (r) => (body.aan ? nu[r] : null) ?? (altijd ? null : nu.standaard?.[r] ?? null);
  const dagRijen = RICHTINGEN.filter((r) => !zelfde(nu[r], straks(r))).map((r) => ({ richting: r, ...(nu[r] ?? { hoe: 'open', ouder_id: null }) }));
  await db.batch([
    db.prepare(`DELETE FROM gezinsmomenten WHERE kind_id = ? AND team_guid = ? AND seizoen = ? AND weekdag = ? AND zaal = ?`).bind(...sleutel),
    db.prepare(`DELETE FROM gezinsritten WHERE soort = 'training' AND activiteit_id = ? AND kind_id = ?`).bind(t.id, kind),
    ...(altijd ? [db.prepare(`DELETE FROM gezinsstandaard WHERE kind_id = ?`).bind(kind)] : []),
    ...(body.aan ? gekozenRijen : []).map((r) => (altijd
      ? db.prepare(`INSERT INTO gezinsstandaard (kind_id, richting, hoe, ouder_id) VALUES (?, ?, ?, ?)`).bind(kind, r.richting, inDatabank(r.hoe), r.ouder_id)
      : db.prepare(`INSERT INTO gezinsmomenten (kind_id, team_guid, seizoen, weekdag, zaal, richting, hoe, ouder_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(...sleutel, r.richting, inDatabank(r.hoe), r.ouder_id))),
    ...dagRijen.map((r) => db.prepare(`INSERT INTO gezinsritten (soort, activiteit_id, kind_id, richting, hoe, ouder_id) VALUES ('training', ?, ?, ?, ?, ?)`).bind(t.id, kind, r.richting, inDatabank(r.hoe), r.ouder_id)),
  ]);
  return antwoord(ctx, t);
}

/** Voor wie in dit gezin valt er een standaard te kiezen: jij of je kind, die dit seizoen speelt en een ouder in de app heeft. */
async function standaardAntwoord(ctx) {
  const { db, persoon } = ctx;
  // Wie aangemeld is als een ander of meekijkt, ziet het gezin niet.
  if (ctx.als || persoon.is_testpersoon) return json({ aan: false, gezin: [] });
  const spelers = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, p.achternaam FROM personen p
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND (p.id = ?1 OR EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.ouder_id = ?1 AND ok.kind_id = p.id))
            AND EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.seizoen = ?2) ORDER BY p.id = ?1 DESC, lower(p.voornaam), p.id`
      )
      .bind(persoon.id, ctx.seizoen?.code ?? '')
      .all()
  ).results ?? [];
  const gezin = await metKeuzes(db, spelers, persoon.id);
  const kinderen = gezin.map((p) => p.id);
  const [vast, momenten] = await Promise.all([standaardVan(db, kinderen), momentenVan(db, kinderen, ctx.seizoen?.code ?? '', brusselDatum())]);
  // Staat het uit (S122, 0.107.0), dan vraagt het scherm niets. Wat er al stond, blijft bewaard.
  return json({ aan: persoon.vervoer_training === 1, gezin: gezin.map((p) => {
    const altijd = (r) => vast.get(p.id)?.[r] ?? null;
    return { ...p, heen: gekozen(altijd('heen'), persoon.id), terug: gekozen(altijd('terug'), persoon.id), momenten: momenten.get(p.id).map((m) => voorScherm(m, altijd, persoon.id)) };
  }) });
}

/** Eén moment (S126). De bus staat erbij als het kind dan zelf gaat; kiezen doe je ze bij een training, want de uren hangen aan die dag. */
const voorScherm = (m, altijd, kijker) => ({
  team_guid: m.team_guid, ploeg: m.ploeg, weekdag: m.weekdag, zaal: m.zaal, plaats: m.plaats, uren: m.uren, vanaf: m.vanaf, heen: gekozen(m.heen, kijker), terug: gekozen(m.terug, kijker),
  bussen: RICHTINGEN.filter((r) => m.bus[r] && (m[r] ?? altijd(r))?.hoe === 'zelf').map((r) => ({ richting: r, ...busTekst(m.bus[r]) })),
});

/** GET /api/vervoer/standaard — wat bij elke training geldt, voor jou en je kinderen (S119, 0.106.0), en per trainingsmoment (S126, 0.110.0). */
export const standaardTonen = (ctx) => standaardAntwoord(ctx);

/**
 * POST /api/vervoer/standaard { kind_id, richting, hoe, ouder_id?, team_guid?, weekdag?, zaal? } — `hoe: null` haalt de
 * keuze weg. Met een ploeg, een weekdag en een zaal geldt het enkel voor dat trainingsmoment (S126), en is weg: zoals altijd.
 */
export async function standaardBewaren(ctx) {
  const { db, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const kind = String(body.kind_id ?? '');
  if (persoon.is_testpersoon) return fout(400, 'de testpersoon rijdt niet: die komt in de echte lijsten');
  if (!(await magNamens(db, persoon.id, kind))) return fout(403, 'je kan dit enkel voor jezelf of je kind regelen');
  const keuze = await leesKeuze(db, body, kind);
  if (keuze.nee) return keuze.nee;
  const { richting, hoe, ouder } = keuze;
  if (body.team_guid !== undefined || body.weekdag !== undefined) {
    const seizoen = ctx.seizoen?.code ?? '';
    const moment = (await momentenVan(db, [kind], seizoen, brusselDatum())).get(kind).find((m) => m.team_guid === body.team_guid && m.weekdag === body.weekdag && m.zaal === body.zaal);
    if (!moment) return fout(400, 'dat trainingsmoment is er niet meer');
    const plek = [kind, moment.team_guid, seizoen, moment.weekdag, moment.zaal, richting];
    await (hoe === null
      ? db.prepare(`DELETE FROM gezinsmomenten WHERE kind_id = ? AND team_guid = ? AND seizoen = ? AND weekdag = ? AND zaal = ? AND richting = ?`).bind(...plek)
      : db.prepare(`INSERT INTO gezinsmomenten (kind_id, team_guid, seizoen, weekdag, zaal, richting, hoe, ouder_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (kind_id, team_guid, seizoen, weekdag, zaal, richting) DO UPDATE SET hoe = excluded.hoe, ouder_id = excluded.ouder_id`).bind(...plek, inDatabank(hoe), ouder)
    ).run();
    return standaardAntwoord(ctx);
  }
  await (hoe === null
    ? db.prepare(`DELETE FROM gezinsstandaard WHERE kind_id = ? AND richting = ?`).bind(kind, richting)
    : db.prepare(`INSERT INTO gezinsstandaard (kind_id, richting, hoe, ouder_id) VALUES (?, ?, ?, ?)
         ON CONFLICT (kind_id, richting) DO UPDATE SET hoe = excluded.hoe, ouder_id = excluded.ouder_id`).bind(kind, richting, inDatabank(hoe), ouder)
  ).run();
  return standaardAntwoord(ctx);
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
  await db.prepare(`DELETE FROM gezinsritten WHERE soort = 'wedstrijd' AND activiteit_id = ? AND ouder_id = ?`).bind(w.id, persoon.id).run();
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
  if (gelukt) await db.prepare(`DELETE FROM gezinsritten WHERE soort = 'wedstrijd' AND activiteit_id = ? AND kind_id = ?`).bind(wedstrijd_id, persoon_id).run();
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
 * personen zitten, en hoe zij anders gaan en terugkomen. Zonder personen komt er niets van het gezin mee.
 */
export async function vervoerKort(db, wedstrijdIds, personen, { metGezin = true } = {}) {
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
  const mensen = metGezin ? await metOuders(db, personen) : [];
  const ritten = await rittenVan(db, 'wedstrijd', wedstrijdIds.map((id) => ({ id })), [...new Set(mensen.map((m) => m.id))]);
  return new Map(wedstrijdIds.map((id) => [id, {
    autos: autos.filter((a) => a.w === id), mee: mee.filter((m) => m.w === id), ritten: (kind) => ritten.van({ id }, kind),
    metOuder: mensen.filter((k) => !autos.some((a) => a.w === id && a.persoon_id === k.ouder)),
  }]));
}

/**
 * Kort voor op de kaart (S93): rijd je zelf, met wie rijdt deze speler mee, en anders hoeveel auto's en plaatsen er zijn.
 * `gezin` (S100, S114): hoe hij gaat en terugkomt, of dat dit nog open staat. Enkel voor een speler van het
 * eigen gezin die komt en nog geen plaats heeft. Thuis is er niets anders: dan `thuis: true`.
 */
export function vervoerVoor(v, kijker, speler = null, { thuis = false, komt = true } = {}) {
  if (!v) return null;
  const auto = v.autos.find((a) => a.id === v.mee.find((m) => m.persoon_id === speler)?.auto_id);
  const kind = speler && komt && !auto ? v.metOuder.find((k) => k.id === speler) : null;
  const gezin = kind ? [gezinKort(kind, v.ritten(speler), kijker)] : [];
  if (thuis) return gezin.length ? { thuis: true, gezin } : null;
  return { autos: v.autos.length, vrij: v.autos.reduce((n, a) => n + a.vrij, 0), ik: v.autos.some((a) => a.persoon_id === kijker), met: auto ? naam(auto) : null, ...(speler ? { gezin } : {}) };
}
