// De ploeggenoten (T23): wie zit er in de ploeg, en wie begeleidt ze?
//
// Voor spelers en ouders, op het Overzicht. Enkel namen (punt F in de
// backlog): geen geboortedatum, geen contactgegevens, geen aanwezigheden — en
// ook geen id's, want met een naam alleen valt er elders niets op te vragen.
// Het verschil met /api/admin/team-leden is dus bewust: die is er voor de
// begeleiding. Eén query die meer ophaalt en daarna weglaat, zou bij de
// eerste vergetelheid gegevens van minderjarigen tonen.
//
// Het recht (team.spelers.namen, voor deze ploeg) staat in de routetabel.

import { json, fout } from '../lib/http.js';

const naam = (r) => `${r.voornaam ?? ''} ${r.achternaam ?? ''}`.trim();

/** GET /api/ploeg/namen?team=… */
export async function ploeggenoten(ctx) {
  const { db, request, seizoen } = ctx;
  const guid = new URL(request.url).searchParams.get('team');
  if (!guid) return fout(400, 'team ontbreekt');

  const ploeg = await db
    .prepare(`SELECT naam FROM teams WHERE guid = ? AND seizoen = ?`)
    .bind(guid, seizoen.code)
    .first();
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');

  // Wie de bond niet meer in de ploeg heeft, is geen ploeggenoot meer. De
  // begeleiding ziet hem nog wel, met die melding erbij (bekijken.js). Wie de club zelf
  // toevoegde, hoort er wel bij (0.77.1).
  const spelers = await db
    .prepare(
      `SELECT p.voornaam, p.achternaam
         FROM team_spelers ts
         JOIN personen p ON p.id = ts.persoon_id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND (ts.bij_bond = 1 OR ts.bron = 'club') AND p.actief = 1 AND p.is_testpersoon = 0
        ORDER BY lower(p.voornaam), lower(p.achternaam)`
    )
    .bind(guid, seizoen.code)
    .all();

  const staf = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam, r.rol
         FROM rollen r
         JOIN personen p ON p.id = r.persoon_id
        WHERE r.team_guid = ? AND r.seizoen = ? AND p.actief = 1 AND p.is_testpersoon = 0
        ORDER BY CASE r.rol WHEN 'COACH' THEN 1 WHEN 'COORD' THEN 2 ELSE 3 END, lower(p.voornaam), lower(p.achternaam)`
    )
    .bind(guid, seizoen.code)
    .all();

  // Eén regel per persoon, met al zijn functies.
  const begeleiding = new Map();
  for (const r of staf.results ?? []) {
    if (!begeleiding.has(r.id)) begeleiding.set(r.id, { naam: naam(r), functies: [] });
    begeleiding.get(r.id).functies.push(r.rol);
  }

  return json({
    ploeg: ploeg.naam,
    spelers: (spelers.results ?? []).map(naam),
    begeleiding: [...begeleiding.values()],
  });
}
