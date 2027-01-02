// Twee fiches van één persoon samenvoegen (S24, 0.88.0).
//
// Een beheerder kiest de twee fiches en ziet per veld wat blijft; de app zoekt zelf geen
// dubbels. Alles wat naar de fiche verwijst die verdwijnt, verhuist. Staat het bij beide
// (dezelfde ploeg, hetzelfde antwoord), dan wint wat er bij de blijvende fiche stond.

import { gsmNummer } from './gsm.js';
import { EIGEN, VIA_GSM } from './sessies.js';

/**
 * Elke kolom die naar een persoon verwijst: [tabel, kolom]. Een nieuwe tabel hoort hier
 * ook in; test/personen-beheer.test.mjs vergelijkt met de foreign keys van het schema.
 */
export const VERWIJZINGEN = [
  ['personen', 'foto_door'],
  ['rollen', 'persoon_id'], ['team_spelers', 'persoon_id'], ['ouder_kind', 'ouder_id'], ['ouder_kind', 'kind_id'],
  ['ouder_toestemming', 'ouder_id'], ['ouder_toestemming', 'kind_id'], ['ouder_vragen', 'kind_id'], ['sessies', 'persoon_id'], ['aanmeldcodes', 'persoon_id'], ['ouder_vragen', 'aanvrager_id'],
  ['berichten', 'persoon_id'], ['mail_wachtrij', 'persoon_id'], ['push_abonnementen', 'persoon_id'],
  ['mededelingen', 'gezet_door'], ['mededeling_gezien', 'persoon_id'],
  ['afwezigheden', 'persoon_id'], ['afwezigheden', 'door'],
  ['aanwezigheden', 'persoon_id'], ['aanwezigheden', 'opgave_door'], ['aanwezigheden', 'uitgesloten_door'], ['aanwezigheden', 'vaststelling_door'],
  ['wedstrijdselecties', 'persoon_id'], ['wedstrijdtaken', 'persoon_id'], ['wedstrijdtaken', 'toegewezen_door'],
  ['officials_wedstrijd', 'refs_bevestigd_door'], ['officials_beschikbaarheid', 'persoon_id'],
  ['officials_aanduidingen', 'persoon_id'], ['officials_aanduidingen', 'toegewezen_door'], ['officials_problemen', 'persoon_id'],
  ['officials_mentor_beschikbaarheid', 'persoon_id'], ['officials_mentors', 'persoon_id'], ['officials_mentors', 'toegewezen_door'], ['officials_mentor_verwerkt', 'persoon_id'],
  ['officials_maanden', 'afgesloten_door'], ['officials_vergoeding_regels', 'persoon_id'], ['officials_vergoeding_verwerkt', 'persoon_id'],
  ['officials_voorkeuren', 'persoon_id'], ['officials_vbl_aanduidingen', 'persoon_id'], ['officials_volg_clubs', 'toegevoegd_door'],
  ['mijnclub_ploegen', 'persoon_id'], ['vervoer_autos', 'persoon_id'], ['vervoer_passagiers', 'persoon_id'], ['vervoer_gezin', 'kind_id'], ['vervoer_gezin', 'ouder_id'],
  ['gezinsritten', 'kind_id'], ['gezinsritten', 'ouder_id'], ['gezinsgewoonten', 'kind_id'], ['gezinsgewoonten', 'ouder_id'], ['gezinsstandaard', 'kind_id'], ['gezinsstandaard', 'ouder_id'], ['gezinsbussen', 'kind_id'], ['gezinsmomenten', 'kind_id'], ['gezinsmomenten', 'ouder_id'], ['gezinsmomentbussen', 'kind_id'],
  ['activiteiten', 'gemaakt_door'], ['activiteit_antwoorden', 'persoon_id'], ['activiteit_antwoorden', 'door'],
  ['coach_vast', 'persoon_id'], ['coach_maanden', 'afgesloten_door'], ['coach_vergoeding_regels', 'persoon_id'],
  ['ledenbestand_invoer', 'door'], ['app_meldingen', 'persoon_id'],
  ['clubvragen', 'persoon_id'], ['clubvragen', 'over_id'], ['clubvragen', 'afgehandeld_door'], ['passkeys', 'persoon_id'], ['passkey_uitdagingen', 'persoon_id'],
  ['gsmcodes', 'persoon_id'], ['contactbewijzen', 'persoon_id'], ['contactbewijzen', 'gevraagd_door'],
  ['activiteit_notas', 'door'], ['ploegberichten', 'persoon_id'], ['indeling_spelers', 'persoon_id'], ['indeling_spelers', 'door'],
  ['blijfantwoorden', 'persoon_id'], ['blijfantwoorden', 'door'], ['lidgelden', 'persoon_id'], ['lidgeld_betalingen', 'door'],
];

