// Leden van de bond met de hand in een ploeg zetten (S40, 0.90.0).
//
// Voor sommige ploegen vult niemand bij de bond een spelerslijst in: elk jaar de U8 en
// de U10, en soms een ploeg van de U12. Die spelers zijn wel lid, en de ledenlijst van
// de club geeft van elk lid een categorie. Tot 0.90.0 kon je enkel iemand koppelen die
// de app al kende, één voor één op zijn fiche; deze kinderen kende ze niet.
//
// Iemand met registratie *Lid* kan nooit speler zijn, wel ploegverantwoordelijke (Jurgen, 28
// december 2026). Daarom wijst hetzelfde scherm ook die rol toe.
//
// Wie op de lijst van de bond staat maar niet gekozen wordt, komt nergens terecht: de
// app bewaart geen kinderen waar de club niets mee doet.

import { clubGuid } from '../../lib/club.js';
import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { voerBundelUit } from '../../lib/bundel.js';
import { haalVbl, relatiesUrl, leesAlleLeden } from '../../lib/vbl.js';
import { velden, zoekPersoon } from '../../lib/ledensync.js';
import { leeftijdVan } from '../../lib/categorie.js';
import { nieuwId, schrijfPersoon } from './leden.js';

export const HOOGSTENS_GEVONDEN = 60;
export const HOOGSTENS_TEGELIJK = 60;

const ROLLEN = ['SPELER', 'PLOEGV'];
const kanSpelen = (lid) => lid.registratie.soort !== 'lid';

const zonderAccent = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Hoort een lid met deze categorie bij deze ploeg? U8 neemt ook de U6 mee: daar is geen ploeg voor. */
export function pastBij(ploegCategorie, lidCategorie) {
  const ploeg = leeftijdVan(ploegCategorie);
  const lid = leeftijdVan(lidCategorie);
  if (ploeg === null || lid === null) return ploegCategorie === lidCategorie;
  // In een meisjesploeg spelen geen jongens; omgekeerd zijn de jeugdploegen gemengd.
  if (ploegCategorie.startsWith('M') && !lidCategorie.startsWith('M') && !lidCategorie.startsWith('G')) return false;
  return lid === ploeg || (ploeg === 8 && lid < 8);
}

async function ploegVan(db, guid, seizoen) {
  return db.prepare(`SELECT guid, naam, categorie, gevolgd FROM teams WHERE guid = ? AND seizoen = ?`).bind(guid, seizoen).first();
}

async function haalLeden(db) {
  return leesAlleLeden(await haalVbl(relatiesUrl(await clubGuid(db))));
}

const onbruikbaar = (e) => fout(502, `de ledenlijst van de bond is niet bruikbaar: ${e.message}`);

/** Wie zit er dit seizoen waar, volgens de app? Per relatie-GUID de namen van de ploegen. */
async function indeling(db, seizoen) {
  const rijen = (await db
    .prepare(
      `SELECT p.rel_guid, ts.team_guid, t.naam
         FROM team_spelers ts
         JOIN personen p ON p.id = ts.persoon_id AND p.rel_guid IS NOT NULL AND p.is_testpersoon = 0
         JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
        WHERE ts.seizoen = ? AND (ts.bij_bond = 1 OR ts.bron = 'club')`
    )
    .bind(seizoen)
    .all()).results ?? [];
  const per = new Map();
  for (const r of rijen) per.set(r.rel_guid, [...(per.get(r.rel_guid) ?? []), { guid: r.team_guid, naam: r.naam }]);
  return per;
}

/**
 * GET /api/admin/leden/kandidaten?team=…&zoek=…&als=SPELER|PLOEGV — zonder zoek: wie qua leeftijd
 * past, en voor een ploegverantwoordelijke niemand: daar zegt de leeftijd niets.
 */
