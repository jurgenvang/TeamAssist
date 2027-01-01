// Spelers en staf synchroniseren.
//
// De ledenlijst van de club (`RelatiesByOrgGuid`) wordt één keer opgehaald en
// per gevolgde ploeg naast de club gelegd. Tot 0.49.0 was dat
// `TeamDetailByGuid` per ploeg, tot de bond daar niets meer op teruggaf.
// Standaard een droogloop: dit maakt personen aan en koppelt ze aan
// ploegen, en een verkeerde koppeling is handwerk om te herstellen.
//
// Enkel gevolgde ploegen. Een ploeg waar de club niets mee doet, hoeft geen
// gegevens van minderjarigen in de databank te hebben staan.

import { TAAL_VAN_DE_CLUB } from '../../lib/taal.js';
import { clubGuid } from '../../lib/club.js';
import { json, fout } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { voerBundelUit } from '../../lib/bundel.js';
import { haalVbl, relatiesUrl, leesLeden } from '../../lib/vbl.js';
import { maakLedenplan } from '../../lib/ledensync.js';
import { meldPloegwijziging } from '../../lib/ploegwijziging.js';
import { instellingLezen } from './instellingen.js';

// Staat op 'club' zodra een beheerder de nieuwe lijst nakeek en uitvoerde. Geen
// instelling uit het beheerscherm: enkel de sync zelf zet ze.
export const NAGEKEKEN = 'leden_bron';

// Vanaf hier waarschuwt het scherm dat de bond nog niet omgeschakeld is.
export const LIJKT_OP_VORIG = 85;
export const GENOEG_OM_TE_VERGELIJKEN = 20;

export function nieuwId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

async function gevolgdePloegen(db, seizoen, alleen) {
  if (alleen) {
    const rij = await db
      .prepare(`SELECT guid, naam FROM teams WHERE guid = ? AND seizoen = ? AND gevolgd = 1`)
      .bind(alleen, seizoen)
      .first();
    return rij ? [rij] : [];
  }
  const rijen = await db
    .prepare(
      `SELECT guid, naam FROM teams
        WHERE seizoen = ? AND gevolgd = 1 AND bij_bond = 1
        ORDER BY categorie, naam`
    )
    .bind(seizoen)
    .all();
  return rijen.results ?? [];
}

async function contextVoorPloeg(db, guid, seizoen) {
  // Alle personen ophalen om op te matchen. Bij een paar honderd leden is dat
  // ruim binnen wat D1 aankan, en het spaart een query per lid uit — die zou de
  // grens van honderd gebonden parameters snel raken.
  const personen = await db
    .prepare(
      `SELECT id, voornaam, achternaam, naam_vbl, naam_bron, rel_guid, lid_nr, lid_club,
              geboortedatum, geboortedatum_bron
         FROM personen WHERE actief = 1 AND is_testpersoon = 0`
    )
    .all();

  const inPloeg = await db
    .prepare(
      `SELECT ts.persoon_id, ts.bij_bond, ts.bron, p.rel_guid, p.voornaam || ' ' || p.achternaam AS naam
         FROM team_spelers ts
         JOIN personen p ON p.id = ts.persoon_id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND p.is_testpersoon = 0`
    )
    .bind(guid, seizoen)
    .all();

  const rollen = await db
    .prepare(
      `SELECT r.id, r.persoon_id, r.bron, p.rel_guid, p.voornaam || ' ' || p.achternaam AS naam
         FROM rollen r
         JOIN personen p ON p.id = r.persoon_id
        WHERE r.rol = 'COACH' AND r.team_guid = ? AND r.seizoen = ? AND p.is_testpersoon = 0`
    )
    .bind(guid, seizoen)
    .all();

  return {
    personen: personen.results ?? [],
    inPloeg: inPloeg.results ?? [],
    rollen: rollen.results ?? [],
  };
}

export function schrijfPersoon(db, id, lid) {
  return db
    .prepare(
      `INSERT INTO personen (id, voornaam, achternaam, naam_vbl, naam_bron,
                             rel_guid, lid_nr, geboortedatum, geboortedatum_bron, taal)
            VALUES (?, ?, ?, ?, 'afgeleid', ?, ?, ?, ?, ${TAAL_VAN_DE_CLUB})`
    )
    .bind(
      id,
      lid.voornaam,
      lid.achternaam,
      lid.naam_vbl,
      lid.rel_guid,
      lid.lid_nr,
      lid.geboortedatum,
      lid.geboortedatum ? 'vbl' : 'club'
    );
}

