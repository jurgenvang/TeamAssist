// Belangrijk nieuws plaatsen (0.28.0, uit YOAssist).
//
// Eén mededeling tegelijk: een nieuwe zet de vorige op inactief. De beheerder
// kiest de doelgroep (doelgroep.js); wie daarin zit en een account heeft,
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

/** GET /api/admin/mededeling — de huidige, met hoeveel mensen ze wegklikten. */
export async function mededelingHuidige(ctx) {
  const { db } = ctx;
  const m = await db
    .prepare(
      `SELECT id, tekst, link, link_tekst, doelgroep, team_guid, geldig_tot, gezet_op
         FROM mededelingen
        WHERE actief = 1 AND geldig_tot > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        ORDER BY id DESC LIMIT 1`
    )
    .first();
  const weggeklikt = m
    ? await db.prepare(`SELECT count(*) AS n FROM mededeling_gezien WHERE mededeling_id = ?`).bind(m.id).first('n')
    : 0;
  return json({ mededeling: m ?? null, weggeklikt });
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
  const team_guid = doelgroep === 'ploeg' ? String(body?.team_guid ?? '').trim() : null;
  if (doelgroep === 'ploeg' && !team_guid) return { fout: 'Kies de ploeg.' };

  return {
    tekst,
    link,
    link_tekst: link ? String(body?.link_tekst ?? '').trim() || null : null,
    // Als tekst bewaard in UTC met Z: zo vergelijkt de databank hem rechtstreeks
    // met strftime('%Y-%m-%dT%H:%M:%fZ', 'now').
    geldig_tot: tot.toISOString(),
    doelgroep,
    team_guid,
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

  if (m.team_guid) {
    const ploeg = await db
      .prepare(`SELECT 1 FROM teams WHERE guid = ? AND seizoen = ?`)
      .bind(m.team_guid, seizoen.code)
      .first();
    if (!ploeg) return fout(400, 'Die ploeg bestaat niet in dit seizoen.');
  }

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

  await db.prepare(`UPDATE mededelingen SET actief = 0 WHERE actief = 1`).run();
  const res = await db
    .prepare(
      `INSERT INTO mededelingen (tekst, link, link_tekst, doelgroep, team_guid, seizoen, geldig_tot, gezet_door)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(m.tekst, m.link, m.link_tekst, m.doelgroep, m.team_guid, seizoen.code, m.geldig_tot, persoon.id)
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
    details: `${m.doelgroep}${m.team_guid ? ` ${m.team_guid}` : ''}, tot ${m.geldig_tot}: ${m.tekst.slice(0, 120)}` +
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
    .prepare(`SELECT id, tekst, doelgroep, team_guid, seizoen FROM mededelingen WHERE id = ? AND actief = 1`)
    .bind(Number(id) || 0)
    .first();
  if (!m) return fout(404, 'die mededeling staat er niet meer');
  // Zoals bij elk bericht: een melding kan niet omgeleid worden, dus enkel als berichten echt vertrekken.
  if ((await instellingLezen(db, 'bericht_modus', 'omleiden')) !== 'normaal') return json({ bereikt: 0, na: null });
  const wie = (
    await db
      .prepare(
        `SELECT p.id, p.taal FROM personen p, (SELECT ?1 AS doelgroep, ?2 AS team_guid, ?3 AS seizoen) m
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.kanaal_voorkeur IN ('push', 'beide') AND p.id > ?4
            AND EXISTS (SELECT 1 FROM push_abonnementen a WHERE a.persoon_id = p.id)
            AND ${inDoelgroep('p.id', 'm')}
          ORDER BY p.id LIMIT ${PUSH_PER_RONDE}`
      )
      .bind(m.doelgroep, m.team_guid, m.seizoen, String(na ?? ''))
      .all()
  ).results ?? [];
  let bereikt = 0;
  for (const p of wie) {
    const uit = await pushNaarToestellen(ctx, p.id, { titel: vertaal('Bericht van de club', p.taal), tekst: korteRegel(null, m.tekst) });
    if (uit.verstuurd) bereikt += 1;
  }
  return json({ bereikt, na: wie.length === PUSH_PER_RONDE ? wie.at(-1).id : null });
}

/** POST /api/admin/mededeling/intrekken — de banner weghalen; berichten blijven. */
export async function mededelingIntrekken(ctx) {
  const { db, persoon } = ctx;
  const res = await db.prepare(`UPDATE mededelingen SET actief = 0 WHERE actief = 1`).run();
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'mededeling ingetrokken' });
  return json({ ingetrokken: res.meta?.changes ?? 0 });
}
