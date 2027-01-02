// Bekijken wat er binnengehaald is.
//
// Twee routes, allebei alleen-lezen. Ze bestaan in de eerste plaats om te
// kunnen nakijken of de synchronisatie deed wat ze moest — zonder scherm is
// dat enkel in de databankconsole te zien.
//
// Het rechtenmodel doet hier echt werk. Wie de ploeg begeleidt, mag de
// spelerslijst zien, sinds 0.80.0 met de gsm-nummers; adres en geboortedatum
// blijven voor ADMIN. Die tweede
// controle staat niet in de routetabel maar hier, want ze bepaalt niet óf je
// binnen mag maar hoeveel je te zien krijgt.

import { ADRES_GEWEIGERD, EMAIL_BEVESTIGD, GSM_BEVESTIGD } from '../../lib/contactbewijs.js';
import { json, fout } from '../../lib/http.js';
import { isMinderjarig } from '../../lib/namens.js';

const ZOEK_MAXIMUM = 50;

function ledenVeilig(rij, magPersoonsgegevens) {
  const uit = {
    id: rij.id,
    voornaam: rij.voornaam,
    achternaam: rij.achternaam,
    naam_vbl: rij.naam_vbl,
    naam_bron: rij.naam_bron,
    lid_nr: rij.lid_nr,
    bij_bond: rij.bij_bond,
    bron: rij.bron,
    // Een begeleider moet weten van wie hij geen foto's mag nemen (C27, 0.88.0).
    foto: rij.foto_toestemming ?? null,
  };
  if (Object.hasOwn(rij, 'rugnummer')) uit.rugnummer = rij.rugnummer;
  if (magPersoonsgegevens) {
    uit.geboortedatum = rij.geboortedatum;
    uit.email = rij.email;
    uit.tel_gsm = rij.tel_gsm;
  }
  return uit;
}

/**
 * De nummers bij een ploeg (S17, 0.80.0): per persoon wie je kan bellen. Bij een
 * minderjarige ook zijn ouders; een volwassene spreekt voor zichzelf. Wie de
 * bond uit de ploeg haalde, hoort er niet meer bij.
 */
async function nummersVan(db, spelers, staf, team, seizoen) {
  const uit = new Map();
  const erbij = (id, nummer) => uit.set(id, [...(uit.get(id) ?? []), nummer]);
  for (const p of spelers) if (p.tel_gsm && (p.bij_bond === 1 || p.bron === 'club')) erbij(p.id, { gsm: p.tel_gsm });
  for (const p of staf) if (p.tel_gsm && !uit.has(p.id)) erbij(p.id, { gsm: p.tel_gsm });
  const ouders = await db
    .prepare(
      `SELECT ok.kind_id, k.geboortedatum, o.voornaam, o.achternaam, o.tel_gsm
         FROM team_spelers ts
         JOIN personen k ON k.id = ts.persoon_id AND k.actief = 1 AND k.is_testpersoon = 0
         JOIN ouder_kind ok ON ok.kind_id = k.id
         JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.is_testpersoon = 0
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND (ts.bij_bond = 1 OR ts.bron = 'club') AND o.tel_gsm IS NOT NULL AND o.tel_gsm <> ''
        ORDER BY lower(o.voornaam), o.id`
    )
    .bind(team, seizoen)
    .all();
  for (const o of ouders.results ?? []) {
    if (isMinderjarig(o.geboortedatum)) erbij(o.kind_id, { ouder: `${o.voornaam} ${o.achternaam}`.trim(), gsm: o.tel_gsm });
  }
  return uit;
}

