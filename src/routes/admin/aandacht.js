// Wat vraagt aandacht? (S58, S59 en C48, 0.93.0)
//
// Eén lijst voor wie iets beheert. Tot dan stond het verspreid: een ouder om goed te
// keuren bij Personen, een mislukte taak in het Logboek, een probleem van een official in
// het Cluboverzicht. Wie een scherm niet opende, wist het niet.
//
// Enkel aantallen en waar je het vindt: het werk zelf gebeurt op het scherm waar het
// altijd al stond. Elk deel volgt het recht van dat scherm.

import { json, fout, leesJson } from '../../lib/http.js';
import { ADRES_GEWEIGERD } from '../../lib/contactbewijs.js';
import { brusselDatum } from '../../lib/klok.js';
import { GAAT_NIET_DOOR } from '../../lib/aanwezigheidregels.js';
import { PUBLIEK as NACHTBACKUP } from '../../lib/nachtbackup.js';
import { soortenVoor } from './logboek.js';

const NIET_DOOR = GAAT_NIET_DOOR.map((s) => `'${s}'`).join(', ');
export const STAPPEN_WEG = 'eerste_stappen_weg';

/** Wat er geteld wordt, met het recht van het scherm waar het staat. */
const PUNTEN = [
  { code: 'clubvragen', recht: 'personen.beheren', sql: `SELECT count(*) AS n FROM clubvragen WHERE afgehandeld_op IS NULL` },
  { code: 'oudervragen', recht: 'personen.beheren', sql: `SELECT count(*) AS n FROM ouder_vragen` },
  { code: 'aanmeldingen', recht: 'personen.beheren', sql: `SELECT count(DISTINCT email) AS n FROM aanmeldingen_wachtrij` },
  {
    code: 'mails', recht: 'personen.beheren',
    sql: `SELECT count(*) AS n FROM personen p WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.email IS NOT NULL
             AND (SELECT m.soort FROM mail_problemen m WHERE m.email = lower(p.email) ORDER BY m.tijdstip DESC LIMIT 1) IN ('geweigerd', 'spam')`,
  },
  { code: 'verkeerdadres', recht: 'personen.beheren', sql: `SELECT count(*) AS n FROM personen p WHERE p.actief = 1 AND p.is_testpersoon = 0 AND ${ADRES_GEWEIGERD}` },
  { code: 'officials', recht: 'officials.beheren', sql: `SELECT count(*) AS n FROM officials_problemen WHERE afgehandeld = 0` },
  {
    code: 'botsingen', recht: 'zalen.beheren',
    sql: `SELECT count(*) AS n FROM zaal_botsingen b JOIN trainingen t ON t.id = b.training_id WHERE t.datum >= ?1 AND t.status NOT IN (${NIET_DOOR})`, vandaag: true,
  },
  { code: 'appmeldingen', recht: 'techniek.beheren', sql: `SELECT count(*) AS n FROM app_meldingen WHERE status = 'nieuw'` },
];

const tel = async (db, sql, ...w) => (await db.prepare(sql).bind(...w).first())?.n ?? 0;

/**
 * Per gevolgde ploeg wat er nog ontbreekt (S59): enkel ploegen waar iets ontbreekt.
 * Een speler telt als niet te bereiken als hij noch een ouder een adres heeft.
 */
export async function watOntbreekt(db, seizoen, vandaag, { trainingen = true } = {}) {
  const { results = [] } = await db
    .prepare(
      `WITH leden AS (
         SELECT ts.team_guid, p.id, p.email,
                EXISTS (SELECT 1 FROM ouder_kind ok JOIN personen o ON o.id = ok.ouder_id AND o.actief = 1 AND o.email IS NOT NULL WHERE ok.kind_id = p.id) AS via_ouder
           FROM team_spelers ts JOIN personen p ON p.id = ts.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
          WHERE ts.seizoen = ?1 AND (ts.bij_bond = 1 OR ts.bron = 'club'))
       , per_ploeg AS (SELECT team_guid, count(*) AS spelers, sum(email IS NULL AND via_ouder = 0) AS zonder_adres FROM leden GROUP BY team_guid)
       SELECT t.guid, coalesce(t.naam_kort, t.naam) AS naam,
              EXISTS (SELECT 1 FROM rollen r JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0
                       WHERE r.rol = 'COACH' AND r.team_guid = t.guid AND r.seizoen = t.seizoen) AS coach,
              (EXISTS (SELECT 1 FROM trainingsreeksen x WHERE x.team_guid = t.guid AND x.seizoen = t.seizoen AND x.actief = 1 AND x.tot >= ?2)
               OR EXISTS (SELECT 1 FROM trainingen x WHERE x.team_guid = t.guid AND x.seizoen = t.seizoen AND x.datum >= ?2)) AS trainingen,
              coalesce(l.spelers, 0) AS spelers, coalesce(l.zonder_adres, 0) AS zonder_adres
         FROM teams t LEFT JOIN per_ploeg l ON l.team_guid = t.guid WHERE t.seizoen = ?1 AND t.gevolgd = 1
        ORDER BY t.categorie, t.naam`
    )
    .bind(seizoen, vandaag)
    .all();
  return results
    .map((t) => ({
      guid: t.guid, naam: t.naam, zonder_adres: t.zonder_adres,
      mist: [!t.coach && 'coach', !t.spelers && 'spelers', trainingen && !t.trainingen && 'trainingen'].filter(Boolean),
    }))
    .filter((t) => t.mist.length || t.zonder_adres);
}

