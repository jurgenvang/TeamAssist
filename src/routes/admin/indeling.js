// De ploegindeling van volgend seizoen (C45, 0.93.0).
//
// Een voorbereiding, los van de bond: de ploegen van volgend seizoen bestaan daar nog
// niet. De clubbeheerder maakt ze, en zet samen met de coördinatoren iedereen op zijn
// plaats. Een coördinator doet dat enkel voor wie nu bij zijn ploegen speelt (Jurgen,
// 28 december 2026).
//
// Tot een ploeg bekendgemaakt is, ziet geen enkel lid er iets van. Daarna wijzigt enkel
// nog de clubbeheerder, en krijgt wie van ploeg verandert meteen bericht: anders vertelt
// de app stil iets anders dan gisteren.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { isHuidigSeizoen } from '../../lib/seizoen.js';
import { volgendSeizoen } from '../../lib/seizoensgrens.js';
import { verwittigBundel } from '../../lib/verwittigen.js';
import { MINSTENS_DAGEN, SPEELT, gevraagden, isOpen, vraagVan } from '../../lib/blijven.js';
import { brusselDatum, plusDagen } from '../../lib/klok.js';

export const RECHT = 'team.indeling.beheren';
export const HOOGSTENS_TEGELIJK = 100;

const alles = (ctx) => ctx.rechten.ploegenMet(RECHT) === '*';
const eigen = (ctx) => {
  const van = ctx.rechten.ploegenMet(RECHT);
  return van === '*' ? null : van;
};
/** Enkel vanuit het seizoen van nu: anders verdeelt de coördinator van vorig jaar de ploegen van dit jaar. */
const magNiet = async (ctx) => {
  if (eigen(ctx)?.length === 0) return fout(403, 'je hebt daar geen recht op');
  return (await isHuidigSeizoen(ctx.db, ctx.seizoen)) ? null : fout(409, 'dat kan enkel vanuit het huidige seizoen');
};

const ploegenVan = async (db, seizoen) => (
  await db
    .prepare(
      `SELECT p.id, p.naam, p.bekend_op, count(q.id) AS aantal FROM indeling_ploegen p
         LEFT JOIN indeling_spelers i ON i.ploeg_id = p.id
         LEFT JOIN personen q ON q.id = i.persoon_id AND q.actief = 1 AND q.is_testpersoon = 0
        WHERE p.seizoen = ? GROUP BY p.id ORDER BY p.naam`
    )
    .bind(seizoen)
    .all()
).results ?? [];

/** Wie deze beheerder of coördinator mag plaatsen: { id, naam, jaar, nu: [guid], ploeg_id }. */
async function spelersVoor(ctx, volgend, guids = null) {
  const rijen = (
    await ctx.db
      .prepare(
        `SELECT p.id, trim(coalesce(p.voornaam, '') || ' ' || coalesce(p.achternaam, '')) AS naam, substr(p.geboortedatum, 1, 4) AS jaar, i.ploeg_id,
                (SELECT json_group_array(ts.team_guid) FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.seizoen = ?1 AND ${SPEELT}) AS nu
           FROM personen p LEFT JOIN indeling_spelers i ON i.persoon_id = p.id AND i.seizoen = ?2
          WHERE p.actief = 1 AND p.is_testpersoon = 0
            AND (?3 IS NULL OR EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.seizoen = ?1 AND ${SPEELT}
                                          AND ts.team_guid IN (SELECT value FROM json_each(?3))))
          ORDER BY lower(p.voornaam), lower(p.achternaam)`
      )
      .bind(ctx.seizoen.code, volgend, guids && JSON.stringify(guids))
      .all()
  ).results ?? [];
  return rijen.map((r) => ({ ...r, nu: JSON.parse(r.nu) }));
}

/**
 * Wie blijft er (S77, 0.99.0)? Een coördinator ziet enkel zijn eigen ploegen, zoals bij de
 * spelers. `mensen` telt en toont ook de coaches: die staan niet in de indeling zelf.
 */
async function blijfStand(db, seizoen, volgend, guids) {
  const vandaag = brusselDatum();
  const datums = { vroegst: plusDagen(vandaag, MINSTENS_DAGEN), laatst: `${Number(seizoen.code.slice(0, 4)) + 1}-06-30`, vandaag };
  const vraag = await vraagVan(db, volgend.code);
  if (!vraag) return { gesteld: false, ...datums };
  const mensen = (await gevraagden(db, seizoen.code, volgend.code)).filter((w) => !guids || w.ploegen.some((g) => guids.includes(g)));
  return {
    gesteld: true, ...datums, tot: vraag.tot, open: isOpen(vraag, vandaag), herinnerd_op: vraag.herinnerd_op,
    mensen: mensen.map(({ id, naam, als, ploegen, antwoord }) => ({ id, naam, als, ploegen, antwoord })),
  };
}