function zetInPloeg(db, persoonId, guid, seizoen) {
  return db
    .prepare(
      `INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond)
            VALUES (?, ?, ?, 'vbl', 1)
       ON CONFLICT (persoon_id, team_guid, seizoen)
       DO UPDATE SET bij_bond = 1`
    )
    .bind(persoonId, guid, seizoen);
}

function zetCoach(db, persoonId, guid, seizoen) {
  // De staf van de bond klopt in de praktijk, dus de rol wordt toegekend en niet
  // enkel voorgesteld. Een handmatig toegevoegde coach draagt bron 'club' en
  // blijft daardoor buiten schot.
  return db
    .prepare(
      `INSERT OR IGNORE INTO rollen (persoon_id, rol, team_guid, seizoen, bron)
            VALUES (?, 'COACH', ?, ?, 'vbl')`
    )
    .bind(persoonId, guid, seizoen);
}

async function verwerkPloeg(db, ploeg, seizoen, uitvoeren, { spelers, staf }) {
  const context = await contextVoorPloeg(db, ploeg.guid, seizoen);
  const plan = maakLedenplan({ spelers, staf, ...context });

  if (!uitvoeren) return { ploeg: ploeg.guid, naam: ploeg.naam, ...plan };

  // Alles van één ploeg in één bundel (zie bundel.js).
  const opdrachten = [];

  // Wie in dezelfde ploeg speelt én coacht, staat twee keer in het plan.
  const geschreven = new Map();
  for (const lid of plan.nieuw) {
    let id = geschreven.get(lid.rel_guid);
    if (!id) {
      id = nieuwId('p');
      opdrachten.push(schrijfPersoon(db, id, lid));
    }
    if (lid.rel_guid) geschreven.set(lid.rel_guid, id);
    if (lid.soort === 'speler') opdrachten.push(zetInPloeg(db, id, ploeg.guid, seizoen));
    else opdrachten.push(zetCoach(db, id, ploeg.guid, seizoen));
  }

  // Koppelen: een bestaande persoon krijgt de sleutel van de bond erbij.
  for (const lid of plan.koppelen) {
    opdrachten.push(db
      .prepare(
        `UPDATE personen SET rel_guid = ?, lid_nr = CASE WHEN lid_club IS NULL THEN coalesce(?, lid_nr) ELSE lid_nr END,
                             naam_vbl = ?, gewijzigd = datetime('now')
          WHERE id = ?`
      )
      .bind(lid.rel_guid, lid.lid_nr, lid.naam_vbl, lid.persoon_id));
    if (lid.soort === 'speler') opdrachten.push(zetInPloeg(db, lid.persoon_id, ploeg.guid, seizoen));
    else opdrachten.push(zetCoach(db, lid.persoon_id, ploeg.guid, seizoen));
  }

  for (const lid of plan.bijwerken) {
    if (lid.verschillen.includes('naam')) {
      opdrachten.push(db
        .prepare(
          `UPDATE personen SET naam_vbl = ?, voornaam = ?, achternaam = ?,
                               naam_bron = 'afgeleid', gewijzigd = datetime('now')
            WHERE id = ? AND naam_bron <> 'club'`
        )
        .bind(lid.naam_vbl, lid.voornaam, lid.achternaam, lid.persoon_id));
    }
    if (lid.verschillen.includes('geboortedatum')) {
      opdrachten.push(db
        .prepare(
          `UPDATE personen SET geboortedatum = ?, geboortedatum_bron = 'vbl',
                               gewijzigd = datetime('now')
            WHERE id = ? AND geboortedatum_bron <> 'club'`
        )
        .bind(lid.geboortedatum, lid.persoon_id));
    }
    if (lid.verschillen.includes('lidnummer')) {
      opdrachten.push(db
        .prepare(`UPDATE personen SET lid_nr = ?, gewijzigd = datetime('now') WHERE id = ? AND lid_club IS NULL`)
        .bind(lid.lid_nr, lid.persoon_id));
    }
    if (lid.soort === 'speler') opdrachten.push(zetInPloeg(db, lid.persoon_id, ploeg.guid, seizoen));
    else opdrachten.push(zetCoach(db, lid.persoon_id, ploeg.guid, seizoen));
  }

  for (const lid of plan.ongewijzigd) {
    if (lid.soort === 'speler') opdrachten.push(zetInPloeg(db, lid.persoon_id, ploeg.guid, seizoen));
    else opdrachten.push(zetCoach(db, lid.persoon_id, ploeg.guid, seizoen));
  }

  // Wie niet meer bij de bond staat, blijft in de ploeg met een vlag. Er hangen
  // aanwezigheden aan, en een speler die één keer ontbreekt is nog geen speler
  // die weg is.
  for (const rij of plan.uit_ploeg) {
    opdrachten.push(db
      .prepare(
        `UPDATE team_spelers SET bij_bond = 0
          WHERE persoon_id = ? AND team_guid = ? AND seizoen = ?`
      )
      .bind(rij.persoon_id, ploeg.guid, seizoen));
  }

  for (const rol of plan.rollen_weg) {
    opdrachten.push(db.prepare(`DELETE FROM rollen WHERE id = ? AND bron = 'vbl'`).bind(rol.id));
  }

  await voerBundelUit(db, opdrachten);
  return { ploeg: ploeg.guid, naam: ploeg.naam, ...plan, anders: watVeranderde(plan, context) };
}