export async function ledenKandidaten({ db, request, seizoen }) {
  const vraag = new URL(request.url).searchParams;
  const ploeg = await ploegVan(db, vraag.get('team') ?? '', seizoen.code);
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  const zoek = zonderAccent(vraag.get('zoek')).trim();
  const als = vraag.get('als') ?? 'SPELER';
  if (!ROLLEN.includes(als)) return fout(400, `als moet een van ${ROLLEN.join(', ')} zijn`);
  if (zoek && zoek.length < 2) return fout(400, 'typ minstens twee letters');

  let leden;
  try {
    leden = await haalLeden(db);
  } catch (e) {
    return onbruikbaar(e);
  }
  const verantwoordelijk = new Set(als !== 'PLOEGV' ? [] : ((await db
    .prepare(`SELECT p.rel_guid FROM rollen r JOIN personen p ON p.id = r.persoon_id WHERE r.rol = 'PLOEGV' AND r.team_guid = ? AND r.seizoen = ? AND p.rel_guid IS NOT NULL AND p.is_testpersoon = 0`)
    .bind(ploeg.guid, seizoen.code)
    .all()).results ?? []).map((x) => x.rel_guid));
  const [waar, namen] = await Promise.all([
    indeling(db, seizoen.code),
    db.prepare(`SELECT guid, naam FROM teams WHERE seizoen = ?`).bind(seizoen.code).all(),
  ]);
  const naamVan = new Map((namen.results ?? []).map((t) => [t.guid, t.naam]));
  const woorden = zoek.split(/\s+/).filter(Boolean);
  const gevonden = leden
    .filter((l) => (zoek ? woorden.every((w) => zonderAccent(l.naam).includes(w)) : als === 'SPELER' && kanSpelen(l) && pastBij(ploeg.categorie, l.cat)))
    .map((l) => {
      const inApp = waar.get(l.relGuid) ?? [];
      const ploegen = new Map(inApp.map((t) => [t.guid, t.naam]));
      for (const guid of l.ploegen) ploegen.set(guid, naamVan.get(guid) ?? 'een ploeg van een andere club');
      return {
        rel_guid: l.relGuid, naam: l.naam, jaar: velden(l).geboortedatum?.slice(0, 4) ?? null, categorie: l.cat,
        registratie: l.registratie, mag: als === 'PLOEGV' || kanSpelen(l),
        al: als === 'PLOEGV' ? verantwoordelijk.has(l.relGuid) : ploegen.has(ploeg.guid), ploegen: [...ploegen].filter(([guid]) => als === 'PLOEGV' || guid !== ploeg.guid).map(([, naam]) => naam),
      };
    })
    .sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));

  const zelf = (await db
    .prepare(
      `SELECT p.id, p.voornaam || ' ' || p.achternaam AS naam FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND ts.bron = 'club' AND p.is_testpersoon = 0 ORDER BY lower(p.voornaam), lower(p.achternaam)`
    )
    .bind(ploeg.guid, seizoen.code)
    .all()).results ?? [];

  return json({
    als,
    ploeg: { guid: ploeg.guid, naam: ploeg.naam, categorie: ploeg.categorie, gevolgd: ploeg.gevolgd === 1 },
    leden: zoek ? gevonden.slice(0, HOOGSTENS_GEVONDEN) : gevonden,
    meer: zoek ? Math.max(0, gevonden.length - HOOGSTENS_GEVONDEN) : 0,
    zelf_toegevoegd: zelf,
  });
}

