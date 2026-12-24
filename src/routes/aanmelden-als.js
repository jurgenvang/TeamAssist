// De schermen achter 'aanmelden als' (T12, 0.51.0). De controle zelf staat in
// src/lib/aanmeldenals.js en src/index.js.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { startAls } from '../lib/aanmeldenals.js';

const MAXIMUM = 20;

const kort = (p) => ({
  id: p.id,
  naam: `${p.voornaam} ${p.achternaam}`.trim(),
  rollen: [...(p.rollen ? p.rollen.split(',') : []), ...(p.speler ? ['SPELER'] : []), ...(p.ouder ? ['OUVO'] : [])],
});

// Speler en ouder zijn geen rij in `rollen`: ze volgen uit de ploeg en het kind.
const VELDEN = `p.id, p.voornaam, p.achternaam,
  (SELECT group_concat(DISTINCT r.rol) FROM rollen r WHERE r.persoon_id = p.id AND (r.seizoen IS NULL OR r.seizoen = ?1)) AS rollen,
  EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.seizoen = ?1) AS speler,
  EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.ouder_id = p.id) AS ouder`;

/** GET /api/mij/als?zoek= — de testpersoon, en wie op de naam past. */
export async function profielenTonen({ db, persoon, request, seizoen }) {
  const zoek = (new URL(request.url).searchParams.get('zoek') ?? '').trim().toLowerCase();
  const test = await db
    .prepare(`SELECT ${VELDEN} FROM personen p WHERE p.is_testpersoon = 1 AND p.actief = 1`)
    .bind(seizoen.code)
    .first();
  let personen = [];
  if (zoek.length >= 2) {
    const r = await db
      .prepare(
        `SELECT ${VELDEN} FROM personen p
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.id <> ?2
            AND lower(p.voornaam || ' ' || p.achternaam) LIKE ?3
          ORDER BY lower(p.voornaam), lower(p.achternaam) LIMIT ${MAXIMUM}`
      )
      .bind(seizoen.code, persoon.id, `%${zoek}%`)
      .all();
    personen = r.results ?? [];
  }
  return json({ testpersoon: test ? kort(test) : null, personen: personen.map(kort) });
}

/** POST /api/mij/als  { persoon_id } — de keuze, meteen in het logboek. */
export async function alsKiezen({ db, persoon, request }) {
  if (persoon.aanmelden_als !== 1) return fout(403, 'zet dit eerst aan bij Mijn voorkeuren');
  const body = await leesJson(request);
  const doel = await startAls(db, persoon, String(body?.persoon_id ?? ''));
  if (!doel) return fout(404, 'die persoon kan je niet kiezen');
  return json({ id: doel.id, naam: `${doel.voornaam} ${doel.achternaam}`.trim() });
}

/** POST /api/mij/als/schakelaar  { aan } — enkel voor de beheerder zelf. */
export async function alsSchakelen({ db, persoon, request }) {
  const body = await leesJson(request);
  if (typeof body?.aan !== 'boolean') return fout(400, 'aan moet true of false zijn');
  await db.prepare(`UPDATE personen SET aanmelden_als = ? WHERE id = ?`).bind(body.aan ? 1 : 0, persoon.id).run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: `aanmelden als ${body.aan ? 'aangezet' : 'uitgezet'}` });
  return json({ aan: body.aan });
}

/**
 * POST /api/mij/als/testpersoon — de vaste testpersoon, aangemaakt als hij er nog
 * niet is. Nooit een tweede. Rollen en ploegen krijgt hij op zijn fiche.
 */
export async function testpersoonMaken({ db, persoon }) {
  const id = 'testpersoon';
  const r = await db
    .prepare(
      `INSERT INTO personen (id, voornaam, achternaam, is_testpersoon) VALUES (?, 'Test', 'Persoon', 1)
       ON CONFLICT (id) DO UPDATE SET actief = 1, inactief_sinds = NULL WHERE actief = 0`
    )
    .bind(id)
    .run();
  if (r.meta?.changes) await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'testpersoon aangemaakt' });
  return json({ id });
}