/** Wat de beheerder per veld kan kiezen. */
export const KEUZEVELDEN = {
  voornaam: 'Voornaam', achternaam: 'Achternaam', geboortedatum: 'Geboortedatum', email: 'E-mailadres', tel_gsm: 'Gsm', tel_vast: 'Vaste telefoon',
  adres: 'Adres', lid: 'Lidnummer', diploma: 'Diploma',
};
// Velden die samen één ding zijn: half het ene adres en half het andere is geen adres.
const SAMEN = { adres: ['straat', 'nummer', 'bus', 'postcode', 'gemeente'], lid: ['lid_nr', 'lid_club', 'lid_club_bewezen_op', 'lid_club_zelf_op'] };
const kolommenVan = (veld) => SAMEN[veld] ?? [veld];
const waarde = (p, veld) => kolommenVan(veld).filter((k) => !/_op$/.test(k)).map((k) => p[k]).filter(Boolean).join(' ') || null;

/** Waarom het niet kan, of null. */
export function magNiet(houd, weg, { familie = false } = {}) {
  if (!houd || !weg) return 'kies twee bestaande fiches';
  if (houd.id === weg.id) return 'dat is twee keer dezelfde fiche';
  if (houd.is_testpersoon || weg.is_testpersoon) return 'een testpersoon kan je niet samenvoegen';
  // Twee leden met elk hun eigen nummer bij de bond zijn twee mensen.
  if (houd.rel_guid && weg.rel_guid) return 'de bond kent deze twee als verschillende leden';
  if (familie) return 'deze twee zijn als ouder en kind gekoppeld, of de ene is ouder en de andere kind. Koppel ze eerst los';
  return null;
}

/** Per veld wat er bij beide staat, met een voorstel: wat ingevuld is, en anders de blijvende fiche. */
export function vergelijk(houd, weg) {
  return Object.entries(KEUZEVELDEN)
    .map(([veld, naam]) => ({ veld, naam, houd: waarde(houd, veld), weg: waarde(weg, veld) }))
    .filter((v) => v.weg && v.weg !== v.houd)
    .map((v) => ({ ...v, keuze: v.houd ? 'houd' : 'weg' }));
}

/**
 * Alles in één bundel: alles of niets.
 * @param {string[]} uitWeg  de velden die van de verdwijnende fiche komen
 * @param {{houd: object|null, weg: object|null}} accounts
 */
