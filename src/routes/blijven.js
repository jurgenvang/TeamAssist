// Blijf je volgend seizoen (S77, 0.99.0)? Het antwoord van een lid. De vraag van de
// clubbeheerder staat in admin/blijfvraag.js.

import { json, fout, leesJson } from '../lib/http.js';
import { ANTWOORDEN, blijfVoor, gevraagden, isOpen, vraagVan } from '../lib/blijven.js';
import { magNamens } from '../lib/namens.js';
import { isHuidigSeizoen } from '../lib/seizoen.js';
import { volgendSeizoen } from '../lib/seizoensgrens.js';

/** Voor het Overzicht: de open vraag met de namen van het gezin, of null. */
export async function blijfOpOverzicht({ db, seizoen }, mensen) {
  const blijf = await blijfVoor(db, seizoen.code, mensen.map((p) => p.id));
  if (!blijf) return null;
  const plaats = (id) => mensen.findIndex((p) => p.id === id);
  // Eerst jijzelf, dan je kinderen, zoals overal op het Overzicht.
  const wie = blijf.wie.sort((a, b) => plaats(a.id) - plaats(b.id)).map((w) => ({ ...w, ik: mensen[plaats(w.id)].ik === true, naam: mensen[plaats(w.id)].kort ?? mensen[plaats(w.id)].naam ?? null }));
  return { ...blijf, wie };
}

/** POST /api/mij/blijf { persoon_id, als, antwoord } — voor jezelf of je kind. */
export async function blijfAntwoord(ctx) {
  const { db, persoon, seizoen } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const wie = String(body.persoon_id ?? persoon.id);
  if (!ANTWOORDEN.includes(body.antwoord)) return fout(400, 'kies blijft, stopt of weet het nog niet');
  if (!(await magNamens(db, persoon.id, wie))) return fout(403, 'dat kan enkel voor jezelf of je kind');
  const volgend = volgendSeizoen(seizoen.code);
  if (!volgend || !(await isHuidigSeizoen(db, seizoen))) return fout(409, 'dat kan enkel vanuit het huidige seizoen');
  if (!isOpen(await vraagVan(db, volgend.code))) return fout(409, 'antwoorden kan niet meer in de app; vraag het aan de club');
  if (!(await gevraagden(db, seizoen.code, volgend.code, [wie])).some((g) => g.als === body.als)) return fout(404, 'die vraag is er niet voor deze persoon');
  await db
    .prepare(
      `INSERT INTO blijfantwoorden (seizoen, persoon_id, als, antwoord, door) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (seizoen, persoon_id, als) DO UPDATE SET antwoord = excluded.antwoord, door = excluded.door, gewijzigd = datetime('now')`
    )
    .bind(volgend.code, wie, body.als, body.antwoord, persoon.id)
    .run();
  return json({ persoon_id: wie, als: body.als, antwoord: body.antwoord });
}
