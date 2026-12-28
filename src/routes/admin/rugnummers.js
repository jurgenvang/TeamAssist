// Rugnummers (C25, 0.88.0): per speler en per ploeg, want wie in twee ploegen speelt,
// heeft er vaak twee. Wie de ploeg instelt (team.configureren), geeft ze.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';

/** 0, 00 en 1 tot 99: meer kent het basketbal niet. 00 is een ander nummer dan 0, dus tekst. */
export const isRugnummer = (t) => /^(00|0|[1-9]\d?)$/.test(t);

/** POST /api/admin/ploeg/rugnummers  { team, nummers: { persoon_id: '7' of '' } } */
export async function rugnummersZetten({ db, persoon, rechten, request, seizoen }) {
  const { team, nummers } = (await leesJson(request)) ?? {};
  if (!team || !nummers || typeof nummers !== 'object') return fout(400, 'team en nummers zijn nodig');
  if (!rechten.mag('team.configureren', team)) return fout(403, 'geen recht op deze ploeg');
  const { results = [] } = await db
    .prepare(
      `SELECT ts.persoon_id, ts.rugnummer, p.voornaam FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND p.actief = 1 AND p.is_testpersoon = 0 ORDER BY lower(p.voornaam), p.id`
    )
    .bind(team, seizoen.code)
    .all();
  const nieuw = [];
  const bezet = new Map();
  for (const s of results) {
    const waarde = Object.hasOwn(nummers, s.persoon_id) ? String(nummers[s.persoon_id] ?? '').trim() || null : s.rugnummer;
    if (waarde !== null && !isRugnummer(waarde)) return fout(400, `${s.voornaam}: een rugnummer is 0, 00 of 1 tot 99`);
    if (waarde !== null && bezet.has(waarde)) return fout(409, `nummer ${waarde} staat bij ${bezet.get(waarde)} en bij ${s.voornaam}`);
    if (waarde !== null) bezet.set(waarde, s.voornaam);
    if (waarde !== s.rugnummer) nieuw.push({ id: s.persoon_id, nr: waarde });
  }
  if (nieuw.length) {
    await db
      .prepare(
        `UPDATE team_spelers SET rugnummer = j.value ->> '$.nr' FROM json_each(?1) AS j
          WHERE team_spelers.persoon_id = j.value ->> '$.id' AND team_spelers.team_guid = ?2 AND team_spelers.seizoen = ?3`
      )
      .bind(JSON.stringify(nieuw), team, seizoen.code)
      .run();
    await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'rugnummers aangepast', details: `${team}: ${nieuw.length}` });
  }
  return json({ gewijzigd: nieuw.length });
}
