// Wat een coach, coördinator of beheerder doet met aanwezigheid: bekijken,
// vaststellen, iemand vooraf uitsluiten, en een selectie samenstellen en
// publiceren.

import { leeftijdVan } from '../../lib/categorie.js';
import { afspraakTekst } from '../../../public/js/afspraak.js';
import { afspraken } from '../../lib/reistijd.js';
import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { verwittigBundel } from '../../lib/verwittigen.js';
import { teHerinneren } from './herinneren.js';
import { magBijActiviteit } from '../../lib/rechten.js';
import { GAAT_NIET_DOOR, intussenNieuwer } from '../../lib/aanwezigheidregels.js';
import { brusselDatum, brusselMoment, dagTekst } from '../../lib/klok.js';

const ANDERE = `w.id <> ?3 AND w.selectie_gepubliceerd = 1 AND w.bij_bond = 1 AND w.status NOT IN (${GAAT_NIET_DOOR.map((s) => `'${s}'`).join(', ')})`;

function wedstrijdBeschrijving(w) {
  return `${dagTekst(w.datum)} om ${w.begin}${w.tegenstander ? ` tegen ${w.tegenstander}` : ''}`;
}

/**
 * Verwittigt de hele ploeg dat een selectie gepubliceerd is — elk lid apart,
 * met een boodschap die verschilt naargelang hij wel of niet op de selectie
 * staat. Enkel spelers (team_spelers), geen begeleiding: die stelde de
 * selectie net zelf op en weet al wat erin staat.
 */
async function meldSelectiePublicatie(ctx, wed) {
  const { db } = ctx;
  const roster = await db
    .prepare(`SELECT persoon_id FROM team_spelers WHERE team_guid = ? AND seizoen = ?`)
    .bind(wed.team_guid, wed.seizoen)
    .all();
  const geselecteerd = await db
    .prepare(`SELECT persoon_id FROM wedstrijdselecties WHERE wedstrijd_id = ?`)
    .bind(wed.id)
    .all();
  const geselecteerdeIds = new Set((geselecteerd.results ?? []).map((r) => r.persoon_id));

  const beschrijving = wedstrijdBeschrijving(wed);
  const onderwerp = `Selectie bekend — ${beschrijving}`;
  const afspraak = afspraakTekst((await afspraken(db, [wed.id])).get(wed.id));

  const berichten = (roster.results ?? []).map(({ persoon_id }) => ({
    persoon_id,
    onderwerp,
    activiteit: `wedstrijd:${wed.id}`,
    inhoud: geselecteerdeIds.has(persoon_id)
      ? `Je staat op de selectie voor de wedstrijd van ${beschrijving}.${afspraak ? `\n\n${afspraak}` : ''}`
      : `De selectie voor de wedstrijd van ${beschrijving} is bekend. Je staat er deze keer niet bij.`,
  }));
  if (berichten.length) await verwittigBundel(ctx, berichten, { soort: 'selectie' });
  return berichten.length;
}

/** Na het publiceren (S80, 0.97.0): enkel wie erbij komt of wegvalt hoort iets, de rest van de ploeg niet. */
async function meldSelectieWijziging(ctx, wed, { bij, weg }) {
  const beschrijving = wedstrijdBeschrijving(wed);
  const afspraak = bij.length ? afspraakTekst((await afspraken(ctx.db, [wed.id])).get(wed.id)) : null;
  const maak = (inhoud) => (persoon_id) => ({ persoon_id, onderwerp: `Selectie gewijzigd — ${beschrijving}`, activiteit: `wedstrijd:${wed.id}`, inhoud });
  const berichten = [
    ...bij.map(maak(`Je staat nu wel op de selectie voor de wedstrijd van ${beschrijving}.${afspraak ? `\n\n${afspraak}` : ''}`)),
    ...weg.map(maak(`Je staat niet meer op de selectie voor de wedstrijd van ${beschrijving}.`)),
  ];
  if (berichten.length) await verwittigBundel(ctx, berichten, { soort: 'selectie' });
}