/** Wie kwam er bij en wie viel weg (S78, 0.97.0)? Een ploeg die nog leeg was, telt niet: dan is iedereen nieuw. */
function watVeranderde(plan, { personen, inPloeg }) {
  const erin = new Set(inPloeg.filter((x) => x.bij_bond === 1 || x.bron === 'club').map((x) => x.persoon_id));
  if (!erin.size) return { bij: [], weg: [] };
  const naam = (p) => `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim();
  const speler = (l) => l.soort === 'speler';
  return {
    bij: [
      ...plan.nieuw.filter(speler).map(naam),
      ...[...plan.koppelen, ...plan.bijwerken, ...plan.ongewijzigd].filter((l) => speler(l) && !erin.has(l.persoon_id)).map((l) => naam(personen.find((p) => p.id === l.persoon_id) ?? l)),
    ],
    weg: plan.uit_ploeg.map((x) => x.naam),
  };
}

/**
 * Welk deel van de spelers zat vorig seizoen al in dezelfde ploeg (0.67.0)? Bij de
 * jeugd schuift elk jaar een groot deel door. Is bijna iedereen blijven zitten,
 * dan geeft de bond vermoedelijk nog de indeling van vorig jaar. Null als er te
 * weinig is om iets over te zeggen.
 */
async function zelfdeAlsVorig(db, seizoen, perPloeg) {
  const vorig = await db
    .prepare(
      `SELECT ts.team_guid, p.rel_guid FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id AND p.is_testpersoon = 0
        WHERE p.rel_guid IS NOT NULL AND ts.bij_bond = 1
          AND ts.seizoen = (SELECT max(code) FROM seizoenen WHERE code < ?)`
    )
    .bind(seizoen)
    .all();
  const toen = new Set((vorig.results ?? []).map((r) => `${r.team_guid}|${r.rel_guid}`));
  const nu = [...perPloeg].flatMap(([guid, { spelers }]) => spelers.map((l) => `${guid}|${l.relGuid}`));
  if (!toen.size || nu.length < GENOEG_OM_TE_VERGELIJKEN) return null;
  return Math.round((100 * nu.filter((s) => toen.has(s)).length) / nu.length);
}

export async function ledenSync(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const url = new URL(request.url);
  const uitvoeren = url.searchParams.get('uitvoeren') === '1';
  const alleen = url.searchParams.get('team');

  const ploegen = await gevolgdePloegen(db, seizoen.code, alleen);
  if (!ploegen.length) {
    return fout(400, 'er is geen enkele gevolgde ploeg om te synchroniseren');
  }

  // De nachtelijke sync wacht tot een beheerder de overstap op de ledenlijst
  // één keer nakeek: een andere bron kan coaches en spelers wegnemen die er wel
  // zijn, en dat hoort niemand 's nachts te overkomen.
  const vanzelf = !persoon.id;
  if (vanzelf && (await instellingLezen(db, NAGEKEKEN)) !== 'club') {
    return json({ wacht: 'wacht op nazicht: Ploegen → Spelers en staf ophalen' });
  }

  let perPloeg;
  try {
    const club = await clubGuid(db);
    perPloeg = leesLeden(await haalVbl(relatiesUrl(club)), ploegen.map((p) => p.guid));
  } catch (e) {
    // Loopt het vanzelf, dan schrijft de geplande taak de logregel al.
    if (!vanzelf) await logSchrijf(db, { soort: 'fout', wie: persoon.id, wat: 'leden ophalen mislukt', details: e.message });
    return fout(502, `de ledenlijst van de bond is niet bruikbaar: ${e.message}`);
  }

  const uitslagen = [];
  for (const ploeg of ploegen) {
    try {
      uitslagen.push(await verwerkPloeg(db, ploeg, seizoen.code, uitvoeren, perPloeg.get(ploeg.guid)));
    } catch (e) {
      // Eén ploeg die faalt mag de rest niet tegenhouden: dan blijft de hele
      // club hangen op één stukke GUID.
      uitslagen.push({ ploeg: ploeg.guid, naam: ploeg.naam, status: 'fout', melding: e.message });
      await logSchrijf(db, {
        soort: 'fout',
        wie: persoon.id,
        wat: 'leden ophalen mislukt',
        details: `${ploeg.guid} — ${e.message}`,
        afgehandeld: 0,
      });
    }
  }

  const tel = (veld) => uitslagen.reduce((n, u) => n + (u[veld]?.length ?? 0), 0);
  const totalen = {
    // Iemand in twee ploegen is één nieuwe persoon.
    nieuw: new Set(uitslagen.flatMap((u) => u.nieuw ?? []).map((l) => l.rel_guid ?? l)).size,
    koppelen: tel('koppelen'),
    bijwerken: tel('bijwerken'),
    ongewijzigd: tel('ongewijzigd'),
    twijfel: tel('twijfel'),
    uit_ploeg: tel('uit_ploeg'),
    rollen_weg: tel('rollen_weg'),
  };
  const problemen = uitslagen.filter((u) => u.status !== 'ok');

  if (uitvoeren) {
    if (!alleen && !vanzelf) {
      await db
        .prepare(
          `INSERT INTO instellingen (sleutel, waarde) VALUES (?, 'club')
           ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`
        )
        .bind(NAGEKEKEN)
        .run();
    }
    const wat = 'leden gesynchroniseerd';
    const details =
      `${ploegen.length} ploegen: ${totalen.nieuw} nieuw, ${totalen.koppelen} gekoppeld, ` +
      `${totalen.bijwerken} bijgewerkt, ${totalen.twijfel} twijfelgevallen` +
      (problemen.length ? `; na te kijken: ${problemen.map((u) => u.naam).join(', ')}` : '');
    // Een ploeg die de bond niet invult, blijft elke nacht 'na te kijken'. Dat
    // één keer openzetten volstaat; daarna enkel als er iets verandert.
    const vorige = await db.prepare(`SELECT details FROM logboek WHERE wat = ? ORDER BY id DESC LIMIT 1`).bind(wat).first();
    await logSchrijf(db, {
      soort: 'sync', wie: persoon.id, wat, details,
      afgehandeld: problemen.length && vorige?.details !== details ? 0 : 1,
    });
  }

  if (uitvoeren) {
    await meldPloegwijziging(ctx, uitslagen.filter((u) => u.anders).map((u) => ({ guid: u.ploeg, naam: u.naam, ...u.anders })), { vanBond: true });
    for (const u of uitslagen) delete u.anders;
  }

  const zelfde = uitvoeren || alleen ? null : await zelfdeAlsVorig(db, seizoen.code, perPloeg);
  return json({
    droogloop: !uitvoeren, seizoen: seizoen.code, totalen, ploegen: uitslagen,
    ...(zelfde >= LIJKT_OP_VORIG ? { lijkt_op_vorig: zelfde } : {}),
  });
}
