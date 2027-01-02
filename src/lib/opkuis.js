// Opruiming (T15): logboek, taak_runs, berichten, en het definitief
// verwijderen van een inactieve persoon.
//
// Elke functie hier is een zuiver stukje SQL, geen droogloop — dit draait
// enkel automatisch via de uurcron (geplandetaken.js), nooit met een klik
// van een beheerder. Dat is bewust: een bewaartermijn is een beleidskeuze die
// al vastligt (zie de backlog), geen actie die telkens bevestigd moet worden.

import { instellingLezen } from '../routes/admin/instellingen.js';
import { HOORT_BIJ, sluitSessies } from './sessies.js';
import { grensVorigSeizoen, OPKUIS_STANDAARD } from './seizoensgrens.js';
import { brusselDatum } from './klok.js';

const LOGBOEK_DAGEN = 365;
const TAAK_RUNS_DAGEN = 30;
const BERICHTEN_DAGEN = 120;
const INACTIEF_DAGEN = 180;
export const WACHTRIJ_DAGEN = 30;

/**
 * Een afgehandelde logboekregel ouder dan een jaar. `afgehandeld = 0`
 * verdwijnt nooit automatisch, hoe oud ook — dat markeert iets dat nog
 * opvolging vraagt.
 */
export async function kuisLogboekOp(db) {
  const uit = await db
    .prepare(`DELETE FROM logboek WHERE afgehandeld = 1 AND tijdstip < datetime('now', ?)`)
    .bind(`-${LOGBOEK_DAGEN} days`)
    .run();
  return uit.meta?.changes ?? 0;
}

/**
 * Puur operationeel — bedoeld om een patroon te herkennen, geen archief.
 *
 * De laatste geslaagde run van elke taak blijft altijd staan, hoe oud ook
 * (0.30.1). Zonder die regel was na een maand stilte niet meer te zien
 * wanneer een taak voor het laatst lukte — en dus niet of hij ooit
 * gewerkt had. Dezelfde regel als YOAssist voor de laatste syncronde (V33).
 */
export async function kuisTaakRunsOp(db) {
  const uit = await db
    .prepare(
      `DELETE FROM taak_runs WHERE geeindigd < datetime('now', ?)
          AND id NOT IN (SELECT max(id) FROM taak_runs WHERE status = 'ok' GROUP BY taak)`
    )
    .bind(`-${TAAK_RUNS_DAGEN} days`)
    .run();
  return uit.meta?.changes ?? 0;
}

/**
 * Zoals bij YOAssist: de bron voor 'Mijn berichten', 120 dagen. Behalve de
 * welkomstmail (0.53.0): die rij is ook het enige bewijs dat iemand ze al
 * kreeg (welkom.js).
 */
export async function kuisBerichtenOp(db) {
  const uit = await db
    .prepare(`DELETE FROM berichten WHERE verzonden < datetime('now', ?) AND coalesce(soort, '') <> 'welkom'`)
    .bind(`-${BERICHTEN_DAGEN} days`)
    .run();
  return uit.meta?.changes ?? 0;
}

/**
 * De reden en de toelichting bij een afwezigheid van een vorig seizoen (0.63.0,
 * zie seizoensgrens.js). Dat iemand afwezig was, blijft staan. De dag van de
 * activiteit telt; bestaat die niet meer, dan de dag van het antwoord.
 */
