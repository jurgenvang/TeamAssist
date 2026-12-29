// De beheerders herinneren aan een seizoen dat voorbij is (0.67.0).
//
// Na 30 juni haalt de app geen wedstrijden van het nieuwe seizoen op zolang dat
// niet gestart is (seizoensgrens.js). Dat is juist, maar niemand ziet het: de
// kalender blijft gewoon leeg. Daarom elke maandag een bericht tot het gebeurd is.

import { verwittig } from './verwittigen.js';
import { isVoorbij, volgendSeizoen } from './seizoensgrens.js';
import { brusselDatum } from './klok.js';

export async function herinnerAanSeizoen(ctx, vandaag = brusselDatum()) {
  const { db, seizoen } = ctx;
  const volgend = volgendSeizoen(seizoen.code);
  if (!volgend || !isVoorbij(seizoen.code, vandaag)) return { nodig: false, verwittigd: 0 };
  const beheerders = await db
    .prepare(
      `SELECT DISTINCT p.id FROM rollen r JOIN personen p ON p.id = r.persoon_id
        WHERE r.rol = 'ADMIN' AND p.actief = 1 AND p.is_testpersoon = 0`
    )
    .all();
  let verwittigd = 0;
  for (const { id } of beheerders.results ?? []) {
    const uit = await verwittig(ctx, {
      persoon_id: id, soort: 'systeem',
      onderwerp: `Seizoen ${seizoen.naam} is voorbij`,
      kort: `Start ${volgend.naam} bij Configuratie, Nieuw seizoen`,
      inhoud:
        `Het seizoen ${seizoen.naam} is voorbij, maar staat nog altijd aan. Tot je ${volgend.naam} start, komen er ` +
        `geen nieuwe wedstrijden binnen.\n\nStarten doe je bij Beheer, Configuratie, Nieuw seizoen. Je ziet eerst ` +
        `wat er meekomt, en je kan nog terug tot de eerste leden antwoorden.\n\nZolang het niet gebeurd is, krijg je dit bericht elke maandag.`,
    });
    if (uit.verstuurd) verwittigd += 1;
  }
  return { nodig: true, verwittigd };
}
