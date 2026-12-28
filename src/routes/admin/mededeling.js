// Belangrijk nieuws plaatsen (0.28.0, uit YOAssist).
//
// Tot 0.93.0 één tegelijk: een nieuwe haalde de vorige weg. Nu enkele naast elkaar (C52),
// en aan meer dan één ploeg. De beheerder kiest de doelgroep (doelgroep.js); wie daarin zit
// en een account heeft,
// krijgt ze ook als bericht. Zoals overal waar iets de deur uitgaat: eerst
// een droogloop — dit kan naar de hele club tegelijk gaan, een verkeerde klik
// is hier duurder dan elders.

import { json, fout, leesJson } from '../../lib/http.js';
import { DOELGROEPEN, inDoelgroep, ontvangers } from '../../lib/doelgroep.js';
import { vertaal } from '../../../public/js/vertaal.js';
import { pushNaarToestellen, verwittigVelen } from '../../lib/verwittigen.js';
import { logSchrijf } from '../../lib/logboek.js';
import { korteRegel } from '../berichten.js';
import { instellingLezen } from './instellingen.js';

/** Meer dan dit tegelijk leest niemand, en op een telefoon duwt het de agenda van het scherm. */
export const TEGELIJK = 4;
const LOOPT = `actief = 1 AND geldig_tot > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

/** GET /api/admin/mededeling — wat er nu staat, met hoeveel mensen het wegklikten. */
export async function mededelingHuidige(ctx) {
  const { results = [] } = await ctx.db
    .prepare(
      `SELECT m.id, m.tekst, m.link, m.link_tekst, m.doelgroep, m.geldig_tot, m.gezet_op, coalesce(m.ploegen, json_array(m.team_guid)) AS ploegen,
              (SELECT count(*) FROM mededeling_gezien g WHERE g.mededeling_id = m.id) AS weggeklikt
         FROM mededelingen m WHERE ${LOOPT} ORDER BY m.id DESC`
    )
    .all();
  return json({ mededelingen: results.map((m) => ({ ...m, ploegen: JSON.parse(m.ploegen).filter(Boolean) })) });
}

/**
 * Wat de beheerder invulde, nagekeken. Geeft { fout } of de genormaliseerde
 * velden terug.
 */
export function keurMededelingGoed(body, nu = new Date()) {
  const tekst = String(body?.tekst ?? '').trim();
  if (tekst.length < 3) return { fout: 'Schrijf wat je wil meedelen.' };
  if (tekst.length > 500) return { fout: 'Houd het kort: een banner van vijf regels leest niemand.' };

  const tot = new Date(String(body?.geldig_tot ?? ''));
  if (Number.isNaN(tot.getTime())) return { fout: 'Geef aan tot wanneer dit getoond moet worden.' };
  if (tot <= nu) return { fout: 'Die einddatum ligt in het verleden.' };

  const link = String(body?.link ?? '').trim() || null;
  if (link && !/^https?:\/\//.test(link)) return { fout: 'Een link begint met http:// of https://.' };

  const doelgroep = body?.doelgroep ?? 'iedereen';
  if (!DOELGROEPEN.includes(doelgroep)) return { fout: `doelgroep moet een van ${DOELGROEPEN.join(', ')} zijn` };
  const gekozen = Array.isArray(body?.ploegen) ? body.ploegen : [body?.team_guid];
  const ploegen = doelgroep === 'ploeg' ? [...new Set(gekozen.map((g) => String(g ?? '').trim()).filter(Boolean))] : null;
  if (ploegen && !ploegen.length) return { fout: 'Kies minstens één ploeg.' };

  return {
    tekst,
    link,
    link_tekst: link ? String(body?.link_tekst ?? '').trim() || null : null,
    // Als tekst bewaard in UTC met Z: zo vergelijkt de databank hem rechtstreeks
    // met strftime('%Y-%m-%dT%H:%M:%fZ', 'now').
    geldig_tot: tot.toISOString(),
    doelgroep,
    team_guid: ploegen?.[0] ?? null,
    ploegen,
  };
}

/**
 * POST /api/admin/mededeling
 *   { tekst, link?, link_tekst?, geldig_tot, doelgroep, team_guid?, bericht?, uitvoeren? }
 *
 * bericht: false plaatst enkel de banner, zonder mail of Mijn berichten.
 */
export async function mededelingPlaatsen(ctx) {
  const { db, persoon, seizoen, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const m = keurMededelingGoed(body);
  if (m.fout) return fout(400, m.fout);

  if (m.ploegen) {
    const n = await db
      .prepare(`SELECT count(*) AS n FROM teams WHERE seizoen = ? AND guid IN (SELECT value FROM json_each(?))`)
      .bind(seizoen.code, JSON.stringify(m.ploegen))
      .first('n');
    if (n !== m.ploegen.length) return fout(400, 'Die ploeg bestaat niet in dit seizoen.');
  }
  const staan = await db.prepare(`SELECT count(*) AS n FROM mededelingen WHERE ${LOOPT}`).first('n');
  if (staan >= TEGELIJK) return fout(409, `Er staan er al ${TEGELIJK}. Haal er eerst een weg.`);

  const metBericht = body.bericht !== false;
  const lijst = metBericht ? await ontvangers(db, { ...m, seizoen: seizoen.code }) : [];

  if (body.uitvoeren !== true) {
    return json({
      uitgevoerd: false,
      ontvangers: lijst.length,
      zonder_mail: lijst.filter((o) => !o.email).length,
      voorbeeld: m,
    });
  }

  const res = await db
    .prepare(
      `INSERT INTO mededelingen (tekst, link, link_tekst, doelgroep, team_guid, ploegen, seizoen, geldig_tot, gezet_door)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(m.tekst, m.link, m.link_tekst, m.doelgroep, m.team_guid, m.ploegen ? JSON.stringify(m.ploegen) : null, seizoen.code, m.geldig_tot, persoon.id)
    .run();

  let uitkomst = { verstuurd: 0, uitgesteld: 0, mislukt: 0, zonderMail: 0 };
  if (metBericht && lijst.length) {
    uitkomst = await verwittigVelen(ctx, lijst, {
      onderwerp: 'Bericht van de club',
      inhoud: m.tekst + (m.link ? `\n\n${m.link_tekst ? `${m.link_tekst}: ` : ''}${m.link}` : ''),
      soort: 'nieuws',
      geldigTot: m.geldig_tot.slice(0, 19).replace('T', ' '),
      kort: korteRegel(null, m.tekst),
      vrij: m.tekst,
    });
  }

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'mededeling geplaatst',
    details: `${m.doelgroep}${m.ploegen ? ` ${m.ploegen.join(', ')}` : ''}, tot ${m.geldig_tot}: ${m.tekst.slice(0, 120)}` +
      ` — ${uitkomst.verstuurd} verstuurd, ${uitkomst.uitgesteld} later, ${uitkomst.mislukt} mislukt`,
  });

  return json({ uitgevoerd: true, id: res.meta?.last_row_id ?? null, ontvangers: lijst.length, ...uitkomst });
}