export async function kuisRedenenOp(db, vandaag = brusselDatum()) {
  const grens = grensVorigSeizoen(vandaag, await instellingLezen(db, 'opkuis_vorig_seizoen', OPKUIS_STANDAARD));
  const uit = await db
    .prepare(
      `UPDATE aanwezigheden SET opgave_reden = NULL, opgave_toelichting = NULL
        WHERE (opgave_reden IS NOT NULL OR opgave_toelichting IS NOT NULL)
          AND coalesce(
                CASE soort WHEN 'training' THEN (SELECT t.datum FROM trainingen t WHERE t.id = activiteit_id)
                           ELSE (SELECT w.datum FROM wedstrijden w WHERE w.id = activiteit_id) END,
                date(opgave_tijdstip), date(aangemaakt)) < ?`
    )
    .bind(grens)
    .run();
  // Een langere afwezigheid (0.72.0) is niets anders dan een reden met datums.
  await db.prepare(`UPDATE aanwezigheden SET afwezigheid_id = NULL WHERE afwezigheid_id IN (SELECT id FROM afwezigheden WHERE tot < ?)`).bind(grens).run();
  const perioden = await db.prepare(`DELETE FROM afwezigheden WHERE tot < ?`).bind(grens).run();
  // Wie met wie reed en wie naar het ploegfeest kwam (0.88.0): ook dat heeft de club daarna niet meer nodig.
  const rest = [
    `DELETE FROM vervoer_passagiers WHERE wedstrijd_id IN (SELECT id FROM wedstrijden WHERE datum < ?)`,
    `DELETE FROM vervoer_autos WHERE wedstrijd_id IN (SELECT id FROM wedstrijden WHERE datum < ?)`,
    `DELETE FROM vervoer_gezin WHERE wedstrijd_id IN (SELECT id FROM wedstrijden WHERE datum < ?)`,
    // Hoe iemand ging en terugkwam (S114, 0.105.0), ook van een training die intussen weg is.
    `DELETE FROM gezinsritten WHERE soort = 'training' AND NOT EXISTS (SELECT 1 FROM trainingen t WHERE t.id = activiteit_id AND t.datum >= ?)`,
    `DELETE FROM gezinsritten WHERE soort = 'wedstrijd' AND NOT EXISTS (SELECT 1 FROM wedstrijden w WHERE w.id = activiteit_id AND w.datum >= ?)`,
    `DELETE FROM gezinsgewoonten WHERE seizoen < substr(?, 1, 4)`,
    `DELETE FROM gezinsbussen WHERE seizoen < substr(?, 1, 4)`,
    `DELETE FROM gezinsmomenten WHERE seizoen < substr(?, 1, 4)`,
    `DELETE FROM gezinsmomentbussen WHERE seizoen < substr(?, 1, 4)`,
    `DELETE FROM activiteit_antwoorden WHERE activiteit_id IN (SELECT id FROM activiteiten WHERE coalesce(tot, datum) < ?)`,
    // Wat de begeleiding schreef (0.93.0).
    `DELETE FROM ploegberichten WHERE verstuurd < ?`,
    `DELETE FROM activiteit_notas WHERE soort = 'training' AND NOT EXISTS (SELECT 1 FROM trainingen t WHERE t.id = activiteit_id AND t.datum >= ?)`,
    `DELETE FROM activiteit_notas WHERE soort = 'wedstrijd' AND NOT EXISTS (SELECT 1 FROM wedstrijden w WHERE w.id = activiteit_id AND w.datum >= ?)`,
    // Een indeling voor een seizoen dat al gedaan is.
    `DELETE FROM indeling_ploegen WHERE seizoen < substr(?, 1, 4)`,
    // Een planning van de trainingen die nooit toegepast werd (S96).
    `DELETE FROM trainingsplannen WHERE seizoen < substr(?, 1, 4)`,
    // Wie zou blijven (S77, 0.99.0): dat weet je zodra dat seizoen bezig is. Een jaar vroeger dan de indeling dus.
    `DELETE FROM blijfantwoorden WHERE substr(seizoen, 1, 4) <= substr(?, 1, 4)`,
    `DELETE FROM blijfvragen WHERE substr(seizoen, 1, 4) <= substr(?, 1, 4)`,
  ];
  let extra = 0;
  for (const sql of rest) extra += (await db.prepare(sql).bind(grens).run()).meta?.changes ?? 0;
  return (uit.meta?.changes ?? 0) + (perioden.meta?.changes ?? 0) + extra;
}

/**
 * Wie zich aanmeldde met een adres dat niemand kent (0.63.0): na een maand
 * zonder nieuwe poging heeft de club dat adres niet meer nodig.
 */
export async function kuisWachtrijOp(db) {
  const uit = await db
    .prepare(`DELETE FROM aanmeldingen_wachtrij WHERE laatste_poging < datetime('now', ?)`)
    .bind(`-${WACHTRIJ_DAGEN} days`)
    .run();
  return uit.meta?.changes ?? 0;
}

/**
 * Aanmeldcodes die op zijn, en sessies die niet meer gelden (0.96.0): te lang niet gebruikt, of de
 * persoon is geen lid meer of kreeg een ander adres. Ze openen niets meer; dit ruimt enkel op.
 */
