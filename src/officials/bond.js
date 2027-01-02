// De eigen aanduidingen van de bond (0.50.0, V43).
//
// Officials van de club worden soms ook door Basketbal Vlaanderen aangeduid,
// bij eender welke club. De bond heeft geen oproep 'alle wedstrijden van een
// scheidsrechter': het enige spoor is `wedOff`, een lijst namen bij elke
// wedstrijd, per club op te vragen. Dus komt elke club van Vlaanderen één keer
// per dag aan de beurt, gespreid over de nacht (planner.js): een Worker mag
// vijftig uitgaande oproepen doen per keer, en er zijn ongeveer 250 clubs.
//
// De lijst van alle clubs (`OrgList`) kenden we hier nog niet. Ze groeit vanzelf uit de
// tegenstanders, vertrekkend van de eigen club (nagemeten op 24 december 2026:
// 248 clubs na vijf rondes, en dan niets nieuws meer).
//
// Enkel wat bij een eigen official hoort, wordt bewaard; de andere namen
// worden meteen vergeten. In een eigen tabel en niet bij de wedstrijden van de
// club: ze tellen niet mee voor de vergoeding, de woensdagregel of het
// automatisch aanvullen, enkel als botsing.

import { clubGuid } from '../lib/club.js';
import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { haalVbl } from '../lib/vbl.js';
import { vblDatumNaarIso, vblTijdNaarUur } from '../lib/datum.js';
import { brusselDatum } from '../lib/klok.js';
import { instellingLezen } from '../routes/admin/instellingen.js';
import { orgMatchesUrl } from './sync.js';
import { categorieUitGuid } from './regio.js';
import { normaliseerForfait, scheidsrechters } from './regels.js';

// Vijf onder de grens van vijftig: in hetzelfde uur loopt ook de ping.
export const MAX_CLUBS = 45;
// Meer dan zes verbindingen tegelijk laat een Worker toch wachten.
const TEGELIJK = 6;
// 's Nachts slaat een ronde over wat al aan de beurt was.
const OPNIEUW_NA_UREN = 20;
const MAX_NAAM = 80;

const schoon = (s) => String(s ?? '').trim();

/**
 * Een naam zoals ze vergeleken wordt: hoofdletters, accenten, koppeltekens,
 * spaties en de volgorde van voornaam en naam tellen niet mee. Eén woord is te
 * weinig om iemand aan te herkennen: null.
 */
export function naamSleutel(naam) {
  const woorden = schoon(naam).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return woorden.length < 2 ? null : woorden.sort().join(' ');
}

const clubVan = (teamGuid) => /^BVBL\d{4}/.exec(schoon(teamGuid))?.[0] ?? null;

/**
 * Zuiver: uit de wedstrijden van één club wat bij een eigen official hoort.
 *
 * @param {Map<string, string[]>} opNaam  naamsleutel → persoon-id's
 * @returns {{rijen: Array, gezien: Set<string>, clubs: Set<string>}}
 *   `gezien`: elke wedstrijd in de lijst, ook zonder eigen official;
 *   `clubs`: elke club die erin voorkomt.
 */
export function leesBondAanduidingen(records, opNaam, vandaag) {
  // Samen een kleine vijftigduizend wedstrijden per nacht, en een Worker krijgt
  // weinig rekentijd: eerst de naam, pas bij een treffer de rest.
  const wie = new Map();
  const personen = (naam) => {
    if (!wie.has(naam)) wie.set(naam, opNaam.get(naamSleutel(naam)) ?? []);
    return wie.get(naam);
  };
  const rijen = [];
  const gezien = new Set();
  const clubs = new Set();
  for (const r of records) {
    const thuisGuid = schoon(r?.tTGUID);
    const club = clubVan(thuisGuid);
    for (const c of [club, clubVan(r?.tUGUID)]) if (c) clubs.add(c);
    const guid = schoon(r?.guid);
    if (!guid) continue;
    gezien.add(guid);
    if (!r.wedOff) continue;
    const ids = new Set(scheidsrechters(r.wedOff).flatMap(personen));
    if (!ids.size) continue;
    const datum = vblDatumNaarIso(r.datumString);
    if (!datum || datum < vandaag) continue;
    // Middernacht is bij de bond een uur dat nog niet vastligt.
    const uur = vblTijdNaarUur(r.beginTijd);
    if (!uur || uur === '00:00' || normaliseerForfait(r.uitslag)) continue;
    for (const persoon_id of ids) {
      rijen.push({
        guid, persoon_id, club, datum, uur,
        cat_code: categorieUitGuid(thuisGuid, club),
        thuis_naam: schoon(r.tTNaam) || '?', uit_naam: schoon(r.tUNaam) || '?',
        acc_naam: schoon(r.accNaam) || null, acc_guid: schoon(r.accGUID) || null,
      });
    }
  }
  return { rijen, gezien, clubs };
}

