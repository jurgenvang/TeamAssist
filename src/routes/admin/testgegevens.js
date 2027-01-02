// Testgegevens wissen voor de club echt begint (S85, 0.99.0; gevraagd door Jurgen, 31 december 2026).
//
// Geen volledige reset. Leden, ouders, rollen, ploegen, zalen, trainingen, wedstrijden en
// instellingen blijven altijd staan: die geeft de bond niet terug. Wat hier niet genoemd is,
// wordt niet geraakt, dus een nieuwe tabel evenmin.
//
// Vier sloten: enkel de clubbeheerder in eigen naam, een volledige backup van hoogstens een dag
// oud, een woord dat je intikt, en het aantal dat je zag moet nog kloppen.

import { json, fout, leesJson } from '../../lib/http.js';
import { brusselDatum, plusDagen } from '../../lib/klok.js';
import { logSchrijf } from '../../lib/logboek.js';
import { standVan } from '../../lib/nachtbackup.js';
import { instellingLezen } from './instellingen.js';

export const WOORD = 'WISSEN';

const wis = (tabel, waar = '') => ({ tel: `SELECT count(*) FROM ${tabel}${waar}`, doe: [`DELETE FROM ${tabel}${waar}`] });
// Een taak is een plaats bij een wedstrijd: enkel wie ze opnam gaat eruit, zoals bij een nieuwe wedstrijd.
const TAAK = ' WHERE persoon_id IS NOT NULL OR probleem_gemeld = 1';

/**
 * Per groep wat er weggaat, in de volgorde die de verwijzingen vragen. Taken en aanwezigheid horen
 * samen: wie een taak doet, staat op aanwezig (0.98.6).
 */
export const GROEPEN = {
  antwoorden: [
    wis('aanwezigheden'), wis('afwezigheden'), wis('wedstrijdselecties'),
    { doe: [`UPDATE wedstrijden SET selectie_gepubliceerd = 0 WHERE selectie_gepubliceerd = 1`] },
    { tel: `SELECT count(*) FROM wedstrijdtaken${TAAK}`, doe: [`UPDATE wedstrijdtaken SET persoon_id = NULL, toegewezen_door = NULL, toegewezen_tijdstip = NULL, probleem_gemeld = 0, probleem_reden = NULL, probleem_tijdstip = NULL${TAAK}`] },
    wis('vervoer_passagiers'), wis('vervoer_autos'), wis('vervoer_gezin'), wis('gezinsritten'), wis('gezinsgewoonten'), wis('gezinsstandaard'), wis('gezinsbussen'), wis('gezinsmomenten'), wis('gezinsmomentbussen'), wis('activiteit_notas'),
  ],
  // De welkomstmail blijft: die rij is het enige bewijs dat iemand ze al kreeg (welkom.js).
  berichten: [wis('berichten', ` WHERE coalesce(soort, '') <> 'welkom'`), wis('ploegberichten')],
  activiteiten: [{ doe: [`DELETE FROM activiteit_antwoorden`, `DELETE FROM activiteit_ploegen`] }, wis('activiteiten')],
  officials: [wis('officials_beschikbaarheid'), wis('officials_aanduidingen'), wis('officials_problemen'), wis('officials_mentor_beschikbaarheid'), wis('officials_mentors')],
  seizoen: [wis('indeling_spelers'), wis('indeling_ploegen'), wis('blijfantwoorden'), wis('blijfvragen')],
  // Enkel wat betaald heet: de bedragen en de mededelingen blijven (0.104.0).
  lidgeld: [wis('lidgeld_betalingen')],
};

async function tel(db) {
  const delen = Object.entries(GROEPEN).map(([g, d]) => `(${d.filter((x) => x.tel).map((x) => `(${x.tel})`).join(' + ')}) AS ${g}`);
  return db.prepare(`SELECT ${delen.join(', ')}`).first();
}

/** Nam iemand het laatste etmaal een volledige backup, of deed de nacht dat? Die zonder persoonsgegevens bevat geen antwoorden. */
async function heeftBackup(db) {
  const rij = await db
    .prepare(`SELECT 1 AS ja FROM logboek WHERE soort = 'beheer' AND wat = 'volledige backup, met persoonsgegevens: gedownload' AND tijdstip > datetime('now', '-1 day') LIMIT 1`)
    .first();
  if (rij) return true;
  const nacht = await standVan(db);
  return nacht?.klaar === true && nacht.dag >= plusDagen(brusselDatum(), -1);
}

/** GET /api/admin/testgegevens: hoeveel er per groep weg zou gaan. */
export async function testgegevensTonen({ db }) {
  const [aantallen, backup, modus] = await Promise.all([tel(db), heeftBackup(db), instellingLezen(db, 'bericht_modus', 'omleiden')]);
  return json({ aantallen, backup, echt: modus === 'normaal' });
}

/** POST /api/admin/testgegevens { groepen: [], woord, totaal } */
export async function testgegevensWissen({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const groepen = Array.isArray(body.groepen) ? [...new Set(body.groepen)] : [];
  if (!groepen.length || !groepen.every((g) => Object.hasOwn(GROEPEN, g))) return fout(400, 'kies wat je wil wissen');
  if (body.woord !== WOORD) return fout(400, `tik ${WOORD} in om te bevestigen`);
  if (!(await heeftBackup(db))) return fout(409, 'neem eerst een volledige backup');
  const aantallen = await tel(db);
  const totaal = groepen.reduce((som, g) => som + aantallen[g], 0);
  if (totaal !== body.totaal) return fout(409, 'er kwam intussen iets bij of er ging iets weg: kijk de aantallen opnieuw na');
  // Eerst het spoor: zonder spoor wist niemand iets.
  if (!(await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'testgegevens wissen', details: groepen.map((g) => `${g}: ${aantallen[g]}`).join(', ') }))) return fout(503, 'dat lukt nu even niet');
  // Eén batch: alles of niets.
  await db.batch(groepen.flatMap((g) => GROEPEN[g]).flatMap((d) => d.doe).map((s) => db.prepare(s)));
  return json({ gewist: totaal, aantallen: await tel(db) });
}
