// Een coach vult zelf zijn ploeg aan (S115, 0.105.0). Gevraagd door Jurgen, 1 januari 2027:
// "een coach moet ook zijn team kunnen vullen met spelers die nog niet aan een team zijn
// toegewezen". Meteen, zonder goedkeuring, en met een bericht aan de coördinator.
//
// Een beheerder werkt met de hele ledenlijst (ledentoewijzen.js). Een coach krijgt enkel wie hij
// nodig heeft: wie als speler aangesloten is, de leeftijd van zijn ploeg heeft en nog in geen enkele
// ploeg zit, met naam en geboortejaar. Wie jonger of ouder is, zet een beheerder erbij.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { voerBundelUit } from '../../lib/bundel.js';
import { velden, zoekPersoon } from '../../lib/ledensync.js';
import { meldPloegwijziging } from '../../lib/ploegwijziging.js';
import { verwittigBundel } from '../../lib/verwittigen.js';
import { nieuwId, schrijfPersoon } from './leden.js';
import { haalLeden, onbruikbaar, pastBij, ploegVan } from './ledentoewijzen.js';
import { ontkoppelSpeler } from './persoon.js';

export const RECHT = 'team.spelers.toevoegen';
export const HOOGSTENS_TEGELIJK = 30;

/** De ploeg, of waarom het niet mag. Zonder recht op deze ploeg zeggen we niet of ze bestaat. */
async function ploegVoor({ db, rechten, seizoen }, guid) {
  if (!rechten.mag(RECHT, guid)) return { nee: fout(403, 'geen recht op deze ploeg') };
  const ploeg = await ploegVan(db, guid, seizoen.code);
  if (!ploeg) return { nee: fout(404, 'die ploeg bestaat niet in dit seizoen') };
  if (ploeg.gevolgd !== 1) return { nee: fout(409, 'de app volgt deze ploeg niet. Vraag het aan een beheerder') };
  return { ploeg };
}

/** Wie kan erbij? `vrij`: per sleutel van de bond het lid en de persoon in de app. `moeilijk`: voor een beheerder. */
async function wieKan(db, ploeg, seizoen) {
  const [leden, personen, bezet] = await Promise.all([
    haalLeden(db),
    db.prepare(`SELECT id, voornaam, achternaam, rel_guid, lid_club, geboortedatum, actief FROM personen WHERE is_testpersoon = 0`).all(),
    db.prepare(`SELECT DISTINCT persoon_id FROM team_spelers WHERE seizoen = ? AND (bij_bond = 1 OR bron = 'club')`).bind(seizoen).all(),
  ]);
  const inPloeg = new Set((bezet.results ?? []).map((r) => r.persoon_id));
  const vrij = new Map();
  let moeilijk = 0;
  for (const lid of leden) {
    if (lid.registratie.soort !== 'speler' || lid.ploegen.length || !pastBij(ploeg.categorie, lid.cat)) continue;
    const { persoon, hoe, twijfel } = zoekPersoon(lid, personen.results ?? []);
    if (persoon && inPloeg.has(persoon.id)) continue;
    // Twee mensen die op elkaar lijken, of iemand die op te verwijderen staat.
    if (twijfel || (persoon && persoon.actief !== 1)) moeilijk += 1;
    else vrij.set(lid.relGuid, { lid, persoon: persoon ?? null, hoe });
  }
  return { vrij, moeilijk };
}