const IS_OFFICIAL = `SELECT ro.persoon_id FROM rollen ro JOIN personen p ON p.id = ro.persoon_id
  WHERE ro.rol IN ('YO', 'YOPLUS') AND p.actief = 1 AND p.is_testpersoon = 0`;

/** Elke official met de naam waarop bij de bond gezocht wordt. */
async function officialsMetNaam(db) {
  const r = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam, p.naam_vbl, v.bond_naam
         FROM personen p LEFT JOIN officials_voorkeuren v ON v.persoon_id = p.id
        WHERE p.id IN (${IS_OFFICIAL})
        ORDER BY p.voornaam, p.achternaam`
    )
    .all();
  return (r.results ?? []).map((p) => {
    const naam = `${p.voornaam} ${p.achternaam}`.trim();
    return { id: p.id, naam, standaard: p.naam_vbl || naam, bond_naam: p.bond_naam ?? null };
  });
}

/**
 * De volgende clubs ophalen, wie het langst wacht eerst.
 *
 * @param {boolean} [o.alles]  ook wie vandaag al aan de beurt was (de knop)
 */
export async function synchroniseerBond(db, { fetcher = fetch, maxClubs = MAX_CLUBS, alles = false, nu = new Date() } = {}) {
  const vandaag = brusselDatum(nu);
  await db.prepare(`DELETE FROM officials_vbl_aanduidingen WHERE datum < ? OR persoon_id NOT IN (${IS_OFFICIAL})`).bind(vandaag).run();

  const uit = { opgehaald: 0, clubs: 0, nieuw: 0, weg: 0, fouten: [] };
  const opNaam = new Map();
  for (const o of await officialsMetNaam(db)) {
    const sleutel = naamSleutel(o.bond_naam || o.standaard);
    if (sleutel) opNaam.set(sleutel, [...(opNaam.get(sleutel) ?? []), o.id]);
  }
  if (!opNaam.size) return uit;

  const eigen = await clubGuid(db);
  await db.prepare(`INSERT OR IGNORE INTO officials_vbl_clubs (guid) VALUES (?)`).bind(eigen).run();
  const clubs = (await db.prepare(`SELECT guid, geprobeerd FROM officials_vbl_clubs ORDER BY coalesce(geprobeerd, ''), guid`).all()).results ?? [];
  const bekend = new Set(clubs.map((c) => c.guid));
  const grens = new Date(nu.getTime() - OPNIEUW_NA_UREN * 3600000).toISOString();
  const rij = clubs.filter((c) => alles || !c.geprobeerd || c.geprobeerd < grens).map((c) => c.guid);

  const bewaard = new Map();
  for (const b of (await db.prepare(`SELECT guid, persoon_id, club FROM officials_vbl_aanduidingen`).all()).results ?? []) {
    bewaard.set(`${b.guid}|${b.persoon_id}`, b);
  }
  const gevonden = new Set();

  let gedaan = 0;
  while (rij.length && gedaan < maxClubs) {
    const beurt = rij.splice(0, Math.min(TEGELIJK, maxClubs - gedaan));
    gedaan += beurt.length;
    const antwoorden = await Promise.all(
      beurt.map(async (guid) => {
        try {
          const data = await haalVbl(orgMatchesUrl(guid), fetcher);
          if (!Array.isArray(data)) throw new Error('onverwachte vorm van OrgMatchesByGuid (geen lijst)');
          return { guid, data };
        } catch (e) {
          return { guid, fout: e.message };
        }
      })
    );
    const mislukt = antwoorden.filter((a) => a.fout);
    uit.fouten.push(...mislukt.map((a) => `${a.guid}: ${a.fout}`));
    // Antwoordt niemand, dan ligt de bond plat. De clubs houden hun beurt.
    if (mislukt.length === beurt.length) break;

    // Per beurt wegschrijven: wordt de Worker afgebroken, dan is wat al
    // opgehaald was niet verloren en gaat het volgende uur verder.
    const opdrachten = [];
    const gezien = new Set();
    const gelukt = new Set();
    const nieuweClubs = new Set();
    for (const a of antwoorden) {
      if (a.fout) continue;
      const gelezen = leesBondAanduidingen(a.data, opNaam, vandaag);
      // Een lege lijst zegt niets: dan verdwijnt er ook niets.
      if (a.data.length) gelukt.add(a.guid);
      for (const g of gelezen.gezien) gezien.add(g);
      for (const c of gelezen.clubs) if (!bekend.has(c)) nieuweClubs.add(c);
      for (const w of gelezen.rijen) {
        const sleutel = `${w.guid}|${w.persoon_id}`;
        if (gevonden.has(sleutel)) continue; // ook bij de tegenstander gelezen
        gevonden.add(sleutel);
        if (!bewaard.has(sleutel)) uit.nieuw += 1;
        opdrachten.push(
          db
            .prepare(
              `INSERT INTO officials_vbl_aanduidingen
                 (guid, persoon_id, club, datum, uur, cat_code, thuis_naam, uit_naam, acc_naam, acc_guid)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT (guid, persoon_id) DO UPDATE SET
                 club = excluded.club, datum = excluded.datum, uur = excluded.uur, cat_code = excluded.cat_code,
                 thuis_naam = excluded.thuis_naam, uit_naam = excluded.uit_naam,
                 acc_naam = excluded.acc_naam, acc_guid = excluded.acc_guid`
            )
            .bind(w.guid, w.persoon_id, w.club, w.datum, w.uur, w.cat_code, w.thuis_naam, w.uit_naam, w.acc_naam, w.acc_guid)
        );
      }
    }
    // Weg is weg: de wedstrijd staat er nog maar zonder die naam, of de
    // thuisclub antwoordde en kent de wedstrijd niet meer.
    for (const [sleutel, b] of bewaard) {
      if (gevonden.has(sleutel) || !(gezien.has(b.guid) || gelukt.has(b.club))) continue;
      bewaard.delete(sleutel);
      uit.weg += 1;
      opdrachten.push(db.prepare(`DELETE FROM officials_vbl_aanduidingen WHERE guid = ? AND persoon_id = ?`).bind(b.guid, b.persoon_id));
    }
    for (const c of nieuweClubs) { bekend.add(c); rij.push(c); }
    uit.opgehaald += beurt.length - mislukt.length;
    // Als één JSON-parameter: D1 staat er honderd toe per opdracht.
    await db.batch([
      ...opdrachten,
      db.prepare(`INSERT OR IGNORE INTO officials_vbl_clubs (guid) SELECT value FROM json_each(?)`).bind(JSON.stringify([...nieuweClubs])),
      db
        .prepare(`UPDATE officials_vbl_clubs SET geprobeerd = ? WHERE guid IN (SELECT value FROM json_each(?))`)
        .bind(nu.toISOString(), JSON.stringify(beurt)),
    ]);
  }
  uit.clubs = bekend.size;
  return uit;
}

/**
 * De aanduidingen van de bond voor deze personen. Staat iemand ook via de club
 * op dezelfde wedstrijd, dan telt die van de club: anders stond ze er dubbel.
 *
 * @param {string}  o.van, o.tot        'jjjj-mm-dd', tot en met
 * @param {boolean} [o.voorAgenda]      enkel wie ze in zijn agenda en herinneringen wil
 */
export async function bondAanduidingen(db, persoonIds, { van, tot = '9999-12-31', voorAgenda = false }) {
  const r = await db
    .prepare(
      `SELECT b.guid, b.persoon_id, b.datum, b.uur, b.thuis_naam, b.uit_naam, b.acc_naam, b.acc_guid, b.cat_code,
              c.label AS cat_label
         FROM officials_vbl_aanduidingen b
         LEFT JOIN officials_categorieen c ON c.code = b.cat_code
         LEFT JOIN officials_voorkeuren v ON v.persoon_id = b.persoon_id
        WHERE b.persoon_id IN (SELECT value FROM json_each(?1)) AND b.datum BETWEEN ?2 AND ?3
          AND (?4 = 0 OR coalesce(v.bond_agenda, 1) = 1)
          AND NOT EXISTS (
            SELECT 1 FROM officials_aanduidingen a JOIN wedstrijden w ON w.id = a.wedstrijd_id
             WHERE a.persoon_id = b.persoon_id AND a.status = 'toegewezen' AND w.wedstrijd_guid = b.guid)
        ORDER BY b.datum, b.uur, b.guid`
    )
    .bind(JSON.stringify(persoonIds), van, tot, voorAgenda ? 1 : 0)
    .all();
  return r.results ?? [];
}

/** In de vorm waarmee regels.js botsingen zoekt. */
export const alsBezetting = (b) => ({
  id: `bond-${b.guid}`, datum: b.datum, uur: b.uur, accGuid: b.acc_guid,
  ploeg: `${b.thuis_naam} - ${b.uit_naam} (aangeduid door de bond)`,
});

/**
 * De naam waarop gezocht wordt, uit wat iemand intikte: null = de gewone naam.
 * Gooit een Error met de reden als het geen bruikbare naam is.
 */
export function leesBondNaam(ruw) {
  const naam = schoon(ruw).replace(/\s+/g, ' ');
  if (!naam) return null;
  if (naam.length > MAX_NAAM) throw new Error(`de naam bij de bond mag hoogstens ${MAX_NAAM} tekens lang zijn`);
  if (!naamSleutel(naam)) throw new Error('geef voornaam en achternaam zoals de bond ze schrijft');
  return naam;
}

/** Wat onder de vorige naam gevonden werd, is misschien van iemand anders. */
export async function vergeetBondAanduidingen(db, persoonId) {
  await db.prepare(`DELETE FROM officials_vbl_aanduidingen WHERE persoon_id = ?`).bind(persoonId).run();
}

// --- beheer (officials.beheren) ----------------------------------------------------

/** GET /api/admin/officials/bond — hoe ver de ophaling staat, en onder welke naam er gezocht wordt. */
export async function bondTonen({ db }) {
  const grens = new Date(Date.now() - 24 * 3600000).toISOString();
  const [clubs, aantal, officials] = await Promise.all([
    db.prepare(`SELECT count(*) AS totaal, coalesce(sum(geprobeerd >= ?), 0) AS vandaag FROM officials_vbl_clubs`).bind(grens).first(),
    db.prepare(`SELECT count(*) AS n FROM officials_vbl_aanduidingen WHERE datum >= ?`).bind(brusselDatum()).first('n'),
    officialsMetNaam(db),
  ]);
  return json({ clubs, aanduidingen: aantal, officials });
}

/** POST /api/admin/officials/bond/sync — de volgende clubs nu ophalen. */
export async function bondSync(ctx) {
  const r = await synchroniseerBond(ctx.db, { alles: true });
  await logSchrijf(ctx.db, {
    soort: 'sync',
    wie: ctx.persoon.id,
    wat: 'aanduidingen van de bond opgehaald',
    details: `${r.opgehaald} van ${r.clubs} clubs, ${r.nieuw} nieuw, ${r.weg} weg${r.fouten.length ? `; mislukt: ${r.fouten.join(' | ')}` : ''}`,
  });
  if (r.fouten.length && !r.opgehaald) return fout(502, 'Basketbal Vlaanderen antwoordt niet');
  return json(r);
}

/** POST /api/admin/officials/bond/naam  { persoon_id, naam } — leeg = de gewone naam. */
export async function bondNaamZetten(ctx) {
  const { db } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const official = (await officialsMetNaam(db)).find((o) => o.id === body.persoon_id);
  if (!official) return fout(404, 'die persoon is geen actieve official');
  let naam;
  try {
    naam = leesBondNaam(body.naam);
  } catch (e) {
    return fout(400, e.message);
  }
  if (naam !== official.bond_naam) {
    await db
      .prepare(`INSERT INTO officials_voorkeuren (persoon_id, bond_naam) VALUES (?, ?) ON CONFLICT (persoon_id) DO UPDATE SET bond_naam = excluded.bond_naam`)
      .bind(official.id, naam)
      .run();
    await vergeetBondAanduidingen(db, official.id);
    await logSchrijf(db, {
      soort: 'officials', wie: ctx.persoon.id, wat: `naam bij de bond gewijzigd: ${official.naam}`, details: naam ?? 'de gewone naam',
    });
  }
  return json({ persoon_id: official.id, bond_naam: naam });
}