export async function teamLeden(ctx) {
  const { db, rechten, request, seizoen } = ctx;
  const guid = new URL(request.url).searchParams.get('team');
  if (!guid) return fout(400, 'team ontbreekt');

  const gevonden = await db
    .prepare(
      `SELECT t.guid, t.naam, t.categorie, t.gevolgd, t.bij_bond, s.actief AS nu
         FROM teams t JOIN seizoenen s ON s.code = t.seizoen WHERE t.guid = ? AND t.seizoen = ?`
    )
    .bind(guid, seizoen.code)
    .first();
  if (!gevonden) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  const { nu, ...ploeg } = gevonden;

  const magPersoonsgegevens = rechten.mag('persoonsgegevens.bekijken', guid);

  const spelers = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam, p.naam_vbl, p.naam_bron, p.lid_nr,
              p.geboortedatum, p.email, p.tel_gsm, p.foto_toestemming, ts.bij_bond, ts.bron, ts.rugnummer
         FROM team_spelers ts
         JOIN personen p ON p.id = ts.persoon_id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND p.actief = 1 AND p.is_testpersoon = 0
        ORDER BY lower(p.achternaam), lower(p.voornaam)`
    )
    .bind(guid, seizoen.code)
    .all();

  const staf = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam, p.naam_vbl, p.naam_bron, p.lid_nr,
              p.geboortedatum, p.email, p.tel_gsm, p.foto_toestemming, r.rol, r.bron
         FROM rollen r
         JOIN personen p ON p.id = r.persoon_id
        WHERE r.team_guid = ? AND r.seizoen = ? AND p.actief = 1 AND p.is_testpersoon = 0
        ORDER BY r.rol, lower(p.achternaam)`
    )
    .bind(guid, seizoen.code)
    .all();

  // Wie vorig jaar coach was, mag zijn ploeg van toen nog inkijken, maar niet meer
  // bellen: een nummer is van vandaag.
  const nummers = nu === 1 && rechten.mag('team.telefoon.bekijken', guid)
    ? await nummersVan(db, spelers.results ?? [], staf.results ?? [], guid, seizoen.code)
    : null;
  const metNummers = (r) => ({ ...ledenVeilig(r, magPersoonsgegevens), ...(nummers ? { nummers: nummers.get(r.id) ?? [] } : {}) });

  return json({
    ploeg,
    toont_persoonsgegevens: magPersoonsgegevens,
    // Een beheerder werkt met de volledige ledenlijst; een coach met wie nog geen ploeg heeft (S115).
    mag_toevoegen: nu === 1 && rechten.mag('team.spelers.toevoegen', guid) && !rechten.mag('leden.beheren'),
    spelers: (spelers.results ?? []).map(metNummers),
    staf: (staf.results ?? []).map((r) => ({
      ...metNummers(r),
      rol: r.rol,
      bron: r.bron,
    })),
  });
}

// Wat er bij iemand kan ontbreken (0.74.0). Een vaste lijst: de waarde uit het
// verzoek is enkel een sleutel, nooit een stuk SQL.
const MIST = {
  // Ook niet via een ouder: een kind zonder adres is gewoon als zijn ouder er een heeft.
  adres: `p.email IS NULL AND NOT EXISTS (SELECT 1 FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id
            WHERE ok.kind_id = p.id AND o.actief = 1 AND o.is_testpersoon = 0 AND o.email IS NOT NULL)`,
  aanmelding: `p.email IS NOT NULL AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.persoon_id = p.id)`,
  ouder: `p.geboortedatum > date('now', '-18 years') AND NOT EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.kind_id = p.id)`,
  // Nog niet bevestigd (S104, 0.108.0). Niemand moet dat doen.
  mailopen: `p.email IS NOT NULL AND NOT ${EMAIL_BEVESTIGD}`,
  gsmopen: `p.tel_gsm IS NOT NULL AND NOT ${GSM_BEVESTIGD}`,
  nietvanhem: ADRES_GEWEIGERD,
};
const ROLFILTER = {
  SPELER: `p.id IN (SELECT persoon_id FROM team_spelers WHERE seizoen = ?2 AND (bij_bond = 1 OR bron = 'club'))`,
  OUVO: `p.id IN (SELECT ouder_id FROM ouder_kind)`,
};
const HEEFT_ROL = `p.id IN (SELECT persoon_id FROM rollen WHERE rol = ?4 AND (seizoen IS NULL OR seizoen = ?2))`;

/**
 * De voorwaarden bij zoeken en filteren. Apart, want de vraag om te bevestigen (bevestiging.js) moet
 * net dezelfde mensen kiezen als wat er in de lijst staat.
 * @returns {{waar: string, waarden: Array}|{fout: string}}  met ?1 tot ?4 in `waar`
 */