export function opdrachtenSamenvoegen(db, houd, weg, uitWeg, accounts) {
  const uit = [];
  const doe = (sql, ...w) => uit.push(db.prepare(sql).bind(...w));

  // Eén antwoord per activiteit: laat dat van de blijvende fiche enkel winnen als er iets in staat.
  doe(
    `DELETE FROM aanwezigheden WHERE persoon_id = ?1 AND opgave_status IS NULL AND vaststelling_status IS NULL
        AND EXISTS (SELECT 1 FROM aanwezigheden w WHERE w.persoon_id = ?2 AND w.soort = aanwezigheden.soort AND w.activiteit_id = aanwezigheden.activiteit_id)`,
    houd.id, weg.id
  );
  // Hadden ze allebei lidgeld voor hetzelfde seizoen, dan blijft één rij over: wat bij de andere betaald was, verhuist eerst mee.
  doe(
    `UPDATE lidgeld_betalingen SET lidgeld_id = (SELECT h.id FROM lidgelden h JOIN lidgelden w ON w.seizoen = h.seizoen WHERE h.persoon_id = ?1 AND w.id = lidgeld_betalingen.lidgeld_id)
      WHERE lidgeld_id IN (SELECT w.id FROM lidgelden w JOIN lidgelden h ON h.seizoen = w.seizoen AND h.persoon_id = ?1 WHERE w.persoon_id = ?2)`,
    houd.id, weg.id
  );
  // Eén antwoord per adres en per nummer (0.108.0): dat van wat er straks op de fiche staat, blijft.
  for (const [soort, veld] of [['email', 'email'], ['gsm', 'tel_gsm']]) {
    doe(`DELETE FROM contactbewijzen WHERE persoon_id = ? AND soort = ?`, (uitWeg.includes(veld) ? houd : weg).id, soort);
  }
  for (const [tabel, kolom] of VERWIJZINGEN) {
    doe(`UPDATE OR IGNORE ${tabel} SET ${kolom} = ? WHERE ${kolom} = ?`, houd.id, weg.id);
    if (tabel !== 'personen') doe(`DELETE FROM ${tabel} WHERE ${kolom} = ?`, weg.id);
  }

  // Eén aanmelding per persoon: die van het adres dat blijft.
  const email = (uitWeg.includes('email') ? weg : houd).email ?? null;
  const gsm = gsmNummer((uitWeg.includes('tel_gsm') ? weg : houd).tel_gsm);
  const past = (a) => a && (String(a.email).toLowerCase() === String(email ?? '').toLowerCase() || (gsm !== null && a.email === `${VIA_GSM}${gsm}`));
  const blijft = past(accounts.weg) && !past(accounts.houd) ? accounts.weg : accounts.houd ?? (past(accounts.weg) ? accounts.weg : null);
  for (const a of [accounts.houd, accounts.weg]) {
    if (!a || a === blijft) continue;
    if (!a.sub.startsWith(EIGEN)) doe(`INSERT INTO te_wissen_accounts (sub) VALUES (?) ON CONFLICT DO NOTHING`, a.sub);
    doe(`DELETE FROM accounts WHERE sub = ?`, a.sub);
  }
  if (blijft) doe(`UPDATE accounts SET persoon_id = ? WHERE sub = ?`, houd.id, blijft.sub);
  // Een bewaard wachtwoord is versleuteld op naam van zijn fiche: het verhuist niet mee.
  doe(`DELETE FROM bond_accounts WHERE persoon_id = ?`, weg.id);

  // Eerst weg, dan de velden: het adres en het nummer bij de bond mogen maar één keer voorkomen.
  doe(`DELETE FROM personen WHERE id = ?`, weg.id);
  doe(`INSERT INTO gewiste_personen (id) VALUES (?) ON CONFLICT DO NOTHING`, weg.id);

  const zet = {};
  for (const veld of uitWeg) for (const k of kolommenVan(veld)) zet[k] = weg[k] ?? null;
  if (uitWeg.includes('voornaam') || uitWeg.includes('achternaam')) zet.naam_bron = 'club';
  if (uitWeg.includes('geboortedatum')) zet.geboortedatum_bron = weg.geboortedatum_bron;
  if (!houd.rel_guid && weg.rel_guid) Object.assign(zet, { rel_guid: weg.rel_guid, naam_vbl: weg.naam_vbl });
  if (!houd.actief && weg.actief) Object.assign(zet, { actief: 1, inactief_sinds: null });
  const kolommen = Object.keys(zet);
  doe(`UPDATE personen SET ${[...kolommen.map((k) => `${k} = ?`), `gewijzigd = datetime('now')`].join(', ')} WHERE id = ?`, ...kolommen.map((k) => zet[k]), houd.id);
  return uit;
}