async function haalActiviteit(db, soort, id) {
  const tabel = soort === 'training' ? 'trainingen' : 'wedstrijden';
  return db.prepare(`SELECT id, team_guid, seizoen, datum, status FROM ${tabel} WHERE id = ?`).bind(id).first();
}

/**
 * Speelt deze persoon in de ploeg van de activiteit? Zonder die controle kon
 * een coach iets noteren bij om het even wie van de club (0.55.0).
 */
async function speeltMee(db, activiteit, persoonId) {
  const rij = await db
    .prepare(`SELECT 1 AS ja FROM team_spelers WHERE persoon_id = ? AND team_guid = ? AND seizoen = ?`)
    .bind(persoonId, activiteit.team_guid, activiteit.seizoen)
    .first();
  return Boolean(rij);
}

/**
 * Hoe vaak was iedereen er dit seizoen al bij (S79, 0.97.0)? Van de andere wedstrijden
 * waarvan de selectie bekend is. De coach beslist; de app telt enkel.
 */
async function selectieBeurten(db, { id, team_guid, seizoen }) {
  const { results = [] } = await db
    .prepare(
      `SELECT s.persoon_id, count(*) AS keer, (SELECT count(*) FROM wedstrijden w WHERE w.team_guid = ?1 AND w.seizoen = ?2 AND ${ANDERE}) AS van
         FROM wedstrijden w LEFT JOIN wedstrijdselecties s ON s.wedstrijd_id = w.id
        WHERE w.team_guid = ?1 AND w.seizoen = ?2 AND ${ANDERE} GROUP BY s.persoon_id`
    )
    .bind(team_guid, seizoen, id)
    .all();
  return { van: results[0]?.van ?? 0, keer: Object.fromEntries(results.filter((x) => x.persoon_id).map((x) => [x.persoon_id, x.keer])) };
}

/**
 * Toont wie er is opgegeven, uitgesloten of vastgesteld voor een activiteit,
 * met de spelers die nog niets hebben opgegeven erbij — anders zou 'niemand
 * heeft nog geantwoord' onzichtbaar zijn.
 */