export function personenFilter({ zoek: tekst, ploeg = null, rol = null, mist = null }, seizoen) {
  const zoek = String(tekst ?? '').trim();
  if (mist && mist !== 'weg' && !Object.hasOwn(MIST, mist)) return { fout: 'die filter bestaat niet' };

  // Zonder zoekterm of filter de volledige ledenlijst teruggeven is een
  // uitnodiging om ze ergens anders te laten belanden.
  const filter = Boolean(ploeg || rol || mist);
  if (zoek.length < 2 && !(filter && !zoek)) return { fout: 'geef minstens twee tekens om op te zoeken' };

  const waar = [];
  if (zoek) {
    // De voornaam nog eens achteraan: 'Kind Kim' vindt zo ook Kim Kind.
    waar.push(`(lower(p.voornaam || ' ' || p.achternaam || ' ' || p.voornaam) LIKE ?1 OR lower(ifnull(p.naam_vbl, '')) LIKE ?1
      OR lower(ifnull(p.email, '')) LIKE ?1 OR ifnull(p.lid_nr, '') LIKE ?1)`);
  }
  if (ploeg) {
    waar.push(`p.id IN (SELECT persoon_id FROM team_spelers WHERE team_guid = ?3 AND seizoen = ?2 AND (bij_bond = 1 OR bron = 'club')
      UNION SELECT persoon_id FROM rollen WHERE team_guid = ?3 AND seizoen = ?2)`);
  }
  if (rol) waar.push(Object.hasOwn(ROLFILTER, rol) ? ROLFILTER[rol] : HEEFT_ROL);
  if (mist && mist !== 'weg') waar.push(`(${MIST[mist]})`);
  if (filter) waar.push(`p.actief = ${mist === 'weg' ? 0 : 1}`);
  return { waar: `${waar.join(' AND ')} AND ?1 IS ?1 AND ?2 IS ?2 AND ?3 IS ?3 AND ?4 IS ?4`, waarden: [`%${zoek.toLowerCase()}%`, seizoen, ploeg || null, rol || null] };
}

/**
 * GET /api/admin/personen?zoek=&ploeg=&rol=&mist=
 *
 * Zoeken, filteren, of allebei. Met een filter hoort enkel wie actief is; met
 * enkel een zoekterm ook wie op te verwijderen staat, want die moet terug te
 * vinden zijn. `mist=weg` toont net die laatsten.
 */
