// De bus naar en van de training (S120, 0.107.0).
//
// Wie zelf gaat, kan er een bus bij kiezen: apart voor heen en terug, elke week op die dag.
// Enkel het gezin ziet het, zoals de rest van heen en terug (zie gezinsvervoer.js). Een uur voor de
// bus tot een half uur erna zegt de app ook hoe het ermee staat.

import { json, fout, leesJson } from '../lib/http.js';
import { brusselDatum, brusselMoment } from '../lib/klok.js';
import { busStand, dienstregeling, haltesRond, isHalte, live, SAMEN_MAX, zoekHaltes } from '../lib/delijn.js';
import { RICHTINGEN, ZAAL_VAN, rittenVan, weekdagVan } from '../lib/gezinsvervoer.js';
import { GAAT_NIET_DOOR } from '../lib/aanwezigheidregels.js';
import { logBegrensd } from '../lib/logboek.js';
import { zoekPlek } from '../lib/reistijd.js';
import { bewaarTijdelijk, leesTijdelijk } from '../lib/tijdelijk.js';
import { antwoord, gezinBezwaar, trainingVan } from './vervoer.js';

const ZOEK_MIN = 3;
const ZOEK_MAX = 60;
const RITTEN_MAX = 24;
const VOORAF = 60;
const NADIEN = 30;
const sleutelVan = (env) => String(env?.DELIJN_SLEUTEL ?? '').trim();
const minuten = (uur) => Number(uur.slice(0, 2)) * 60 + Number(uur.slice(3, 5));

/** De Lijn antwoordt niet of weigert. Enkel dat laatste vraagt iets van de club, dus enkel dat komt in het logboek. */
async function misLijn(db, e) {
  if (e.weigert) await logBegrensd(db, { soort: 'systeem', wat: 'De Lijn weigert de vraag', details: `${e.message}: kijk de sleutel na (DELIJN_SLEUTEL), of het aantal vragen is op` });
  return fout(502, 'De Lijn antwoordt nu niet; probeer het later opnieuw');
}

/** De training, het kind en de richting, of wat er niet klopt. */
async function keur(ctx, { training, kind, richting }) {
  if (ctx.als) return { nee: fout(403, 'dit kan enkel het gezin zelf') };
  if (!sleutelVan(ctx.env)) return { nee: fout(409, 'de club heeft de koppeling met De Lijn nog niet ingesteld') };
  const t = await trainingVan(ctx.db, training);
  const nee = await gezinBezwaar(ctx, t, kind);
  if (nee) return { nee };
  return RICHTINGEN.includes(richting) ? { t } : { nee: fout(400, 'kies heen of terug') };
}

/** Waar de zaal ligt. Enkel haar adres gaat naar buiten, zoals bij de rijtijd. Geen sleutel of adres: dan stellen we niets voor. */
async function plekVanZaal({ db, env }, t) {
  const adres = await db.prepare(`SELECT z.adres FROM trainingen t JOIN zalen z ON z.id = t.zaal_id WHERE t.id = ?`).bind(t.id).first('adres');
  const sleutel = String(env?.REISTIJD_SLEUTEL ?? '').trim();
  if (!adres || !sleutel) return null;
  const naam = `plek van ${adres}`;
  const bewaard = await leesTijdelijk(naam);
  if (bewaard !== undefined) return bewaard;
  const plek = await zoekPlek(sleutel, adres);
  await bewaarTijdelijk(naam, plek, 30 * 86400);
  return plek;
}

/**
 * GET /api/vervoer/haltes?training=…&kind=…&richting=…[&zoek=…] — met `zoek`: haltes op naam. Zonder:
 * wat dit gezin in die richting al koos, en wat er dicht bij de zaal ligt.
 */
