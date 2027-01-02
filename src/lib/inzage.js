// Alles wat er over één persoon bewaard is (0.62.0, het recht op inzage).
//
// Per groep: de rijen, wie ze ziet en hoelang ze blijven. Een test legt dit
// naast schema.sql: een nieuwe tabel of kolom met iemands gegevens die hier
// ontbreekt, valt daar op. De termijnen staan in opkuis.js.
//
// Van anderen staat hier enkel wat die persoon in de app ook al ziet: de naam
// van zijn ouder of kind. Wie iets invulde of wijzigde, blijft anoniem.

import { meelezen } from './namens.js';
import { instellingLezen } from '../routes/admin/instellingen.js';
import { dagMaandTekst, OPKUIS_STANDAARD } from './seizoensgrens.js';

const TOT_VERTREK = 'Tot 180 dagen nadat de club je als vertrokken aanduidt.';
const DAARNA_ZONDER_NAAM = `${TOT_VERTREK} Daarna blijft het zonder je naam bewaard, voor de statistieken.`;
const jaNee = (kolom) => `CASE ${kolom} WHEN 1 THEN 'ja' WHEN 0 THEN 'nee' END`;
const WEDSTRIJD = `w.datum || ' ' || w.begin || ' tegen ' || coalesce(w.tegenstander, '?')`;
const HOE = `CASE g.hoe WHEN 'ouder' THEN CASE WHEN g.ouder_id = ?1 THEN 'jij rijdt' ELSE 'een ouder rijdt' END WHEN 'ander' THEN 'met iemand anders' WHEN 'open' THEN 'nog open' ELSE 'zelf' END`;
const WEEKDAG = `CASE g.weekdag WHEN 1 THEN 'maandag' WHEN 2 THEN 'dinsdag' WHEN 3 THEN 'woensdag' WHEN 4 THEN 'donderdag' WHEN 5 THEN 'vrijdag' WHEN 6 THEN 'zaterdag' ELSE 'zondag' END`;

/** Kolommen van `personen` die niet getoond worden, met de reden. */
export const NIET_GETOOND = {
  id: 'intern nummer', rel_guid: 'interne sleutel van de bond', is_testpersoon: 'nooit een echte persoon',
  agenda_sleutel: 'geheim: wie de sleutel heeft, leest de agenda', agenda_sleutel_alles: 'idem',
  laatste_aanmeldlink: 'staat bij Aanmelden', gsm_delen: 'staat bij Voorkeuren', agenda_weergave: 'idem', vervoer_training: 'staat bij Voorkeuren', taal_gekozen: 'enkel of de taal gekozen is', rondleiding_op: 'enkel of je de rondleiding al zag',
  foto_door: 'jijzelf of je ouder',
  aanmelden_als: 'enkel voor beheerders', verborgen_tabs: 'staat bij Voorkeuren', donkere_modus: 'idem',
  kanaal_voorkeur: 'idem', ouders_meelezen: 'idem',
};

