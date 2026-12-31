// Een nieuw seizoen starten vanuit de app (0.67.0).
//
// Tot 0.66.0 kon dat enkel met SQL. Alles hangt aan een seizoen: ploegen,
// spelers, rollen, zaaluren, trainingen. Zonder overnemen begint de club dus met
// niets, en ziet geen enkele coach nog een ploeg.
//
// Wat meekomt: de ploegen met hun instellingen, en naar keuze de zaaluren, de
// trainingsuren en de begeleiding die de club zelf aanduidde. Spelers komen nooit
// mee: wie in welke ploeg zit, verandert elk jaar en komt van de bond.
//
// Er wordt niets gewist. Het vorige seizoen blijft staan en is weer aan te
// zetten: 'terug' wijzigt enkel welk seizoen actief is.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { volgendSeizoen, startbaarVanaf } from '../../lib/seizoensgrens.js';
import { instellingLezen } from './instellingen.js';
import { NAGEKEKEN } from './leden.js';
import { planVan } from './trainingsplan.js';
import { brusselDatum } from '../../lib/klok.js';

const vandaagIso = () => brusselDatum();

// De kolommen van `teams` die een keuze van de club zijn of een ploeg beschrijven.
// Niet: laatst_gezien en aangemaakt, die horen bij het nieuwe seizoen.
export const PLOEGKOLOMMEN = [
  'naam', 'naam_kort', 'categorie', 'onderwijsgroep', 'gevolgd', 'selectie_aan',
  'opgave_toegelaten_training', 'opgave_toegelaten_wedstrijd', 'opgave_termijn_training_uren',
  'opgave_termijn_wedstrijd_uren', 'officials', 'herinnering_opgave', 'afspraak_minuten', 'trainingen_per_week', 'training_minuten',
];

// Enkel wat de club zelf toekende: een coach die van de bond komt, komt met de
// ledenophaling opnieuw. Wie vertrok, krijgt niets terug.
const ROLLEN_VAN_CLUB = `FROM rollen r
  JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
  JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen AND t.bij_bond = 1
 WHERE r.seizoen = ?1 AND r.bron = 'club'`;
const COORD = `AND r.rol = 'COORD'`;
const BEGELEIDING = `AND r.rol IN ('COACH', 'PLOEGV')`;
const PLOEGEN = `FROM teams WHERE seizoen = ?1 AND bij_bond = 1`;
const BLOKKEN = `FROM zaal_blokken WHERE seizoen = ?1`;
const REEKSEN = `FROM trainingsreeksen r JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen AND t.bij_bond = 1
 WHERE r.seizoen = ?1 AND r.actief = 1`;

async function toestand(db, huidig, vandaag) {
  const volgend = volgendSeizoen(huidig.code);
  const bestaat = volgend && (await db.prepare(`SELECT 1 AS ja FROM seizoenen WHERE code = ?`).bind(volgend.code).first());
  const vorig = await db.prepare(`SELECT code, naam FROM seizoenen WHERE code < ? ORDER BY code DESC LIMIT 1`).bind(huidig.code).first();
  const vanaf = volgend ? startbaarVanaf(huidig.code) : null;
  const beantwoord = await db.prepare(`SELECT 1 AS ja FROM aanwezigheden WHERE seizoen = ? LIMIT 1`).bind(huidig.code).first();
  return {
    huidig: { code: huidig.code, naam: huidig.naam },
    volgend: volgend && { ...volgend, bestaat: Boolean(bestaat) },
    vorig: vorig ?? null,
    // Zodra iemand in dit seizoen antwoordde, is het echt begonnen: teruggaan zou
    // die antwoorden uit elk scherm laten verdwijnen.
    mag_terug: Boolean(vorig) && !beantwoord,
    startbaar_vanaf: vanaf,
    // Bestaat het al, dan is er enkel teruggeschakeld: verdergaan mag altijd.
    mag_starten: Boolean(volgend) && (Boolean(bestaat) || vandaag >= vanaf),
  };
}

