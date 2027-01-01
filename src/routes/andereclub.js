// Lid bij een andere club, zelf ingevuld (S117, 0.105.0). Gevraagd door Jurgen, 1 januari 2027.
//
// Een coach of ouder die elders aangesloten is, kent zijn club en zijn nummer zelf het best. De
// ledenlijst van die club halen we niet op: daar staan honderden mensen in die niets met deze club
// te maken hebben. We stellen dus enkel namen van clubs voor, uit de wedstrijden die de app al heeft.
//
// Het nummer van de eigen club blijft van de bond, en een bevestigd nummer (S23) wijzigt niemand zelf.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { schoon, zelfInTeVullen } from '../lib/persoonwijzigen.js';
import { doelwit } from './mijngegevens.js';

/** De bond schrijft een ploeg als 'BBC Voorbeeld G14 A'. Zonder die staart blijft de club over. */
export const clubUitPloeg = (naam) => /^(.+?)\s+(?:[A-Z]\d{2}|[A-Z]SE)\s+[A-Z]$/.exec(String(naam ?? '').trim())?.[1] ?? null;

/** GET /api/mij/clubs — namen van clubs waartegen gespeeld is, om uit te kiezen. Een andere naam intikken kan ook. */
export async function clubsTonen({ db }) {
  // Een wedstrijd tussen twee eigen ploegen staat er twee keer: dat is de eigen club.
  const r = await db
    .prepare(
      `SELECT DISTINCT tegenstander AS naam FROM wedstrijden w WHERE bron = 'vbl' AND tegenstander IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM wedstrijden x WHERE x.wedstrijd_guid = w.wedstrijd_guid AND x.team_guid <> w.team_guid)`
    )
    .all();
  const clubs = [...new Set((r.results ?? []).map((x) => clubUitPloeg(x.naam)).filter(Boolean))];
  return json({ clubs: clubs.sort((a, b) => a.localeCompare(b, 'nl', { sensitivity: 'base' })) });
}

/** POST /api/mij/andere-club { voor?, lid_club, lid_nr } — een lege club haalt weg wat iemand zelf invulde. */
export async function andereClubZelf({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const wie = await doelwit(db, persoon, body.voor);
  if (!wie) return fout(403, 'dat mag enkel voor jezelf of je minderjarig kind');
  const { doel } = wie;
  const mag = zelfInTeVullen(doel);
  if (!mag.club) return fout(409, 'je lidnummer komt van de bond. Klopt het niet, vraag het dan aan de club');
  const club = schoon(body.lid_club);
  const nummer = mag.nummer ? schoon(body.lid_nr) : doel.lid_nr;
  if ((club?.length ?? 0) > 100 || (nummer?.length ?? 0) > 30) return fout(400, 'dat is te lang');
  if (!club && !doel.lid_club_zelf_op) return fout(409, 'dat heeft de club ingevuld. Klopt het niet, vraag het dan aan de club');
  if (club && !/^[\dA-Za-z./ -]+$/.test(nummer ?? '')) return fout(400, 'vul ook je lidnummer in');
  // Een nummer hoort bij één persoon, en het ledenbestand zoekt erop. Van wie het is, zeggen we niet.
  if (club && mag.nummer && (await db.prepare(`SELECT 1 AS ja FROM personen WHERE ltrim(lid_nr, '0') = ltrim(?, '0') AND id <> ?`).bind(nummer, doel.id).first())) {
    return fout(409, 'dat lidnummer kan niet. Kijk het na, of vraag het aan de club');
  }
  await db
    .prepare(`UPDATE personen SET lid_club = ?1, lid_nr = ?2, lid_club_zelf_op = CASE WHEN ?1 IS NULL THEN NULL ELSE datetime('now') END, gewijzigd = datetime('now') WHERE id = ?3`)
    .bind(club, club || !mag.nummer ? nummer : null, doel.id)
    .run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: club ? 'zelf ingevuld: lid bij een andere club' : 'zelf gewist: lid bij een andere club', details: `${doel.voornaam} ${doel.achternaam}${club ? `: ${club}` : ''}` });
  return json({ ok: true });
}
