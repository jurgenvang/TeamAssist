// Mijn voorkeuren: dark mode, het communicatiekanaal en de tabbladen.
//
// Een voorkeur van de persoon zelf, geen beheerdersactie — elke aangemelde
// persoon mag zijn eigen rij aanpassen, zonder enig bijzonder recht. Dat is
// bewust anders dan persoon.js, waar enkel personen.beheren iemands gegevens
// mag wijzigen: hier wijzigt iemand nooit iemand anders dan zichzelf, de
// persoon komt uit ctx.persoon (het geverifieerde token), nooit uit de
// request body.

import { json, fout } from '../lib/http.js';
import { TALEN, geldigeTaal } from '../../public/js/vertaal.js';
import { keurVerborgenGoed, leesVerborgen } from '../lib/tabbladen.js';

const GELDIGE_MODUS = ['systeem', 'licht', 'donker'];
const GELDIGE_WEERGAVE = ['lijst', 'week', 'maand']; // Mijn agenda (S21, 0.88.0)
const GELDIG_KANAAL = ['mail', 'push', 'beide'];

export async function voorkeurenBewaren(ctx) {
  const { db, persoon, request } = ctx;
  const body = await request.json().catch(() => null);
  const { donkere_modus, kanaal_voorkeur, verborgen_tabs, agenda_weergave, rondleiding, taal, vervoer_training } = body ?? {};

  if (donkere_modus !== undefined && !GELDIGE_MODUS.includes(donkere_modus)) {
    return fout(400, `donkere_modus moet een van ${GELDIGE_MODUS.join(', ')} zijn`);
  }
  if (kanaal_voorkeur !== undefined && !GELDIG_KANAAL.includes(kanaal_voorkeur)) {
    return fout(400, `kanaal_voorkeur moet een van ${GELDIG_KANAAL.join(', ')} zijn`);
  }
  const verborgen = verborgen_tabs === undefined ? undefined : keurVerborgenGoed(verborgen_tabs);
  if (verborgen === null) return fout(400, 'verborgen_tabs moet een lijst van tabbladen zijn');
  if (agenda_weergave !== undefined && !GELDIGE_WEERGAVE.includes(agenda_weergave)) {
    return fout(400, `agenda_weergave moet een van ${GELDIGE_WEERGAVE.join(', ')} zijn`);
  }
  if (taal !== undefined && !geldigeTaal(taal)) return fout(400, `taal moet een van ${Object.keys(TALEN).join(', ')} zijn`);
  // Hoe iemand naar de training gaat (S122, 0.107.0): ieder zet het voor zichzelf aan.
  if (vervoer_training !== undefined && typeof vervoer_training !== 'boolean') return fout(400, 'zeg of het aan of uit moet');
  if (vervoer_training === undefined && taal === undefined && donkere_modus === undefined && kanaal_voorkeur === undefined && verborgen === undefined && agenda_weergave === undefined && rondleiding !== true) {
    return fout(400, 'niets om te bewaren');
  }

  const nieuweModus = donkere_modus ?? persoon.donkere_modus;
  const nieuwKanaal = kanaal_voorkeur ?? persoon.kanaal_voorkeur;

  // Niet meegegeven: de tabbladen blijven zoals ze waren (ook NULL, de standaard).
  const nieuwVerborgen = verborgen === undefined ? persoon.verborgen_tabs ?? null : JSON.stringify(verborgen);

  await db
    .prepare(`UPDATE personen SET donkere_modus = ?, kanaal_voorkeur = ?, verborgen_tabs = ?, agenda_weergave = coalesce(?, agenda_weergave), taal = coalesce(?, taal), taal_gekozen = CASE WHEN ? THEN 1 ELSE taal_gekozen END, vervoer_training = coalesce(?, vervoer_training),
              rondleiding_op = CASE WHEN ? THEN coalesce(rondleiding_op, datetime('now')) ELSE rondleiding_op END, gewijzigd = datetime('now') WHERE id = ?`)
    .bind(nieuweModus, nieuwKanaal, nieuwVerborgen, agenda_weergave ?? null, taal ?? null, taal === undefined ? 0 : 1, vervoer_training === undefined ? null : Number(vervoer_training), rondleiding === true ? 1 : 0, persoon.id)
    .run();

  return json({ donkere_modus: nieuweModus, kanaal_voorkeur: nieuwKanaal, verborgen_tabs: leesVerborgen(nieuwVerborgen) });
}