/** GET /api/admin/seizoen — wat er zou meekomen, en hoe ver dit seizoen klaarstaat. */
export async function seizoenTonen(ctx) {
  const { db, seizoen } = ctx;
  const vandaag = vandaagIso();
  const tel = await db
    .prepare(
      `SELECT (SELECT count(*) ${PLOEGEN}) AS ploegen,
              (SELECT count(*) ${PLOEGEN} AND gevolgd = 1) AS gevolgd,
              (SELECT count(*) ${BLOKKEN}) AS zaaluren,
              (SELECT count(*) ${REEKSEN}) AS trainingsuren,
              (SELECT count(*) ${REEKSEN} AND r.zaal_id IS NULL) AS uren_elders,
              (SELECT count(*) ${ROLLEN_VAN_CLUB} ${COORD}) AS coordinatoren,
              (SELECT count(*) ${ROLLEN_VAN_CLUB} ${BEGELEIDING}) AS begeleiding,
              (SELECT count(*) FROM team_spelers WHERE seizoen = ?1 AND bron = 'club') AS spelers_club,
              (SELECT count(*) FROM trainingen WHERE seizoen = ?1 AND datum >= ?2 AND status <> 'afgelast') AS nog_trainingen,
              (SELECT count(*) FROM wedstrijden WHERE seizoen = ?1 AND datum >= ?2 AND bij_bond = 1) AS nog_wedstrijden,
              (SELECT count(*) FROM teams WHERE seizoen = ?1 AND laatst_gezien IS NOT NULL) AS bij_bond_gezien,
              (SELECT count(*) FROM periodes WHERE seizoen = ?1) AS periodes,
              (SELECT count(*) FROM teams t WHERE t.seizoen = ?1 AND t.gevolgd = 1 AND t.bij_bond = 1
                 AND NOT EXISTS (SELECT 1 FROM trainingen x WHERE x.team_guid = t.guid AND x.seizoen = t.seizoen)) AS zonder_training,
              (SELECT count(*) FROM teams t WHERE t.seizoen = ?1 AND t.gevolgd = 1 AND t.bij_bond = 1
                 AND NOT EXISTS (SELECT 1 FROM rollen x WHERE x.team_guid = t.guid AND x.seizoen = t.seizoen AND x.rol = 'COACH')) AS zonder_coach`
    )
    .bind(seizoen.code, vandaag)
    .first();

  const volgend = volgendSeizoen(seizoen.code);
  const plan = volgend && (await planVan(db, volgend.code))?.plan;
  const ledenKlaar = (await instellingLezen(db, NAGEKEKEN)) === 'club';
  return json({
    ...(await toestand(db, seizoen, vandaag)),
    mee: {
      ploegen: tel.ploegen, gevolgd: tel.gevolgd, zaaluren: tel.zaaluren, trainingsuren: tel.trainingsuren,
      coordinatoren: tel.coordinatoren, begeleiding: tel.begeleiding, spelers_club: tel.spelers_club,
    },
    // Werd volgend seizoen al gepland (S96), dan komen de zaaluren en de trainingen daaruit.
    planning: plan ? { zaaluren: plan.blokken.length, trainingen: plan.trainingen.length, elders: tel.uren_elders } : null,
    nog: { trainingen: tel.nog_trainingen, wedstrijden: tel.nog_wedstrijden },
    stand: {
      ploegen: tel.bij_bond_gezien > 0, leden: ledenKlaar, vakanties: tel.periodes > 0, zaaluren: tel.zaaluren > 0,
      gevolgd: tel.gevolgd, zonder_training: tel.zonder_training, zonder_coach: tel.zonder_coach,
    },
  });
}

// Welk seizoen actief is, in één opdracht: nooit twee, nooit geen.
const activeer = (db, code) => db.prepare(`UPDATE seizoenen SET actief = CASE WHEN code = ? THEN 1 ELSE 0 END`).bind(code);

// De nachtelijke ledenophaling wacht na elke wissel tot een beheerder ze nakeek.
// In juli geeft de bond nog de ploegen van vorig jaar: vanzelf ophalen zou al die
// spelers in de verkeerde ploeg zetten, met de rechten van hun ouders erbij.
const ledenWachten = (db) =>
  db.prepare(
    `INSERT INTO instellingen (sleutel, waarde) VALUES (?, 'nieuw seizoen')
     ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`
  ).bind(NAGEKEKEN);

/**
 * POST /api/admin/seizoen/start  { seizoen, zaaluren, trainingsuren, coordinatoren, begeleiding }
 *
 * `seizoen` is de code die het scherm toonde. Zonder die controle start een
 * tweede tik meteen nog een seizoen verder.
 */