export const GROEPEN = [
  {
    naam: 'Wie je bent', tabellen: ['personen'],
    wie: 'Jij en de beheerders. Je naam, lidnummer en gsm ook de begeleiding van je ploeg; ben je ouder van een minderjarige speler, dan ziet zijn begeleiding je naam en gsm. Je naam ook je ploeggenoten en hun ouders. Je gsm zien zij enkel als je hem zelf op de contactlijst zet.',
    hoelang: TOT_VERTREK,
    sql: `SELECT voornaam, achternaam, naam_vbl AS 'naam bij de bond', lid_nr AS lidnummer, lid_club AS 'aangesloten bij', lid_club_bewezen_op AS 'lidnummer bevestigd op', lid_club_zelf_op AS 'zelf ingevuld op', geboortedatum,
                 CASE naam_bron WHEN 'club' THEN 'de club of jezelf' ELSE 'de bond' END AS 'naam komt van',
                 CASE geboortedatum_bron WHEN 'vbl' THEN 'de bond' ELSE 'de club of jezelf' END AS 'geboortedatum komt van',
                 email AS 'e-mail', tel_gsm AS gsm, tel_vast AS 'vaste telefoon', straat, nummer, bus, postcode, gemeente,
                 taal, ${jaNee('foto_toestemming')} AS 'toestemming voor foto''s', foto_op AS 'dat gezegd op', diploma AS trainersdiploma,
                 ${jaNee('actief')} AS actief, inactief_sinds AS 'niet meer actief sinds', aangemaakt AS toegevoegd, gewijzigd
            FROM personen WHERE id = ?1`,
  },
  {
    naam: 'Aanmelden', tabellen: ['accounts'], wie: 'De beheerders.', hoelang: TOT_VERTREK,
    sql: `SELECT CASE WHEN a.email LIKE 'gsm:%' THEN 'met een sms naar ' || substr(a.email, 5) ELSE a.email END AS 'aangemeld met', a.eerste_aanmelding AS 'eerste keer', a.laatste_aanmelding AS 'laatste keer',
                 p.laatste_aanmeldlink AS 'laatste link of code'
            FROM accounts a JOIN personen p ON p.id = a.persoon_id WHERE a.persoon_id = ?1`,
  },
  {
    naam: 'Bevestigd', tabellen: ['contactbewijzen'], wie: 'De beheerders.', hoelang: TOT_VERTREK,
    sql: `SELECT CASE soort WHEN 'email' THEN 'e-mail' ELSE 'gsm' END AS wat, waarde, CASE stand WHEN 'ja' THEN 'bevestigd' WHEN 'nee' THEN 'niet van deze persoon' ELSE 'gevraagd' END AS stand,
                 gevraagd_op AS 'gevraagd op', beantwoord_op AS 'beantwoord op' FROM contactbewijzen WHERE persoon_id = ?1 ORDER BY soort`,
  },
  {
    naam: 'Waar je aangemeld bent', tabellen: ['sessies', 'aanmeldcodes', 'gsmcodes'], wie: 'Niemand anders.',
    hoelang: 'Tot je afmeldt, of tot je er meer dan een jaar niet langskomt. Een code een half uur.',
    sql: `SELECT coalesce(toestel, 'onbekend toestel') AS toestel, gemaakt AS 'aangemeld op', laatst_gezien AS 'laatst gebruikt' FROM sessies WHERE persoon_id = ?1 ORDER BY laatst_gezien DESC`,
  },
  {
    naam: 'Face ID of vingerafdruk', tabellen: ['passkeys', 'passkey_uitdagingen'], wie: 'Niemand anders.', hoelang: 'Tot je ze weghaalt, of tot je vertrek.',
    sql: `SELECT coalesce(toestel, 'onbekend toestel') AS toestel, gemaakt AS 'ingesteld op', laatst_gebruikt AS 'laatst gebruikt' FROM passkeys WHERE persoon_id = ?1 ORDER BY gemaakt DESC`,
  },
  {
    naam: 'Voorkeuren', tabellen: ['officials_voorkeuren'], wie: 'Jij en de beheerders.', hoelang: TOT_VERTREK,
    sql: `SELECT p.donkere_modus AS uitzicht, p.kanaal_voorkeur AS 'berichten via', nullif(p.verborgen_tabs, '[]') AS 'verborgen schermen',
                 p.agenda_weergave AS 'agenda als', CASE p.gsm_delen WHEN 'team' THEN 'ja' ELSE 'nee' END AS 'op de contactlijst van de ploeg', ${jaNee('p.vervoer_training')} AS 'heen en terug naar de training tonen',
                 ${jaNee('p.ouders_meelezen')} AS 'ouders lezen mee',
                 ${jaNee('v.herinner_avond')} AS 'herinnering de avond ervoor', ${jaNee('v.herinner_ochtend')} AS 'herinnering de ochtend zelf',
                 ${jaNee('v.gsm_delen')} AS 'gsm delen met wie mee fluit', v.bond_naam AS 'naam als scheidsrechter bij de bond',
                 ${jaNee('v.bond_agenda')} AS 'aanduidingen van de bond in de agenda'
            FROM personen p LEFT JOIN officials_voorkeuren v ON v.persoon_id = p.id WHERE p.id = ?1`,
  },
  {
    naam: 'Toestellen voor meldingen', tabellen: ['push_abonnementen'], wie: 'Niemand anders.',
    hoelang: 'Tot je de meldingen uitzet of het toestel ze weigert.',
    sql: `SELECT toestel, aangemaakt AS sinds, laatst_ok AS 'laatste melding' FROM push_abonnementen WHERE persoon_id = ?1 ORDER BY id`,
  },
  {
    naam: 'Ploegen', tabellen: ['team_spelers'], wie: 'De begeleiding, je ploeggenoten en hun ouders, en de beheerders.', hoelang: TOT_VERTREK,
    sql: `SELECT ts.seizoen, coalesce(t.naam, ts.team_guid) AS ploeg, ts.rugnummer, CASE ts.bron WHEN 'vbl' THEN 'de bond' ELSE 'de club' END AS 'komt van'
            FROM team_spelers ts LEFT JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
           WHERE ts.persoon_id = ?1 ORDER BY ts.seizoen DESC, ploeg`,
  },
  {
    naam: 'Rollen', tabellen: ['rollen'], wie: 'De beheerders. Van een coach ook zijn ploeg.', hoelang: TOT_VERTREK,
    sql: `SELECT r.rol, t.naam AS ploeg, r.seizoen, r.functie, CASE r.bron WHEN 'vbl' THEN 'de bond' ELSE 'de club' END AS 'komt van'
            FROM rollen r LEFT JOIN teams t ON t.guid = r.team_guid AND t.seizoen = r.seizoen WHERE r.persoon_id = ?1 ORDER BY r.id`,
  },
  {
    naam: 'Familie', tabellen: ['ouder_kind', 'ouder_toestemming', 'ouder_vragen'], wie: 'Je ouder of kind, en de beheerders.', hoelang: TOT_VERTREK,
    sql: `SELECT CASE WHEN ok.kind_id = ?1 THEN 'ouder' ELSE 'kind' END AS band, p.voornaam || ' ' || p.achternaam AS naam,
                 o.gevraagd_op AS 'toestemming gevraagd op', o.antwoord
            FROM ouder_kind ok
            JOIN personen p ON p.id = CASE WHEN ok.kind_id = ?1 THEN ok.ouder_id ELSE ok.kind_id END
            LEFT JOIN ouder_toestemming o ON o.kind_id = ok.kind_id AND o.ouder_id = ok.ouder_id
           WHERE ok.kind_id = ?1 OR ok.ouder_id = ?1
          UNION ALL SELECT 'gevraagd als ouder', voornaam || ' ' || achternaam, gevraagd_op, NULL FROM ouder_vragen WHERE kind_id = ?1 OR aanvrager_id = ?1
           ORDER BY band DESC, naam`,
  },
  {
    naam: 'Aanwezigheden', tabellen: ['aanwezigheden'], wie: 'De begeleiding van de ploeg en de beheerders.',
    hoelang: `De reden en de toelichting tot {opkuis} na het seizoen. De rest: ${DAARNA_ZONDER_NAAM}`,
    sql: `SELECT coalesce(tr.datum, w.datum) AS datum, a.soort, a.opgave_status AS 'zelf gezegd', a.opgave_reden AS reden,
                 a.opgave_toelichting AS toelichting, a.vaststelling_status AS 'aan de zaal',
                 CASE a.uitgesloten WHEN 1 THEN coalesce(a.uitgesloten_reden, 'ja') END AS 'niet geselecteerd'
            FROM aanwezigheden a
            LEFT JOIN trainingen tr ON a.soort = 'training' AND tr.id = a.activiteit_id
            LEFT JOIN wedstrijden w ON a.soort = 'wedstrijd' AND w.id = a.activiteit_id
           WHERE a.persoon_id = ?1 ORDER BY datum DESC`,
  },
  {
    naam: 'Langere afwezigheden', tabellen: ['afwezigheden'], wie: 'Jij en je ouders. De begeleiding van de ploeg en de beheerders zien ze bij elke training en wedstrijd.',
    hoelang: 'Tot {opkuis} na het seizoen.',
    sql: `SELECT van, tot, reden, toelichting FROM afwezigheden WHERE persoon_id = ?1 ORDER BY van DESC`,
  },
  {
    naam: 'Selecties', tabellen: ['wedstrijdselecties'], wie: 'De begeleiding; eens gepubliceerd ook de ploeg.', hoelang: TOT_VERTREK,
    // Een klad is nog niet beslist en hoort niemand hier als eerste te lezen.
    sql: `SELECT ${WEDSTRIJD} AS wedstrijd FROM wedstrijdselecties s JOIN wedstrijden w ON w.id = s.wedstrijd_id
           WHERE s.persoon_id = ?1 AND w.selectie_gepubliceerd = 1 ORDER BY w.datum DESC`,
  },
  {
    naam: 'Taken bij een wedstrijd', tabellen: ['wedstrijdtaken'], wie: 'De begeleiding, de ploeg en de beheerders.', hoelang: DAARNA_ZONDER_NAAM,
    sql: `SELECT ${WEDSTRIJD} AS wedstrijd, k.taak, k.probleem_reden AS 'gemeld probleem'
            FROM wedstrijdtaken k JOIN wedstrijden w ON w.id = k.wedstrijd_id WHERE k.persoon_id = ?1 ORDER BY w.datum DESC`,
  },
  {
    naam: 'Vervoer', tabellen: ['vervoer_autos', 'vervoer_passagiers'], wie: 'De begeleiding, de ploeg en de beheerders.', hoelang: 'Tot {opkuis} na het seizoen.',
    sql: `SELECT ${WEDSTRIJD} AS wedstrijd, 'rijdt' AS wat, a.plaatsen, a.vertrek, a.nota FROM vervoer_autos a JOIN wedstrijden w ON w.id = a.wedstrijd_id WHERE a.persoon_id = ?1
          UNION ALL SELECT ${WEDSTRIJD}, 'rijdt mee', NULL, NULL, NULL FROM vervoer_passagiers m JOIN wedstrijden w ON w.id = m.wedstrijd_id WHERE m.persoon_id = ?1
          ORDER BY 1 DESC`,
  },
  {
    naam: 'Vervoer in het gezin', tabellen: ['gezinsritten', 'gezinsgewoonten', 'gezinsstandaard', 'gezinsbussen', 'gezinsmomenten', 'gezinsmomentbussen', 'vervoer_gezin'], wie: 'Het gezin. Bij een wedstrijd ziet de begeleiding enkel dat het geregeld is, niet hoe.', hoelang: 'Tot {opkuis} na het seizoen. Wat bij elke training geldt: tot je het weghaalt of de club verlaat.',
    sql: `SELECT ${WEDSTRIJD} AS wanneer, g.richting, ${HOE} AS hoe FROM gezinsritten g JOIN wedstrijden w ON w.id = g.activiteit_id WHERE g.soort = 'wedstrijd' AND (g.ouder_id = ?1 OR g.kind_id = ?1)
          UNION ALL SELECT t.datum || ' training', g.richting, ${HOE} FROM gezinsritten g JOIN trainingen t ON t.id = g.activiteit_id WHERE g.soort = 'training' AND (g.ouder_id = ?1 OR g.kind_id = ?1)
          UNION ALL SELECT 'elke ' || ${WEEKDAG} || ', training', g.richting, ${HOE}
            FROM gezinsmomenten g WHERE g.ouder_id = ?1 OR g.kind_id = ?1
          UNION ALL SELECT 'elke training', g.richting, ${HOE} FROM gezinsstandaard g WHERE g.ouder_id = ?1 OR g.kind_id = ?1
          UNION ALL SELECT 'elke ' || ${WEEKDAG} || ', training', g.richting, 'lijn ' || g.lijn_publiek || ' om ' || g.uur || ', halte ' || g.halte_naam FROM gezinsmomentbussen g WHERE g.kind_id = ?1
          ORDER BY 1 DESC, 2`,
  },
  {
    naam: 'Activiteiten', tabellen: ['activiteit_antwoorden'], wie: 'Wie de activiteit maakte, de begeleiding van je ploeg en de beheerders.', hoelang: 'Tot {opkuis} na het seizoen.',
    sql: `SELECT a.datum, a.naam AS activiteit, ${jaNee('x.komt')} AS 'komt' FROM activiteit_antwoorden x JOIN activiteiten a ON a.id = x.activiteit_id
           WHERE x.persoon_id = ?1 ORDER BY a.datum DESC`,
  },
  {
    naam: 'Berichten', tabellen: ['berichten', 'mededeling_gezien', 'mail_wachtrij'], priveVoorOuder: true, wie: 'Jij, en je ouders als zij meelezen.',
    hoelang: '120 dagen. De welkomstmail tot je vertrek.',
    sql: `SELECT verzonden, kanaal, onderwerp, inhoud, gelezen_op AS gelezen FROM berichten WHERE persoon_id = ?1
          UNION ALL SELECT mg.weggeklikt_op, 'app', 'mededeling weggeklikt', m.tekst, NULL
            FROM mededeling_gezien mg JOIN mededelingen m ON m.id = mg.mededeling_id WHERE mg.persoon_id = ?1
          UNION ALL SELECT aangemaakt, 'mail die nog vertrekt', onderwerp, NULL, NULL FROM mail_wachtrij WHERE persoon_id = ?1
          UNION ALL SELECT m.tijdstip, 'mail die niet aankwam', m.onderwerp, m.uitleg, NULL FROM mail_problemen m JOIN personen p ON lower(p.email) = m.email WHERE p.id = ?1
          ORDER BY 1 DESC`,
  },
  {
    naam: 'Wat je aan je ploeg schreef', tabellen: ['ploegberichten', 'activiteit_notas'], wie: 'De begeleiding van de ploeg. Een nota ook de spelers en hun ouders.',
    hoelang: 'Tot {opkuis} na het seizoen.',
    sql: `SELECT verstuurd AS wanneer, 'bericht' AS soort, onderwerp, tekst FROM ploegberichten WHERE persoon_id = ?1
          UNION ALL SELECT gewijzigd, 'nota bij een ' || soort, NULL, tekst FROM activiteit_notas WHERE door = ?1 ORDER BY 1 DESC`,
  },
  {
    naam: 'Ploeg van volgend seizoen', tabellen: ['indeling_spelers'], wie: 'De beheerders en de coördinatoren. Eens bekendgemaakt ook jij en je ouders.',
    hoelang: 'Tot {opkuis} na dat seizoen.',
    // Zolang ze niet bekend is, is er niets beslist. Zoals bij een selectie.
    sql: `SELECT i.seizoen, p.naam AS ploeg FROM indeling_spelers i JOIN indeling_ploegen p ON p.id = i.ploeg_id WHERE i.persoon_id = ?1 AND p.bekend_op IS NOT NULL`,
  },
  {
    naam: 'Blijf je volgend seizoen?', tabellen: ['blijfantwoorden'], wie: 'Jij, je ouders, de beheerders en de coördinatoren.',
    hoelang: 'Tot {opkuis}, als dat seizoen begint.',
    sql: `SELECT seizoen, als, CASE antwoord WHEN 'ja' THEN 'blijft' WHEN 'nee' THEN 'stopt' ELSE 'weet het nog niet' END AS antwoord, gewijzigd AS wanneer
            FROM blijfantwoorden WHERE persoon_id = ?1 ORDER BY seizoen, als`,
  },
  {
    naam: 'Vragen aan de club', tabellen: ['clubvragen'], priveVoorOuder: true, wie: 'Jij en de beheerders van de club.',
    hoelang: 'Tot een jaar na het antwoord, of tot je vertrek.',
    sql: `SELECT aangemaakt AS gevraagd, tekst AS vraag, antwoord, afgehandeld_op AS 'afgehandeld op' FROM clubvragen WHERE persoon_id = ?1 ORDER BY id DESC`,
  },
  {
    naam: 'Meldingen over de app', tabellen: ['app_meldingen'], priveVoorOuder: true, wie: 'Wie de techniek van de app opvolgt, zonder je naam.',
    hoelang: 'Tot een jaar nadat ze afgesloten is, of tot je vertrek. Daarna blijft ze zonder je naam bewaard.',
    sql: `SELECT aangemaakt, CASE soort WHEN 'idee' THEN 'idee' ELSE 'probleem' END AS soort, titel, uitleg, gebeurd, belang, scherm, versie, toestel, rol, status, prioriteit, antwoord, gewijzigd
            FROM app_meldingen WHERE persoon_id = ?1 ORDER BY id DESC`,
  },
  {
    naam: 'Mijn club', tabellen: ['mijnclub_ploegen'], wie: 'Niemand anders.', hoelang: TOT_VERTREK,
    sql: `SELECT DISTINCT coalesce((SELECT t.naam FROM teams t WHERE t.guid = m.team_guid ORDER BY t.seizoen DESC LIMIT 1), m.team_guid) AS ploeg,
                 ${jaNee('m.tonen')} AS tonen, ${jaNee('m.op_de_hoogte')} AS 'op de hoogte' FROM mijnclub_ploegen m WHERE m.persoon_id = ?1 ORDER BY ploeg`,
  },
  {
    naam: 'Fluiten: beschikbaar', tabellen: ['officials_beschikbaarheid'], wie: 'De Youth Official Admins.', hoelang: TOT_VERTREK,
    sql: `SELECT ${WEDSTRIJD} AS wedstrijd, b.status, b.gewijzigd FROM officials_beschikbaarheid b JOIN wedstrijden w ON w.id = b.wedstrijd_id
           WHERE b.persoon_id = ?1 ORDER BY w.datum DESC`,
  },
  {
    naam: 'Fluiten: aangeduid', tabellen: ['officials_aanduidingen', 'officials_problemen', 'officials_vbl_aanduidingen'],
    wie: 'De andere officials en de Youth Official Admins.', hoelang: `${TOT_VERTREK} Aanduidingen van de bond tot de wedstrijd voorbij is.`,
    sql: `SELECT ${WEDSTRIJD} AS wedstrijd, 'door de club' AS aangeduid, a.status,
                 (SELECT group_concat(p.bericht, ' / ') FROM officials_problemen p WHERE p.wedstrijd_id = a.wedstrijd_id AND p.persoon_id = a.persoon_id) AS 'gemeld probleem'
            FROM officials_aanduidingen a JOIN wedstrijden w ON w.id = a.wedstrijd_id WHERE a.persoon_id = ?1
          UNION ALL SELECT ${WEDSTRIJD}, NULL, 'niet meer aangeduid', p.bericht
            FROM officials_problemen p JOIN wedstrijden w ON w.id = p.wedstrijd_id
           WHERE p.persoon_id = ?1 AND NOT EXISTS (SELECT 1 FROM officials_aanduidingen a WHERE a.wedstrijd_id = p.wedstrijd_id AND a.persoon_id = p.persoon_id)
          UNION ALL SELECT datum || ' ' || uur || ' ' || thuis_naam || ' - ' || uit_naam, 'door de bond', NULL, NULL
            FROM officials_vbl_aanduidingen WHERE persoon_id = ?1
          ORDER BY 1 DESC`,
  },
  {
    naam: 'Begeleiden als mentor', tabellen: ['officials_mentor_beschikbaarheid', 'officials_mentors', 'officials_mentor_verwerkt'],
    wie: 'De Youth Official Admins. Ben je aangeduid, dan ook de andere officials.', hoelang: TOT_VERTREK,
    sql: `SELECT ${WEDSTRIJD} AS wedstrijd, b.status AS beschikbaar,
                 CASE WHEN EXISTS (SELECT 1 FROM officials_mentors m WHERE m.wedstrijd_id = b.wedstrijd_id AND m.persoon_id = b.persoon_id) THEN 'ja' ELSE 'nee' END AS aangeduid
            FROM officials_mentor_beschikbaarheid b JOIN wedstrijden w ON w.id = b.wedstrijd_id WHERE b.persoon_id = ?1
          UNION ALL SELECT ${WEDSTRIJD}, NULL, 'ja' FROM officials_mentors m JOIN wedstrijden w ON w.id = m.wedstrijd_id
           WHERE m.persoon_id = ?1 AND NOT EXISTS (SELECT 1 FROM officials_mentor_beschikbaarheid b WHERE b.wedstrijd_id = m.wedstrijd_id AND b.persoon_id = m.persoon_id)
          ORDER BY 1 DESC`,
  },
  {
    naam: 'Vergoedingen', tabellen: ['officials_vergoeding_regels', 'officials_vergoeding_verwerkt'],
    wie: 'De Financieel Admin en de beheerders.', hoelang: 'Blijft met je naam bewaard, voor de boekhouding van de club.',
    sql: `SELECT maand, soort, cat_label AS reeks, aantal, bedrag_cent / 100.0 AS euro FROM officials_vergoeding_regels
           WHERE persoon_id = ?1 ORDER BY maand DESC, id`,
  },
  {
    naam: 'Vergoeding als coach', tabellen: ['coach_vast', 'coach_vergoeding_regels'],
    wie: 'De Financieel Admin en de beheerders.', hoelang: `Een vast bedrag: ${TOT_VERTREK.toLowerCase()} Wat uitbetaald werd, blijft met je naam bewaard, voor de boekhouding van de club.`,
    sql: `SELECT maand, coalesce(ploeg, 'vast bedrag') AS waarvoor, functie, diploma, bedrag_cent / 100.0 AS euro FROM coach_vergoeding_regels WHERE persoon_id = ?1
          UNION ALL SELECT 'vanaf ' || vanaf, 'vast bedrag per maand', NULL, NULL, bedrag_cent / 100.0 FROM coach_vast WHERE persoon_id = ?1 ORDER BY 1 DESC`,
  },
  {
    naam: 'Lidgeld', tabellen: ['lidgelden', 'lidgeld_betalingen'],
    wie: 'De Financieel Admin en de beheerders. Wie meerderjarig is zelf, en de ouders. Coaches niet.', hoelang: TOT_VERTREK,
    sql: `SELECT l.seizoen, 'betaald op ' || b.datum AS wat, b.bedrag_cent / 100.0 AS euro FROM lidgelden l JOIN lidgeld_betalingen b ON b.lidgeld_id = l.id WHERE l.persoon_id = ?1
          UNION ALL SELECT seizoen, 'eigen bedrag', eigen_bedrag_cent / 100.0 FROM lidgelden WHERE persoon_id = ?1 AND eigen_bedrag_cent IS NOT NULL ORDER BY 1 DESC, 2`,
  },
  {
    naam: 'Account van Basketbal Vlaanderen', tabellen: ['bond_accounts'], wie: 'Jij ziet je gebruikersnaam. Het wachtwoord toont de app aan niemand.',
    hoelang: 'Tot je het wist. Ben je geen lid meer, dan verdwijnt het binnen een dag.',
    sql: `SELECT 'versleuteld bewaard' AS account, getest_op AS 'laatst getest', geweigerd_op AS 'geweigerd op' FROM bond_accounts WHERE persoon_id = ?1`,
  },
  {
    naam: 'Logboek', tabellen: ['logboek'], priveVoorOuder: true, wie: 'De beheerders. Een IT Admin ziet enkel technische regels, zonder je naam.',
    hoelang: 'Een jaar. Wat nog opvolging vraagt, tot het afgehandeld is.',
    // Zonder de details: daar kunnen namen van anderen in staan.
    sql: `SELECT tijdstip, wat FROM logboek WHERE wie = ?1 ORDER BY id DESC LIMIT 1000`,
  },
];

/** @param {{id, email, geboortedatum, ouders_meelezen}} persoon  @param {boolean} doorOuder */
export async function inzageVan(db, persoon, { doorOuder = false } = {}) {
  // Beslisten kind en ouders dat de berichten enkel naar het kind gaan, dan
  // zijn ze ook hier niet te lezen.
  const afgeschermd = doorOuder && !meelezen(persoon).aan;
  const opkuis = dagMaandTekst(await instellingLezen(db, 'opkuis_vorig_seizoen', OPKUIS_STANDAARD));
  return Promise.all(
    GROEPEN.map(async ({ naam, wie, hoelang: termijn, sql, priveVoorOuder }) => {
      const hoelang = termijn.replace('{opkuis}', opkuis);
      if (afgeschermd && priveVoorOuder) return { naam, wie, hoelang, rijen: [], afgeschermd: true };
      const r = await db.prepare(sql).bind(persoon.id).all();
      // Een leeg veld zegt niets; weglaten houdt het leesbaar.
      const rijen = (r.results ?? []).map((rij) => Object.fromEntries(Object.entries(rij).filter(([, v]) => v !== null && v !== '')));
      return { naam, wie, hoelang, rijen };
    })
  );
}