export async function aanwezigheidTonen(ctx) {
  const { db, request } = ctx;
  const url = new URL(request.url);
  const soort = url.searchParams.get('soort');
  const activiteitId = url.searchParams.get('activiteit');
  if (!['training', 'wedstrijd'].includes(soort) || !activiteitId) {
    return fout(400, 'soort en activiteit zijn verplicht');
  }

  const activiteit = await haalActiviteit(db, soort, activiteitId);
  if (!activiteit) return fout(404, 'die activiteit bestaat niet');
  if (!magBijActiviteit(ctx, 'team.aanwezigheid.bekijken', activiteit)) {
    return fout(403, 'geen recht op deze ploeg');
  }

  const spelers = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.achternaam,
              a.opgave_status, a.opgave_reden, a.opgave_toelichting, a.opgave_tijdstip,
              a.uitgesloten, a.uitgesloten_reden,
              a.vaststelling_status
         FROM team_spelers ts
         JOIN personen p ON p.id = ts.persoon_id
         LEFT JOIN aanwezigheden a
           ON a.soort = ? AND a.activiteit_id = ? AND a.persoon_id = p.id
        WHERE ts.team_guid = ? AND ts.seizoen = ? AND p.actief = 1 AND p.is_testpersoon = 0
        ORDER BY p.achternaam, p.voornaam`
    )
    .bind(soort, activiteitId, activiteit.team_guid, activiteit.seizoen)
    .all();

  let selectie = null;
  let slang = false;
  if (soort === 'wedstrijd') {
    const wed = await db
      .prepare(`SELECT selectie_gepubliceerd FROM wedstrijden WHERE id = ?`)
      .bind(activiteitId)
      .first();
    const team = await db
      .prepare(`SELECT selectie_aan, categorie FROM teams WHERE guid = ? AND seizoen = ?`)
      .bind(activiteit.team_guid, activiteit.seizoen)
      .first();
    // Bij de U10 bepaalt het slangensysteem van de bond wie speelt (C56, 0.98.0).
    slang = leeftijdVan(team?.categorie) === 10 && magBijActiviteit(ctx, 'team.selectie.beheren', activiteit);
    if (team?.selectie_aan) {
      const rijen = await db
        .prepare(`SELECT persoon_id FROM wedstrijdselecties WHERE wedstrijd_id = ?`)
        .bind(activiteitId)
        .all();
      selectie = {
        aan: true,
        gepubliceerd: Boolean(wed?.selectie_gepubliceerd),
        geselecteerd: (rijen.results ?? []).map((r) => r.persoon_id),
        ...(await selectieBeurten(db, activiteit)),
      };
    }
  }

  // Wat het scherm mag aanbieden (0.58.0): gemak, geen beveiliging. Zonder dit
  // zag een ploegverantwoordelijke knoppen die een 403 gaven.
  const mag = {
    vaststellen: magBijActiviteit(ctx, 'team.aanwezigheid.vaststellen', activiteit),
    uitsluiten: magBijActiviteit(ctx, 'speler.uitsluiten', activiteit),
    selectie: magBijActiviteit(ctx, 'team.selectie.beheren', activiteit),
  };
  const herinneren = magBijActiviteit(ctx, 'team.bericht.sturen', activiteit) ? (await teHerinneren(db, soort, activiteit.id)).wie.length : 0;
  return json({ spelers: spelers.results ?? [], selectie, slang, mag, herinneren, iedereen: mag.vaststellen && kanIedereen(activiteit) === null });
}

/** Kan 'iedereen aanwezig' hier? null = ja, anders waarom niet. */
function kanIedereen(activiteit) {
  if (GAAT_NIET_DOOR.includes(activiteit.status)) return 'dit gaat niet door';
  if (activiteit.datum > brusselDatum()) return 'dit moet nog komen';
  return null;
}

/**
 * POST /api/admin/aanwezigheid/iedereen { soort, activiteit_id } (0.58.0)
 *
 * Aan de zaal: iedereen in één tik, daarna enkel de uitzonderingen. Wie zelf
 * afwezig meldde, komt op afwezig. Wat de coach al aantikte, blijft staan. Wie
 * uitgesloten is of niet op de gepubliceerde selectie staat, hoefde er niet te
 * zijn en krijgt dus niets.
 */
export async function iedereenVaststellen(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const { soort, activiteit_id } = (await leesJson(request)) ?? {};
  if (!['training', 'wedstrijd'].includes(soort)) return fout(400, 'soort moet training of wedstrijd zijn');
  if (!activiteit_id) return fout(400, 'activiteit_id is verplicht');
  const activiteit = await haalActiviteit(db, soort, activiteit_id);
  if (!activiteit) return fout(404, 'die activiteit bestaat niet');
  if (!magBijActiviteit(ctx, 'team.aanwezigheid.vaststellen', activiteit)) return fout(403, 'geen recht op deze ploeg');
  const bezwaar = kanIedereen(activiteit);
  if (bezwaar) return fout(400, bezwaar);

  const metSelectie = soort === 'wedstrijd' && Boolean(
    await db
      .prepare(
        `SELECT 1 AS ja FROM wedstrijden w JOIN teams t ON t.guid = w.team_guid AND t.seizoen = w.seizoen
          WHERE w.id = ? AND w.selectie_gepubliceerd = 1 AND t.selectie_aan = 1`
      )
      .bind(activiteit.id)
      .first()
  );
  const uit = await db
    .prepare(
      `INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid,
                                  vaststelling_status, vaststelling_door, vaststelling_tijdstip)
       SELECT ?1, ?2, ts.team_guid, ts.seizoen, p.id, 'SPELER',
              CASE WHEN a.opgave_status = 'afwezig' THEN 'afwezig' ELSE 'aanwezig' END, ?5, datetime('now')
         FROM team_spelers ts
         JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
         LEFT JOIN aanwezigheden a ON a.soort = ?1 AND a.activiteit_id = ?2 AND a.persoon_id = p.id
        WHERE ts.team_guid = ?3 AND ts.seizoen = ?4 AND a.vaststelling_status IS NULL AND coalesce(a.uitgesloten, 0) = 0
          AND (?6 = 0 OR EXISTS (SELECT 1 FROM wedstrijdselecties s WHERE s.wedstrijd_id = ?2 AND s.persoon_id = p.id))
       ON CONFLICT (soort, activiteit_id, persoon_id) DO UPDATE
          SET vaststelling_status = excluded.vaststelling_status, vaststelling_door = excluded.vaststelling_door,
              vaststelling_tijdstip = excluded.vaststelling_tijdstip`
    )
    .bind(soort, activiteit.id, activiteit.team_guid, activiteit.seizoen, beheerder.id, metSelectie ? 1 : 0)
    .run();
  const aantal = uit.meta.changes ?? 0;
  await logSchrijf(db, {
    soort: 'beheer', wie: beheerder.id, wat: 'aanwezigheid vastgesteld voor iedereen', details: `${soort} ${activiteit.id}: ${aantal} spelers`,
  });
  return json({ aantal });
}

/**
 * POST /api/admin/aanwezigheid/vaststellen. `status: null` haalt de vaststelling
 * weer weg (0.58.0): wie zich vergist, hoort terug te kunnen.
 */
export async function vaststellen(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const { soort, activiteit_id, persoon_id, status } = body ?? {};

  if (!['training', 'wedstrijd'].includes(soort)) return fout(400, 'soort moet training of wedstrijd zijn');
  if (!activiteit_id || !persoon_id) return fout(400, 'activiteit_id en persoon_id zijn verplicht');
  if (status !== null && !['aanwezig', 'afwezig', 'te_laat'].includes(status)) {
    return fout(400, "status moet 'aanwezig', 'afwezig' of 'te_laat' zijn");
  }

  const activiteit = await haalActiviteit(db, soort, activiteit_id);
  if (!activiteit) return fout(404, 'die activiteit bestaat niet');
  if (!magBijActiviteit(ctx, 'team.aanwezigheid.vaststellen', activiteit)) {
    return fout(403, 'geen recht op deze ploeg');
  }

  if (!(await speeltMee(db, activiteit, persoon_id))) return fout(400, 'deze persoon speelt niet in deze ploeg');

  const bestaand = await db
    .prepare(`SELECT id, vaststelling_tijdstip FROM aanwezigheden WHERE soort = ? AND activiteit_id = ? AND persoon_id = ?`)
    .bind(soort, activiteit_id, persoon_id)
    .first();
  if (intussenNieuwer(bestaand?.vaststelling_tijdstip, body.leeftijd)) return fout(409, `op ${activiteit.datum} duidde iemand anders intussen al iets aan`);

  if (bestaand) {
    await db
      .prepare(
        `UPDATE aanwezigheden
            SET vaststelling_status = ?1, vaststelling_door = CASE WHEN ?1 IS NULL THEN NULL ELSE ?2 END,
                vaststelling_tijdstip = CASE WHEN ?1 IS NULL THEN NULL ELSE datetime('now') END
          WHERE id = ?3`
      )
      .bind(status, beheerder.id, bestaand.id)
      .run();
  } else if (status !== null) {
    // Vaststellen zonder voorafgaande opgave kan: iemand die nooit opgaf, maar
    // wel op training verscheen.
    await db
      .prepare(
        `INSERT INTO aanwezigheden
               (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid,
                vaststelling_status, vaststelling_door, vaststelling_tijdstip)
             VALUES (?, ?, ?, ?, ?, 'SPELER', ?, ?, datetime('now'))`
      )
      .bind(soort, activiteit_id, activiteit.team_guid, activiteit.seizoen, persoon_id, status, beheerder.id)
      .run();
  }

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'aanwezigheid vastgesteld',
    details: `${persoon_id}: ${soort} ${activiteit_id} → ${status ?? 'weggehaald'}`,
  });

  return json({ soort, activiteit_id, persoon_id, vaststelling_status: status });
}

/**
 * Een speler vooraf uitsluiten, of dat terugdraaien. De enige plaats waar een
 * volwassene eenzijdig iets oplegt aan een minderjarige — vandaar de
 * verplichte reden en het altijd loggen, ook bij het terugdraaien.
 */
export async function uitsluiten(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const { soort, activiteit_id, persoon_id, uitgesloten, reden } = body ?? {};

  if (!['training', 'wedstrijd'].includes(soort)) return fout(400, 'soort moet training of wedstrijd zijn');
  if (!activiteit_id || !persoon_id) return fout(400, 'activiteit_id en persoon_id zijn verplicht');
  if (uitgesloten && !reden?.trim()) return fout(400, 'een reden is verplicht bij uitsluiten');

  const activiteit = await haalActiviteit(db, soort, activiteit_id);
  if (!activiteit) return fout(404, 'die activiteit bestaat niet');
  // Bewust niet team.aanwezigheid.vaststellen: uitsluiten heeft zijn eigen
  // recht, speler.uitsluiten, dat PLOEGV niet heeft — zie architectuur 8.3.
  if (!magBijActiviteit(ctx, 'speler.uitsluiten', activiteit)) {
    return fout(403, 'geen recht om iemand uit te sluiten op deze ploeg');
  }

  if (!(await speeltMee(db, activiteit, persoon_id))) return fout(400, 'deze persoon speelt niet in deze ploeg');

  const bestaand = await db
    .prepare(`SELECT id FROM aanwezigheden WHERE soort = ? AND activiteit_id = ? AND persoon_id = ?`)
    .bind(soort, activiteit_id, persoon_id)
    .first();

  const waarde = uitgesloten ? 1 : 0;
  const opgeslagenReden = uitgesloten ? reden.trim() : null;

  if (bestaand) {
    await db
      .prepare(
        `UPDATE aanwezigheden
            SET uitgesloten = ?, uitgesloten_reden = ?, uitgesloten_door = ?, uitgesloten_tijdstip = datetime('now')
          WHERE id = ?`
      )
      .bind(waarde, opgeslagenReden, beheerder.id, bestaand.id)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO aanwezigheden
               (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid,
                uitgesloten, uitgesloten_reden, uitgesloten_door, uitgesloten_tijdstip)
             VALUES (?, ?, ?, ?, ?, 'SPELER', ?, ?, ?, datetime('now'))`
      )
      .bind(soort, activiteit_id, activiteit.team_guid, activiteit.seizoen, persoon_id, waarde, opgeslagenReden, beheerder.id)
      .run();
  }

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: uitgesloten ? 'speler vooraf uitgesloten' : 'uitsluiting teruggedraaid',
    details: `${persoon_id}: ${soort} ${activiteit_id}${opgeslagenReden ? ` — ${opgeslagenReden}` : ''}`,
  });

  return json({ soort, activiteit_id, persoon_id, uitgesloten: Boolean(waarde) });
}