/** GET /api/admin/indeling — de ploegen van volgend seizoen, en wie je mag plaatsen. */
export async function indelingTonen(ctx) {
  const weiger = await magNiet(ctx);
  if (weiger) return weiger;
  const { db, seizoen } = ctx;
  const volgend = volgendSeizoen(seizoen.code);
  if (!volgend) return fout(409, 'van dit seizoen is het volgende niet af te leiden');
  const guids = eigen(ctx);
  const [ploegen, spelers, nu, blijf] = await Promise.all([
    ploegenVan(db, volgend.code),
    spelersVoor(ctx, volgend.code, guids),
    db.prepare(`SELECT guid, coalesce(naam_kort, naam) AS naam FROM teams WHERE seizoen = ? AND gevolgd = 1 ORDER BY categorie, naam`).bind(seizoen.code).all(),
    blijfStand(db, seizoen, volgend, guids),
  ]);
  return json({
    seizoen: volgend,
    blijf,
    alles: alles(ctx),
    beheren: ctx.rechten.mag('systeem.beheren'),
    ploegen,
    nu: (nu.results ?? []).filter((t) => !guids || guids.includes(t.guid)),
    spelers,
  });
}

/** POST /api/admin/indeling/ploegen { doe: 'overnemen' | 'nieuw' | 'naam' | 'weg', naam?, id? } — enkel de clubbeheerder. */
export async function indelingPloegen(ctx) {
  const weiger = await magNiet(ctx);
  if (weiger) return weiger;
  const { db, seizoen, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const volgend = volgendSeizoen(seizoen.code);
  if (!volgend) return fout(409, 'van dit seizoen is het volgende niet af te leiden');
  const naam = String(body.naam ?? '').trim().slice(0, 60);
  const klaar = async (wat, details) => {
    await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat, details });
    return json({ ploegen: await ploegenVan(db, volgend.code) });
  };
  if (body.doe === 'overnemen') {
    await db
      .prepare(`INSERT OR IGNORE INTO indeling_ploegen (seizoen, naam) SELECT ?1, coalesce(naam_kort, naam) FROM teams WHERE seizoen = ?2 AND gevolgd = 1`)
      .bind(volgend.code, seizoen.code)
      .run();
    return klaar('ploegen van volgend seizoen overgenomen', volgend.code);
  }
  if (['nieuw', 'naam'].includes(body.doe) && !naam) return fout(400, 'geef de ploeg een naam');
  const bestaat = async () => db.prepare(`SELECT id FROM indeling_ploegen WHERE seizoen = ? AND lower(naam) = lower(?)`).bind(volgend.code, naam).first('id');
  if (body.doe === 'nieuw') {
    if (await bestaat()) return fout(409, 'die ploeg bestaat al');
    await db.prepare(`INSERT INTO indeling_ploegen (seizoen, naam) VALUES (?, ?)`).bind(volgend.code, naam).run();
    return klaar('ploeg voor volgend seizoen gemaakt', naam);
  }
  const ploeg = (await ploegenVan(db, volgend.code)).find((p) => p.id === Number(body.id));
  if (!ploeg) return fout(404, 'die ploeg bestaat niet');
  if (body.doe === 'naam') {
    const ander = await bestaat();
    if (ander && ander !== ploeg.id) return fout(409, 'die ploeg bestaat al');
    await db.prepare(`UPDATE indeling_ploegen SET naam = ? WHERE id = ?`).bind(naam, ploeg.id).run();
    return klaar('ploeg voor volgend seizoen hernoemd', `${ploeg.naam} → ${naam}`);
  }
  if (body.doe === 'weg') {
    // Zo verdwijnt er nooit stil iemand uit de indeling.
    if (ploeg.aantal) return fout(409, `zet eerst de ${ploeg.aantal === 1 ? 'speler' : `${ploeg.aantal} spelers`} van ${ploeg.naam} ergens anders`);
    await db.prepare(`DELETE FROM indeling_ploegen WHERE id = ? AND NOT EXISTS (SELECT 1 FROM indeling_spelers i JOIN personen p ON p.id = i.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0 WHERE i.ploeg_id = indeling_ploegen.id)`).bind(ploeg.id).run();
    return klaar('ploeg voor volgend seizoen geschrapt', ploeg.naam);
  }
  return fout(400, 'onbekende vraag');
}

