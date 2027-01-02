// Een langere afwezigheid opgeven, inkorten, verlengen en schrappen (0.72.0).
// Wat ze doet met de trainingen en wedstrijden staat in lib/afwezigheid.js.
//
// Wie: voor jezelf of voor je kind, zoals elk antwoord. De persoon komt uit het
// verzoek, het recht uit ouder_kind.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { magNamens } from '../lib/namens.js';
import { bouwOpgave } from '../lib/aanwezigheidregels.js';
import { brusselDatum, isDatum, plusDagen } from '../lib/klok.js';
import { haalWeg, inPerioden, vulIn, werkAfwezighedenBij } from '../lib/afwezigheid.js';
import { OP_WEDSTRIJD } from '../officials/mentor.js';

/** Langer is bijna zeker een tikfout in het jaar. */
export const MAX_DAGEN = 366;

const nuSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

function keurDatums(van, tot, vandaag) {
  if (!isDatum(van) || !isDatum(tot)) return 'kies een begin en een einde';
  if (tot < van) return 'het einde ligt voor het begin';
  if (tot < vandaag) return 'die periode is al voorbij';
  if (tot > plusDagen(van, MAX_DAGEN)) return 'dat is langer dan een jaar';
  return null;
}

/** De periode van deze persoon die (deels) samenvalt, of null. */
const overlap = (db, persoon, van, tot, behalve = 0) => db
  .prepare(`SELECT van, tot FROM afwezigheden WHERE persoon_id = ? AND van <= ? AND tot >= ? AND id <> ? LIMIT 1`)
  .bind(persoon, tot, van, behalve)
  .first();
const alBezet = (p) => fout(409, `er is al een afwezigheid opgegeven van ${p.van.split('-').reverse().join('/')} tot ${p.tot.split('-').reverse().join('/')}. Wijzig of schrap die eerst`);