export async function busHaltes(ctx) {
  const { db, env, persoon } = ctx;
  const q = new URL(ctx.request.url).searchParams;
  const richting = q.get('richting');
  const { nee, t } = await keur(ctx, { training: q.get('training'), kind: q.get('kind') ?? '', richting });
  if (nee) return nee;
  if (q.has('zoek')) {
    const tekst = q.get('zoek').replace(/\s+/g, ' ').trim();
    if (tekst.length < ZOEK_MIN || tekst.length > ZOEK_MAX) return fout(400, 'tik minstens drie letters van de halte');
    return zoekHaltes(sleutelVan(env), tekst).then((haltes) => json({ haltes }), (e) => misLijn(db, e));
  }
  const al = (
    await db
      .prepare(
        `SELECT DISTINCT halte_naam AS naam, halte FROM gezinsmomentbussen b WHERE b.richting = ?1
            AND (b.kind_id = ?2 OR EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.ouder_id = ?2 AND ok.kind_id = b.kind_id)) ORDER BY 1, 2`
      )
      .bind(richting, persoon.id)
      .all()
  ).results ?? [];
  // Een voorstel is nooit de reden waarom het niet lukt: zoeken op naam kan altijd nog.
  const bijZaal = await plekVanZaal(ctx, t).then((plek) => (plek ? haltesRond(sleutelVan(env), plek) : [])).catch(async (e) => {
    if (e.weigert) await misLijn(db, e);
    return [];
  });
  return json({ eerder: al.map((h) => ({ naam: h.naam, nummers: [h.halte] })), bij_zaal: bijZaal });
}

/** Voor de training nog net op tijd, of kort erna: de rest van de dag staat enkel in de weg. */
function rond(ritten, t, richting) {
  const [van, tot] = richting === 'heen' ? [minuten(t.begin) - 120, minuten(t.begin)] : [minuten(t.einde) - 15, minuten(t.einde) + 150];
  const past = ritten.filter((r) => minuten(r.uur) >= van && minuten(r.uur) <= tot);
  return richting === 'heen' ? past.slice(-RITTEN_MAX) : past.slice(0, RITTEN_MAX);
}

/** GET /api/vervoer/ritten?training=…&kind=…&richting=…&haltes=300001,300002 — de bussen aan die halte rond de training. */
export async function busRitten(ctx) {
  const q = new URL(ctx.request.url).searchParams;
  const richting = q.get('richting');
  const { nee, t } = await keur(ctx, { training: q.get('training'), kind: q.get('kind') ?? '', richting });
  if (nee) return nee;
  const haltes = [...new Set((q.get('haltes') ?? '').split(','))];
  if (haltes.length > SAMEN_MAX || !haltes.every(isHalte)) return fout(400, 'kies een halte');
  try {
    const alle = await dienstregeling(sleutelVan(ctx.env), haltes, t.datum);
    // `uren`: heeft De Lijn die dag wel uren? Anders ligt het niet aan de halte.
    return json({ uren: alle.length > 0, ritten: rond(alle, t, richting) });
  } catch (e) {
    return misLijn(ctx.db, e);
  }
}

/**
 * POST /api/vervoer/bus { training_id, kind_id, richting, halte, halte_naam, lijn, lijn_richting, uur } — elke week op
 * deze dag, bij deze ploeg, in deze zaal. `halte: null` haalt de bus weg.
 */