export async function kuisSessiesOp(db) {
  const a = await db.prepare(`DELETE FROM aanmeldcodes WHERE geldig_tot < datetime('now')`).run();
  await db.prepare(`DELETE FROM gsmcodes WHERE geldig_tot < datetime('now')`).run();
  const b = await sluitSessies(db, `geldig_tot < datetime('now')
    OR (persoon_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM personen p WHERE p.id = sessies.persoon_id AND p.actief = 1 AND ${HOORT_BIJ('sessies.email')}))`);
  // Een sleutel voor Face ID of een vingerafdruk (0.98.0) geldt enkel met het adres waarmee ze gemaakt werd.
  const c = await db.prepare(`DELETE FROM passkeys WHERE NOT EXISTS (SELECT 1 FROM personen p WHERE p.id = passkeys.persoon_id AND p.actief = 1 AND ${HOORT_BIJ('passkeys.email')})`).run();
  await db.prepare(`DELETE FROM passkey_uitdagingen WHERE geldig_tot < datetime('now')`).run();
  return (a.meta?.changes ?? 0) + b + (c.meta?.changes ?? 0);
}

/**
 * Een opgeladen ledenbestand (0.88.0): wat ervoor stond, is na dertig dagen niet meer
 * terug te zetten. Een mail die niet aankwam, blijft even lang als de berichten.
 */
export async function kuisInvoerOp(db) {
  const a = await db.prepare(`DELETE FROM ledenbestand_invoer WHERE tijdstip < datetime('now', '-30 days')`).run();
  const b = await db.prepare(`DELETE FROM mail_problemen WHERE tijdstip < datetime('now', ?)`).bind(`-${BERICHTEN_DAGEN} days`).run();
  // Een melding over de app die al een jaar afgesloten is (0.89.0): van wie ze kwam, doet er niet meer toe.
  const c = await db
    .prepare(`UPDATE app_meldingen SET persoon_id = NULL WHERE persoon_id IS NOT NULL AND status IN ('klaar', 'niet') AND coalesce(gewijzigd, aangemaakt) < datetime('now', '-365 days')`)
    .run();
  // Een vraag aan de club (0.98.0): een jaar na het antwoord heeft niemand ze nog nodig.
  const d = await db.prepare(`DELETE FROM clubvragen WHERE afgehandeld_op < datetime('now', '-365 days')`).run();
  return (a.meta?.changes ?? 0) + (b.meta?.changes ?? 0) + (c.meta?.changes ?? 0) + (d.meta?.changes ?? 0);
}

/**
 * Het account bij de bond van wie geen lid meer is (0.73.0): meteen, en niet pas
 * na de 180 dagen hieronder. Een wachtwoord heeft de club dan niet meer nodig.
 */
export async function kuisBondaccountsOp(db) {
  const uit = await db.prepare(`DELETE FROM bond_accounts WHERE persoon_id IN (SELECT id FROM personen WHERE actief = 0)`).run();
  return uit.meta?.changes ?? 0;
}

/**
 * Verwijdert elke persoon die 180 dagen of langer inactief is.
 *
 * Wat volledig mee verwijderd wordt — `persoon_id` is daar deel van de
 * primary key of anderszins zonder betekenisvolle anonieme vorm:
 *   accounts, team_spelers, rollen, ouder_kind, wedstrijdselecties, berichten.
 *
 * Wat bewaard blijft, met de identiteit losgekoppeld — nuttig voor
 * clubstatistieken (aanwezigheidsgraad per team/seizoen):
 *   aanwezigheden, op alle vier de kolommen die een persoon_id kunnen
 *   bevatten (persoon_id zelf, en opgave_door/uitgesloten_door/
 *   vaststelling_door — geen van die drie heeft een eigen FK-afdwinging,
 *   maar zonder ze los te koppelen zou de identiteit daar alsnog blijven
 *   staan, ook op ándermans aanwezigheidsrij).
 *
 * `logboek.wie` wordt bewust niet losgekoppeld: een logboek is een
 * verantwoordingsspoor, en "wie deed dit" hoort te blijven staan ook nadat
 * iemand de club verlaten heeft — dat is precies het doel van zo'n spoor.
 */
