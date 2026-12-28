// Een nota van de begeleiding bij een training of wedstrijd (S52, 0.93.0).
//
// 'Breng je reservetruitje mee', 'we lopen buiten'. Ze staat stil in Mijn agenda, bij die
// ene training. Wie wil dat iedereen het meteen weet, stuurt ze ook als bericht: dan
// eerst een droogloop, en ze telt mee in de grens van ploegbericht.js.

import { json, fout, leesJson } from '../../lib/http.js';
import { brusselDatum, dagTekst } from '../../lib/klok.js';
import { ploegVanNu, stuurAanPloeg } from './ploegbericht.js';

export const NOTA_MAX = 500;
const TABEL = { training: 'trainingen', wedstrijd: 'wedstrijden' };

/** De nota's bij een lijst activiteiten: Map 'training-12' → tekst. */
export async function notasBij(db, items) {
  const paren = items.filter((it) => Object.hasOwn(TABEL, it.soort)).map((it) => ({ soort: it.soort, id: Number(it.id) }));
  if (!paren.length) return new Map();
  const { results = [] } = await db
    .prepare(
      `SELECT DISTINCT n.soort, n.activiteit_id, n.tekst FROM json_each(?) j
         JOIN activiteit_notas n ON n.soort = json_extract(j.value, '$.soort') AND n.activiteit_id = json_extract(j.value, '$.id')`
    )
    .bind(JSON.stringify(paren))
    .all();
  return new Map(results.map((r) => [`${r.soort}-${r.activiteit_id}`, r.tekst]));
}

/** POST /api/admin/ploeg/nota { soort, id, tekst, bericht?, uitvoeren? } — een lege tekst haalt ze weg. */
export async function notaBewaren(ctx) {
  const { db, persoon, rechten, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  if (!Object.hasOwn(TABEL, body.soort)) return fout(400, `soort moet ${Object.keys(TABEL).join(' of ')} zijn`);
  const id = Number(body.id);
  if (!Number.isInteger(id)) return fout(400, 'id ontbreekt');
  const tegen = body.soort === 'wedstrijd' ? 'tegenstander' : 'NULL';
  const a = await db.prepare(`SELECT id, team_guid, seizoen, datum, begin, ${tegen} AS tegenstander FROM ${TABEL[body.soort]} WHERE id = ?`).bind(id).first();
  if (!a || a.seizoen !== seizoen.code) return fout(404, 'die activiteit bestaat niet in dit seizoen');
  if (!rechten.mag('team.bericht.sturen', a.team_guid)) return fout(403, 'geen recht op deze ploeg');
  const ploeg = await ploegVanNu(db, a.team_guid, seizoen.code);
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  if (a.datum < brusselDatum()) return fout(400, 'die activiteit is voorbij');
  const tekst = String(body.tekst ?? '').trim();
  if (tekst.length > NOTA_MAX) return fout(400, `houd de nota korter dan ${NOTA_MAX} tekens`);

  if (!tekst) {
    await db.prepare(`DELETE FROM activiteit_notas WHERE soort = ? AND activiteit_id = ?`).bind(body.soort, id).run();
    return json({ nota: null });
  }
  const bewaar = () =>
    db.prepare(
      `INSERT INTO activiteit_notas (soort, activiteit_id, tekst, door) VALUES (?, ?, ?, ?)
       ON CONFLICT (soort, activiteit_id) DO UPDATE SET tekst = excluded.tekst, door = excluded.door, gewijzigd = datetime('now')`
    ).bind(body.soort, id, tekst, persoon.id).run();
  if (body.bericht !== true) {
    await bewaar();
    return json({ nota: tekst });
  }
  const wanneer = `${dagTekst(a.datum)} om ${a.begin}`;
  const uit = await stuurAanPloeg(ctx, {
    team: a.team_guid, ploeg, groep: 'iedereen', tekst, activiteit: `${body.soort}:${id}`, uitvoeren: body.uitvoeren === true,
    kop: body.soort === 'training' ? `training ${wanneer}` : `wedstrijd ${a.tegenstander ? `tegen ${a.tegenstander} ` : ''}${wanneer}`,
  });
  // Pas bewaren als het bericht vertrok: na een weigering staat er anders iets dat niemand hoorde.
  if (uit.status === 200 && body.uitvoeren === true) await bewaar();
  return uit;
}