/** GET /api/admin/leden/vrij?team=… */
export async function vrijeSpelers(ctx) {
  const { db, request, seizoen } = ctx;
  const { ploeg, nee } = await ploegVoor(ctx, new URL(request.url).searchParams.get('team') ?? '');
  if (nee) return nee;
  let kan;
  try {
    kan = await wieKan(db, ploeg, seizoen.code);
  } catch (e) {
    return onbruikbaar(e);
  }
  const zelf = await db
    .prepare(
      `SELECT p.id, trim(p.voornaam || ' ' || p.achternaam) AS naam FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND ts.bron = 'club' AND ts.bij_bond = 0 AND p.is_testpersoon = 0 ORDER BY lower(p.voornaam), lower(p.achternaam)`
    )
    .bind(ploeg.guid, seizoen.code)
    .all();
  return json({
    ploeg: ploeg.naam,
    spelers: [...kan.vrij].map(([rel_guid, { lid }]) => ({ rel_guid, naam: lid.naam, jaar: velden(lid).geboortedatum?.slice(0, 4) ?? null })).sort((a, b) => a.naam.localeCompare(b.naam, 'nl')),
    moeilijk: kan.moeilijk,
    zelf_toegevoegd: zelf.results ?? [],
  });
}

/** POST /api/admin/leden/vrij { team_guid, leden: [rel_guid], uitvoeren? } — eerst een overzicht. */
export async function vrijeSpelersToevoegen(ctx) {
  const { db, persoon, request, seizoen } = ctx;
  const body = (await leesJson(request)) ?? {};
  const { ploeg, nee } = await ploegVoor(ctx, String(body.team_guid ?? ''));
  if (nee) return nee;
  const gekozen = Array.isArray(body.leden) ? [...new Set(body.leden.filter((g) => typeof g === 'string' && g))] : [];
  if (!gekozen.length) return fout(400, 'kies minstens één speler');
  if (gekozen.length > HOOGSTENS_TEGELIJK) return fout(400, `kies hoogstens ${HOOGSTENS_TEGELIJK} spelers tegelijk`);
  // Alles opnieuw nakijken: wat het scherm toonde, kan intussen anders zijn of verzonnen.
  let kan;
  try {
    kan = await wieKan(db, ploeg, seizoen.code);
  } catch (e) {
    return onbruikbaar(e);
  }
  const erbij = gekozen.map((g) => kan.vrij.get(g)).filter(Boolean);
  if (body.uitvoeren !== true) return json({ droogloop: true, ploeg: ploeg.naam, erbij: erbij.map((x) => x.lid.naam), niet: gekozen.length - erbij.length });

  const voorheen = await db.prepare(`SELECT 1 AS ja FROM team_spelers WHERE team_guid = ? AND seizoen = ? AND (bij_bond = 1 OR bron = 'club')`).bind(ploeg.guid, seizoen.code).first();
  try {
    await voerBundelUit(db, erbij.flatMap(({ lid, persoon: p, hoe }) => [
      ...(!p ? [schrijfPersoon(db, nieuwId('p'), velden(lid))] : hoe === 'relguid' ? [] : [db
        .prepare(`UPDATE personen SET rel_guid = ?, naam_vbl = ?, lid_nr = CASE WHEN lid_club IS NULL THEN coalesce(?, lid_nr) ELSE lid_nr END, gewijzigd = datetime('now') WHERE id = ? AND rel_guid IS NULL`)
        .bind(lid.relGuid, lid.naam, lid.lidNr ?? null, p.id)]),
      // In de opdracht zelf: twee coaches kunnen op hetzelfde moment dezelfde speler kiezen.
      db.prepare(
        `INSERT INTO team_spelers (persoon_id, team_guid, seizoen, bron, bij_bond)
         SELECT p.id, ?1, ?2, 'club', 0 FROM personen p WHERE p.rel_guid = ?3 AND p.is_testpersoon = 0 
            AND NOT EXISTS (SELECT 1 FROM team_spelers x WHERE x.persoon_id = p.id AND x.seizoen = ?2 AND (x.bij_bond = 1 OR x.bron = 'club'))
         ON CONFLICT (persoon_id, team_guid, seizoen) DO UPDATE SET bron = 'club'`
      ).bind(ploeg.guid, seizoen.code, lid.relGuid),
    ]));
  } catch (e) {
    // De sleutel van de bond is uniek: iemand anders zette deze speler net in de app.
    if (!/UNIQUE/i.test(String(e?.message))) throw e;
    return fout(409, 'iemand anders voegde net ook spelers toe. Kijk de lijst opnieuw na');
  }
  const nu = new Set(((await db
    .prepare(`SELECT p.rel_guid FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id AND p.is_testpersoon = 0 WHERE ts.team_guid = ? AND ts.seizoen = ? AND ts.bron = 'club'`)
    .bind(ploeg.guid, seizoen.code)
    .all()).results ?? []).map((r) => r.rel_guid));
  const gelukt = erbij.filter((x) => nu.has(x.lid.relGuid)).map((x) => x.lid.naam);
  if (gelukt.length) {
    await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'speler zelf in de ploeg gezet', details: `${ploeg.naam}: ${gelukt.length} toegevoegd door de begeleiding` });
    await meld(ctx, ploeg, { bij: gelukt }, { begeleiding: Boolean(voorheen) });
  }
  return json({ droogloop: false, ploeg: ploeg.naam, erbij: gelukt, niet: gekozen.length - gelukt.length });
}

