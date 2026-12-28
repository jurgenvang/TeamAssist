// Wie zorgt er voor de zalen? (S35, 0.83.0)
//
// Is er een zaalbeheerder (rol ZAALADM), dan krijgt hij de berichten over de
// zalen. Is er geen die bericht kan krijgen, dan elke clubbeheerder: net zoals
// bij de techniek (techniek.js) mag er nooit niemand zijn.

import { modulesUit } from './modules.js';
import { verwittigBundel } from './verwittigen.js';

const lijst = async (db, rol) =>
  (
    await db
      .prepare(
        `SELECT DISTINCT p.id, p.voornaam, p.achternaam FROM rollen r JOIN personen p ON p.id = r.persoon_id
          WHERE r.rol = ? AND p.actief = 1 AND p.is_testpersoon = 0 AND ifnull(p.email, '') <> ''
          ORDER BY p.voornaam, p.achternaam`
      )
      .bind(rol)
      .all()
  ).results ?? [];

/** @param {Set<string>} [behalve]  wie het al weet: wie het zelf doet, en wie als begeleider al bericht krijgt */
export async function zaalbeheerders(db, behalve = new Set()) {
  // Beheert de club haar zalen niet in de app (0.84.0), dan heeft niemand iets aan het bericht.
  if ((await modulesUit(db)).has('zalen')) return [];
  let wie = await lijst(db, 'ZAALADM');
  if (!wie.length) wie = await lijst(db, 'ADMIN');
  return wie.filter((p) => !behalve.has(p.id));
}

/** Ter info: een mislukking hier mag de wijziging zelf nooit tegenhouden. */
export async function meldZaalbeheer(ctx, wie, bericht) {
  if (!wie.length) return 0;
  const uit = await verwittigBundel(ctx, wie.map((p) => ({ persoon_id: p.id, ...bericht })), { soort: 'zaal' }).catch(() => null);
  return uit?.verstuurd ?? 0;
}