export async function busBewaren(ctx) {
  const { db } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const kind = String(body.kind_id ?? '');
  const { richting } = body;
  const { nee, t } = await keur(ctx, { training: body.training_id, kind, richting });
  if (nee) return nee;
  const plek = [kind, t.team_guid, t.seizoen, weekdagVan(t.datum), t.zaalsleutel, richting];
  if (body.halte === null) {
    await db.prepare(`DELETE FROM gezinsmomentbussen WHERE kind_id = ? AND team_guid = ? AND seizoen = ? AND weekdag = ? AND zaal = ? AND richting = ?`).bind(...plek).run();
    return antwoord(ctx, t);
  }
  if ((await rittenVan(db, 'training', [t], [kind])).van(t, kind)[richting]?.hoe !== 'zelf') return fout(400, 'een bus kies je enkel bij Zelf');
  const naam = String(body.halte_naam ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!isHalte(String(body.halte ?? '')) || !naam) return fout(400, 'kies een halte');
  // Enkel een bus die De Lijn kent: anders volgen we iets dat nooit komt.
  let rit;
  try {
    rit = (await dienstregeling(sleutelVan(ctx.env), [String(body.halte)], t.datum)).find((r) => r.lijn === Number(body.lijn) && r.lijn_richting === body.lijn_richting && r.uur === body.uur);
  } catch (e) {
    return misLijn(db, e);
  }
  if (!rit) return fout(409, 'die bus rijdt die dag niet; kies een andere');
  await db
    .prepare(
      `INSERT INTO gezinsmomentbussen (kind_id, team_guid, seizoen, weekdag, zaal, richting, halte, halte_naam, lijn, lijn_richting, lijn_publiek, bestemming, uur) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (kind_id, team_guid, seizoen, weekdag, zaal, richting) DO UPDATE SET halte = excluded.halte, halte_naam = excluded.halte_naam, lijn = excluded.lijn,
         lijn_richting = excluded.lijn_richting, lijn_publiek = excluded.lijn_publiek, bestemming = excluded.bestemming, uur = excluded.uur`
    )
    .bind(...plek, rit.halte, naam, rit.lijn, rit.lijn_richting, rit.lijn_publiek, rit.bestemming, rit.uur)
    .run();
  return antwoord(ctx, t);
}

/**
 * GET /api/vervoer/bus — de bussen van jou en je kinderen die nu in de buurt zijn: { bussen: [{ sleutel, stand }] }.
 * `stand` is null als De Lijn niets weet of niet antwoordt: dan toont de kaart enkel het gewone uur.
 */
export async function busLive(ctx, { nu = new Date() } = {}) {
  const { db, env, persoon } = ctx;
  const sleutel = sleutelVan(env);
  const vandaag = brusselDatum(nu);
  if (ctx.als || !sleutel || persoon.vervoer_training !== 1) return json({ bussen: [] });
  const rijen = (
    await db
      .prepare(
        `SELECT t.id, t.team_guid, t.seizoen, t.datum, b.zaal AS zaalsleutel, b.kind_id, b.richting, b.uur FROM gezinsmomentbussen b
           JOIN trainingen t ON t.team_guid = b.team_guid AND t.seizoen = b.seizoen AND ${ZAAL_VAN('t')} = b.zaal AND t.datum = ?1 AND t.status NOT IN (${GAAT_NIET_DOOR.map((s) => `'${s}'`).join(', ')})
          WHERE b.weekdag = ?2 AND (b.kind_id = ?3 OR EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.ouder_id = ?3 AND ok.kind_id = b.kind_id))`
      )
      .bind(vandaag, weekdagVan(vandaag), persoon.id)
      .all()
  ).results ?? [];
  const nabij = rijen.filter((r) => {
    const over = (brusselMoment(vandaag, r.uur) - nu) / 60000;
    return over <= VOORAF && over >= -NADIEN;
  });
  if (!nabij.length) return json({ bussen: [] });
  // Gaat het kind vandaag met iemand mee, dan hoeft niemand te weten hoe het met de bus staat.
  const ritten = await rittenVan(db, 'training', nabij, [...new Set(nabij.map((r) => r.kind_id))]);
  const bussen = nabij.map((r) => ritten.van(r, r.kind_id)[r.richting]?.bus).filter(Boolean);
  const perHalte = new Map(await Promise.all([...new Set(bussen.map((b) => b.halte))].map(async (halte) => [halte, await live(sleutel, halte).catch(async (e) => {
    if (e.weigert) await misLijn(db, e);
    return [];
  })])));
  return json({ bussen: bussen.map((b) => ({ sleutel: b.sleutel, stand: busStand(perHalte.get(b.halte), b, vandaag, nu) })) });
}
