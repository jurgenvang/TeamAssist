// De platformbeheerder tijdelijk laten meekijken (S32, 0.86.0).
//
// Hij ziet geen leden, tenzij een clubbeheerder het zelf toestaat, en dan voor een
// beperkte tijd. Hij ziet wat die beheerder ziet, en kan niets wijzigen: elk verzoek
// dat geen GET is, wordt geweigerd. Wat hij opent, staat in het logboek van de club.
//
// Vervalt vanzelf: na de termijn, en ook als wie het toestond geen beheerder meer is.

import { isPlatformbeheerder, platformLog } from '../platform/platform.js';
import { logSchrijf } from './logboek.js';

export const TERMIJNEN = [1, 3, 7];
const TOT = 'meekijken_tot';
const DOOR = 'meekijken_door';

// Meekijken is geen kopie nemen: de ledenlijst als bestand blijft bij de club. En wat
// van de beheerder persoonlijk is, heeft met de club niets te maken.
const NIET = ['/api/admin/vragen', '/api/admin/ledenbestand', '/api/admin/sjabloon', '/api/admin/backup', '/api/admin/aanwezigheid/bestand', '/api/berichten', '/api/mij/gegevens', '/api/mij/bond', '/api/officials/vergoeding', '/api/coachvergoeding', '/api/lidgeld', '/api/admin/lidgeld', '/api/officials/agenda'];
export const magMeekijken = (methode, pad) =>
  methode === 'GET' && (pad === '/api/berichten/ongelezen' || !NIET.some((n) => pad === n || pad.startsWith(`${n}/`)));

/** Wie het toestond en tot wanneer, of null. */
export async function meekijkstand(db) {
  return db
    .prepare(
      `SELECT p.*, t.waarde AS meekijken_tot
         FROM instellingen t
         JOIN instellingen d ON d.sleutel = '${DOOR}'
         JOIN personen p ON p.id = d.waarde AND p.actief = 1 AND p.is_testpersoon = 0
        WHERE t.sleutel = '${TOT}' AND t.waarde > datetime('now')
          AND EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = p.id AND r.rol = 'ADMIN')`
    )
    .first();
}

/** Zet het open voor `dagen`, of dicht met 0. */
export async function zetMeekijken(db, persoonId, dagen) {
  const zet = (sleutel, waarde) => db
    .prepare(
      `INSERT INTO instellingen (sleutel, waarde) VALUES (?1, ${waarde})
       ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`
    );
  await db.batch([
    zet(TOT, `datetime('now', ?2)`).bind(TOT, `+${dagen} days`),
    zet(DOOR, '?2').bind(DOOR, persoonId),
  ]);
}

/**
 * Voor een adres dat bij geen enkele persoon van de club hoort.
 * @returns {Promise<{platform: boolean, persoon: object|null}>}
 */
export async function kijktMee(env, email) {
  if (!(await isPlatformbeheerder(env, email))) return { platform: false, persoon: null };
  return { platform: true, persoon: await meekijkstand(env.DB) };
}

/** Eén regel per keer dat hij de app opent, bij de club en bij het platform. */
export async function logMeekijken(env, email) {
  await logSchrijf(env.DB, { soort: 'aanmelding', wat: 'de platformbeheerder kijkt mee', details: email });
  await platformLog(env, { wie: email, club: env.CLUB?.code ?? null, wat: 'meegekeken' });
}