export async function verwijderInactievePersonenOp(db) {
  const inactief = await db
    .prepare(`SELECT id FROM personen WHERE actief = 0 AND inactief_sinds < datetime('now', ?)`)
    .bind(`-${INACTIEF_DAGEN} days`)
    .all();

  let aantal = 0;
  for (const { id } of inactief.results ?? []) {
    // Ook bij het aanmeldsysteem weg (S14, 0.88.0): eerst onthouden, want na het wissen is het nummer weg.
    await db.prepare(`INSERT INTO te_wissen_accounts (sub) SELECT sub FROM accounts WHERE persoon_id = ? AND sub NOT LIKE 'eigen:%' ON CONFLICT DO NOTHING`).bind(id).run();
    await db.prepare(`DELETE FROM mail_problemen WHERE email = (SELECT lower(email) FROM personen WHERE id = ?)`).bind(id).run();
    await db.prepare(`DELETE FROM accounts WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM sessies WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM aanmeldcodes WHERE persoon_id = ? OR email = (SELECT email FROM personen WHERE id = ?)`).bind(id, id).run();
    // Sinds 0.108.0: codes per sms, en wat er over zijn adres en nummer bevestigd is.
    await db.prepare(`DELETE FROM gsmcodes WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM contactbewijzen WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE contactbewijzen SET gevraagd_door = NULL WHERE gevraagd_door = ?`).bind(id).run();
    await db.prepare(`DELETE FROM team_spelers WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM rollen WHERE persoon_id = ?`).bind(id).run();
    // Sinds 0.32.0: een openstaande vraag om toestemming, als kind of als ouder.
    await db.prepare(`DELETE FROM ouder_toestemming WHERE ouder_id = ? OR kind_id = ?`).bind(id, id).run();
    await db.prepare(`DELETE FROM ouder_kind WHERE ouder_id = ? OR kind_id = ?`).bind(id, id).run();
    await db.prepare(`DELETE FROM wedstrijdselecties WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM berichten WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM mail_wachtrij WHERE persoon_id = ?`).bind(id).run();
    // Sinds 0.28.0: wie welke mededeling wegklikte. Zonder dit blokkeert de
    // foreign key het verwijderen van de persoon zelf.
    await db.prepare(`DELETE FROM mededeling_gezien WHERE persoon_id = ?`).bind(id).run();
    // Sinds 0.29.0: de toestellen van de persoon.
    await db.prepare(`DELETE FROM push_abonnementen WHERE persoon_id = ?`).bind(id).run();
    // Sinds 0.30.0: de module Officials. Beschikbaarheden, aanduidingen,
    // problemen en voorkeuren gaan mee weg. De vergoedingen blijven staan —
    // daar is persoon_id bewust geen foreign key, en de naam staat in de regel.
    await db.prepare(`DELETE FROM officials_beschikbaarheid WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM officials_aanduidingen WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM officials_problemen WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM officials_mentor_beschikbaarheid WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM officials_mentors WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM officials_vbl_aanduidingen WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM officials_voorkeuren WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM bond_accounts WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM mijnclub_ploegen WHERE persoon_id = ?`).bind(id).run();
    // Sinds 0.88.0. Zijn auto gaat weg, en daarmee ook wie erin zat (ON DELETE CASCADE).
    await db.prepare(`DELETE FROM vervoer_passagiers WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM vervoer_autos WHERE persoon_id = ?`).bind(id).run();
    for (const tabel of ['vervoer_gezin', 'gezinsritten', 'gezinsgewoonten', 'gezinsmomenten']) await db.prepare(`DELETE FROM ${tabel} WHERE kind_id = ? OR ouder_id = ?`).bind(id, id).run();
    await db.prepare(`DELETE FROM gezinsstandaard WHERE kind_id = ? OR ouder_id = ?`).bind(id, id).run();
    for (const tabel of ['gezinsbussen', 'gezinsmomentbussen']) await db.prepare(`DELETE FROM ${tabel} WHERE kind_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM activiteit_antwoorden WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE activiteit_antwoorden SET door = NULL WHERE door = ?`).bind(id).run();
    await db.prepare(`UPDATE activiteiten SET gemaakt_door = NULL WHERE gemaakt_door = ?`).bind(id).run();
    await db.prepare(`DELETE FROM coach_vast WHERE persoon_id = ?`).bind(id).run();
    // Sinds 0.104.0: zijn lidgeld, en daarmee wat hij betaalde (ON DELETE CASCADE). De app is de boekhouding niet.
    await db.prepare(`DELETE FROM lidgelden WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE lidgeld_betalingen SET door = NULL WHERE door = ?`).bind(id).run();
    await db.prepare(`DELETE FROM ouder_vragen WHERE kind_id = ? OR aanvrager_id = ?`).bind(id, id).run();
    // Sinds 0.89.0: het probleem blijft nuttig, van wie het kwam niet.
    await db.prepare(`UPDATE app_meldingen SET persoon_id = NULL WHERE persoon_id = ?`).bind(id).run();
    // Sinds 0.98.0: zijn vragen aan de club gaan weg; wat hij als beheerder antwoordde, blijft bij wie het vroeg.
    await db.prepare(`DELETE FROM clubvragen WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE clubvragen SET over_id = NULL WHERE over_id = ?`).bind(id).run();
    await db.prepare(`UPDATE clubvragen SET afgehandeld_door = NULL WHERE afgehandeld_door = ?`).bind(id).run();
    await db.prepare(`DELETE FROM passkeys WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM passkey_uitdagingen WHERE persoon_id = ?`).bind(id).run();
    // Sinds 0.93.0: wat hij aan zijn ploeg schreef, blijft voor de ploeg staan tot de opkuis van het seizoen.
    await db.prepare(`UPDATE activiteit_notas SET door = NULL WHERE door = ?`).bind(id).run();
    await db.prepare(`UPDATE ploegberichten SET persoon_id = NULL WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM indeling_spelers WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE indeling_spelers SET door = NULL WHERE door = ?`).bind(id).run();
    await db.prepare(`DELETE FROM blijfantwoorden WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE blijfantwoorden SET door = NULL WHERE door = ?`).bind(id).run();
    await db.prepare(`UPDATE personen SET foto_door = NULL WHERE foto_door = ?`).bind(id).run();
    await db.prepare(`UPDATE officials_aanduidingen SET toegewezen_door = NULL WHERE toegewezen_door = ?`).bind(id).run();
    await db.prepare(`UPDATE officials_mentors SET toegewezen_door = NULL WHERE toegewezen_door = ?`).bind(id).run();

    // Sinds 0.72.0: de langere afwezigheden, en zijn spoor in die van zijn kind.
    await db.prepare(`UPDATE aanwezigheden SET afwezigheid_id = NULL WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM afwezigheden WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE afwezigheden SET door = NULL WHERE door = ?`).bind(id).run();
    await db.prepare(`UPDATE aanwezigheden SET persoon_id = NULL WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE aanwezigheden SET opgave_door = NULL WHERE opgave_door = ?`).bind(id).run();
    await db.prepare(`UPDATE aanwezigheden SET uitgesloten_door = NULL WHERE uitgesloten_door = ?`).bind(id).run();
    await db.prepare(`UPDATE aanwezigheden SET vaststelling_door = NULL WHERE vaststelling_door = ?`).bind(id).run();
    // Wedstrijdtaken (T1, 0.26.0) stonden hier niet bij: een persoon met een
    // toegewezen taak liet het verwijderen mislukken op de foreign key, en
    // daarmee de hele ronde. Zoals bij aanwezigheden blijft de taak bestaan
    // en wordt enkel de persoon losgekoppeld — ook als toewijzer en bij een
    // open taak opnieuw een open plaats.
    await db.prepare(`UPDATE wedstrijdtaken SET persoon_id = NULL WHERE persoon_id = ?`).bind(id).run();
    await db.prepare(`UPDATE wedstrijdtaken SET toegewezen_door = NULL WHERE toegewezen_door = ?`).bind(id).run();

    // Vóór het wissen zelf: anders kan een oude backup hem terugbrengen (0.64.0).
    await db.prepare(`INSERT INTO gewiste_personen (id) VALUES (?) ON CONFLICT DO NOTHING`).bind(id).run();
    await db.prepare(`DELETE FROM personen WHERE id = ?`).bind(id).run();
    aantal += 1;
  }
  return aantal;
}