export async function personenZoeken(ctx) {
  const { db, request, seizoen } = ctx;
  const vraag = new URL(request.url).searchParams;
  const filter = personenFilter({ zoek: vraag.get('zoek'), ploeg: vraag.get('ploeg'), rol: vraag.get('rol'), mist: vraag.get('mist') }, seizoen.code);
  if (filter.fout) return fout(400, filter.fout);

  const rijen = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam, p.naam_vbl, p.naam_bron, p.lid_nr, p.geboortedatum,
              p.email, p.actief, p.rel_guid, count(*) OVER () AS totaal,
              p.email IS NULL OR ${EMAIL_BEVESTIGD} AS mail_ok, p.tel_gsm IS NULL OR ${GSM_BEVESTIGD} AS gsm_ok, ${ADRES_GEWEIGERD} AS niet_van_hem,
              (SELECT a.laatste_aanmelding FROM accounts a WHERE a.persoon_id = p.id) AS laatste_aanmelding
         FROM personen p
        WHERE p.is_testpersoon = 0 AND ${filter.waar}
        ORDER BY p.actief DESC, lower(p.achternaam), lower(p.voornaam)
        LIMIT ${ZOEK_MAXIMUM}`
    )
    .bind(...filter.waarden)
    .all();
  const gevonden = rijen.results ?? [];
  const totaal = gevonden[0]?.totaal ?? 0;

  // Waar iemand bij hoort: als speler, met een rol, of als ouder. De nummers als
  // JSON in één parameter: D1 staat er maar honderd toe.
  const wat = await db
    .prepare(
      `WITH wie AS (SELECT value AS id FROM json_each(?1))
       SELECT ts.persoon_id, 'SPELER' AS rol, t.naam, ifnull(t.naam_kort, t.naam) AS kort, 1 AS plaats FROM team_spelers ts
         JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
        WHERE ts.seizoen = ?2 AND (ts.bij_bond = 1 OR ts.bron = 'club') AND ts.persoon_id IN (SELECT id FROM wie)
       UNION ALL
       SELECT r.persoon_id, r.rol, t.naam, ifnull(t.naam_kort, t.naam), 2 FROM rollen r
         LEFT JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen
        WHERE (r.seizoen IS NULL OR r.seizoen = ?2) AND r.persoon_id IN (SELECT id FROM wie)
       UNION ALL
       SELECT ok.ouder_id, 'OUVO', NULL, k.voornaam || ' ' || k.achternaam, 3 FROM ouder_kind ok
         JOIN personen k ON k.id = ok.kind_id AND k.actief = 1 AND k.is_testpersoon = 0
        WHERE ok.ouder_id IN (SELECT id FROM wie)
        ORDER BY plaats, kort`
    )
    .bind(JSON.stringify(gevonden.map((p) => p.id)), seizoen.code)
    .all();
  const perPersoon = new Map(gevonden.map((p) => [p.id, []]));
  for (const w of wat.results ?? []) perPersoon.get(w.persoon_id).push(w);

  return json({
    aantal: gevonden.length,
    totaal,
    meer: totaal > gevonden.length,
    personen: gevonden.map(({ totaal: _, ...p }) => ({
      ...p,
      ploegen: perPersoon.get(p.id).filter((w) => w.rol === 'SPELER').map((w) => w.naam),
      functies: perPersoon.get(p.id).map((w) => ({ rol: w.rol, bij: w.kort })),
    })),
  });
}

export const ZONDER_PLOEG_MAXIMUM = 100;

/**
 * GET /api/admin/personen/zonder-ploeg — wie dit seizoen nergens meer bij hoort
 * (0.63.0). Enkel een voorstel: een beheerder duidt aan wie weg mag, en pas 180
 * dagen later wordt iemand gewist (opkuis.js).
 *
 * Er niet bij: wie een rol heeft, ouder is van iemand die er wel bij hoort, of de
 * laatste maand toegevoegd is.
 */
export async function zonderPloeg({ db, seizoen }) {
  // Is er nog geen enkele speler dit seizoen, dan staat de hele club hier.
  const spelers = await db.prepare(`SELECT 1 AS ja FROM team_spelers WHERE seizoen = ? AND bij_bond = 1 LIMIT 1`).bind(seizoen.code).first();
  if (!spelers) return json({ wacht: true, personen: [], meer: false });

  const r = await db
    .prepare(
      `WITH erbij AS (
         SELECT persoon_id FROM team_spelers WHERE seizoen = ?1 AND (bij_bond = 1 OR bron = 'club')
         UNION SELECT persoon_id FROM rollen WHERE seizoen IS NULL OR seizoen = ?1)
       SELECT p.id, p.voornaam, p.achternaam, date(a.laatste_aanmelding) AS laatst,
              (SELECT max(ts.seizoen) FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.seizoen < ?1) AS vorig_seizoen
         FROM personen p LEFT JOIN accounts a ON a.persoon_id = p.id
        WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.aangemaakt < datetime('now', '-30 days')
          AND p.id NOT IN (SELECT persoon_id FROM erbij)
          AND NOT EXISTS (SELECT 1 FROM ouder_kind ok JOIN personen k ON k.id = ok.kind_id AND k.actief = 1
                           WHERE ok.ouder_id = p.id AND ok.kind_id IN (SELECT persoon_id FROM erbij))
        ORDER BY lower(p.achternaam), lower(p.voornaam) LIMIT ${ZONDER_PLOEG_MAXIMUM + 1}`
    )
    .bind(seizoen.code)
    .all();
  const alle = r.results ?? [];
  return json({ wacht: false, meer: alle.length > ZONDER_PLOEG_MAXIMUM, personen: alle.slice(0, ZONDER_PLOEG_MAXIMUM) });
}
