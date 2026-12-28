// Alle telefoonnummers en adressen in de vaste vorm zetten (0.76.0).
//
// Nieuwe invoer gaat vanzelf goed (persoonwijzigen.js); dit is voor wat er al
// stond. Eerst een droogloop. Wat de app niet begrijpt, blijft staan en komt in
// de lijst: raden zou een nummer van iemand anders kunnen geven.

import { json } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { CONTACTVELDEN, maakGelijk } from '../../../public/js/contact.js';

/** POST /api/admin/personen/gelijkzetten?uitvoeren=1 */
export async function contactGelijkzetten({ db, persoon, request }) {
  const uitvoeren = new URL(request.url).searchParams.get('uitvoeren') === '1';
  const r = await db
    .prepare(`SELECT id, voornaam, achternaam, ${CONTACTVELDEN.join(', ')} FROM personen WHERE is_testpersoon = 0 ORDER BY achternaam, voornaam, id`)
    .all();
  const wijzigen = [];
  const nakijken = [];
  for (const p of r.results ?? []) {
    const nu = Object.fromEntries(CONTACTVELDEN.map((v) => [v, p[v]]));
    const { velden, fouten } = maakGelijk(nu);
    const naam = `${p.voornaam} ${p.achternaam}`.trim();
    const anders = CONTACTVELDEN.filter((v) => velden[v] !== nu[v]);
    if (anders.length) wijzigen.push({ id: p.id, naam, velden, was: anders.map((v) => nu[v]).filter(Boolean).join(' · '), wordt: anders.map((v) => velden[v]).filter(Boolean).join(' · ') });
    if (fouten.length) nakijken.push({ id: p.id, naam, fouten: fouten.map((f) => f.tekst) });
  }
  if (uitvoeren && wijzigen.length) {
    // Als JSON in één opdracht, hoeveel personen het er ook zijn.
    await db
      .prepare(
        `UPDATE personen SET ${CONTACTVELDEN.map((v) => `${v} = j.value ->> '$.velden.${v}'`).join(', ')}, gewijzigd = datetime('now')
           FROM json_each(?) AS j WHERE personen.id = j.value ->> '$.id' AND personen.is_testpersoon = 0`
      )
      .bind(JSON.stringify(wijzigen.map(({ id, velden }) => ({ id, velden }))))
      .run();
    await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'telefoons en adressen gelijkgezet', details: `${wijzigen.length} personen` });
  }
  return json({ droogloop: !uitvoeren, wijzigen: wijzigen.map(({ velden, ...rest }) => rest), nakijken });
}
