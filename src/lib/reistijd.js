// De rijtijd naar een uitwedstrijd (S18, 0.82.0).
//
// Drie stappen, elk maar één keer per zaal:
//  1. de ophaling van de wedstrijden onthoudt in welke zalen er op verplaatsing
//     gespeeld wordt, en bij welke club;
//  2. het adres van die zaal komt van de bond (OrgDetailByGuid van de thuisclub);
//  3. openrouteservice (HeiGIT) zegt waar dat adres ligt en hoelang het rijden is.
//
// Naar die dienst gaan enkel adressen van sporthallen en het vertrekadres van de
// club, nooit iets over een persoon. De sleutel (REISTIJD_SLEUTEL) staat als Secret
// bij de Worker. Zonder sleutel werkt al de rest: dan vult de club de minuten zelf
// in, of toont de app enkel hoe laat de ploeg ter plaatse is.

import { afspraakVan } from '../../public/js/afspraak.js';
import { haalVbl, orgDetailUrl } from './vbl.js';
import { instellingLezen } from '../routes/admin/instellingen.js';

// Sinds november 2026 is api.openrouteservice.org dicht; zelfde diensten, zelfde sleutel.
const DIENST = 'https://api.heigit.org';
// Samen hoogstens twintig oproepen per keer: een Worker mag er vijftig doen, en
// andere taken van hetzelfde uur versturen soms nog mails.
const CLUBS_PER_KEER = 8;
const ZALEN_PER_KEER = 10;
// Een adres dat niemand kent, wordt niet elke dag opnieuw gevraagd.
const OPNIEUW = `(gezocht IS NULL OR gezocht < datetime('now', '-30 days'))`;

const schoon = (x) => String(x ?? '').trim();

/** De zalen van een club, met een adres dat de reisdienst kan lezen. */
export function leesAccommodaties(data) {
  const club = Array.isArray(data) ? data[0] : data;
  return (club?.accomms ?? []).filter((z) => schoon(z?.guid)).map((z) => {
    const a = z.adres ?? {};
    const straat = [schoon(a.straat), schoon(a.huisNr)].filter(Boolean).join(' ');
    const plaats = [schoon(a.postcode), schoon(a.plaats)].filter(Boolean).join(' ');
    // Enkel een gemeente is te vaag: dan rekent de dienst naar het midden ervan.
    return { acc_guid: schoon(z.guid), adres: straat && plaats ? `${straat}, ${plaats}` : null };
  });
}

/** De opdracht die nieuwe zalen bewaart. Wat er al staat, blijft zoals het is. */
export async function onthoudZalen(db, wedstrijden) {
  const per = new Map(wedstrijden.filter((w) => !w.thuis && schoon(w.vbl_acc_guid)).map((w) => [schoon(w.vbl_acc_guid), w]));
  if (!per.size) return;
  await db
    .prepare(
      `INSERT INTO reistijden (acc_guid, naam, club_guid)
       SELECT json_extract(value, '$.acc'), json_extract(value, '$.naam'), json_extract(value, '$.club') FROM json_each(?) WHERE true
       ON CONFLICT (acc_guid) DO NOTHING`
    )
    .bind(JSON.stringify([...per].map(([acc, w]) => ({ acc, naam: w.locatie_tekst ?? null, club: w.thuisclub ?? null }))))
    .run();
}

/** Het uur van afspraak bij deze wedstrijden: Map van id naar wat afspraakVan() geeft. */
export async function afspraken(db, ids) {
  const rijen = (
    await db
      .prepare(
        `SELECT w.id, w.begin, w.thuis, t.afspraak_minuten, rt.minuten AS reistijd
           FROM wedstrijden w
           JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
           LEFT JOIN reistijden rt ON rt.acc_guid = w.vbl_acc_guid
          WHERE w.id IN (SELECT value FROM json_each(?))`
      )
      .bind(JSON.stringify(ids))
      .all()
  ).results ?? [];
  return new Map(rijen.map((r) => [r.id, afspraakVan(r)]));
}

async function vraag(sleutel, pad, opties = {}) {
  const antwoord = await fetch(`${DIENST}${pad}`, {
    ...opties,
    headers: { accept: 'application/json', 'content-type': 'application/json', authorization: sleutel },
    signal: AbortSignal.timeout(15000),
  });
  if ([401, 403].includes(antwoord.status)) throw new Error(`de reisdienst weigert de sleutel, of ze is op voor vandaag (status ${antwoord.status})`);
  if (!antwoord.ok) throw new Error(`de reisdienst gaf status ${antwoord.status}`);
  return antwoord.json();
}

/** [lengte, breedte] van een adres, of null. */
export async function zoekPlek(sleutel, adres) {
  // De sleutel gaat enkel mee in de kop, zoals in hun eigen bibliotheek: in een
  // adres zou ze in logboeken onderweg kunnen belanden.
  const uit = await vraag(sleutel, `/pelias/v1/search?${new URLSearchParams({ text: adres, 'boundary.country': 'BE', size: '1' })}`);
  const punt = uit?.features?.[0]?.geometry?.coordinates;
  return Array.isArray(punt) && punt.length >= 2 && punt.every(Number.isFinite) ? punt.slice(0, 2) : null;
}

const alle = async (db, sql, ...waarden) => ((await db.prepare(sql).bind(...waarden).all()).results ?? []);