/**
 * De selectie bewaren. Vóór het publiceren is dat een klad; erna geldt ze meteen, en krijgt
 * enkel wie erbij komt of wegvalt bericht (S80, 0.97.0). Tot dan moest de coach opnieuw
 * publiceren, en kreeg de hele ploeg nog eens een mail, of vergat hij het en wist niemand iets.
 */
export async function selectieZetten(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const { wedstrijd_id, persoon_ids } = body ?? {};
  if (!wedstrijd_id || !Array.isArray(persoon_ids)) {
    return fout(400, 'wedstrijd_id en persoon_ids zijn verplicht');
  }

  const wed = await db
    .prepare(`SELECT id, team_guid, seizoen, datum, begin, tegenstander, selectie_gepubliceerd FROM wedstrijden WHERE id = ?`)
    .bind(wedstrijd_id)
    .first();
  if (!wed) return fout(404, 'die wedstrijd bestaat niet');
  if (!magBijActiviteit(ctx, 'team.selectie.beheren', wed)) return fout(403, 'geen recht op deze ploeg');

  // Enkel spelers van de eigen ploeg — doorschuiven komt later (architectuur
  // 8.2, backlog T1-verwant).
  if (persoon_ids.length > 90) return fout(400, 'te veel spelers in één keer');
  const plekhouders = persoon_ids.map(() => '?').join(',');
  const geldig = await db
    .prepare(
      `SELECT persoon_id FROM team_spelers
        WHERE team_guid = ? AND seizoen = ? AND persoon_id IN (${plekhouders})`
    )
    .bind(wed.team_guid, wed.seizoen, ...persoon_ids)
    .all();
  const geldigeIds = new Set((geldig.results ?? []).map((r) => r.persoon_id));
  const ongeldig = persoon_ids.filter((id) => !geldigeIds.has(id));
  if (ongeldig.length) return fout(400, `niet elke opgegeven speler speelt in deze ploeg: ${ongeldig.join(', ')}`);

  const had = new Set(((await db.prepare(`SELECT persoon_id FROM wedstrijdselecties WHERE wedstrijd_id = ?`).bind(wedstrijd_id).all()).results ?? []).map((x) => x.persoon_id));
  const gepubliceerd = Boolean(wed.selectie_gepubliceerd);

  // In één keer: lukt het invoegen niet, dan blijft de vorige selectie staan (0.96.0).
  await db.batch([
    db.prepare(`DELETE FROM wedstrijdselecties WHERE wedstrijd_id = ?`).bind(wedstrijd_id),
    ...[...geldigeIds].map((id) => db.prepare(`INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (?, ?)`).bind(wedstrijd_id, id)),
  ]);

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'selectie bijgewerkt',
    details: `wedstrijd ${wedstrijd_id}: ${persoon_ids.length} spelers${gepubliceerd ? ', al gepubliceerd' : ' (klad)'}`,
  });

  const bij = [...geldigeIds].filter((id) => !had.has(id));
  const weg = [...had].filter((id) => !geldigeIds.has(id));
  // Na de wedstrijd is het enkel nog een rechtzetting.
  const melden = gepubliceerd && brusselMoment(wed.datum, wed.begin) > new Date();
  if (melden) await meldSelectieWijziging(ctx, wed, { bij, weg });

  return json({ wedstrijd_id, aantal: persoon_ids.length, gepubliceerd, verwittigd: melden ? bij.length + weg.length : 0 });
}