/** POST /api/admin/leden/vrij/weg { team_guid, persoon_id } — enkel wie met de hand toegevoegd werd. */
export async function vrijeSpelerWeg(ctx) {
  const body = (await leesJson(ctx.request)) ?? {};
  const { ploeg, nee } = await ploegVoor(ctx, String(body.team_guid ?? ''));
  if (nee) return nee;
  const uit = await ontkoppelSpeler(ctx, { persoon_id: String(body.persoon_id ?? ''), team_guid: ploeg.guid });
  if (uit.nee) return uit.nee;
  await meld(ctx, ploeg, { weg: [uit.naam] }, { begeleiding: false });
  return json({ ok: true, naam: uit.naam });
}

/** De coördinator van de ploeg hoort het, of elke clubbeheerder als er geen is. De rest van de begeleiding zoals altijd. */
async function meld(ctx, ploeg, { bij = [], weg = [] }, { begeleiding }) {
  const { db, persoon, seizoen } = ctx;
  const { results = [] } = await db
    .prepare(
      `SELECT DISTINCT r.persoon_id AS id, r.rol FROM rollen r JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
        WHERE r.rol = 'ADMIN' OR (r.rol IN ('COORD', 'COACH', 'PLOEGV') AND r.team_guid = ? AND r.seizoen = ?)`
    )
    .bind(ploeg.guid, seizoen.code)
    .all();
  const met = (rollen) => results.filter((r) => rollen.includes(r.rol)).map((r) => r.id);
  // Wie al het gewone bericht over zijn ploeg krijgt, krijgt er geen tweede.
  const al = begeleiding || weg.length ? met(['COACH', 'PLOEGV']) : [];
  const coord = met(['COORD']);
  const wie = `${persoon.voornaam ?? ''} ${persoon.achternaam ?? ''}`.trim();
  const zin = bij.length ? `${wie} zette in ${ploeg.naam}: ${bij.join(', ')}.` : `${wie} haalde uit ${ploeg.naam}: ${weg.join(', ')}.`;
  const aan = (coord.length ? coord : met(['ADMIN'])).filter((id) => id !== persoon.id && !al.includes(id));
  await verwittigBundel(ctx, [...new Set(aan)].map((persoon_id) => ({
    persoon_id,
    onderwerp: `${ploeg.naam}: ${bij.length ? 'speler toegevoegd' : 'speler weggehaald'}`,
    inhoud: `${zin}\n\nKlopt dat niet? Je ziet de spelers bij Ploegen.`,
    kort: zin.slice(0, 180),
  })), { soort: 'ploeg' }).catch(() => null);
  if (begeleiding) await meldPloegwijziging(ctx, [{ guid: ploeg.guid, naam: ploeg.naam, bij, weg }]);
}