async function zoekAdressen(db) {
  const clubs = await alle(db, `SELECT DISTINCT club_guid FROM reistijden WHERE adres IS NULL AND bron = 'dienst' AND club_guid IS NOT NULL AND ${OPNIEUW} ORDER BY club_guid LIMIT ?`, CLUBS_PER_KEER);
  let mislukt = 0;
  const gevonden = (
    await Promise.all(clubs.map(async ({ club_guid: club }) => {
      try {
        return { club, zalen: leesAccommodaties(await haalVbl(orgDetailUrl(club), (u, o) => fetch(u, { ...o, signal: AbortSignal.timeout(15000) }))) };
      } catch {
        // Morgen opnieuw: `gezocht` blijft leeg.
        mislukt += 1;
        return null;
      }
    }))
  ).filter(Boolean);
  if (gevonden.length) {
    await db.batch([
      // Een zaal kan ook van een andere club zijn: elk adres dat voorbijkomt, telt.
      db.prepare(
        `UPDATE reistijden SET adres = (SELECT json_extract(value, '$.adres') FROM json_each(?1) WHERE json_extract(value, '$.acc_guid') = acc_guid), gezocht = NULL, melding = NULL
          WHERE adres IS NULL AND acc_guid IN (SELECT json_extract(value, '$.acc_guid') FROM json_each(?1) WHERE json_extract(value, '$.adres') IS NOT NULL)`
      ).bind(JSON.stringify(gevonden.flatMap((g) => g.zalen))),
      db.prepare(
        `UPDATE reistijden SET gezocht = datetime('now'), melding = 'de bond geeft geen volledig adres'
          WHERE adres IS NULL AND club_guid IN (SELECT value FROM json_each(?))`
      ).bind(JSON.stringify(gevonden.map((g) => g.club))),
    ]);
  }
  return { clubs: clubs.length, mislukt };
}

/** De geplande taak, en de knop bij Zalen. Geeft `wacht`: één zin voor het logboek. */
export async function zoekReistijden({ db, env }) {
  const { clubs, mislukt } = await zoekAdressen(db);
  if (clubs && clubs === mislukt) throw new Error('de bond gaf van geen enkele club de adressen');
  const zin = (tekst) => ({ wacht: `${clubs ? `adressen gevraagd bij ${clubs} ${clubs === 1 ? 'club' : 'clubs'}; ` : ''}${tekst}` });

  const sleutel = schoon(env?.REISTIJD_SLEUTEL);
  const vanaf = schoon(await instellingLezen(db, 'vertrekplaats', ''));
  if (!sleutel) return zin('geen rijtijden opgezocht: REISTIJD_SLEUTEL is niet ingesteld');
  if (!vanaf) return zin('geen rijtijden opgezocht: er is geen vertrekplaats ingevuld');

  const zalen = await alle(
    db,
    `SELECT acc_guid, adres, lon, lat FROM reistijden
      WHERE bron = 'dienst' AND adres IS NOT NULL AND ((minuten IS NULL AND ${OPNIEUW}) OR vanaf IS NOT ?1)
      ORDER BY acc_guid LIMIT ?2`,
    vanaf, ZALEN_PER_KEER
  );
  if (!zalen.length) return zin('alles is gekend');

  const vertrek = await zoekPlek(sleutel, vanaf);
  if (!vertrek) throw new Error('de reisdienst kent het adres van de vertrekplaats niet');
  for (const z of zalen) {
    // Eén voor één: de dienst laat er maar een beperkt aantal per minuut toe.
    z.plek = z.lon === null ? await zoekPlek(sleutel, z.adres) : [z.lon, z.lat];
  }
  const metPlek = zalen.filter((z) => z.plek);
  if (metPlek.length) {
    const uit = await vraag(sleutel, '/openrouteservice/v2/matrix/driving-car', {
      method: 'POST',
      body: JSON.stringify({ locations: [vertrek, ...metPlek.map((z) => z.plek)], sources: ['0'], destinations: metPlek.map((_, i) => String(i + 1)), metrics: ['duration'] }),
    });
    const duur = uit?.durations?.[0];
    if (!Array.isArray(duur) || duur.length !== metPlek.length) throw new Error('de reisdienst gaf geen rijtijden terug');
    metPlek.forEach((z, i) => { z.minuten = Number.isFinite(duur[i]) ? Math.ceil(duur[i] / 60) : null; });
  }
  await db.batch(zalen.map((z) =>
    db
      // `bron` nog eens: iemand kan ze intussen zelf ingevuld hebben.
      .prepare(`UPDATE reistijden SET lon = ?, lat = ?, minuten = ?, vanaf = ?, gezocht = datetime('now'), melding = ? WHERE acc_guid = ? AND bron = 'dienst'`)
      .bind(z.plek?.[0] ?? null, z.plek?.[1] ?? null, z.minuten ?? null, vanaf, z.plek ? (z.minuten == null ? 'er is geen route gevonden' : null) : 'de reisdienst kent dit adres niet', z.acc_guid)));
  const gelukt = zalen.filter((z) => z.minuten != null).length;
  return zin(`rijtijd gevonden voor ${gelukt} van ${zalen.length} ${zalen.length === 1 ? 'zaal' : 'zalen'}`);
}
