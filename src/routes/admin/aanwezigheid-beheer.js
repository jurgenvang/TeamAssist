// Wat een coach, coördinator of beheerder doet met aanwezigheid: bekijken,
// vaststellen, iemand vooraf uitsluiten, en een selectie samenstellen en
// publiceren.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { verwittig } from '../../lib/verwittigen.js';
import { magBijActiviteit } from '../../lib/rechten.js';

const DAGNAMEN = ['', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

function wedstrijdBeschrijving(w) {
  const dag = new Date(`${w.datum}T00:00:00Z`).getUTCDay();
  return `${DAGNAMEN[dag === 0 ? 7 : dag]} ${w.datum} om ${w.begin}${w.tegenstander ? ` tegen ${w.tegenstander}` : ''}`;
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

  let aantal = 0;
  for (const speler of roster.results ?? []) {
    const inhoud = geselecteerdeIds.has(speler.persoon_id)
      ? `Je staat op de selectie voor de wedstrijd van ${beschrijving}.`
      : `De selectie voor de wedstrijd van ${beschrijving} is bekend. Je staat er deze keer niet bij.`;
    await verwittig(ctx, { persoon_id: speler.persoon_id, onderwerp, inhoud, soort: 'selectie' });
    aantal += 1;
  }
  return aantal;
}

async function haalActiviteit(db, soort, id) {
  const tabel = soort === 'training' ? 'trainingen' : 'wedstrijden';
  return db.prepare(`SELECT id, team_guid, seizoen FROM ${tabel} WHERE id = ?`).bind(id).first();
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
  if (soort === 'wedstrijd') {
    const wed = await db
      .prepare(`SELECT selectie_gepubliceerd FROM wedstrijden WHERE id = ?`)
      .bind(activiteitId)
      .first();
    const team = await db
      .prepare(`SELECT selectie_aan FROM teams WHERE guid = ? AND seizoen = ?`)
      .bind(activiteit.team_guid, activiteit.seizoen)
      .first();
    if (team?.selectie_aan) {
      const rijen = await db
        .prepare(`SELECT persoon_id FROM wedstrijdselecties WHERE wedstrijd_id = ?`)
        .bind(activiteitId)
        .all();
      selectie = {
        aan: true,
        gepubliceerd: Boolean(wed?.selectie_gepubliceerd),
        geselecteerd: (rijen.results ?? []).map((r) => r.persoon_id),
      };
    }
  }

  return json({ spelers: spelers.results ?? [], selectie });
}

export async function vaststellen(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const { soort, activiteit_id, persoon_id, status } = body ?? {};

  if (!['training', 'wedstrijd'].includes(soort)) return fout(400, 'soort moet training of wedstrijd zijn');
  if (!activiteit_id || !persoon_id) return fout(400, 'activiteit_id en persoon_id zijn verplicht');
  if (!['aanwezig', 'afwezig', 'te_laat'].includes(status)) {
    return fout(400, "status moet 'aanwezig', 'afwezig' of 'te_laat' zijn");
  }

  const activiteit = await haalActiviteit(db, soort, activiteit_id);
  if (!activiteit) return fout(404, 'die activiteit bestaat niet');
  if (!magBijActiviteit(ctx, 'team.aanwezigheid.vaststellen', activiteit)) {
    return fout(403, 'geen recht op deze ploeg');
  }

  if (!(await speeltMee(db, activiteit, persoon_id))) return fout(400, 'deze persoon speelt niet in deze ploeg');

  const bestaand = await db
    .prepare(`SELECT id FROM aanwezigheden WHERE soort = ? AND activiteit_id = ? AND persoon_id = ?`)
    .bind(soort, activiteit_id, persoon_id)
    .first();

  if (bestaand) {
    await db
      .prepare(
        `UPDATE aanwezigheden
            SET vaststelling_status = ?, vaststelling_door = ?, vaststelling_tijdstip = datetime('now')
          WHERE id = ?`
      )
      .bind(status, beheerder.id, bestaand.id)
      .run();
  } else {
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
    details: `${persoon_id}: ${soort} ${activiteit_id} → ${status}`,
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

/** Een klad-selectie samenstellen: wie de coach voorlopig meeneemt. */
export async function selectieZetten(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const body = await leesJson(request);
  const { wedstrijd_id, persoon_ids } = body ?? {};
  if (!wedstrijd_id || !Array.isArray(persoon_ids)) {
    return fout(400, 'wedstrijd_id en persoon_ids zijn verplicht');
  }

  const wed = await db
    .prepare(`SELECT team_guid, seizoen, selectie_gepubliceerd FROM wedstrijden WHERE id = ?`)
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

  await db.prepare(`DELETE FROM wedstrijdselecties WHERE wedstrijd_id = ?`).bind(wedstrijd_id).run();
  for (const id of persoon_ids) {
    await db
      .prepare(`INSERT INTO wedstrijdselecties (wedstrijd_id, persoon_id) VALUES (?, ?)`)
      .bind(wedstrijd_id, id)
      .run();
  }

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'selectie bijgewerkt',
    details: `wedstrijd ${wedstrijd_id}: ${persoon_ids.length} spelers (klad)`,
  });

  return json({ wedstrijd_id, aantal: persoon_ids.length, gepubliceerd: Boolean(wed.selectie_gepubliceerd) });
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

  await db
    .prepare(`UPDATE wedstrijden SET selectie_gepubliceerd = 1 WHERE id = ?`)
    .bind(wedstrijdId)
    .run();

  const aantal = await meldSelectiePublicatie(ctx, wed);

  await logSchrijf(db, {
    soort: 'beheer',
    wie: beheerder.id,
    wat: 'selectie gepubliceerd',
    details: `wedstrijd ${wedstrijdId}: ${aantal} spelers verwittigd`,
  });

  return json({ wedstrijd_id: wedstrijdId, gepubliceerd: true });
}