/** POST /api/admin/leden/toewijzen {team_guid, leden: [rel_guid], als?, uitvoeren?} — eerst een voorstel. */
export async function ledenToewijzen({ db, persoon: beheerder, request, seizoen }) {
  const body = (await leesJson(request)) ?? {};
  const gekozen = Array.isArray(body.leden) ? [...new Set(body.leden.filter((g) => typeof g === 'string' && g))] : [];
  if (!gekozen.length) return fout(400, 'kies minstens één lid');
  if (gekozen.length > HOOGSTENS_TEGELIJK) return fout(400, `kies hoogstens ${HOOGSTENS_TEGELIJK} leden tegelijk`);
  const als = body.als ?? 'SPELER';
  if (!ROLLEN.includes(als)) return fout(400, `als moet een van ${ROLLEN.join(', ')} zijn`);
  const ploeg = await ploegVan(db, String(body.team_guid ?? ''), seizoen.code);
  if (!ploeg) return fout(404, 'die ploeg bestaat niet in dit seizoen');
  if (ploeg.gevolgd !== 1) return fout(409, 'de app volgt deze ploeg niet; vink ze eerst aan bij Ploegen');

  let leden;
  try {
    leden = new Map((await haalLeden(db)).map((l) => [l.relGuid, l]));
  } catch (e) {
    return onbruikbaar(e);
  }
  // Ook wie niet meer actief is: anders maakt de app een tweede fiche met dezelfde sleutel.
  const personen = (await db
    .prepare(`SELECT id, voornaam, achternaam, rel_guid, lid_club, geboortedatum, actief FROM personen WHERE is_testpersoon = 0`)
    .all()).results ?? [];
  const erin = new Set(((await db
    .prepare(als === 'PLOEGV'
      ? `SELECT persoon_id FROM rollen WHERE rol = 'PLOEGV' AND team_guid = ? AND seizoen = ?`
      : `SELECT persoon_id FROM team_spelers WHERE team_guid = ? AND seizoen = ? AND (bij_bond = 1 OR bron = 'club')`)
    .bind(ploeg.guid, seizoen.code)
    .all()).results ?? []).map((r) => r.persoon_id));

  const uit = { nieuw: [], gekend: [], al: [], twijfel: [], inactief: [], geen_speler: [], weg: 0 };
  const opdrachten = [];
  const inPloeg = (id) => (als === 'PLOEGV'
    ? db.prepare(
      `INSERT INTO rollen (persoon_id, rol, team_guid, seizoen, bron) VALUES (?, 'PLOEGV', ?, ?, 'club')
       ON CONFLICT (persoon_id, rol, ifnull(team_guid, ''), ifnull(seizoen, '')) DO NOTHING`
    )
    : db.prepare(
      `INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond) VALUES (?, ?, ?, 'club', 0)
       ON CONFLICT (persoon_id, team_guid, seizoen) DO UPDATE SET bron = 'club'`
    )).bind(id, ploeg.guid, seizoen.code);

  for (const guid of gekozen) {
    const lid = leden.get(guid);
    if (!lid) {
      uit.weg += 1;
      continue;
    }
    if (als === 'SPELER' && !kanSpelen(lid)) {
      uit.geen_speler.push(lid.naam);
      continue;
    }
    const gevonden = zoekPersoon(lid, personen);
    if (gevonden.twijfel) uit.twijfel.push({ naam: lid.naam, reden: gevonden.hoe });
    else if (!gevonden.persoon) {
      const id = nieuwId('p');
      uit.nieuw.push(lid.naam);
      opdrachten.push(schrijfPersoon(db, id, velden(lid)), inPloeg(id));
    } else if (gevonden.persoon.actief !== 1) uit.inactief.push(lid.naam);
    else if (erin.has(gevonden.persoon.id)) uit.al.push(lid.naam);
    else {
      uit.gekend.push(lid.naam);
      if (gevonden.hoe !== 'relguid') {
        // Zoals bij de ophaling: de sleutel van de bond erbij, de eigen naam blijft.
        opdrachten.push(db
          .prepare(
            `UPDATE personen SET rel_guid = ?, naam_vbl = ?, lid_nr = CASE WHEN lid_club IS NULL THEN coalesce(?, lid_nr) ELSE lid_nr END,
                                 gewijzigd = datetime('now') WHERE id = ? AND rel_guid IS NULL`
          )
          .bind(lid.relGuid, lid.naam, lid.lidNr ?? null, gevonden.persoon.id));
      }
      opdrachten.push(inPloeg(gevonden.persoon.id));
    }
  }

  const antwoord = { ploeg: ploeg.naam, als, ...uit };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...antwoord });
  await voerBundelUit(db, opdrachten);
  await logSchrijf(db, {
    soort: 'beheer', wie: beheerder.id, wat: 'leden in een ploeg gezet',
    details: `${ploeg.naam}${als === 'PLOEGV' ? ', als ploegverantwoordelijke' : ''}: ${uit.nieuw.length + uit.gekend.length} toegevoegd, waarvan ${uit.nieuw.length} nieuw in de app`,
  });
  return json({ droogloop: false, ...antwoord });
}