/**
 * Publiceert de klad-selectie in één beweging. Vanaf hier ziet de hele ploeg
 * de namen — architectuur 8.4.
 */
export async function selectiePubliceren(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const wedstrijdId = body?.wedstrijd_id;
  if (!wedstrijdId) return fout(400, 'wedstrijd_id ontbreekt');

  const wed = await db
    .prepare(`SELECT id, team_guid, seizoen, datum, begin, tegenstander FROM wedstrijden WHERE id = ?`)
    .bind(wedstrijdId)
    .first();
  if (!wed) return fout(404, 'die wedstrijd bestaat niet');
  if (!magBijActiviteit(ctx, 'team.selectie.beheren', wed)) return fout(403, 'geen recht op deze ploeg');

  // Was ze al gepubliceerd (twee keer getikt, of een scherm van vóór 0.97.0), dan vertrekt er
  // niets meer: wat er intussen veranderde, is bij het bewaren al gemeld.
  const eerste = await db
    .prepare(`UPDATE wedstrijden SET selectie_gepubliceerd = 1 WHERE id = ? AND selectie_gepubliceerd = 0`)
    .bind(wedstrijdId)
    .run();
  if (!eerste.meta?.changes) return json({ wedstrijd_id: wedstrijdId, gepubliceerd: true, al: true });

  const aantal = await meldSelectiePublicatie(ctx, wed);

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'selectie gepubliceerd',
    details: `wedstrijd ${wedstrijdId}: ${aantal} spelers verwittigd`,
  });

  return json({ wedstrijd_id: wedstrijdId, gepubliceerd: true });
}