/** De eerste stappen van een nieuwe club (C48), in de volgorde waarin ze zin hebben. */
export async function eersteStappen(db, seizoen, rechten) {
  const r = await db
    .prepare(
      `SELECT (SELECT waarde FROM instellingen WHERE sleutel = '${STAPPEN_WEG}') AS weg,
              (SELECT waarde FROM instellingen WHERE sleutel = 'club_guid') AS club,
              (SELECT waarde FROM instellingen WHERE sleutel = 'clublogo_url') AS logo,
              (SELECT waarde FROM instellingen WHERE sleutel = 'privacy_gepubliceerd') AS privacy,
              (SELECT waarde FROM instellingen WHERE sleutel = 'bericht_modus') AS modus,
              (SELECT waarde FROM instellingen WHERE sleutel = '${NACHTBACKUP}') AS backup,
              (SELECT count(*) FROM teams WHERE seizoen = ?1 AND gevolgd = 1) AS ploegen,
              (SELECT count(*) FROM team_spelers WHERE seizoen = ?1) AS leden,
              (SELECT count(*) FROM rollen WHERE seizoen = ?1 AND rol = 'COACH') AS coaches,
              (SELECT count(*) FROM zalen WHERE actief = 1) AS zalen,
              (SELECT count(*) FROM trainingsreeksen WHERE seizoen = ?1 AND actief = 1) AS trainingen,
              (SELECT count(DISTINCT r.persoon_id) FROM rollen r JOIN personen p ON p.id = r.persoon_id AND p.actief = 1 AND p.is_testpersoon = 0 WHERE r.rol = 'ADMIN') AS beheerders`
    )
    .bind(seizoen)
    .first();
  if (r.weg === '1') return null;
  const stappen = [
    ['club', r.club], ['huisstijl', r.logo], ['beheerder', r.beheerders > 1], ['ploegen', r.ploegen],
    rechten.mag('leden.beheren') && ['leden', r.leden],
    ['coaches', r.coaches],
    rechten.mag('zalen.beheren') && ['zalen', r.zalen],
    rechten.mag('trainingen.plannen') && ['trainingen', r.trainingen],
    ['privacy', r.privacy === '1'], ['backup', r.backup], ['berichten', r.modus === 'normaal'],
  ].filter(Boolean).map(([code, klaar]) => ({ code, klaar: Boolean(klaar) }));
  return stappen.every((s) => s.klaar) ? null : stappen;
}

/**
 * GET /api/admin/aandacht — zonder route.recht: wie niets beheert, krijgt een lege lijst.
 * `?teller=1` geeft enkel het getal bij Beheer.
 */
export async function aandachtTonen(ctx, { nu = new Date() } = {}) {
  const { db, rechten, seizoen, request } = ctx;
  const vandaag = brusselDatum(nu);
  const punten = await Promise.all(
    PUNTEN.filter((p) => rechten.mag(p.recht)).map(async (p) => ({ code: p.code, aantal: await tel(db, p.sql, ...(p.vandaag ? [vandaag] : [])) }))
  );
  if (rechten.mag('logboek.bekijken')) {
    const soorten = soortenVoor(rechten);
    punten.push({ code: 'logboek', aantal: await tel(db, `SELECT count(*) AS n FROM logboek WHERE afgehandeld = 0 AND soort IN (${soorten.map(() => '?').join(', ')})`, ...soorten) });
  }
  const open = punten.filter((p) => p.aantal);
  // Het getal telt onderwerpen en niet regels: honderd regels in het logboek zijn één ding om te bekijken.
  if (new URL(request.url).searchParams.get('teller') === '1') return json({ aantal: open.length });
  const club = rechten.mag('systeem.beheren');
  return json({
    punten: open,
    ploegen: club ? await watOntbreekt(db, seizoen.code, vandaag, { trainingen: rechten.mag('trainingen.plannen') }) : null,
    stappen: club ? await eersteStappen(db, seizoen.code, rechten) : null,
  });
}

/** POST /api/admin/aandacht/stappen  { weg: true } — de eerste stappen niet meer tonen. */
export async function stappenWeg({ db, request }) {
  const body = await leesJson(request);
  if (typeof body?.weg !== 'boolean') return fout(400, 'weg ontbreekt');
  await db
    .prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`)
    .bind(STAPPEN_WEG, body.weg ? '1' : '0')
    .run();
  return json({ weg: body.weg });
}
