// Welke modules gebruikt deze club? (S31, 0.84.0)

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { MODULES, SLEUTEL, effectiefUit, leesGekozen } from '../../lib/modules.js';

const naamVan = (code) => MODULES.find((m) => m.code === code).naam;
const gekozen = async (db) => leesGekozen(await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(SLEUTEL).first('waarde'));

function stand(lijst) {
  const uit = effectiefUit(lijst);
  return MODULES.map((m) => ({
    code: m.code,
    naam: m.naam,
    uitleg: m.uitleg,
    aan: !uit.has(m.code),
    // Zelf niet uitgezet, maar zonder deze module werkt ze niet.
    wacht_op: lijst.includes(m.code) ? [] : (m.vraagt ?? []).filter((v) => uit.has(v)).map(naamVan),
    // Wat mee uit gaat als je deze uitzet.
    neemt_mee: uit.has(m.code) ? [] : MODULES.filter((x) => x.code !== m.code && !uit.has(x.code) && effectiefUit([...lijst, m.code]).has(x.code)).map((x) => x.naam),
  }));
}

/** GET /api/admin/modules */
export async function modulesTonen({ db }) {
  return json({ modules: stand(await gekozen(db)) });
}

/** POST /api/admin/modules { code, aan } */
export async function moduleZetten({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const m = MODULES.find((x) => x.code === body.code);
  if (!m) return fout(400, 'onbekende module');
  if (typeof body.aan !== 'boolean') return fout(400, 'aan moet true of false zijn');
  const nu = await gekozen(db);
  const zonder = nu.filter((c) => c !== m.code);
  if (body.aan) {
    // Anders zegt het scherm 'aan' terwijl er niets terugkomt.
    const mist = (m.vraagt ?? []).filter((v) => effectiefUit(zonder).has(v)).map(naamVan);
    if (mist.length) return fout(400, `zet eerst ${mist.join(' en ')} aan`);
  }
  const nieuw = body.aan ? zonder : [...zonder, m.code];
  await db
    .prepare(
      `INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?)
       ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`
    )
    .bind(SLEUTEL, nieuw.join(','))
    .run();
  if (nu.includes(m.code) === body.aan) await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: `module ${body.aan ? 'aangezet' : 'uitgezet'}`, details: m.naam });
  return json({ modules: stand(nieuw) });
}
