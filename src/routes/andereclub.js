// Lid bij een andere club, zelf ingevuld (S117, 0.105.0). Gevraagd door Jurgen, 1 januari 2027.
//
// Een coach of ouder die elders aangesloten is, kiest zijn club uit alle clubs van de bond, en de app
// zoekt zijn lidnummer erbij op naam en geboortedatum (S129, 0.112.0; lib/bondclubs.js zegt wat er met
// de ledenlijst van die club gebeurt). Lukt dat niet, dan vult hij zijn nummer zelf in.
//
// Het nummer van de eigen club blijft van de bond, en een bevestigd nummer (S23) wijzigt niemand zelf.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf, vandaagAl } from '../lib/logboek.js';
import { clubsVanDeBond, zoekLidnummer } from '../lib/bondclubs.js';
import { clubGuid } from '../lib/club.js';
import { schoon, zelfInTeVullen } from '../lib/persoonwijzigen.js';
import { doelwit } from './mijngegevens.js';

/** De bond schrijft een ploeg als 'BBC Voorbeeld G14 A'. Zonder die staart blijft de club over. */
export const clubUitPloeg = (naam) => /^(.+?)\s+(?:[A-Z]\d{2}|[A-Z]SE)\s+[A-Z]$/.exec(String(naam ?? '').trim())?.[1] ?? null;

const opNaam = (a, b) => a.naam.localeCompare(b.naam, 'nl', { sensitivity: 'base' });
export const ZOEKEN_PER_DAG = 10;
const ZOEK_LOGREGEL = 'lidnummer bij een andere club gezocht';

/** GET /api/mij/clubs — alle clubs van de bond behalve de eigen, om uit te kiezen. Een andere naam intikken kan ook. */
export async function clubsTonen({ db }) {
  try {
    const [clubs, eigen] = await Promise.all([clubsVanDeBond(), clubGuid(db).catch(() => null)]);
    return json({ lijst: clubs.filter((c) => c.guid !== eigen).map(({ naam, plaats }) => ({ naam, plaats })).sort(opNaam) });
  } catch { /* De bond antwoordt niet: dan de clubs waartegen we spelen. */ }
  // Een wedstrijd tussen twee eigen ploegen staat er twee keer: dat is de eigen club.
  const r = await db
    .prepare(
      `SELECT DISTINCT tegenstander AS naam FROM wedstrijden w WHERE bron = 'vbl' AND tegenstander IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM wedstrijden x WHERE x.wedstrijd_guid = w.wedstrijd_guid AND x.team_guid <> w.team_guid)`
    )
    .all();
  const clubs = [...new Set((r.results ?? []).map((x) => clubUitPloeg(x.naam)).filter(Boolean))];
  return json({ lijst: clubs.map((naam) => ({ naam, plaats: null })).sort(opNaam) });
}

/** Wat iemand leest als zoeken niets oplevert. Wie voor zichzelf zoekt, krijgt nooit te horen dat er een naamgenoot is. */
export const NIET_GEVONDEN = {
  club: 'die club staat niet bij de bond. Kies ze uit de lijst, of vul het lidnummer zelf in',
  niemand: 'niet gevonden bij die club. Kijk de naam en de geboortedatum na, of vul het lidnummer zelf in',
  meer: 'er zijn er meer met die naam en geboortedatum. Vul het lidnummer zelf in',
  bond: 'de bond antwoordt nu niet. Probeer het later opnieuw, of vul het lidnummer zelf in',
};
export const ZONDER_DATUM = 'vul eerst de geboortedatum in: zonder kunnen we niet zeker zijn';

/** POST /api/mij/andere-club/zoeken { voor?, lid_club } — het lidnummer opzoeken bij de gekozen club, en meteen bewaren. */
export async function andereClubZoeken({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const wie = await doelwit(db, persoon, body.voor);
  if (!wie) return fout(403, 'dat mag enkel voor jezelf of je minderjarig kind');
  const { doel } = wie;
  const mag = zelfInTeVullen(doel);
  if (!mag.club || !mag.nummer) return fout(409, 'je lidnummer komt van de bond. Klopt het niet, vraag het dan aan de club');
  const club = schoon(body.lid_club);
  if (!club || club.length > 100) return fout(400, 'kies eerst een club');
  if (!doel.geboortedatum) return fout(409, ZONDER_DATUM);
  if ((await vandaagAl(db, persoon.id, ZOEK_LOGREGEL)) >= ZOEKEN_PER_DAG) return fout(429, 'dat was de laatste poging voor vandaag. Vul het lidnummer zelf in');
  if (!(await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: ZOEK_LOGREGEL, details: `${doel.voornaam} ${doel.achternaam}: ${club}` }))) return fout(503, 'dat lukt nu even niet');
  const uit = await zoekLidnummer(doel, club);
  if (!uit.lid_nr) return fout(404, NIET_GEVONDEN[uit.reden] ?? NIET_GEVONDEN.niemand);
  if (await vanEenAnder(db, uit.lid_nr, doel.id)) return fout(409, 'dat lidnummer kan niet. Kijk het na, of vraag het aan de club');
  await bewaarGevonden(db, doel.id, uit);
  return json({ ok: true, lid_club: uit.club, lid_nr: uit.lid_nr });
}

/** Bij wie anders dit nummer al staat, of null. Een nummer hoort bij één persoon, en het ledenbestand zoekt erop. */
export const vanEenAnder = (db, nummer, id) =>
  db.prepare(`SELECT id, voornaam, achternaam FROM personen WHERE ltrim(lid_nr, '0') = ltrim(?, '0') AND id <> ?`).bind(nummer, id).first();

/** De bond kent het nummer bij deze naam en geboortedatum: dat hoeft niemand meer na te kijken. */
export const bewaarGevonden = (db, id, { club, lid_nr }) =>
  db.prepare(`UPDATE personen SET lid_club = ?1, lid_club_bewezen_op = CASE WHEN lid_nr IS ?2 THEN lid_club_bewezen_op END, lid_nr = ?2, lid_club_zelf_op = NULL, gewijzigd = datetime('now') WHERE id = ?3`)
    .bind(club, lid_nr, id).run();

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
  // Van wie het is, zeggen we niet.
  if (club && mag.nummer && (await vanEenAnder(db, nummer, doel.id))) {
    return fout(409, 'dat lidnummer kan niet. Kijk het na, of vraag het aan de club');
  }
  await db
    .prepare(`UPDATE personen SET lid_club = ?1, lid_nr = ?2, lid_club_zelf_op = CASE WHEN ?1 IS NULL THEN NULL ELSE datetime('now') END, gewijzigd = datetime('now') WHERE id = ?3`)
    .bind(club, club || !mag.nummer ? nummer : null, doel.id)
    .run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: club ? 'zelf ingevuld: lid bij een andere club' : 'zelf gewist: lid bij een andere club', details: `${doel.voornaam} ${doel.achternaam}${club ? `: ${club}` : ''}` });
  return json({ ok: true });
}