/** Waarvoor iemand in die periode ook nog aangeduid is. Dat zegt deze afwezigheid niet af. */
async function ookNog(db, persoon, van, tot) {
  const r = await db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM ${OP_WEDSTRIJD} a JOIN wedstrijden w ON w.id = a.wedstrijd_id
                WHERE a.persoon_id = ?1 AND a.status = 'toegewezen' AND w.datum BETWEEN ?2 AND ?3) AS fluiten,
              (SELECT COUNT(*) FROM wedstrijdtaken k JOIN wedstrijden w ON w.id = k.wedstrijd_id
                WHERE k.persoon_id = ?1 AND w.datum BETWEEN ?2 AND ?3) AS taken`
    )
    .bind(persoon, van, tot)
    .first();
  return { fluiten: r.fluiten, taken: r.taken };
}

/**
 * POST /api/aanwezigheid/afwezigheid { persoon_id?, van, tot, reden, toelichting, uitvoeren }
 *
 * Zonder `uitvoeren: true` enkel wat er zou gebeuren: hoeveel trainingen en
 * wedstrijden, en welke daarvan nu op aanwezig staan.
 */
export async function afwezigheidOpgeven(ctx) {
  const { db, persoon: aanroeper, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const persoon = body.persoon_id ?? aanroeper.id;
  if (typeof persoon !== 'string' || !(await magNamens(db, aanroeper.id, persoon))) return fout(403, 'je mag niet namens deze persoon invullen');
  const { van, tot } = body;
  const vandaag = brusselDatum();
  const mis = keurDatums(van, tot, vandaag);
  if (mis) return fout(400, mis);
  let velden;
  try {
    velden = bouwOpgave({ status: 'afwezig', reden: body.reden, toelichting: body.toelichting, doorPersoonId: aanroeper.id });
  } catch (e) {
    return fout(400, e.message);
  }
  const speelt = await db.prepare(`SELECT 1 AS ja FROM team_spelers WHERE persoon_id = ? LIMIT 1`).bind(persoon).first();
  if (!speelt) return fout(400, 'deze persoon speelt in geen enkele ploeg');
  const bezet = await overlap(db, persoon, van, tot);
  if (bezet) return alBezet(bezet);

  const p = { id: 0, persoon_id: persoon, van, tot, opgegeven_op: nuSql(), reden: velden.opgave_reden, toelichting: velden.opgave_toelichting, door: aanroeper.id };
  const rijen = await inPerioden(db, [p], vandaag);
  const tel = (f) => rijen.filter(f).length;
  const teZetten = (r) => r.stand === 'open' || r.stand === 'aanwezig';
  const overzicht = {
    trainingen: tel((r) => teZetten(r) && r.soort === 'training'),
    wedstrijden: tel((r) => teZetten(r) && r.soort === 'wedstrijd'),
    stond_aanwezig: tel((r) => r.stand === 'aanwezig'),
    al_afwezig: tel((r) => r.stand === 'al'),
    te_laat: tel((r) => r.stand === 'dicht'),
    ook_nog: await ookNog(db, persoon, van < vandaag ? vandaag : van, tot),
  };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...overzicht });

  // De voorwaarde nog eens in de query zelf: twee ouders kunnen tegelijk tikken.
  const nieuw = await db
    .prepare(
      `INSERT INTO afwezigheden (persoon_id, van, tot, reden, toelichting, door, opgegeven_op)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
        WHERE NOT EXISTS (SELECT 1 FROM afwezigheden WHERE persoon_id = ?1 AND van <= ?3 AND tot >= ?2)
       RETURNING id`
    )
    .bind(persoon, van, tot, p.reden, p.toelichting, p.door, p.opgegeven_op)
    .first();
  if (!nieuw) return alBezet(await overlap(db, persoon, van, tot));
  p.id = nieuw.id;
  const gezet = await vulIn(db, rijen.map((r) => ({ ...r, periode: p.id })), [p], { ookAanwezig: true });
  // Zonder de reden: die is gewist zodra het seizoen om is, het logboek niet.
  await logSchrijf(db, { soort: 'beheer', wie: aanroeper.id, wat: 'langere afwezigheid opgegeven', details: `${persoon}: ${van} tot ${tot}, ${gezet} keer op afwezig` });
  return json({ id: p.id, gezet, ...overzicht });
}

/** De periode, als de aanroeper eraan mag. Anders bestaat ze voor hem niet. */
async function haalEigen(ctx, id) {
  const p = Number.isInteger(id) ? await ctx.db.prepare(`SELECT * FROM afwezigheden WHERE id = ?`).bind(id).first() : null;
  return p && (await magNamens(ctx.db, ctx.persoon.id, p.persoon_id)) ? p : null;
}

/** POST /api/aanwezigheid/afwezigheid/einde { id, tot }: een blessure duurt langer of korter dan gedacht. */
export async function afwezigheidEinde(ctx) {
  const { db, persoon: aanroeper, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const p = await haalEigen(ctx, body.id);
  if (!p) return fout(404, 'die afwezigheid bestaat niet (meer)');
  const mis = keurDatums(p.van, body.tot, brusselDatum());
  if (mis) return fout(400, mis);
  const bezet = await overlap(db, p.persoon_id, p.van, body.tot, p.id);
  if (bezet) return alBezet(bezet);
  // Wat er nu bijkomt, is ook nu pas gemeld: de termijn telt vanaf nu.
  await db.prepare(`UPDATE afwezigheden SET tot = ?, opgegeven_op = ? WHERE id = ?`).bind(body.tot, nuSql(), p.id).run();
  const uit = await werkAfwezighedenBij(db, { persoon_id: p.persoon_id });
  await logSchrijf(db, { soort: 'beheer', wie: aanroeper.id, wat: 'langere afwezigheid gewijzigd', details: `${p.persoon_id}: ${p.van} tot ${body.tot} (was ${p.tot})` });
  return json({ tot: body.tot, ...uit });
}

/** POST /api/aanwezigheid/afwezigheid/schrappen { id } */
export async function afwezigheidSchrappen(ctx) {
  const { db, persoon: aanroeper, request } = ctx;
  const p = await haalEigen(ctx, ((await leesJson(request)) ?? {}).id);
  if (!p) return fout(404, 'die afwezigheid bestaat niet (meer)');
  const weg = await haalWeg(db, { periode: p.id });
  // Wat voorbij is of niet meer te wijzigen valt, blijft als gewoon antwoord.
  await db.batch([
    db.prepare(`UPDATE aanwezigheden SET afwezigheid_id = NULL WHERE afwezigheid_id = ?`).bind(p.id),
    db.prepare(`DELETE FROM afwezigheden WHERE id = ?`).bind(p.id),
  ]);
  await logSchrijf(db, { soort: 'beheer', wie: aanroeper.id, wat: 'langere afwezigheid geschrapt', details: `${p.persoon_id}: ${p.van} tot ${p.tot}` });
  return json({ weg });
}