/** Wat een speler (of zijn ouders) krijgt. Met zijn naam: een ouder kan er meer dan één hebben. */
export const tekstIndeling = (voornaam, ploeg, seizoen, gewijzigd = false) => ({
  onderwerp: gewijzigd ? `Andere ploeg voor volgend seizoen: ${voornaam}` : `Ploeg voor volgend seizoen: ${voornaam}`,
  inhoud: gewijzigd
    ? `De indeling voor ${seizoen} is gewijzigd. ${voornaam} speelt dan bij ${ploeg}.\n\nVragen? Neem contact op met de club.`
    : `De ploegen voor ${seizoen} zijn bekend. ${voornaam} speelt dan bij ${ploeg}.\n\nVragen? Neem contact op met de club.`,
  kort: `${voornaam} speelt volgend seizoen bij ${ploeg}`,
  vrij: ploeg,
});

/** De app houdt de indeling, ook als een bericht niet vertrekt. */
const stuur = (ctx, berichten) =>
  (berichten.length
    ? verwittigBundel(ctx, berichten, { soort: 'indeling' }).catch((e) => ({ verstuurd: 0, uitgesteld: 0, niet: berichten.length, reden: String(e?.message ?? e) }))
    : null);

/** POST /api/admin/indeling/plaats { personen: [id], ploeg_id|null } — iemand in een ploeg zetten, of eruit. */
export async function indelingPlaats(ctx) {
  const weiger = await magNiet(ctx);
  if (weiger) return weiger;
  const { db, seizoen, persoon } = ctx;
  const volgend = volgendSeizoen(seizoen.code);
  if (!volgend) return fout(409, 'van dit seizoen is het volgende niet af te leiden');
  const body = (await leesJson(ctx.request)) ?? {};
  const ids = [...new Set((Array.isArray(body.personen) ? body.personen : []).map(String))];
  if (!ids.length) return fout(400, 'kies minstens iemand');
  if (ids.length > HOOGSTENS_TEGELIJK) return fout(400, `kies hoogstens ${HOOGSTENS_TEGELIJK} personen tegelijk`);
  const ploegen = await ploegenVan(db, volgend.code);
  const doel = body.ploeg_id == null ? null : ploegen.find((p) => p.id === Number(body.ploeg_id));
  if (doel === undefined) return fout(404, 'die ploeg bestaat niet');
  const mogelijk = new Map((await spelersVoor(ctx, volgend.code, eigen(ctx))).map((s) => [s.id, s]));
  // Alles of niets: een halve verschuiving zie je niet op het scherm.
  if (ids.some((id) => !mogelijk.has(id))) return fout(403, 'dat kan enkel voor spelers van je eigen ploegen');
  const anders = ids.map((id) => mogelijk.get(id)).filter((s) => s.ploeg_id !== (doel?.id ?? null));
  const bekend = new Set(ploegen.filter((p) => p.bekend_op).map((p) => p.id));
  if (!alles(ctx) && anders.some((s) => bekend.has(doel?.id) || bekend.has(s.ploeg_id))) {
    return fout(409, 'die ploeg is al bekendgemaakt; vraag het aan de clubbeheerder');
  }
  if (anders.length) {
    const lijst = JSON.stringify(anders.map((s) => s.id));
    await (doel
      ? db
          .prepare(
            `INSERT INTO indeling_spelers (seizoen, persoon_id, ploeg_id, door) SELECT ?1, value, ?2, ?3 FROM json_each(?4) WHERE 1
             ON CONFLICT (seizoen, persoon_id) DO UPDATE SET ploeg_id = excluded.ploeg_id, door = excluded.door, gewijzigd = datetime('now')`
          )
          .bind(volgend.code, doel.id, persoon.id, lijst)
          .run()
      : db.prepare(`DELETE FROM indeling_spelers WHERE seizoen = ? AND persoon_id IN (SELECT value FROM json_each(?))`).bind(volgend.code, lijst).run());
    await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'indeling volgend seizoen', details: `${anders.length} naar ${doel?.naam ?? 'geen ploeg'}: ${anders.map((s) => s.id).join(', ')}`.slice(0, 900) });
  }
  const berichten = doel?.bekend_op ? await stuur(ctx, await berichtenVoor(db, volgend, anders.map((s) => s.id), true)) : null;
  return json({ gezet: anders.length, berichten, ploegen: await ploegenVan(db, volgend.code) });
}