export async function seizoenStarten(ctx) {
  const { db, seizoen: huidig, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const t = await toestand(db, huidig, vandaagIso());
  if (!t.volgend) return fout(409, `de code van dit seizoen (${huidig.code}) heeft een onbekende vorm`);
  if (body.seizoen !== t.volgend.code) return fout(409, 'het seizoen is intussen gewijzigd; herlaad de pagina');
  if (!t.mag_starten) return fout(409, `${t.volgend.naam} kan starten vanaf ${t.startbaar_vanaf}`);

  const nieuw = t.volgend.code;
  const opdrachten = [];
  // Alles in één bundel: een half overgenomen seizoen dat al actief is, zou een
  // coach zonder ploeg achterlaten.
  const doe = (sql) => opdrachten.push(db.prepare(sql).bind(huidig.code, nieuw));
  const mee = [];
  if (!t.volgend.bestaat) {
    const plan = (await planVan(db, nieuw))?.plan ?? null;
    opdrachten.push(db.prepare(`INSERT INTO seizoenen (code, naam, actief) VALUES (?, ?, 0)`).bind(nieuw, t.volgend.naam));
    const kolommen = PLOEGKOLOMMEN.join(', ');
    doe(`INSERT INTO teams (guid, seizoen, ${kolommen}) SELECT guid, ?2, ${kolommen} ${PLOEGEN}`);
    mee.push('ploegen');
    if (plan) {
      opdrachten.push(db.prepare(
        `UPDATE teams SET trainingen_per_week = coalesce(json_extract(j.value, '$.aantal'), trainingen_per_week), training_minuten = coalesce(json_extract(j.value, '$.minuten'), training_minuten)
           FROM json_each(?1) j WHERE teams.guid = j.key AND teams.seizoen = ?2`
      ).bind(JSON.stringify(plan.ploegen), nieuw));
    }
    if (body.zaaluren === true && plan) {
      opdrachten.push(db.prepare(
        `INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde, terreinen)
         SELECT z.id, ?2, json_extract(j.value, '$.weekdag'), json_extract(j.value, '$.begin'), json_extract(j.value, '$.einde'), json_extract(j.value, '$.terreinen')
           FROM json_each(?1) j JOIN zalen z ON z.id = json_extract(j.value, '$.zaal_id')`
      ).bind(JSON.stringify(plan.blokken), nieuw));
      mee.push('zaaluren uit de planning');
    } else if (body.zaaluren === true) {
      doe(`INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde, terreinen) SELECT zaal_id, ?2, weekdag, begin, einde, terreinen ${BLOKKEN}`);
      mee.push('zaaluren');
    }
    // De planning zelf past een beheerder daarna toe: dan bestaan de ploegen, en ziet hij wat er gebeurt.
    // Een training buiten de zalen, zoals op een school, staat niet in de planning en komt wel mee.
    if (body.trainingsuren === true) {
      doe(
        `INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, zaal_id, locatie_tekst, van, tot, vakantie_doorlopen)
         SELECT r.team_guid, ?2, r.weekdag, r.begin, r.einde, r.zaal_id, r.locatie_tekst, date(r.van, '+1 year'), date(r.tot, '+1 year'), r.vakantie_doorlopen ${REEKSEN}${plan?.trainingen.length ? ' AND r.zaal_id IS NULL' : ''}`
      );
      mee.push('trainingsuren');
    }
    for (const [keuze, welke] of [['coordinatoren', COORD], ['begeleiding', BEGELEIDING]]) {
      if (body[keuze] !== true) continue;
      doe(`INSERT INTO rollen (persoon_id, rol, team_guid, seizoen, bron, functie) SELECT r.persoon_id, r.rol, r.team_guid, ?2, 'club', r.functie ${ROLLEN_VAN_CLUB} ${welke}`);
      mee.push(keuze);
    }
  }
  opdrachten.push(ledenWachten(db), activeer(db, nieuw));
  await db.batch(opdrachten);

  await logSchrijf(db, {
    soort: 'beheer', wie: persoon.id, wat: `seizoen ${t.volgend.naam} gestart`,
    details: mee.length ? `overgenomen uit ${huidig.naam}: ${mee.join(', ')}` : 'bestond al, opnieuw aangezet',
  });
  return json({ seizoen: t.volgend, mee });
}

/** POST /api/admin/seizoen/terug  { seizoen } — het vorige seizoen weer aanzetten. */
export async function seizoenTerug(ctx) {
  const { db, seizoen: huidig, persoon } = ctx;
  const body = (await leesJson(ctx.request)) ?? {};
  const { vorig, mag_terug: magTerug } = await toestand(db, huidig, vandaagIso());
  if (!vorig) return fout(409, 'er is geen vorig seizoen');
  if (!magTerug) return fout(409, `er zijn al antwoorden in ${huidig.naam}; teruggaan kan niet meer`);
  if (body.seizoen !== vorig.code) return fout(409, 'het seizoen is intussen gewijzigd; herlaad de pagina');
  await db.batch([ledenWachten(db), activeer(db, vorig.code)]);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: `terug naar seizoen ${vorig.naam}`, details: `${huidig.naam} blijft bewaard` });
  return json({ seizoen: vorig });
}
