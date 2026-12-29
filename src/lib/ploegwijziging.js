// De coach hoort het als er een speler bijkomt of wegvalt (S78, 0.97.0).
//
// Tot dan haalde de app 's nachts de ledenlijst van de bond op en veranderde de ploeg
// zonder dat iemand het zei: de coach merkte het aan de zaal.
//
// Eén bericht per persoon, ook als er in meer dan één ploeg iets verandert. Een ploeg die
// voor het eerst gevuld wordt, geeft geen bericht: dan is iedereen nieuw, en dat weet de coach.

import { verwittigBundel } from './verwittigen.js';
import { isHuidigSeizoen } from './seizoen.js';

const HOOGSTENS = 15;
const namen = (lijst) => `${lijst.slice(0, HOOGSTENS).join(', ')}${lijst.length > HOOGSTENS ? ` (en nog ${lijst.length - HOOGSTENS})` : ''}`;

/**
 * @param {Array<{guid, naam, bij: string[], weg: string[]}>} ploegen  met namen, geen id's
 * @param {boolean} vanBond  uit de ledenlijst van de bond: wie wegvalt, blijft dan in de app staan
 */
export async function meldPloegwijziging(ctx, ploegen, { vanBond = false } = {}) {
  const { db, persoon, seizoen } = ctx;
  const anders = ploegen.filter((p) => p.bij.length || p.weg.length);
  if (!anders.length || !(await isHuidigSeizoen(db, seizoen))) return 0;
  const { results = [] } = await db
    .prepare(
      `SELECT DISTINCT r.persoon_id, r.team_guid FROM rollen r JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
        WHERE r.rol IN ('COACH', 'PLOEGV') AND r.seizoen = ? AND r.team_guid IN (SELECT value FROM json_each(?))`
    )
    .bind(seizoen.code, JSON.stringify(anders.map((p) => p.guid)))
    .all();
  const per = new Map();
  for (const r of results) {
    // Wie het zelf deed, hoeft het niet te lezen.
    if (r.persoon_id !== persoon?.id) per.set(r.persoon_id, [...(per.get(r.persoon_id) ?? []), r.team_guid]);
  }
  const berichten = [...per].map(([persoon_id, guids]) => {
    const mijn = anders.filter((p) => guids.includes(p.guid));
    const regels = mijn.flatMap((p) => [
      p.bij.length && `Nieuw bij ${p.naam}: ${namen(p.bij)}.`,
      p.weg.length && (vanBond ? `Niet meer bij ${p.naam} volgens Basketbal Vlaanderen: ${namen(p.weg)}. In de app blijft die naam staan.` : `Niet meer bij ${p.naam}: ${namen(p.weg)}.`),
    ].filter(Boolean));
    return {
      persoon_id,
      onderwerp: `Je ploeg is gewijzigd: ${mijn.map((p) => p.naam).join(', ')}`,
      inhoud: `${regels.join('\n')}\n\nKlopt dat niet? Laat het weten aan een beheerder van de club.`,
      kort: regels.join(' ').slice(0, 180),
    };
  });
  // Een bericht dat niet vertrekt, mag het ophalen van de leden niet laten mislukken.
  if (berichten.length) await verwittigBundel(ctx, berichten, { soort: 'ploeg' }).catch(() => null);
  return berichten.length;
}