async function berichtenVoor(db, volgend, ids, gewijzigd) {
  const rijen = (
    await db
      .prepare(
        `SELECT p.id, p.voornaam, q.naam AS ploeg FROM indeling_spelers i JOIN personen p ON p.id = i.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
           JOIN indeling_ploegen q ON q.id = i.ploeg_id WHERE i.seizoen = ? AND i.persoon_id IN (SELECT value FROM json_each(?))`
      )
      .bind(volgend.code, JSON.stringify(ids))
      .all()
  ).results ?? [];
  return rijen.map((r) => ({ persoon_id: r.id, ...tekstIndeling(r.voornaam, r.ploeg, volgend.naam, gewijzigd) }));
}

/** POST /api/admin/indeling/bekend { id | alles: true, bekend, uitvoeren? } — standaard een droogloop. Enkel de clubbeheerder. */
export async function indelingBekend(ctx) {
  const weiger = await magNiet(ctx);
  if (weiger) return weiger;
  const { db, seizoen, persoon } = ctx;
  const volgend = volgendSeizoen(seizoen.code);
  if (!volgend) return fout(409, 'van dit seizoen is het volgende niet af te leiden');
  const body = (await leesJson(ctx.request)) ?? {};
  const aan = body.bekend !== false;
  const kan = (await ploegenVan(db, volgend.code)).filter((p) => (body.alles === true || p.id === Number(body.id)) && Boolean(p.bekend_op) !== aan);
  // Samen bekendmaken slaat een lege ploeg over: anders krijgt wie je er later in zet meteen
  // bericht, terwijl je nog aan het schuiven bent.
  const kies = body.alles === true && aan ? kan.filter((p) => p.aantal) : kan;
  if (!kies.length) return fout(404, aan ? 'er is geen ploeg om bekend te maken' : 'die ploeg is nog niet bekendgemaakt');
  const ids = JSON.stringify(kies.map((p) => p.id));
  const wie = aan
    ? ((await db.prepare(`SELECT i.persoon_id FROM indeling_spelers i WHERE i.ploeg_id IN (SELECT value FROM json_each(?))`).bind(ids).all()).results ?? []).map((r) => r.persoon_id)
    : [];
  const berichten = await berichtenVoor(db, volgend, wie, false);
  // Wie nu speelt en nog nergens staat: die ziet niets, en vraagt zich af waarom. Behalve wie stopt.
  const zonder = (
    await db
      .prepare(
        `SELECT count(DISTINCT p.id) AS n FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
           JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen AND t.gevolgd = 1
          WHERE ts.seizoen = ?1 AND ${SPEELT} AND NOT EXISTS (SELECT 1 FROM indeling_spelers i WHERE i.seizoen = ?2 AND i.persoon_id = p.id)
            AND NOT EXISTS (SELECT 1 FROM blijfantwoorden b WHERE b.seizoen = ?2 AND b.persoon_id = p.id AND b.als = 'speler' AND b.antwoord = 'nee')`
      )
      .bind(seizoen.code, volgend.code)
      .first('n')
  );
  const plan = { ploegen: kies.map((p) => p.naam), leeg: kan.filter((p) => !p.aantal).map((p) => p.naam), mensen: berichten.length, zonder, voorbeeld: berichten[0] ?? null };
  if (body.uitvoeren !== true) return json({ droogloop: true, ...plan });
  const uit = await db
    .prepare(`UPDATE indeling_ploegen SET bekend_op = ${aan ? "datetime('now')" : 'NULL'} WHERE id IN (SELECT value FROM json_each(?)) AND bekend_op IS ${aan ? 'NULL' : 'NOT NULL'}`)
    .bind(ids)
    .run();
  // Twee beheerders tegelijk: enkel wie het echt omzette, verstuurt.
  if (!uit.meta?.changes) return fout(409, 'dat is intussen al gebeurd');
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: aan ? 'indeling volgend seizoen bekendgemaakt' : 'indeling volgend seizoen weer verborgen', details: kies.map((p) => p.naam).join(', ') });
  return json({ droogloop: false, ...plan, berichten: await stuur(ctx, berichten) });
}

/** Voor het Overzicht: de bekendgemaakte ploeg van deze mensen, [{ persoon_id, ploeg }]. */
export async function ploegVolgendSeizoen(db, personen, seizoen) {
  const volgend = volgendSeizoen(seizoen);
  if (!volgend || !personen.length) return null;
  const rijen = (
    await db
      .prepare(
        `SELECT i.persoon_id, q.naam AS ploeg FROM indeling_spelers i JOIN indeling_ploegen q ON q.id = i.ploeg_id AND q.bekend_op IS NOT NULL
          WHERE i.seizoen = ? AND i.persoon_id IN (SELECT value FROM json_each(?))`
      )
      .bind(volgend.code, JSON.stringify(personen))
      .all()
  ).results ?? [];
  return rijen.length ? { seizoen: volgend.naam, wie: rijen } : null;
}
