// Blijf je volgend seizoen (S77, 0.99.0)?
//
// De clubbeheerder stelt één vraag per jaar, met een laatste dag. Elke speler en elke coach
// van dit seizoen antwoordt, of een ouder voor zijn kind. Wie speelt én coacht, krijgt twee
// vragen: stoppen met het ene is niet stoppen met het andere.
//
// Wie niet antwoordt, krijgt vanzelf één herinnering, een week voor de laatste dag. De
// antwoorden staan enkel bij de ploegindeling: een ploeggenoot of een andere ouder ziet ze niet.

import { brusselDatum, brusselMoment, dagTekst, plusDagen } from './klok.js';
import { alsTijd } from './maildienst.js';
import { actiefSeizoen } from './seizoen.js';
import { volgendSeizoen } from './seizoensgrens.js';
import { verwittigBundel } from './verwittigen.js';

/** Wie echt in een ploeg speelt: een rij van de bond of door de club gezet. */
export const SPEELT = `(ts.bij_bond = 1 OR ts.bron = 'club')`;
export const ANTWOORDEN = ['ja', 'nee', 'twijfel'];
/** Zo lang moet er minstens tijd zijn: anders valt de herinnering samen met de vraag. */
export const MINSTENS_DAGEN = 7;
const HERINNER_VOORAF = 7;
const NA_DE_VRAAG = 3;

/** De vraag over dit (volgende) seizoen, of null: { seizoen, tot, gesteld, herinnerd_op }. */
export const vraagVan = (db, seizoen) =>
  db.prepare(`SELECT seizoen, tot, date(gesteld) AS gesteld, herinnerd_op FROM blijfvragen WHERE seizoen = ?`).bind(seizoen).first();

export const isOpen = (vraag, vandaag = brusselDatum()) => Boolean(vraag) && vandaag <= vraag.tot;

/**
 * Wie de vraag krijgt, met zijn antwoord: [{ id, voornaam, naam, als, ploegen: [guid], antwoord }].
 * @param {string[]|null} [ids]  enkel deze mensen
 */
export async function gevraagden(db, seizoen, volgend, ids = null) {
  const rijen = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, trim(coalesce(p.voornaam, '') || ' ' || coalesce(p.achternaam, '')) AS naam, x.als,
                json_group_array(DISTINCT x.team_guid) AS ploegen, b.antwoord
           FROM (SELECT ts.persoon_id, 'speler' AS als, ts.team_guid FROM team_spelers ts WHERE ts.seizoen = ?1 AND ${SPEELT}
                 UNION SELECT r.persoon_id, 'coach', r.team_guid FROM rollen r WHERE r.seizoen = ?1 AND r.rol = 'COACH') x
           JOIN personen p ON p.id = x.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
           JOIN teams t ON t.guid = x.team_guid AND t.seizoen = ?1 AND t.gevolgd = 1
           LEFT JOIN blijfantwoorden b ON b.seizoen = ?2 AND b.persoon_id = p.id AND b.als = x.als
          WHERE ?3 IS NULL OR p.id IN (SELECT value FROM json_each(?3))
          GROUP BY p.id, x.als ORDER BY lower(p.voornaam), lower(p.achternaam), x.als DESC`
      )
      .bind(seizoen, volgend, ids && JSON.stringify(ids))
      .all()
  ).results ?? [];
  return rijen.map((r) => ({ ...r, ploegen: JSON.parse(r.ploegen) }));
}

/** Voor het Overzicht: de open vraag voor deze mensen, of null. Eén kleine leesbeurt zolang er geen vraag is. */
export async function blijfVoor(db, seizoen, ids, vandaag = brusselDatum()) {
  const volgend = volgendSeizoen(seizoen);
  const vraag = volgend && (await vraagVan(db, volgend.code));
  if (!isOpen(vraag, vandaag)) return null;
  const wie = (await gevraagden(db, seizoen, volgend.code, ids)).map(({ id, als, antwoord }) => ({ id, als, antwoord }));
  return wie.length ? { seizoen: volgend.naam, tot: vraag.tot, wie } : null;
}

/** Met de naam erin: een ouder kan er meer dan één kind hebben. */
export const tekstBlijf = (voornaam, seizoen, tot, herinnering = false) => ({
  onderwerp: herinnering ? `Nog geen antwoord: blijft ${voornaam} volgend seizoen?` : `Blijft ${voornaam} volgend seizoen?`,
  inhoud: `De club bereidt ${seizoen} voor en wil graag weten of ${voornaam} blijft.\n\n`
    + `Antwoord in de app, bij Overzicht: blijft, stopt of weet het nog niet. Dat kan tot en met ${dagTekst(tot)}.\n\n`
    + 'Zo weet de club op tijd hoeveel ploegen ze kan maken.',
  kort: `Blijft ${voornaam} volgend seizoen? Antwoord tot en met ${dagTekst(tot)}`,
});

/** Eén bericht per persoon, ook voor wie speelt en coacht. */
export function berichtenBlijf(wie, seizoen, tot, herinnering = false) {
  // Wacht een mail op de daggrens, dan heeft ze na de laatste dag geen zin meer.
  const geldigTot = alsTijd(brusselMoment(plusDagen(tot, 1), '00:00'));
  const per = new Map(wie.map((w) => [w.id, w.voornaam]));
  return [...per].map(([id, voornaam]) => ({ persoon_id: id, ...tekstBlijf(voornaam, seizoen, tot, herinnering), geldigTot }));
}

/** Is het vandaag tijd voor de herinnering? Ook later nog, als de taak een dag niet liep. */
export const herinnertijd = (vraag, vandaag) => isOpen(vraag, vandaag) && !vraag.herinnerd_op
  && vandaag >= plusDagen(vraag.tot, -HERINNER_VOORAF) && vandaag >= plusDagen(vraag.gesteld, NA_DE_VRAAG);

/** Stuurt de herinnering naar wie niet antwoordde. Eerst vastleggen, dan sturen: nooit twee keer. */
export async function stuurHerinnering(ctx, volgend, vraag, vandaag) {
  const { db, seizoen } = ctx;
  const vast = await db
    .prepare(`UPDATE blijfvragen SET herinnerd_op = ?1 WHERE seizoen = ?2 AND herinnerd_op IS ?3`)
    .bind(vandaag, volgend.code, vraag.herinnerd_op)
    .run();
  if (!vast.meta?.changes) return null;
  const zonder = (await gevraagden(db, seizoen.code, volgend.code)).filter((w) => !w.antwoord);
  const berichten = berichtenBlijf(zonder, volgend.naam, vraag.tot, true);
  return berichten.length ? verwittigBundel(ctx, berichten, { soort: 'indeling' }) : { verstuurd: 0, uitgesteld: 0, niet: 0 };
}

/** Elke dag (planner.js). */
export async function herinnerBlijven(ctx, { nu = new Date() } = {}) {
  // Het actieve seizoen, niet wat er toevallig in ctx staat: de vraag gaat over wat erna komt.
  const seizoen = await actiefSeizoen(ctx.db);
  const volgend = volgendSeizoen(seizoen?.code);
  const vraag = volgend && (await vraagVan(ctx.db, volgend.code));
  const vandaag = brusselDatum(nu);
  if (!herinnertijd(vraag, vandaag)) return { herinnerd: 0 };
  const uit = await stuurHerinnering({ ...ctx, seizoen }, volgend, vraag, vandaag);
  return { herinnerd: uit?.omgeleid ?? uit?.verstuurd ?? 0, uitgesteld: uit?.uitgesteld ?? 0, niet: uit?.niet ?? 0 };
}