/** Zoveel mensen per ronde: elk toestel is een aparte oproep, en een Worker mag er per verzoek maar vijftig doen. */
export const PUSH_PER_RONDE = 15;

/**
 * POST /api/admin/mededeling/push  { id, na? } (S28, 0.88.0)
 *
 * De mededeling ook als melding, bij wie meldingen aanzette. Het scherm vraagt dit in
 * rondes, telkens vanaf de laatste persoon van de vorige. Breekt dat af, dan heeft
 * iedereen nog altijd zijn mail.
 */
export async function mededelingPush(ctx) {
  const { db, request } = ctx;
  const { id, na = '' } = (await leesJson(request)) ?? {};
  const m = await db
    .prepare(`SELECT id, tekst, doelgroep, team_guid, ploegen, seizoen FROM mededelingen WHERE id = ? AND actief = 1`)
    .bind(Number(id) || 0)
    .first();
  if (!m) return fout(404, 'die mededeling staat er niet meer');
  // Zoals bij elk bericht: een melding kan niet omgeleid worden, dus enkel als berichten echt vertrekken.
  if ((await instellingLezen(db, 'bericht_modus', 'omleiden')) !== 'normaal') return json({ bereikt: 0, na: null });
  const wie = (
    await db
      .prepare(
        `SELECT p.id, p.taal FROM personen p, (SELECT ?1 AS doelgroep, ?2 AS team_guid, ?3 AS seizoen, ?5 AS ploegen) m
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.kanaal_voorkeur IN ('push', 'beide') AND p.id > ?4
            AND EXISTS (SELECT 1 FROM push_abonnementen a WHERE a.persoon_id = p.id)
            AND ${inDoelgroep('p.id', 'm')}
          ORDER BY p.id LIMIT ${PUSH_PER_RONDE}`
      )
      .bind(m.doelgroep, m.team_guid, m.seizoen, String(na ?? ''), m.ploegen)
      .all()
  ).results ?? [];
  let bereikt = 0;
  for (const p of wie) {
    const uit = await pushNaarToestellen(ctx, p.id, { titel: vertaal('Bericht van de club', p.taal), tekst: korteRegel(null, m.tekst) });
    if (uit.verstuurd) bereikt += 1;
  }
  return json({ bereikt, na: wie.length === PUSH_PER_RONDE ? wie.at(-1).id : null });
}

/** POST /api/admin/mededeling/intrekken { id } — de balk weghalen; berichten blijven. */
export async function mededelingIntrekken(ctx) {
  const { db, persoon, request } = ctx;
  const id = Number((await leesJson(request))?.id);
  if (!Number.isInteger(id)) return fout(400, 'id ontbreekt');
  const res = await db.prepare(`UPDATE mededelingen SET actief = 0 WHERE id = ? AND actief = 1`).bind(id).run();
  if (res.meta?.changes) await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'mededeling ingetrokken' });
  return json({ ingetrokken: res.meta?.changes ?? 0 });
}
