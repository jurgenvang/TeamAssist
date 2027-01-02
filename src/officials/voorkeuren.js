// De voorkeuren van een official (0.38.0): herinneringen de avond ervoor en
// de ochtend zelf, en of collega's met wie hij samen fluit zijn gsm-nummer
// zien. Sinds 0.50.0 ook onder welke naam de bond hem kent, en of wat de bond
// geeft in zijn agendalink en herinneringen komt. Wie geen rij heeft, krijgt de standaard: alles aan. Een ouder zet ze
// voor zijn kind (namens), zoals hij ervoor invult.

import { json, fout, leesJson } from '../lib/http.js';
import { voorWie } from './routes.js';
import { heeftBeschikbaarheden } from './mentor.js';
import { leesBondNaam, vergeetBondAanduidingen } from './bond.js';

const VINKJES = ['herinner_avond', 'herinner_ochtend', 'gsm_delen', 'bond_agenda'];

async function lees(db, persoonId) {
  const r = await db
    .prepare(
      `SELECT p.voornaam, p.achternaam, p.naam_vbl, v.*
         FROM personen p LEFT JOIN officials_voorkeuren v ON v.persoon_id = p.id WHERE p.id = ?`
    )
    .bind(persoonId)
    .first();
  return {
    ...Object.fromEntries(VINKJES.map((v) => [v, r?.[v] !== 0])),
    bond_naam: r?.bond_naam ?? null,
    bond_naam_standaard: r?.naam_vbl || `${r?.voornaam ?? ''} ${r?.achternaam ?? ''}`.trim(),
  };
}

/** GET /api/officials/voorkeuren[?namens=] */
export async function officialsVoorkeurenTonen(ctx) {
  const wie = await voorWie(ctx, new URL(ctx.request.url).searchParams.get('namens'));
  if (wie.fout) return wie.fout;
  if (!heeftBeschikbaarheden(wie.rechten)) return fout(403, 'geen Youth Official');
  return json({ namens: wie.namens, ...(await lees(ctx.db, wie.id)) });
}

/** POST /api/officials/voorkeuren  { namens?, bond_naam?, en elk vinkje hierboven? } */
export async function officialsVoorkeurenBewaren(ctx) {
  const { db } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const wie = await voorWie(ctx, body.namens);
  if (wie.fout) return wie.fout;
  if (!heeftBeschikbaarheden(wie.rechten)) return fout(403, 'geen Youth Official');

  // Enkel wat meegegeven is, verandert; de rest blijft wat het was.
  const nu = await lees(db, wie.id);
  const vorigeNaam = nu.bond_naam;
  for (const v of VINKJES) {
    if (body[v] === undefined) continue;
    if (typeof body[v] !== 'boolean') return fout(400, `${v} moet waar of onwaar zijn`);
    nu[v] = body[v];
  }
  if (body.bond_naam !== undefined) {
    try {
      nu.bond_naam = leesBondNaam(body.bond_naam);
    } catch (e) {
      return fout(400, e.message);
    }
  }
  const kolommen = [...VINKJES, 'bond_naam'];
  await db
    .prepare(
      `INSERT INTO officials_voorkeuren (persoon_id, ${kolommen.join(', ')}) VALUES (?, ${kolommen.map(() => '?').join(', ')})
       ON CONFLICT (persoon_id) DO UPDATE SET ${kolommen.map((k) => `${k} = excluded.${k}`).join(', ')}`
    )
    .bind(wie.id, ...VINKJES.map((v) => (nu[v] ? 1 : 0)), nu.bond_naam)
    .run();
  if (nu.bond_naam !== vorigeNaam) await vergeetBondAanduidingen(db, wie.id);
  return json({ namens: wie.namens, ...nu });
}
