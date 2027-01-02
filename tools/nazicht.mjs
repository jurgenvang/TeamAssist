// Nazicht in de browser: elk tabblad en elk paneel, voor één persoon, tegen de
// echte handlers op een testdatabank met verzonnen gegevens (0.46.1).
//
// Het script meldt JavaScript-fouten, elk antwoord met status 400 of hoger en
// elk element dat rechts buiten het scherm valt, en bewaart van elk scherm een
// schermafdruk. Kijk die na: het script ziet geen lelijk scherm, enkel een
// kapot.
//
//   node tools/nazicht.mjs <persoon> <breedte> <licht|donker> [poort] [map]
//   ALS=ann node tools/nazicht.mjs jurgen …   aanmelden als ann (0.51.0)
//
//   IT=1 node tools/nazicht.mjs jurgen …      er is ook een IT-beheerder (0.75.0)
//   VERHUISD=1 node tools/nazicht.mjs …       de app kreeg een ander adres (0.78.0)
//   GEENVRAAG=1 node tools/nazicht.mjs jurgen …  de vraag wie blijft is nog niet gesteld (0.99.0)
//   PLATFORM=1 node tools/nazicht.mjs jurgen …  er is een platform met twee clubs (0.86.0)
//   UIT=officials,zalen node tools/nazicht.mjs …  deze modules staan uit (0.84.0)
//
// Personen: ivo (enkel IT-beheerder), zara (enkel zaalbeheerder), jurgen (ADMIN, YO+, coach, ouder van max), ann (YO+), max (speler, YO),
// petra (ouder), carl (enkel coach), cora (coördinator van twee ploegen en
// ploegverantwoordelijke van één), yara (YOADM), finn (FINADM), nul (geen
// rol). Draai het minstens als carl en petra op 390: wat een beheerder ziet,
// zegt niets over wat een coach of ouder ziet.
//
// Vraagt Playwright met Chromium; geen deel van `npm test`. Staat Playwright
// niet naast het project, zet dan PLAYWRIGHT_MAP op de map met node_modules.
import { maakLink, antwoordSleutel } from '../src/lib/antwoordlink.js';
import { aanmelden } from './nazicht-aanmelden.mjs';
import { afdruk } from '../src/lib/sessies.js';
import http from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(process.env.PLAYWRIGHT_MAP ?? '/opt/node-tools/node_modules/')('playwright');
const TA = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const { maakDb } = await import(`${TA}/test/d1.mjs`);
const { koekje } = await import(`${TA}/test/aanmelden.mjs`);
const { seizoenUitVerzoek } = await import(`${TA}/src/lib/seizoen.js`);
const { rechtenVoor } = await import(`${TA}/src/lib/rechten-db.js`);
const { neemAan } = await import(`${TA}/src/lib/aanmeldenals.js`);
const { ROUTES } = await import(`${TA}/src/index.js`);
const { effectiefUit, leesGekozen, moduleVanPad, modulesUit } = await import(`${TA}/src/lib/modules.js`);
const uitgezet = effectiefUit(leesGekozen(process.env.UIT));
const { platformVerzoek } = await import(`${TA}/src/platform/routes.js`);
const { VERSIE } = await import(`${TA}/src/versie.js`);
const { KOPREGELS } = await import(`${TA}/src/lib/kopregels.js`);
const SZ = { code: '2026-27', naam: '2026-2027' };
const dag = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const C = 'BVBL1125';
const [wie = 'jurgen', breedteRuw = '390', modus = 'licht', poort = '8810', map = join(tmpdir(), 'teamassist-nazicht')] = process.argv.slice(2);
const breedte = Number(breedteRuw);
const UIT = join(map, `${wie}-${breedte}-${modus}`);
mkdirSync(UIT, { recursive: true });

const db = maakDb();
if (process.env.UIT) db._sqlite.prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES ('modules_uit', ?)`).run(process.env.UIT);
if (process.env.VERHUISD) db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('app_adres', 'https://leuvenbears.clubassist.org')`);
db._sqlite.exec(`
  INSERT INTO seizoenen (code, naam, actief) VALUES ('2026-27', '2026-2027', 1);
  UPDATE instellingen SET waarde = 'uit' WHERE sleutel = 'bericht_modus';
  INSERT INTO mail_teller (uur, aantal) VALUES (strftime('%Y-%m-%dT%H', 'now', '-2 hours'), 61);
  INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd, officials) VALUES
    ('${C}G12  1', '2026-27', 'AB InBev Leuven Bears G12 A', 'U12 A', 'G12', 1, 1),
    ('${C}G14  1', '2026-27', 'AB InBev Leuven Bears G14 A', 'U14 A', 'G14', 1, 1),
    ('${C}HSE  1', '2026-27', 'AB InBev Leuven Bears HSE A', 'HSE A', 'HSE', 1, 1),
    ('${C}G10  2', '2026-27', 'AB InBev Leuven Bears G10 B', 'U10 B', 'G10', 0, 1),
    ('${C}M12  1', '2026-27', 'AB InBev Leuven Bears M12 A', 'M12 A', 'M12', 0, 1);
  INSERT INTO personen (id, voornaam, achternaam, email, tel_gsm, geboortedatum) VALUES
    ('jurgen', 'Koen', 'Beheerder', 'j@x.be', '0470123456', '1975-01-01'),
    ('ann', 'Anna', 'Voorbeeld', 'ann@x.be', '0471222333', '2005-01-01'),
    ('max', 'Milan', 'Voorbeeld', 'max@x.be', NULL, '2013-05-05'),
    ('petra', 'Petra', 'Van den Broeck-Vandersmissen', 'petra@x.be', NULL, '1980-01-01'),
    ('lena', 'Lena', 'Van den Broeck', NULL, NULL, '2012-03-03'),
    ('carl', 'Carl', 'Coach', 'carl@x.be', '0499000000', '1985-01-01'),
    ('cora', 'Cora', 'Coördinator', 'cora@x.be', NULL, '1982-01-01'),
    ('yara', 'Yara', 'Adm', 'yara@x.be', NULL, '1990-01-01'),
    ('finn', 'Finn', 'Geld', 'finn@x.be', NULL, '1970-01-01'),
    ('nul', 'Niels', 'Niemand', 'nul@x.be', NULL, '1999-01-01');
  -- Op de daggrens (0.69.0): dringend, veel van hetzelfde, en een lang onderwerp.
  INSERT INTO mail_wachtrij (persoon_id, onderwerp, tekst, dringend, geldig_tot) VALUES
    ('ann', 'Training afgelast: U14 A, zaterdag 2 januari om 18:30 in Sporthal De Zeer Lange Naam', 'x', 1, datetime('now', '+6 hours')),
    ('ann', 'Welkom bij TeamAssist', 'x', 0, datetime('now', '+10 days')), ('max', 'Welkom bij TeamAssist', 'x', 0, datetime('now', '+10 days'));
  INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES
    ('jurgen', 'ADMIN', NULL, NULL), ('jurgen', 'YOPLUS', NULL, NULL), ('jurgen', 'BACKUP', NULL, NULL), ('jurgen', 'COACH', '${C}G14  1', '2026-27'),
    ('ann', 'YOPLUS', NULL, NULL), ('max', 'YO', NULL, NULL), ('carl', 'COACH', '${C}G12  1', '2026-27'),
    ('cora', 'COORD', '${C}G12  1', '2026-27'), ('cora', 'COORD', '${C}G14  1', '2026-27'), ('cora', 'PLOEGV', '${C}G14  1', '2026-27'),
    ('ann', 'MENTOR', NULL, NULL), ('carl', 'MENTOR', NULL, NULL), ('yara', 'YOADM', NULL, NULL), ('finn', 'FINADM', NULL, NULL);
  INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('jurgen', 'max'), ('petra', 'lena'), ('petra', 'max');
  INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('max', '${C}G12  1', '2026-27'), ('lena', '${C}G14  1', '2026-27');
  INSERT INTO zalen (id, naam, adres, vbl_acc_guid) VALUES ('tb', 'Sporthal Ter Bank', 'Tervuursevest, Leuven', 'A1'), ('kl', 'Sportoase Kessel-Lo', NULL, 'A2');
  INSERT INTO zaal_blokken (zaal_id, seizoen, weekdag, begin, einde) VALUES ('tb', '2026-27', 2, '18:00', '20:00'), ('tb', '2026-27', 2, '20:00', '22:00'), ('tb', '2026-27', 4, '17:00', '18:30'), ('kl', '2026-27', 3, '18:00', '19:30');
  -- Twee terreinen naast elkaar (0.89.0).
  UPDATE zaal_blokken SET terreinen = 2 WHERE zaal_id = 'tb' AND weekdag = 2 AND begin = '18:00';
  INSERT INTO app_meldingen (soort, titel, uitleg, gebeurd, belang, scherm, versie, toestel, rol, persoon_id, status, antwoord) VALUES
    ('probleem', 'De agenda blijft leeg', 'Mijn agenda openen', 'Er kwam niets', 2, 'Mijn agenda', '0.89.0', 'iPhone, Safari', 'OUVO', 'petra', 'gepland', 'We kijken het na.'),
    ('idee', 'Een knop om mijn hele gezin tegelijk af te melden', 'In één keer antwoorden', NULL, 3, 'Mijn agenda', '0.89.0', 'Android, Chrome', 'OUVO', 'petra', 'nieuw', NULL);
  INSERT INTO trainingsreeksen (team_guid, seizoen, weekdag, begin, einde, zaal_id, van, tot) VALUES ('${C}G12  1', '2026-27', 2, '18:30', '19:45', 'tb', '2026-09-01', '2027-06-30');
  INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst, vbl_acc_guid, uitslag) VALUES
    ('M0', '${C}G12  1', '2026-27', '${dag(-6)}', '10:00', 1, 'Tienen G12', 'Sporthal Ter Bank', 'A1', ' 45- 40'),
    ('M0b', '${C}G14  1', '2026-27', '${dag(-6)}', '14:00', 0, 'Koninklijke Basketbalclub Sint-Katelijne-Waver G14 B', 'Sporthal De Zeven Zillen Sint-Katelijne-Waver', 'A7', ' 38- 61'),
    ('M1', '${C}G12  1', '2026-27', '${dag(1)}', '10:00', 1, 'Aarschot G12', 'Sporthal Ter Bank', 'A1', NULL),
    ('M2', '${C}G14  1', '2026-27', '${dag(1)}', '14:00', 1, 'Gent G14', 'Sporthal Ter Bank', 'A1', NULL),
    ('M3', '${C}G10  2', '2026-27', '${dag(2)}', '11:00', 1, 'Diest G10', 'Sportoase Kessel-Lo', 'A2', NULL),
    ('M4', '${C}M12  1', '2026-27', '${dag(8)}', '09:30', 1, 'Aarschot M12', 'Sporthal Ter Bank', 'A1', NULL),
    ('M5', '${C}G14  1', '2026-27', '${dag(9)}', '16:00', 1, 'Lier G14', 'Sporthal Ter Bank', 'A1', NULL),
    ('M6', '${C}HSE  1', '2026-27', '${dag(1)}', '20:30', 1, 'Kangoeroes Mechelen', 'Sporthal Ter Bank', 'A1', NULL),
    ('U1', '${C}G12  1', '2026-27', '${dag(8)}', '13:30', 0, 'Kortrijk G12', 'Sporthal Lange Munte', 'A9', NULL),
    ('M7', '${C}G14  1', '2026-27', '${dag(45)}', '16:00', 1, 'Later G14', 'Sporthal Ter Bank', 'A1', NULL),
    ('M8', '${C}G14  1', '2026-27', '${dag(80)}', '16:00', 1, 'Veel later G14', 'Sporthal Ter Bank', 'A1', NULL),
    ('HAND-1', '${C}G12  1', '2026-27', '${dag(6)}', '10:00', 1, 'Haacht (oefenwedstrijd)', 'Sporthal Ter Bank', 'A1', NULL),
    ('HAND-2', '${C}G14  1', '2026-27', '${dag(3)}', '09:30', 0, 'Kersttoernooi Koninklijke Basketbalclub Aarschot', 'Sporthal Demervallei', NULL, NULL);
  UPDATE wedstrijden SET bron = 'handmatig' WHERE wedstrijd_guid LIKE 'HAND-%';
  -- De rijtijd (0.82.0): opgezocht, en een die de dienst niet kent.
  INSERT INTO reistijden (acc_guid, naam, club_guid, adres, minuten, vanaf, melding) VALUES
    ('A9', 'Sporthal Lange Munte', 'BVBL1111', 'Bad Godesberglaan 22, 8500 Kortrijk', 83, 'Philipssite 6, 3001 Heverlee', NULL),
    ('A7', 'Sporthal De Zeven Zillen Sint-Katelijne-Waver', 'BVBL1112', 'Wilsonstraat 100, 2860 Sint-Katelijne-Waver', NULL, NULL, 'de reisdienst kent dit adres niet');
  INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('vertrekplaats', 'Philipssite 6, 3001 Heverlee');
  INSERT INTO officials_wedstrijd (wedstrijd_id, cat_code, off_aantal, off_namen, scope, scope_reden, forfait)
    SELECT id, substr(team_guid, 9, 3),
      CASE wedstrijd_guid WHEN 'M5' THEN 1 WHEN 'M6' THEN 2 ELSE 0 END,
      CASE wedstrijd_guid WHEN 'M5' THEN '["Piet Peeters"]' WHEN 'M6' THEN '["Piet Peeters","Jan Janssens"]' ELSE '[]' END,
      CASE wedstrijd_guid WHEN 'M6' THEN 0 ELSE 1 END,
      CASE WHEN substr(team_guid, 9, 3) IN ('G14','HSE') THEN 'woensdag' ELSE 'auto' END,
      CASE wedstrijd_guid WHEN 'M4' THEN 'uit' END
    FROM wedstrijden WHERE thuis = 1;
  INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id, toegewezen_door) SELECT id, 'jurgen', 'jurgen' FROM wedstrijden WHERE wedstrijd_guid IN ('M1', 'M0');
  INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id, toegewezen_door) SELECT id, 'ann', 'jurgen' FROM wedstrijden WHERE wedstrijd_guid IN ('M1', 'M0');
  INSERT INTO officials_aanduidingen (wedstrijd_id, persoon_id, toegewezen_door) SELECT id, 'max', 'jurgen' FROM wedstrijden WHERE wedstrijd_guid = 'M3';
  INSERT INTO officials_beschikbaarheid (persoon_id, wedstrijd_id, status) SELECT 'jurgen', id, 'ja' FROM wedstrijden WHERE wedstrijd_guid = 'M3';
  INSERT INTO officials_beschikbaarheid (persoon_id, wedstrijd_id, status) SELECT 'jurgen', id, 'nee' FROM wedstrijden WHERE wedstrijd_guid = 'M5';
  INSERT INTO officials_beschikbaarheid (persoon_id, wedstrijd_id, status) SELECT 'ann', id, 'ja' FROM wedstrijden WHERE wedstrijd_guid = 'M2';
  -- De mentor (0.113.0): Ann begeleidt Max bij M3, en kan ook bij M5.
  INSERT INTO officials_mentors (wedstrijd_id, persoon_id, toegewezen_door) SELECT id, 'ann', 'yara' FROM wedstrijden WHERE wedstrijd_guid = 'M3';
  INSERT INTO officials_mentor_beschikbaarheid (persoon_id, wedstrijd_id, status) SELECT 'ann', id, 'ja' FROM wedstrijden WHERE wedstrijd_guid = 'M5';
  -- Twee rondes van de U14, en een beker die niet mag verschijnen (S132).
  INSERT INTO wedstrijden (wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander, bron) VALUES
    ('BVBL26279170ING1411AAB', '${C}G14  1', '2026-27', '${dag(-40)}', '10:00', 1, 'Diest', 'vbl'), ('BVBL26279170ING1422HAB', '${C}G14  1', '2026-27', '${dag(60)}', '10:00', 1, 'Zonhoven', 'vbl'),
    ('BVBL26279140BVBG1404AB', '${C}G14  1', '2026-27', '${dag(-50)}', '10:00', 1, 'Beker Diest', 'vbl');
  INSERT INTO standen (poule_guid, seizoen, naam, rijen)
    SELECT poule, '2026-27', naam, json_array(json_object('guid', 'X', 'naam', 'Koninklijke Basketbalclub Sint-Katelijne-Waver A', 'rang', r, 'gespeeld', 9, 'gewonnen', 8, 'gelijk', 0, 'verloren', 1, 'punten', 25, 'voor', 633, 'tegen', 467),
      json_object('guid', '${C}G14  1', 'naam', 'Leuven Bears G14 A', 'rang', r + 1, 'gespeeld', 9, 'gewonnen', 6, 'gelijk', 0, 'verloren', 3, 'punten', 21, 'voor', 512, 'tegen', 520))
    FROM (SELECT 'BVBL26279170ING1411A' AS poule, 'U14 Niveau 1 R1 A' AS naam, 1 AS r UNION ALL SELECT 'BVBL26279170ING1422H', 'U14 Niveau 2 R2 H', NULL UNION ALL SELECT 'BVBL26279140BVBG1404', 'Beker U14', 1);
  INSERT INTO officials_vbl_clubs (guid, geprobeerd) VALUES ('BVBL1125', '2026-11-18T22:00:00.000Z'), ('BVBL1053', NULL);
  INSERT INTO officials_vbl_aanduidingen (guid, persoon_id, club, datum, uur, cat_code, thuis_naam, uit_naam, acc_naam, acc_guid) VALUES
    ('B1', 'jurgen', 'BVBL1053', '${dag(1)}', '11:00', 'G14', 'GSG Aarschot G14 C', 'Koninklijke Basketbalclub Sint-Katelijne-Waver G14 B', 'Sporthal Demervallei', 'A8'),
    ('B2', 'ann', 'BVBL1053', '${dag(8)}', '20:30', 'HSE', 'Lions Leuven HSE A', 'Gent HSE', 'Sportoase', 'A5');
  INSERT INTO officials_problemen (wedstrijd_id, persoon_id, bericht) SELECT id, 'ann', 'Ik ben die dag toch op weekend met de scouts, sorry voor het late bericht.' FROM wedstrijden WHERE wedstrijd_guid = 'M1';
  INSERT INTO wedstrijdtaken (wedstrijd_id, taak) SELECT id, 'klok' FROM wedstrijden WHERE wedstrijd_guid IN ('M1', 'M2', 'M5');
  INSERT INTO wedstrijdtaken (wedstrijd_id, taak) SELECT id, 'ploegafgevaardigde' FROM wedstrijden WHERE wedstrijd_guid IN ('M1', 'M5');
  INSERT INTO wedstrijdtaken (wedstrijd_id, taak) SELECT id, '24seconden' FROM wedstrijden WHERE wedstrijd_guid = 'M2';
  UPDATE wedstrijdtaken SET persoon_id = 'jurgen' WHERE taak = 'klok' AND wedstrijd_id = (SELECT id FROM wedstrijden WHERE wedstrijd_guid = 'M2');
  UPDATE wedstrijdtaken SET persoon_id = 'petra' WHERE taak = '24seconden';
  INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, zaal_id, status) VALUES
    ('${C}G12  1', '2026-27', '${dag(0)}', '18:30', '19:45', 'tb', 'gepland'), ('${C}G12  1', '2026-27', '${dag(4)}', '18:30', '19:45', 'tb', 'gepland'),
    ('${C}G12  1', '2026-27', '${dag(11)}', '18:30', '19:45', 'tb', 'zaal_niet_beschikbaar'),
    ('${C}G14  1', '2026-27', '${dag(1)}', '11:30', '13:00', 'kl', 'gepland'), ('${C}G14  1', '2026-27', '${dag(5)}', '19:00', '20:30', 'tb', 'gepland');
  -- Afgelast en verplaatst (0.56.0), voor beide ploegen.
  INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde, zaal_id, status, oorspronkelijke_datum, opmerking, handmatig_gewijzigd) VALUES
    ('${C}G14  1', '2026-27', '${dag(7)}', '19:00', '20:30', 'tb', 'afgelast', NULL, 'de zaal staat onder water', 1),
    ('${C}G12  1', '2026-27', '${dag(6)}', '18:30', '19:45', 'kl', 'verplaatst', '${dag(5)}', 'tornooi van de volwassenen in Sporthal Ter Bank', 1),
    ('${C}G14  1', '2026-27', '${dag(10)}', '18:00', '19:30', 'kl', 'verplaatst', '${dag(9)}', NULL, 1);
  INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, opgave_status, opgave_reden)
    SELECT 'training', id, team_guid, seizoen, 'lena', 'SPELER', 'afwezig', 'ziek' FROM trainingen WHERE team_guid LIKE '%G14%' AND datum = '${dag(5)}';
  -- Vervoer en andere activiteiten (0.88.0).
  INSERT INTO vervoer_autos (id, wedstrijd_id, persoon_id, plaatsen, vertrek, nota) SELECT 1, id, 'petra', 3, '11:45', 'vertrek aan de sporthal, graag op tijd' FROM wedstrijden WHERE wedstrijd_guid = 'U1';
  INSERT INTO activiteiten (id, seizoen, naam, datum, tot, begin, einde, plaats, uitleg, doelgroep, gemaakt_door) VALUES
    (1, '2026-27', 'Ploegfeest met alle ouders en supporters', '${dag(3)}', NULL, '18:00', '22:00', 'Clubhuis Philipssite', 'Iedereen brengt een dessert mee.', 'ploegen', 'carl'),
    (2, '2026-27', 'Paasstage', '${dag(8)}', '${dag(10)}', '09:00', '16:00', 'Sportoase Kessel-Lo', NULL, 'iedereen', 'jurgen');
  UPDATE team_spelers SET rugnummer = '7' WHERE persoon_id = 'max';
  UPDATE personen SET rel_guid = 'NAZ-MAX' WHERE id = 'max';
  INSERT INTO lidgeld_bedragen (seizoen, team_guid, bedrag_cent) SELECT seizoen, guid, 25000 FROM teams WHERE gevolgd = 1;
  INSERT INTO instellingen (sleutel, waarde) VALUES ('sms_dienst', 'spryng'), ('lidgeld_aan', '1'), ('lidgeld_rekening', 'BE68539007547034'), ('lidgeld_begunstigde', 'Basket Voorbeeld vzw');
  UPDATE personen SET gsm_delen = 'team' WHERE id IN ('petra', 'carl');
  UPDATE personen SET foto_toestemming = 0, foto_op = '2026-09-01 10:00:00', foto_door = 'petra' WHERE id = 'max';
  INSERT INTO ouder_vragen (kind_id, aanvrager_id, voornaam, achternaam, email, gsm) VALUES ('max', 'petra', 'Bert', 'Tweede', 'bert@x.be', '+32 470 11 22 33'), ('lena', 'petra', 'Carl', 'Coach', 'carl@x.be', NULL);
  INSERT INTO activiteit_ploegen (activiteit_id, team_guid) VALUES (1, '${C}G12  1'), (1, '${C}G14  1');
  INSERT INTO activiteit_antwoorden (activiteit_id, persoon_id, komt, door) VALUES (1, 'lena', 1, 'petra');
  INSERT INTO officials_volg_clubs (guid, naam, toegevoegd_door) VALUES ('BVBL1053', 'Lions Leuven', 'jurgen');
  INSERT INTO officials_volg_wedstrijden (guid, club_guid, club_naam, thuis_naam, uit_naam, datum, uur, cat_code, vbl_aantal, vbl_naam, bond_officials) VALUES
    ('R1', 'BVBL1053', 'Lions Leuven', 'Lions J16 A', 'Gent J16', '${dag(1)}', '10:00', 'J16', 0, NULL, 0),
    ('R2', 'BVBL1053', 'Lions Leuven', 'Lions HSE A', 'Aarschot HSE', '${dag(1)}', '20:30', 'HSE', 1, 'Piet Peeters', 1),
    ('R3', 'BVBL1053', 'Lions Leuven', 'Lions M14 A', 'Diest M14', '${dag(8)}', '14:00', 'M14', 0, NULL, NULL);
  INSERT INTO officials_vbl_lijsten (ontvangen, onderwerp, weekend_van, weekend_tot, aantal_rijen, eigen, meldingen, status, verwerkt_op) VALUES
    ('2026-11-18 13:36:00', 'Wedstrijden zonder scheidsrechter', '2026-11-21', '2026-11-22', 12, '[1,2]', '{"nietGekoppeld":[1]}', 'verwerkt', '2026-11-18 14:00:00');
  INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud, soort, kort, gelezen_op) VALUES
    ('jurgen', 'mail', 'Je bent aangeduid', 'Je fluit zaterdag om 10:00 U12 A – Aarschot G12 in Sporthal Ter Bank. Wees er om 09:40.\n\nhttps://teamassist.clubassist.org', 'wedstrijd', 'Je fluit zaterdag om 10:00 U12 A – Aarschot G12', NULL),
    ('jurgen', 'mail', 'Mijn club — 1 wijziging', 'Bij de ploegen die je volgt in Mijn club:\n\n• U12 A thuis tegen Tienen G12 (za 14/11): 45-40', 'wedstrijd', 'U12 A thuis tegen Tienen G12 (za 14/11): 45-40', '2026-11-15 10:00:00'),
    ('max', 'mail', 'Je bent aangeduid', 'Je fluit zondag om 11:00.', 'wedstrijd', 'Je fluit zondag om 11:00 U10 B – Diest G10', NULL);
  INSERT INTO mededelingen (tekst, link, link_tekst, doelgroep, geldig_tot, gezet_door) VALUES
    ('Zaterdag 28 november is er een clubfeest in de kantine na de laatste wedstrijd. Iedereen welkom, ook ouders en supporters!', 'https://example.org/feest', 'Meer info', 'iedereen', '2099-01-01T00:00:00Z', 'jurgen');
  INSERT INTO logboek (tijdstip, soort, wie, wat, details, afgehandeld) VALUES
    (datetime('now', '-40 days'), 'taak', NULL, 'leden-sync twee keer na elkaar mislukt', 'status 502: Basketbal Vlaanderen gaf geen bruikbaar antwoord terug', 0),
    (datetime('now', '-2 days'), 'beheer', 'jurgen', 'instelling gewijzigd', 'bericht_modus: omleiden', 1),
    (datetime('now', '-1 days'), 'sync', NULL, 'wedstrijd gewijzigd: M1', 'was 10:00, wordt 11:30 — 0 verwittigd', 0),
    (datetime('now', '-3 hours'), 'fout', 'ann', 'onverwachte fout op /api/admin/persoon/ouder-koppelen', 'TypeError: Cannot read properties of undefined', 0),
    (datetime('now', '-1 hours'), 'aanmelding', NULL, 'token geweigerd', 'verlopen', 1);
  INSERT INTO taak_runs (taak, geeindigd, status, melding) VALUES
    ('wedstrijden-sync', datetime('now', '-4 hours'), 'ok', '{"seizoen":"2026-27","nieuw":2,"gewijzigd":1,"ploegen":[{"naam":"U12 A"}]}'),
    ('leden-sync', datetime('now', '-26 hours'), 'fout', 'status 502: geen bruikbaar antwoord'),
    ('leden-sync', datetime('now', '-2 hours'), 'fout', 'status 502: geen bruikbaar antwoord'),
    ('hartslag', datetime('now', '-10 minutes'), 'ok', NULL);
  INSERT INTO personen (id, voornaam, achternaam, aangemaakt) VALUES ('weg1', 'Wim', 'Weg', '2025-01-01 10:00:00'), ('weg2', 'Wendy', 'Weg <b>', '2025-01-01 10:00:00');
  UPDATE personen SET straat = 'KERKSTRAAT 5 bus 2', postcode = 'B-3000', gemeente = 'leuven' WHERE id = 'petra';
  UPDATE personen SET tel_gsm = '0471 22 23 (werk)' WHERE id = 'yara';
  UPDATE personen SET lid_nr = '1' || substr('00000' || rowid * 7919, -5) WHERE id <> 'nul';
  UPDATE personen SET verborgen_tabs = '[]', donkere_modus = '${modus}' WHERE 1;
  -- Als laatste, want hierboven heten ze nog M1: codes zoals de bond ze geeft, voor het icoon (0.99.1).
  UPDATE wedstrijden SET wedstrijd_guid = 'BVBL26279140BVBG1208' || wedstrijd_guid WHERE wedstrijd_guid IN ('M1', 'M5');
  UPDATE wedstrijden SET wedstrijd_guid = 'BVBL26271053OR000660' || wedstrijd_guid WHERE wedstrijd_guid = 'M3';
  UPDATE wedstrijden SET wedstrijd_guid = 'BVBL26279170ING1231C' || wedstrijd_guid WHERE wedstrijd_guid NOT LIKE 'BVBL%' AND wedstrijd_guid NOT LIKE 'HAND-%';
`);

// ALS=<persoon> doorloopt aanmelden als (0.51.0): het keuzescherm, en dan alles
// als die persoon.
if (wie === 'ivo' || process.env.IT) db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum, donkere_modus) VALUES ('ivo', 'Ivo', 'Techniek', 'ivo@x.be', '1988-02-02', '${modus}'); INSERT INTO rollen (persoon_id, rol) VALUES ('ivo', 'ITADM')`);
if (wie === 'zara') db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, email, donkere_modus) VALUES ('zara', 'Zara', 'Zalen', 'zara@x.be', '${modus}'); INSERT INTO rollen (persoon_id, rol) VALUES ('zara', 'ZAALADM')`);
// RONDLEIDING=1: iedereen is nieuw (0.88.0). Anders staat de rondleiding over elk scherm.
// De vraag wie volgend seizoen blijft (S77): Max antwoordde al. GEENVRAAG=1 om ze zelf te stellen.
if (!process.env.GEENVRAAG) db._sqlite.exec(`INSERT INTO blijfvragen (seizoen, tot) VALUES ('2027-28', '${dag(20)}'); INSERT INTO blijfantwoorden (seizoen, persoon_id, als, antwoord) VALUES ('2027-28', 'max', 'speler', 'ja')`);
if (!process.env.RONDLEIDING) db._sqlite.exec(`UPDATE personen SET rondleiding_op = datetime('now')`);
const ALS = process.env.ALS;
if (ALS) db._sqlite.prepare('UPDATE personen SET aanmelden_als = 1 WHERE id = ?').run(wie);

// PLATFORM=1: een centrale databank, en een tweede club waar de SQL nog moet lopen.
const env = { BOND_SLEUTEL: 'A'.repeat(43), DELIJN_SLEUTEL: 'nazicht', SMS_SLEUTEL: 'nazicht' };
let cookie = '';
const PCLUBS = ['leuvenbears', 'gent', 'mechelen'].map((code, i) => ({ code, binding: ['DB', 'DB_GENT', 'DB_MECHELEN'][i], adressen: [`${code}.clubassist.org`] }));
// NACHT=1: een opslagruimte in het geheugen, voor de nachtelijke backup.
if (process.env.NACHT) {
  const o = new Map();
  env.NACHTBACKUP = {
    put: async (k, v) => { o.set(k, v); }, get: async (k) => (o.has(k) ? { body: o.get(k) } : null), head: async (k) => (o.has(k) ? {} : null),
    delete: async (ks) => { for (const k of [ks].flat()) o.delete(k); },
    list: async ({ prefix, delimiter }) => {
      const namen = [...o.keys()].filter((k) => k.startsWith(prefix));
      return delimiter ? { objects: [], delimitedPrefixes: [...new Set(namen.map((k) => `${prefix}${k.slice(prefix.length).split('/')[0]}/`))] } : { objects: namen.map((key) => ({ key })) };
    },
  };
}
if (process.env.PLATFORM) {
  const mijn = db._sqlite.prepare('SELECT email FROM personen WHERE id = ?').get(wie).email;
  env.PLATFORM = maakDb({ metSchema: false });
  env.PLATFORM._sqlite.exec(readFileSync(`${TA}/platform-schema.sql`, 'utf8').replace('VUL-HIER-JE-ADRES-IN', mijn));
  env.PLATFORM._sqlite.exec(`INSERT INTO beheerders (email) VALUES ('een.heel.lang.adres.van.iemand@voorbeeldvereniging.be');
    INSERT INTO mail_teller (uur, aantal) VALUES (strftime('%Y-%m-%dT%H', 'now'), 37);
    INSERT INTO logboek (wie, club, wat, details) VALUES ('${mijn}', 'gent', 'module niet meer beschikbaar', 'Vergoedingen'), ('${mijn}', 'gent', 'meegekeken', NULL)`);
  env.DB_GENT = maakDb();
  env.DB_GENT._sqlite.exec('DROP TABLE reistijden; ALTER TABLE personen DROP COLUMN aanmelden_als');
  env.DB = db;
  cookie = koekje(db, mijn);
}

const fouten = [];
const slecht = [];
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${poort}`);
  if (url.pathname.startsWith('/api/')) {
    let body = ''; for await (const c of req) body += c;
    let persoon = db._sqlite.prepare('SELECT * FROM personen WHERE id = ?').get(wie);
    let rechten = await rechtenVoor(db, wie, SZ.code);
    const gekozen = req.headers['x-teamassist-als'];
    const als = gekozen ? await neemAan(db, { beheerder: persoon, rechten, id: gekozen, seizoen: SZ.code }) : null;
    if (als) ({ persoon, rechten } = als);
    const vast = { '/api/config': { versie: VERSIE }, '/api/sessie/vernieuw': { ok: true } };
    const route = ROUTES.find((r) => r.methode === req.method && (r.prefix ? url.pathname.startsWith(r.pad) : r.pad === url.pathname));
    let a, seizoen;
    try {
      if (url.pathname.startsWith('/api/platform')) a = await platformVerzoek(new Request(`https://${PCLUBS[0].adressen[0]}${req.url}`, { method: req.method, headers: { cookie }, body: req.method === 'POST' ? body : undefined }), env, PCLUBS);
      else if (vast[url.pathname]) a = new Response(JSON.stringify(vast[url.pathname]));
      else if (!route) a = new Response('{"fout":"geen route"}', { status: 404 });
      else if ((await modulesUit(db)).has(moduleVanPad(route.pad.replace(/\/$/, '')))) a = new Response(JSON.stringify({ fout: 'dit onderdeel staat uit', reden: 'module' }), { status: 404 });
      else if (route.recht && !rechten.mag(route.recht, route.team ? route.team(new Request(url)) : null)) a = new Response(JSON.stringify({ fout: 'geen recht' }), { status: 403 });
      // Zoals src/index.js: een `?seizoen=` dat niet bestaat, weigert hier ook (0.101.1).
      else if (!(seizoen = await seizoenUitVerzoek(db, url))) a = new Response(JSON.stringify({ fout: 'er is geen actief seizoen ingesteld' }), { status: 409 });
      else a = await route.doe({ db, env, seizoen, persoon, rechten, als, request: new Request(url, { method: req.method, body: req.method === 'POST' ? body : undefined }) });
    } catch (e) {
      a = new Response(JSON.stringify({ fout: String(e.message) }), { status: 500 });
    }
    if (a.status >= 400) slecht.push(`${a.status} ${req.method} ${url.pathname}${url.search}`);
    res.writeHead(a.status, { 'content-type': a.headers.get('content-type') ?? 'application/json' }); res.end(Buffer.from(await a.arrayBuffer())); return;
  }
  const f = join(TA, 'public', url.pathname === '/' ? 'index.html' : url.pathname);
  if (!existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { ...KOPREGELS, 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' }[extname(f)] ?? 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(Number(poort), r));
// Enkel de ledenlijst van de bond, met verzonnen leden (S40, 0.90.0); de rest is er niet.
// Lid bij een andere club (S129, 0.112.0).
const BONDSCLUBS = [...Array(12).keys()].map((i) => ({ guid: `BVBL90${String(i).padStart(2, '0')}`, naam: `BBC Voorbeeld ${['Noord', 'Zuid', 'Oost', 'West'][i % 4]} ${i}`, plaats: i % 3 ? 'Voorbeeldgemeente' : null }));
const BONDSLEDEN = [['Noor', 'Peeters', 'G10'], ['Zoë', 'Van Ackerbroeck-Vandenbroucke', 'G10'], ['Bas', 'Claes', 'G10'], ['Lotte', 'Wouters', 'J12'], ['Rik', 'Lidmans', 'HSE', 'BVBLAL']]
  .map(([vnaam, naam, cat, soort = 'BVBLSL'], i) => ({ relGuid: `NAZ${i}`, vnaam, naam, lidNr: `90${i}`, gebdat: '03-04-2017', mvo: 'M', cat, orgLMS: `${soort}, 01-07-2026`, teams: i === 2 ? [{ teamGuid: `${C}G12  1`, info: 'Speler' }] : [] }));
// Een verzonnen wedstrijdverloop dat uitkomt op 45-40 (0.94.0), en het aanmelden ervoor.
const VERSLAG = [];
const gebeurt = (GebType, Periode, Minuut, TofU, nr, Text) => VERSLAG.push({ GebType, GebStatus: 10, Index: VERSLAG.length + 1, Periode, Minuut, TofU, RugNr: nr, RelGUID: TofU === 'T' && nr === '7' ? 'NAZ-MAX' : `N${TofU}${nr}`, Text });
for (let i = 0; i < 20; i += 1) {
  const [per, min] = [1 + Math.floor(i / 5), 1 + (i % 5) * 2];
  gebeurt(10, per, min, 'T', ['7', '4', '11', '15'][i % 4], i % 4 ? '2' : '3');
  gebeurt(10, per, min + 1, 'U', ['5', '8', '23'][i % 3], '2');
  if (i % 3 === 0) gebeurt(30, per, min + 1, i % 2 ? 'T' : 'U', i % 2 ? '4' : '23', ['P', 'P2', 'U2', 'FL2'][i % 4]);
}
gebeurt(30, 4, 10, 'U', 'HC', '(C1)');
const naBewijs = Buffer.from(JSON.stringify({ userName: 'nazicht', memberId: '1' })).toString('base64url');
const BONDSTAPPEN = {
  authorize: () => new Response(`var SETTINGS = ${JSON.stringify({ csrf: 'c', transId: 't', api: 'a', hosts: { tenant: '/h.be/B2C', policy: 'p' } })};`),
  SelfAsserted: () => new Response('{"status":"200"}'),
  confirmed: () => new Response(null, { status: 302, headers: { location: 'https://vblweb.wisseq.eu/Home/login?code=x' } }),
  token: () => new Response(JSON.stringify({ access_token: 'a', id_token: `a.${naBewijs}.c` })),
  Login: () => new Response('var sboAccountToken = "nazicht"'),
  GetSboUser: () => new Response(JSON.stringify({ ExtraAccounts: [{ Description: JSON.stringify({ curOrgGuids: [C] }) }] })),
  DwfVgngByWedGuid: () => new Response(JSON.stringify({ GebNis: VERSLAG })),
};
// De Lijn (S120, 0.107.0): aan elke halte elke twintig minuten een bus, en live zes minuten later.
const delijn = ({ pathname, searchParams }) => {
  if (pathname.includes('/zoek/')) return { haltes: ['300001', '300002'].map((haltenummer) => ({ haltenummer, omschrijvingLang: 'Leuven Sint-Jacobsplein en omgeving' })) };
  if (pathname.includes('/lijnen/')) return { lijnen: [{ entiteitnummer: '3', lijnnummer: '3', lijnnummerPubliek: '3' }] };
  const live = pathname.endsWith('/real-time');
  const datum = searchParams.get('datum') ?? nuInBelgie().slice(0, 10);
  const uren = live ? db._sqlite.prepare('SELECT uur FROM gezinsmomentbussen').all().map((x) => x.uur) : Array.from({ length: 54 }, (_, i) => `${String(6 + Math.floor(i / 3)).padStart(2, '0')}:${i % 3}2`);
  return { halteDoorkomsten: [{ doorkomsten: uren.map((uur) => ({ lijnnummer: 3, richting: 'HEEN', bestemmingKort: 'Leuven Gasthuisberg Campus', dienstregelingTijdstip: `${datum}T${uur}:00`,
    ...(live ? { 'real-timeTijdstip': `${new Date(Date.parse(`${datum}T${uur}:00Z`) + 360000).toISOString().slice(0, 19)}`, predictionStatussen: ['REALTIME'] } : {}) })) }] };
};
const nuInBelgie = (plus = 0) => new Date(Date.now() + plus * 60000).toLocaleString('sv-SE', { timeZone: 'Europe/Brussels' }).slice(0, 16);
globalThis.fetch = async (url) => {
  if (new URL(url).hostname === 'api.delijn.be') return Response.json(delijn(new URL(url)));
  if (new URL(url).hostname === 'api.spryng.nl') return Response.json({ data: {} }, { status: 202 });
  if (String(url).includes('OrgList')) return Response.json(BONDSCLUBS);
  if (String(url).includes('orgguid=BVBL90')) {
    return Response.json([['Anna', 'Voorbeeld', '01-01-2005'], ['Ivo', 'Techniek', '02-02-1988']].map(([vnaam, naam, gebdat], i) => ({ relGuid: `elders-${i}`, lidNr: `7700${i}`, vnaam, naam, gebdat, teams: [] })));
  }
  if (String(url).includes('RelatiesByOrgGuid')) return new Response(JSON.stringify(BONDSLEDEN));
  const stap = BONDSTAPPEN[new URL(url).pathname.split('/').pop()];
  if (stap) return stap();
  throw new TypeError('geen netwerk in het nazicht');
};

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: breedte, height: 800 } });
p.on('pageerror', (e) => fouten.push(`pageerror: ${e.message}`));
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) fouten.push(`console: ${m.text()}`); });
// Zonder <dialog> toont de app het venster van de browser (vraag.js), en dat laat zich hier beantwoorden.
// VENSTER=1 toont de eigen vensters, om ze te bekijken.
if (!process.env.VENSTER) await p.addInitScript(() => { delete window.HTMLDialogElement; });
p.on('dialog', (d) => d.dismiss());

// Wat breder is dan het scherm of buiten beeld valt: een horizontale schuifbalk
// op de pagina, of een element dat rechts uitsteekt (de tabbalk mag schuiven).
let breuken = 0;
const meet = async (naam) => {
  const r = await p.evaluate(() => {
    const breed = document.documentElement.clientWidth;
    const uit = [];
    const zichtbaar = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length; };
    for (const e of document.querySelectorAll('body *')) {
      if (!zichtbaar(e) || e.closest('nav#navigatie, .planrij') || e.closest('[hidden]') || e.closest('.naar-inhoud')) continue;
      const k = e.getBoundingClientRect();
      if (k.width && (k.right > breed + 1 || k.left < -1)) {
        uit.push(`${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.className && typeof e.className === 'string' ? `.${e.className.split(' ').join('.')}` : ''} [${Math.round(k.left)}..${Math.round(k.right)}]`);
      }
    }
    return { scroll: document.documentElement.scrollWidth > breed + 1, uit: uit.slice(0, 6), n: uit.length };
  });
  if (r.scroll || r.n) breuken += 1;
  if (r.scroll || r.n) console.log(`  ⚠ ${naam}: ${r.scroll ? 'pagina schuift horizontaal; ' : ''}${r.n} element(en) buiten beeld: ${r.uit.join(' | ')}`);
};
const foto = async (naam) => { await p.waitForTimeout(450); await meet(naam); await p.screenshot({ path: `${UIT}/${naam}.png`, fullPage: true }); };

await p.goto(`http://localhost:${poort}/`);
await p.waitForSelector('#navigatie button, #tab-mij:not([hidden])', { timeout: 5000 }).catch(() => {});
// Eén keer vragen wat ontbreekt (C47, 0.95.0): invullen, sluiten, en daarna niet meer. Met RONDLEIDING=1 komt eerst die.
if (!process.env.RONDLEIDING && await p.waitForSelector('#aanvulscherm:not([hidden])', { timeout: 3000 }).catch(() => null)) {
  await foto('aanvullen');
  const wat = await p.$$eval('#aanvullijst [data-aanvul]', (d) => d.map((x) => x.dataset.aanvul));
  if (wat.includes('gsm')) {
    await p.fill('[data-aanvulgsm] input', '0470112233'); await p.click('[data-aanvulgsm] button');
    await p.waitForSelector('[data-aanvul=gsm] .melding:not([hidden])', { timeout: 5000 });
  }
  if (wat.includes('foto')) {
    await p.click('#aanvullijst [data-foto=ja]');
    await p.waitForSelector('#aanvullijst [data-foto=ja][aria-pressed=true]', { timeout: 5000 });
  }
  await foto('aanvullen-klaar');
  console.log(`  aanvullen: ${wat.join(', ')} — ${await p.$$eval('#aanvullijst .melding:not([hidden])', (d) => d.map((x) => x.innerText).join(' '))}`);
  await p.click('#aanvulklaar'); await p.reload();
  await p.waitForSelector('#navigatie button, #tab-mij:not([hidden])', { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(800);
  if (await p.isVisible('#aanvulscherm')) fouten.push('aanvullen vraagt het een tweede keer');
}
await p.waitForTimeout(600);
if (ALS) {
  await foto('als-1-keuze');
  await p.click('#alstestinstellen');
  await p.waitForTimeout(1200);
  await foto('als-2-fiche-testpersoon');
  await p.click('#naammenuknop'); await p.click('#naammenu-als');
  await p.waitForTimeout(900);
  const naam = db._sqlite.prepare('SELECT voornaam FROM personen WHERE id = ?').get(ALS).voornaam;
  await p.fill('#alszoek', naam); await p.press('#alszoek', 'Enter');
  await p.waitForTimeout(400);
  await foto('als-3-gezocht');
  await p.click(`#alskeuze [data-als="${ALS}"]`);
  await p.waitForTimeout(1200);
  console.log(`  aangemeld als: ${await p.$eval('#topbalknaam', (x) => x.textContent)} — ${await p.$eval('#alsbalk', (x) => (x.hidden ? 'GEEN BALK' : x.innerText.replace(/\n/g, ' ')))}`);
}
// STAP=<bestand>: enkel die stappen, om één scherm te bekijken zonder het hele nazicht (0.88.0).
if (process.env.STAP) {
  await (await import(process.env.STAP)).default({ p, foto, db, dag, C });
  console.log(`fouten: ${JSON.stringify(fouten)} — geweigerd: ${JSON.stringify(slecht)}`);
  await b.close();
  process.exit(0);
}
if (process.env.PLATFORM) {
  await p.click('#naammenuknop');
  await foto('platform-0-menu');
  await p.click('#naammenu-platform');
  await p.waitForSelector('#platform:not([hidden])', { timeout: 5000 });
  await foto('platform-1-overzicht');
  await p.click('.platformclub details summary');
  await foto('platform-2-modules');
  await p.fill('#daggrens', '500'); await p.click('#daggrensform button');
  await foto('platform-3-bewaard');
  await p.goto(`http://localhost:${poort}/`);
  await p.waitForSelector('#navigatie button', { timeout: 5000 });
}
// Een eigen wedstrijd toevoegen, wijzigen, wissen en een bestand inlezen (0.52.0).
const eigenWedstrijden = async () => {
  if (!(await p.$('#eigenbewaren')) || !(await p.isVisible('#eigenbewaren'))) return;
  const namen = () => p.$$eval('#eigenlijst .wed .tegen', (x) => x.map((y) => y.textContent.replace(/^– | –$/g, '')));
  const ja = async (doe) => { p.removeAllListeners('dialog'); p.on('dialog', (d) => d.accept()); await doe(); await p.waitForTimeout(700); p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss()); };
  const stap = async (naam) => console.log(`  eigen wedstrijden, ${naam}: ${JSON.stringify(await namen())} — ${await p.$eval('#eigenmelding', (x) => x.innerText)}`);
  await p.selectOption('#eigenploeg', { label: 'U12 A' });
  await p.fill('#eigendatum', dag(12)); await p.fill('#eigenuur', '11:00');
  await p.fill('#eigentegenstander', 'Tienen'); await p.fill('#eigenzaal', 'Sporthal Ter Bank');
  await ja(() => p.click('#eigenbewaren')); await stap('toegevoegd');
  const id = db._sqlite.prepare(`SELECT id FROM wedstrijden WHERE tegenstander = 'Tienen'`).get()?.id;
  await p.click(`[data-eigenwijzig="${id}"]`);
  await p.screenshot({ path: `${UIT}/eigen-wijzigen.png` });
  await p.fill('#eigentegenstander', 'Tienen B');
  await ja(() => p.click('#eigenbewaren')); await stap('gewijzigd');
  await ja(() => p.click(`[data-eigenweg="${id}"]`)); await stap('verwijderd');
  await p.setInputFiles('#eigenbestand', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from(`ploeg;datum;uur;thuis;tegenstander;zaal\nU14 A;${dag(13)};10:00;uit;Toernooi Lier;\nU99;${dag(13)};10:00;uit;Fout;`) });
  await ja(() => p.click('#eigeninlezen')); await stap('ingelezen');
  console.log(`  bestand: ${(await p.$eval('#eigenplan', (x) => x.innerText)).replace(/\n/g, ' | ')}`);
  await meet('eigen-wedstrijden');
};
// De welkomstmail (0.53.0): voorbereiden en versturen, vanuit een groep of een fiche.
const welkom = async (id, naam) => {
  if (!(await p.$(`#${id}voorbereiden`)) || !(await p.isVisible(`#${id}voorbereiden`))) return;
  const plan = async () => (await p.$eval(`#${id}plan`, (x) => x.innerText)).replace(/\n+/g, ' | ').slice(0, 170);
  await p.click(`#${id}voorbereiden`); await p.waitForTimeout(500);
  console.log(`  welkomstmail ${naam}: ${await plan()}`);
  await meet(`welkom-${naam}`);
  await p.locator(`#${id}plan`).scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${UIT}/welkom-${naam}.png` });
  p.removeAllListeners('dialog'); p.on('dialog', (d) => d.accept());
  await p.click(`#${id}versturen`); await p.waitForTimeout(500);
  p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
  console.log(`    verstuurd: ${await plan()} — knop ${(await p.isVisible(`#${id}versturen`)) ? 'STAAT ER NOG' : 'weg'}`);
};
// Mijn voorkeuren: het testbericht en de agendalink kopiëren (0.54.0). Zonder
// netwerk hoort de mail te mislukken; dat moet het scherm dan ook zeggen.
const uitproberen = async () => {
  db._sqlite.exec(`UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus'`);
  await p.click('#testberichtknop'); await p.waitForTimeout(400);
  db._sqlite.exec(`UPDATE instellingen SET waarde = 'uit' WHERE sleutel = 'bericht_modus'`);
  console.log(`  testbericht: ${await p.$eval('#testberichtmelding', (x) => x.innerText)}`);
  await p.context().grantPermissions(['clipboard-write', 'clipboard-read']);
  // De link met alles (0.57.0), en wat een agenda-app ermee ophaalt.
  await p.click('#allesagendaknop'); await p.waitForTimeout(400);
  await p.locator('#allesagenda').scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${UIT}/agendalink.png` });
  const feed = await p.evaluate(async () => (await fetch(document.getElementById('allesagendatekst').innerText.trim())).text());
  if (!feed.startsWith('BEGIN:VCALENDAR')) fouten.push(`de agendalink geeft geen agenda: ${feed.slice(0, 80)}`);
  console.log(`  agendalink met alles: ${(feed.match(/BEGIN:VEVENT/g) ?? []).length} afspraken`);
  await meet('agendalink');
  if (!(await p.isVisible('#agendalinkknop'))) return;
  await p.click('#agendalinkknop'); await p.waitForTimeout(400);
  await p.context().grantPermissions(['clipboard-write', 'clipboard-read']);
  await p.click('#agendalinkkopieer'); await p.waitForTimeout(200);
  if (!/\/api\/kalender\//.test(await p.evaluate(() => navigator.clipboard.readText()))) fouten.push('de agendalink staat niet op het klembord');
  console.log(`  agendalink: ${await p.$eval('#officialsvoorkeurenmelding', (x) => x.innerText)}`);
  await meet('uitproberen');
};
// Een training verplaatsen en afgelasten, en de herinnering aanzetten (0.56.0).
const deel = async (naam) => { await p.click(`#ploegdelen [data-deel="${naam}"]`); await p.waitForTimeout(500); };
// Een losse training (0.83.0): in een zaal, op een uur dat ze niet vrij is.
const losseTraining = async () => {
  if (await p.isVisible('#losblok > summary') && !(await p.isVisible('#lostraining'))) await p.click('#losblok > summary');
  if (!(await p.isVisible('#lostraining'))) { console.log('  geen losse training mogelijk'); return; }
  await p.click('#lostraining'); await p.waitForTimeout(200);
  await foto('losse-training');
  await p.fill('#losvak [data-veld=datum]', dag(5)); await p.fill('#losvak [data-veld=reden]', 'extra voor het tornooi');
  await p.fill('#losvak [data-veld=begin]', '06:00'); await p.fill('#losvak [data-veld=einde]', '07:30');
  await p.click('#losvak [data-bekijk=toevoegen]'); await p.waitForTimeout(500);
  await foto('losse-training-voorbeeld');
  console.log(`  losse training: ${(await p.$eval('#losvak', (x) => x.innerText)).replace(/\s+/g, ' ').slice(-420)}`);
  if (!(await p.isVisible('#losvak [data-voeruit]'))) { fouten.push('losse training: geen voorbeeld'); return; }
  await p.click('#losvak [data-voeruit]'); await p.waitForTimeout(700);
  console.log(`    ${await p.$eval('#programmamelding', (x) => x.innerText)}`);
  await foto('losse-training-klaar');
};
const trainingWijzigen = async () => {
  await deel('spelers');
  console.log(`  spelers: ${(await p.$eval('#spelerslijst', (x) => x.innerText)).replace(/\s+/g, ' ').slice(0, 160)}`);
  await foto('ploeg-spelers');
  // Een coach vult zijn ploeg aan (S115, 0.105.0): enkel bij wie geen beheerder is.
  if (await p.isVisible('#vrijvak')) {
    await p.click('#vrijvak > summary'); await p.waitForTimeout(600);
    console.log(`  spelers zonder ploeg: ${(await p.$eval('#vrijlijst', (x) => x.innerText)).replace(/\s+/g, ' ').slice(0, 200)}`);
    await foto('vrije-spelers');
    const keuze = p.locator('#vrijlijst input').first();
    if (!(await keuze.count())) { if (wie === 'carl') fouten.push('spelers zonder ploeg: niemand om toe te voegen'); }
    else {
      p.removeAllListeners('dialog'); p.on('dialog', (d) => d.accept());
      await keuze.check(); await p.click('#vrijlijst button[type=submit]'); await p.waitForTimeout(1200);
      p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
      const uit = await p.$eval('#vrijmelding', (x) => x.innerText); console.log(`    ${uit}`);
      if (!/^1 speler toegevoegd/.test(uit)) fouten.push(`spelers zonder ploeg: ${uit}`);
      await foto('vrije-spelers-klaar');
    }
  }
  await deel('instellingen');
  await foto('ploeg-instellingen');
  await p.check('#herinneringaan'); await p.check('#selectieaan'); await p.waitForTimeout(100);
  if ((await p.inputValue('#termijnwedstrijd')) !== '48') fouten.push('een selectie stelt geen 48 uur voor');
  await p.click('#ploeginstellingenbewaren'); await p.waitForTimeout(400);
  console.log(`    instellingen: ${await p.$eval('#instellingenmelding', (x) => x.innerText)}`);
  await deel('programma');
  // Achter Meer (0.97.0).
  await p.$$eval('#programmalijst .kaartmeer', (x) => x.forEach((d) => { d.open = true; }));
  const knoppen = await p.$$('#programmalijst [data-training-wijzigen]');
  console.log(`  trainingen te wijzigen: ${knoppen.length}`);
  if (!knoppen.length) return;
  await knoppen[0].click(); await p.waitForTimeout(200);
  const vak = '#programmalijst .wijzigvak';
  if (await p.isVisible(`${vak} [data-vrij]`)) fouten.push('de vrije plaats staat er terwijl er een zaal gekozen is');
  await meet('training-formulier');
  await p.locator(vak).screenshot({ path: `${UIT}/training-formulier.png` });
  await p.fill(`${vak} [data-veld=datum]`, dag(4)); await p.selectOption(`${vak} [data-veld=zaal_id]`, 'tb');
  await p.fill(`${vak} [data-veld=begin]`, '19:00'); await p.fill(`${vak} [data-veld=einde]`, '20:30');
  await p.fill(`${vak} [data-veld=reden]`, 'de coach is op stage');
  await p.click(`${vak} [data-bekijk=verplaatsen]`); await p.waitForTimeout(400);
  await meet('training-voorbeeld');
  await p.locator(vak).screenshot({ path: `${UIT}/training-voorbeeld.png` });
  console.log(`    voorbeeld: ${(await p.$eval(vak, (x) => x.innerText)).replace(/\n+/g, ' | ')}`);
  await p.click(`${vak} [data-terug]`);
  if ((await p.inputValue(`${vak} [data-veld=reden]`)) !== 'de coach is op stage') fouten.push('na Terug is het formulier leeg');
  await p.click(`${vak} [data-bekijk=verplaatsen]`); await p.waitForTimeout(400);
  await p.click(`${vak} [data-voeruit]`); await p.waitForTimeout(900);
  console.log(`    uitgevoerd: ${await p.$eval('#programmamelding', (x) => x.innerText)}`);
  await foto('training-na');
};
// Alle schermen: elk hoofdtabblad open, en dan zijn tweede rij (0.60.0).
const tabs = [];
const groepVan = {};
// Met één tabblad is er geen tabbalk.
const groepen = !(await p.isVisible('#navigatie')) ? [] : await p.$$eval('#navigatie button', (x) => x.map((y) => y.dataset.groep));
for (const g of groepen) {
  await p.click(`#navigatie [data-groep="${g}"]`); await p.waitForTimeout(150);
  // Met thema's (S111) toont de rij er één tegelijk; de keuzelijst kent ze allemaal, ook op een computer.
  let ids = await p.$$eval('#subnavigatie select option', (x) => x.map((y) => y.value));
  if (!ids.length) ids = await p.$$eval('#subnavigatie [data-tab]', (x) => x.map((y) => y.dataset.tab));
  if (!ids.length) ids = [await p.evaluate(() => [...document.querySelectorAll('section[id^=tab-]')].find((x) => !x.hidden).id.slice(4))];
  for (const id of ids) { tabs.push(id); groepVan[id] = g; }
}
const naarTab = async (t) => {
  await p.click(`#navigatie [data-groep="${groepVan[t]}"]`);
  for (const thema of await p.$$eval('#subnavigatie [data-thema]', (x) => x.map((y) => y.dataset.thema))) {
    if (await p.$(`#subnavigatie [data-tab="${t}"]`) || !(await p.isVisible('#subnavigatie [data-thema]'))) break;
    await p.click(`#subnavigatie [data-thema="${thema}"]`);
  }
  if (await p.isVisible(`#subnavigatie [data-tab="${t}"]`)) await p.click(`#subnavigatie [data-tab="${t}"]`);
  // Veel schermen op een telefoon: een keuzelijst (S73).
  else if (await p.isVisible('#subnavigatie select')) await p.selectOption('#subnavigatie select', t);
  if (await p.$eval(`#tab-${t}`, (x) => x.hidden)) fouten.push(`tabblad ${t} gaat niet open`);
};
if (groepen.length) await p.click('#navigatie [data-groep="overzicht"]');
console.log(`${wie} ${breedte} ${modus} — ${groepen.join(', ') || '(geen tabbalk)'} — schermen: ${tabs.join(', ')}`);
await foto('00-start');
// Een training afgelasten vanuit de agenda (S103, 0.103.0): bekijken, en weer dicht zonder iets te wijzigen.
if (await p.$('#agendalijst [data-training-wijzigen]')) {
  await p.locator('#agendalijst [data-training-wijzigen]').first().click();
  const vak = p.locator('#agendalijst .wijzigvak:not([hidden])');
  await vak.locator('[data-bekijk=afgelasten]').click(); await vak.locator('[data-voeruit]').waitFor();
  await meet('agenda-afgelasten'); await vak.screenshot({ path: `${UIT}/agenda-afgelasten.png` });
  console.log(`  afgelasten vanuit de agenda: ${(await vak.innerText()).replace(/\s+/g, ' ').slice(0, 120)}`);
  await vak.locator('[data-terug]').click(); await vak.locator('[data-sluit]').click();
}
// De taal in de kopbalk (S99, 0.102.0): Frans en weer terug. Vooraan: op het einde staat de browser op een andere pagina.
if (await p.isVisible('#topbalktaal')) {
  const taalStand = () => p.evaluate(() => `${document.documentElement.lang} ${document.querySelector('#topbalktaalkort').textContent}`);
  await p.selectOption('#topbalktaalkeuze', 'fr');
  await p.waitForFunction(() => document.documentElement.lang === 'fr').catch(() => null);
  const fr = await taalStand();
  await meet('taal-fr'); await p.screenshot({ path: `${UIT}/taal-fr.png` });
  await p.selectOption('#topbalktaalkeuze', 'nl');
  await p.waitForFunction(() => document.documentElement.lang === 'nl' && !document.querySelector('#topbalktaal')?.hidden).catch(() => null);
  await p.waitForTimeout(600);
  const nl = await taalStand();
  console.log(`  taal in de kopbalk: ${fr}, ${nl}`);
  if (fr !== 'fr FR' || nl !== 'nl NL') fouten.push(`de taal in de kopbalk: ${fr}, ${nl}`);
} else if (p.viewportSize().width > 352) fouten.push('geen taalkeuze in de kopbalk');
// Vervoer binnen het gezin (S100, S114): heen en terug kiezen bij een training, elke week zo, en weer weg. De knop op de kaart zegt het meteen.
// Standaard staat dat uit (S122, 0.107.0): eerst aanzetten in Mijn voorkeuren, en op het einde weer uit.
const openVast = async () => {
  await p.evaluate(() => document.getElementById('naammenu-voorkeuren').click());
  await p.locator('#voorkeuren').waitFor({ timeout: 4000 });
  await p.locator('#heenterugdeel:not([hidden])').waitFor({ timeout: 1500 }).catch(() => null);
  if (await p.isHidden('#heenterugdeel')) return false;
  if ((await p.locator('#heenterugdeel').getAttribute('open')) === null) await p.locator('#heenterugdeel > summary').click();
  return true;
};
const trainingsvervoer = p.locator('#agendalijst [data-vervoer][data-soort="training"]');
const sluitVoorkeuren = async (aantal) => {
  await p.locator('#voorkeuren [data-sluit]').click();
  for (let n = 0; n < 40 && ((await trainingsvervoer.count()) > 0) !== aantal; n += 1) await p.waitForTimeout(100);
};
const zetVervoer = async (aan) => {
  await p.locator('#heenterugaan').setChecked(aan);
  await p.waitForFunction((x) => (document.querySelectorAll('#heenterug [data-rit]').length > 0) === x, aan, { timeout: 4000 }).catch(() => fouten.push(`vervoer bij trainingen: ${aan ? 'aanzetten' : 'uitzetten'} lukt niet`));
};
if (await trainingsvervoer.count()) fouten.push('vervoer bij trainingen staat niet standaard uit');
if (await openVast()) {
  await p.locator('#heenterugdeel').scrollIntoViewIfNeeded();
  await meet('heen-en-terug-uit'); await p.screenshot({ path: `${UIT}/heen-en-terug-uit.png` });
  await zetVervoer(true);
  await sluitVoorkeuren(true);
  if (!(await trainingsvervoer.count())) fouten.push('vervoer bij trainingen: aangezet, maar de agenda toont niets');
} else await p.locator('#voorkeuren [data-sluit]').click();
const gezinsvervoer = p.locator('#agendalijst [data-vervoer][data-soort="training"]').filter({ hasText: /Hoe ga/ }).first();
if (await gezinsvervoer.count()) {
  const knop = p.locator(`#agendalijst [data-vervoer="${await gezinsvervoer.getAttribute('data-vervoer')}"][data-soort="training"]`).first();
  const aan = (r, hoe) => p.locator(`#agendalijst [data-rit="${r}"][data-hoe="${hoe}"]`).first();
  const gekozen = p.locator('#agendalijst .ritkeuze [aria-pressed="true"]');
  const wacht = async (n) => { for (let k = 0; k < 40 && (await gekozen.count()) !== n; k += 1) await p.waitForTimeout(100); if ((await gekozen.count()) !== n) fouten.push(`vervoer in het gezin: ${await gekozen.count()} gekozen in plaats van ${n}`); };
  await knop.click();
  const kindVanKaart = await aan('heen', 'zelf').getAttribute('data-kind');
  await aan('heen', 'zelf').click(); await wacht(1);
  await p.locator('#agendalijst [data-terug-ook]').first().click(); await wacht(2);
  await p.locator('#agendalijst [data-gewoonte="aan"]').first().click();
  await p.locator('#agendalijst [data-gewoonte="uit"]').first().waitFor({ timeout: 4000 }).catch(() => fouten.push('vervoer in het gezin: elke week zo lukt niet'));
  const stand = (await knop.innerText()).replace(/\s+/g, ' ');
  console.log(`  vervoer in het gezin: ${stand}`);
  if (!/heen.*terug/.test(stand)) fouten.push(`vervoer in het gezin: ${stand}`);
  await meet('vervoer-gezin'); await p.screenshot({ path: `${UIT}/vervoer-gezin.png` });
  // De bus (S120): een halte zoeken, een bus kiezen, en weer weg.
  await p.locator('#agendalijst [data-bus-kies="heen"]').first().click();
  await p.locator('#agendalijst [data-bus-tekst]').first().fill('jacobsplein');
  await p.locator('#agendalijst [data-bus-tekst]').first().press('Enter');
  await p.locator('#agendalijst [data-bus-haltes]').first().click();
  await p.locator('#agendalijst [data-bus-rit]').first().waitFor({ timeout: 4000 }).catch(() => fouten.push('de bus: geen ritten'));
  await meet('bus-kiezen'); await p.locator('#agendalijst [data-busvak]:not([hidden])').first().screenshot({ path: `${UIT}/bus-kiezen.png` });
  await p.locator('#agendalijst [data-bus-rit]').last().click();
  await p.locator('#agendalijst [data-bus-weg="heen"]').first().waitFor({ timeout: 4000 }).catch(() => fouten.push('de bus: kiezen lukt niet'));
  const metBus = (await knop.innerText()).replace(/\s+/g, ' ');
  console.log(`  met de bus: ${metBus}; ${(await p.locator('#agendalijst .busregel').first().innerText()).replace(/\s+/g, ' ')}`);
  if (!/heen.*3.*terug/.test(metBus)) fouten.push(`de bus staat niet op de knop: ${metBus}`);
  await meet('bus-gekozen'); await p.screenshot({ path: `${UIT}/bus-gekozen.png` });
  await p.locator('#agendalijst [data-bus-weg="heen"]').first().click();
  await p.locator('#agendalijst [data-bus-weg="heen"]').first().waitFor({ state: 'detached', timeout: 4000 }).catch(() => fouten.push('de bus: weghalen lukt niet'));
  // Alles weer weg, en dicht, zodat de rest van het nazicht de gewone agenda ziet.
  await p.locator('#agendalijst [data-gewoonte="uit"]').first().click();
  await p.locator('#agendalijst [data-gewoonte="uit"]').first().waitFor({ state: 'detached', timeout: 4000 }).catch(() => fouten.push('vervoer in het gezin: niet meer elke week lukt niet'));
  await gekozen.first().click(); await wacht(1);
  await gekozen.first().click(); await wacht(0);
  await knop.click(); await p.waitForTimeout(600);
  // De standaard (S119): in Mijn voorkeuren kiezen; bij het sluiten volgt de agenda. Daarna weer weg.
  await openVast();
  const vak = `#heenterug [data-kind="${kindVanKaart}"]`;
  const vast = p.locator(`${vak}[aria-pressed="true"]`);
  const vastWacht = async (n) => { for (let k = 0; k < 40 && (await vast.count()) !== n; k += 1) await p.waitForTimeout(100); if ((await vast.count()) !== n) fouten.push(`standaard heen en terug: ${await vast.count()} gekozen in plaats van ${n}`); };
  await p.locator(`${vak}[data-rit="heen"][data-hoe="zelf"]`).click(); await vastWacht(1);
  await p.locator(`${vak}[data-terug-ook]`).click(); await vastWacht(2);
  await p.locator('#heenterugdeel').scrollIntoViewIfNeeded();
  await meet('heen-en-terug'); await p.screenshot({ path: `${UIT}/heen-en-terug.png` });
  // Eén trainingsmoment anders (S126, 0.110.0), en weer zoals altijd.
  const moment = p.locator(`#heenterug [data-moment="terug"][data-kind="${kindVanKaart}"]`).first();
  if (await moment.count()) {
    const zetMoment = async (w) => {
      await moment.selectOption(w);
      await p.waitForFunction((x) => { const s = document.querySelector(x); return s && !s.disabled; }, `#heenterug [data-moment="terug"][data-kind="${kindVanKaart}"]`, { timeout: 4000 }).catch(() => null);
      const er = await moment.inputValue();
      const zei = await p.locator('#heenterugmelding').innerText();
      if (er !== w || zei !== 'Bewaard.') fouten.push(`heen en terug per training: '${er}' in plaats van '${w}' (${zei})`);
    };
    await zetMoment('ander');
    await moment.scrollIntoViewIfNeeded();
    await meet('heen-en-terug-moment'); await p.screenshot({ path: `${UIT}/heen-en-terug-moment.png` });
    await zetMoment('');
    console.log(`  heen en terug per training: ${await p.locator('#heenterug .moment').count()} momenten`);
  } else fouten.push('heen en terug: geen vaste trainingsmomenten');
  const sluitVast = async (nogNiet) => {
    await p.locator('#voorkeuren [data-sluit]').click();
    for (let n = 0; n < 40 && nogNiet.test(await knop.innerText()); n += 1) await p.waitForTimeout(100);
    if (nogNiet.test(await knop.innerText())) fouten.push(`standaard heen en terug: de agenda volgt niet (${await knop.innerText()})`);
  };
  await sluitVast(/^(?![^]*terug)/);
  await openVast();
  await vast.first().click(); await vastWacht(1);
  await vast.first().click(); await vastWacht(0);
  await sluitVast(/heen/);
  // De stand op de kaart: een training van vandaag, met een bus over twintig minuten. Rond middernacht kan dat niet.
  const [nu, straks] = [nuInBelgie(), nuInBelgie(110)];
  if (nu.slice(0, 10) === straks.slice(0, 10)) {
    const ploeg = db._sqlite.prepare(`SELECT team_guid AS t FROM team_spelers WHERE persoon_id = ? AND seizoen = '2026-27'`).get(kindVanKaart).t;
    const id = db._sqlite.prepare(`INSERT INTO trainingen (team_guid, seizoen, datum, begin, einde) VALUES (?, '2026-27', ?, ?, ?) RETURNING id`).get(ploeg, nu.slice(0, 10), nuInBelgie(50).slice(11), straks.slice(11)).id;
    const weekdag = ((new Date(`${nu.slice(0, 10)}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
    db._sqlite.prepare(`INSERT INTO gezinsmomentbussen VALUES (?, ?, '2026-27', ?, '', 'heen', '300001', 'Leuven Sint-Jacobsplein', 3, 'HEEN', '3', 'Leuven Gasthuisberg', ?)`).run(kindVanKaart, ploeg, weekdag, nuInBelgie(20).slice(11));
    db._sqlite.prepare(`INSERT INTO gezinsstandaard (kind_id, richting, hoe) VALUES (?, 'heen', 'voet')`).run(kindVanKaart);
    await openVast(); await zetVervoer(false); await zetVervoer(true); await sluitVoorkeuren(true);
    const regel = p.locator('#agendalijst .buslijn:not([hidden])').first();
    await p.waitForFunction(() => /later/.test(document.querySelector('#agendalijst .buslijn:not([hidden])')?.innerText ?? ''), null, { timeout: 6000 }).catch(() => fouten.push('de bus: geen stand op de kaart'));
    console.log(`  de bus nu: ${(await regel.innerText().catch(() => '-')).replace(/\s+/g, ' ')}`);
    await meet('bus-live'); await p.locator('#agendalijst article:has(.buslijn:not([hidden]))').first().screenshot({ path: `${UIT}/bus-live.png` }).catch(() => null);
    db._sqlite.exec(`DELETE FROM gezinsmomentbussen; DELETE FROM gezinsstandaard; DELETE FROM trainingen WHERE id = ${id}`);
  }
}
if (await trainingsvervoer.count()) {
  await openVast(); await zetVervoer(false); await sluitVoorkeuren(false);
  if (await trainingsvervoer.count()) fouten.push('vervoer bij trainingen: uitgezet, maar het staat er nog');
}
console.log(`  topbalk: naam op ${await p.$eval('#topbalknaam', (x) => Math.round(x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).lineHeight)))} regel(s)`);
// Het gezin (0.59.0): één kind kiezen, en alles behalve één samen beantwoorden.
if (await p.$('.wie-knop')) {
  console.log(`  gezin: ${(await p.$$eval('.wie-knop', (x) => x.map((y) => y.innerText))).join(', ')}`);
  await p.click('.wie-knop:not([data-soortkeuze]):last-child, .wie-knop:last-child'); await foto('gezin-een');
  await p.click('.wie-knop:first-child');
}
if (await p.$('[data-samen]')) {
  await p.click('[data-samen]');
  await p.click('[data-samen-item]');
  await p.click('[data-samen-nee]'); await foto('gezin-samen');
  if (await p.isChecked('[data-samen-item]')) fouten.push('een uitgevinkte rij staat na hertekenen weer aan');
  await p.click('[data-samen-nee]'); await p.click('[data-samen-ja]'); await p.waitForTimeout(700);
  console.log(`  samen: ${await p.$eval('#flits', (x) => x.innerText)} — nog ${await p.$eval('#agendalijst .teller b', (x) => x.innerText)}`);
  await foto('gezin-na');
}
// Een langere afwezigheid (0.72.0): bekijken, bevestigen, wijzigen en weer schrappen.
if (await p.$('[data-keuze="nee"][data-opgave]')) {
  await p.click('[data-keuze="nee"][data-opgave]'); await p.waitForTimeout(300);
  // Bij een activiteit vraagt de app geen reden, dus ook geen langere periode.
  if (await p.$('[data-langer]')) {
    await p.click('[data-langer]'); await p.waitForTimeout(300);
    if (!(await p.isVisible('#afwezigvorm'))) fouten.push('Langer weg? opent het formulier niet');
    await foto('afwezig-langer'); await p.click('[data-af-vorm]');
  }
}
if (await p.$('[data-af-vorm]')) {
  const straks = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  await p.click('[data-af-vorm]');
  await p.click('[data-af-bekijk]'); await p.waitForTimeout(400);
  if (!(await p.$('#afwezigproef .fout'))) fouten.push('een afwezigheid zonder einde geeft geen fout');
  await p.fill('[data-af-van]', straks(1)); await p.fill('[data-af-tot]', straks(20));
  if (await p.$('#afwezigproef *')) fouten.push('het voorstel blijft staan na een wijziging');
  await p.selectOption('[data-af-reden]', 'ander'); await p.fill('[data-af-toelichting]', 'op reis');
  await p.click('[data-af-bekijk]'); await p.waitForTimeout(500); await foto('afwezig-proef');
  console.log(`  afwezig: ${await p.$eval('#afwezigproef', (x) => x.innerText.replace(/\s+/g, ' '))}`);
  await p.click('[data-af-bevestig]'); await p.waitForTimeout(900);
  console.log(`    ${await p.$eval('#flits', (x) => x.innerText)}`);
  await p.click('[data-periode-open]'); await p.fill('[data-periode-tot]', straks(8)); await foto('afwezig-periode');
  await p.click('[data-periode-bewaar]'); await p.waitForTimeout(900);
  console.log(`    ${await p.$eval('#flits', (x) => x.innerText)}`);
  await p.click('[data-periode-open]');
  p.removeAllListeners('dialog'); p.on('dialog', (d) => d.accept());
  await p.click('[data-periode-schrap]'); await p.waitForTimeout(900);
  p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
  console.log(`    ${await p.$eval('#flits', (x) => x.innerText)}`);
  if (await p.$('.afwezig-periode')) fouten.push('een geschrapte afwezigheid staat er nog');
}
// Mijn gegevens (0.62.0): aanpassen, inkijken, en voor een kind.
await p.click('#naammenuknop'); await p.screenshot({ path: `${UIT}/naammenu.png` });
console.log(`  lidnummer: balk ${await p.isVisible('#topbalklidnr')}, menu ${await p.isVisible('#menulidnr')}`);
await p.click('#naammenu-gegevens'); await foto('paneel-gegevens');
const melding = async (id) => { await p.waitForTimeout(400); return p.$eval(`#${id}`, (x) => (x.hidden ? '(geen melding)' : x.innerText.replace(/\n/g, ' '))); };
await p.fill('[data-gegeven=gemeente]', 'Leuven'); await p.click('#gegevensform [type=submit]');
console.log(`  gegevens: ${await melding('gegevensmelding')}`);
await p.click('#gegevensscherm > details:has(#emailform) > summary'); await p.fill('#nieuwemail', wie === 'max' ? 'petra@x.be' : 'max@x.be'); await p.click('#emailform button');
console.log(`  e-mail: ${await melding('emailmelding')}`);
// Lid bij een andere club (S129, 0.112.0): een club kiezen, en het lidnummer laten zoeken.
const andereClub = async (naam, lijst, knop, meldt, beeld) => {
  await p.fill(naam, 'voorbeeldgem'); await p.waitForTimeout(400);
  await p.$eval(naam, (x) => x.scrollIntoView({ block: 'start' }));
  await meet(beeld); await p.screenshot({ path: `${UIT}/${beeld}.png` });
  await p.click(`${lijst} button`); await p.click(knop); await p.waitForTimeout(600);
  const t = await p.$eval(meldt, (x) => x.innerText.trim()); console.log(`  andere club: ${t}`);
  if (!/^Gevonden en bewaard/.test(t)) fouten.push(`het lidnummer bij een andere club: ${t}`);
  await p.screenshot({ path: `${UIT}/${beeld}-gevonden.png` });
};
if (await p.isVisible('#mijnclubdeel')) {
  await p.click('#mijnclubdeel > summary');
  await andereClub('#mijnclubnaam', '#mijnclubnaamlijst', '#mijnclubzoek', '#mijnclubmelding', 'andere-club');
}
// Het eigen account bij de bond (0.73.0), met een nagebootste bond.
if (await p.isVisible('#mijnbonddeel')) {
  await p.click('#mijnbonddeel > summary'); await p.fill('#mijnbondgebruiker', 'max'); await p.fill('#mijnbondwachtwoord', 'x'); await p.click('#mijnbondbewaar');
  await p.waitForTimeout(400); console.log(`  bondsaccount: ${await melding('mijnbondmelding')}`);
}
await p.click('#inzagedeel > summary'); await p.waitForTimeout(500);
await p.$$eval('#inzagelijst details', (d) => d.forEach((x) => { x.open = true; }));
await p.click('#gegevensscherm > details:has(#vraagform) > summary'); await p.fill('#vraagtekst', 'Wis mijn vaste telefoon.'); await p.click('#vraagform button');
console.log(`  vraag: ${await melding('vraagmelding')}`);
await p.evaluate(() => { document.getElementById('gegevensscherm').scrollTop = 0; });
await meet('gegevens-open');
// Het paneel schuift zelf; voor de foto even zo hoog als zijn inhoud.
await p.setViewportSize({ width: breedte, height: await p.$eval('#gegevensscherm', (x) => Math.min(x.scrollHeight + 100, 6000)) });
await p.screenshot({ path: `${UIT}/gegevens-open.png` });
await p.setViewportSize({ width: breedte, height: 800 });
const [bestand] = await Promise.all([p.waitForEvent('download'), p.click('#inzagedownload')]);
console.log(`  download: ${bestand.suggestedFilename()}, ${JSON.parse(readFileSync(await bestand.path(), 'utf8')).groepen.length} groepen`);
if (await p.isVisible('#gegevenswie')) {
  await p.selectOption('#gegevenswie', { index: 1 }); await p.waitForTimeout(400); await foto('gegevens-kind');
}
await p.keyboard.press('Escape');
// Als ouder een vrije taak opnemen en teruggeven (0.81.0).
if (await p.$('#agendalijst [data-taak-neem]')) {
  await p.locator('#agendalijst [data-taak-neem]').first().scrollIntoViewIfNeeded();
  await foto('taak-vrij');
  await meet('taak-vrij');
  await p.evaluate(() => { window.confirm = () => true; });
  const plek = () => p.evaluate(() => Math.round(scrollY));
  const zichtbaar = () => p.$eval('.flits-in', (x) => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && x.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).catch(() => false);
  const waar = await plek();
  await p.click('#agendalijst [data-taak-neem]'); await p.waitForTimeout(500);
  if (!(await zichtbaar())) fouten.push('de melding na een taak is niet te zien');
  if (Math.abs((await plek()) - waar) > 60) fouten.push(`na een taak springt de pagina van ${waar} naar ${await plek()}`);
  console.log(`  taak: ${await p.$eval('#flits', (x) => x.innerText)}`);
  await foto('taak-genomen');
  if (await p.$('#agendalijst [data-taak-terug]')) {
    await p.click('#agendalijst [data-taak-terug]'); await p.waitForTimeout(500);
    console.log(`  taak: ${await p.$eval('#flits', (x) => x.innerText)}`);
  }
  await p.evaluate(() => { document.getElementById('flits').innerHTML = ''; });
}
// Mijn ploegen open (T23), en van Mijn agenda naar de aanwezigheid.
if (await p.$('#mijnploegenlijst details')) {
  await p.click('#mijnploegenlijst details summary');
  await foto('mij-ploeg-open');
}
if (await p.$('#agendalijst [data-naar-aanwezigheid]')) {
  await p.click('#agendalijst [data-naar-aanwezigheid]');
  await p.waitForTimeout(900);
  console.log(`  naar aanwezigheid: ${await p.$eval('#aanwezigheidscherm', (x) => (x.hidden || !x.getClientRects().length ? 'NIET OPEN' : 'open'))}, ${await p.$$eval('#aanwezigheidactiviteit .wed', (x) => x.length)} activiteit`);
  await foto('mij-naar-aanwezigheid');
}
const plekken = new Set();
for (const t of tabs) {
  await naarTab(t);
  if (groepVan[t] === 'beheer') await p.$$eval(`#tab-${t} details`, (d) => d.forEach((x) => { if (!x.hidden) x.open = true; }));
  await foto(`tab-${t}`);
  // Elk scherm even breed (S95): op een computer sprong alles opzij bij het wisselen.
  plekken.add(await p.evaluate(() => ['main', '.topbalk-rij', '#navigatie'].map((k) => { const r = document.querySelector(k)?.getBoundingClientRect(); return r ? `${Math.round(r.left)}-${Math.round(r.right)}` : ''; }).join(' ')));
  if (t === 'planning') {
    // Trainingen plannen (S96): slepen, tikken, een ander uur, nakijken en toepassen; dan volgend seizoen.
    const stand = async (stap) => { await p.waitForTimeout(500); console.log(`  plan ${stap}: ${(await p.$eval('#planbalk', (x) => x.innerText)).replace(/\s+/g, ' ').slice(0, 90)} — ${await p.$$eval('#planraster [data-training]', (x) => x.map((y) => y.innerText.replace(/\s+/g, ' ')).join(' | '))}`); };
    const dagvan = async (d) => { if (await p.isVisible('#plandagen')) await p.click(`#plandagen [data-dagkeuze="${d}"]`); };
    const sleep = async (van, naar) => {
      await p.locator(naar).first().scrollIntoViewIfNeeded(); await p.locator(van).first().scrollIntoViewIfNeeded();
      const a = await p.locator(van).first().boundingBox(); await p.mouse.move(a.x + 20, a.y + 15); await p.mouse.down(); await p.mouse.move(a.x + 40, a.y + 30, { steps: 3 });
      const c = await p.locator(naar).first().boundingBox(); await p.mouse.move(c.x + 30, c.y + 20, { steps: 6 }); await p.waitForTimeout(60);
      const erop = await p.$$eval('.erop', (x) => x.length); await p.mouse.up(); if (!erop) fouten.push('plan: het blok licht niet op bij het slepen');
    };
    p.removeAllListeners('dialog'); p.on('dialog', (d) => { console.log(`    vraag: ${d.message()}`); d.accept(); });
    await stand('open'); await dagvan(2);
    await sleep('#planploegen [data-ploeg*="G14"]', '#planraster .plandag:nth-child(n) [data-blok="2"]'); await stand('gesleept');
    await p.click('#planploegen [data-ploeg*="HSE"]'); await dagvan(4); await foto('plan-kiezen'); await p.click('#planraster [data-hier="3"]'); await stand('getikt');
    await dagvan(2); await p.click('#planraster [data-training]:has-text("U14 A")'); await p.click('[data-plan=uur]'); await p.fill('#plankies [data-veld=begin]', '20:30'); await p.keyboard.press('Enter'); await stand('ander uur');
    await p.click('[data-plan=nazien]'); await p.waitForSelector('#plannazien h3'); await foto('plan-nakijken');
    await p.click('[data-plan=toepassen]'); await stand('toegepast');
    await p.click('[data-seizoen=volgend]'); await stand('volgend seizoen'); await foto('plan-volgend');
    await dagvan(4); await p.click('#planraster [data-blokwijzig="3"]'); await p.fill('#planraster form [data-veld=einde]', '20:00'); await foto('plan-zaaluur'); await p.click('#planraster form [type=submit]'); await stand('zaaluur');
    await sleep('#planraster [data-training]:visible', '#planploegen'); await stand('eraf');
    await p.click('#planleeg'); await stand('leeg'); await p.click('#planherbegin'); await stand('opnieuw');
    await p.click('[data-seizoen=nu]'); await p.waitForTimeout(300);
    p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
  }
  if (t === 'zaalbeheer' && !uitgezet.has('zalen')) {
    // De rijtijd zelf invullen (0.82.0).
    const zeg = async (stap) => { await p.waitForTimeout(400); console.log(`  rijtijd ${stap}: ${await p.$eval('#reistijdmelding', (x) => (x.hidden ? '(geen melding)' : x.innerText))}`); };
    await p.waitForSelector('#reistijdlijst form'); console.log(`  rijtijd: ${await p.$eval('#reistijdstand', (x) => x.innerText)} (${await p.$$eval('#reistijdlijst form', (x) => x.length)} zalen)`);
    await p.fill('#reistijdlijst [data-acc="A7"] input', '25'); await p.click('#reistijdlijst [data-acc="A7"] button'); await zeg('zelf ingevuld');
    await p.locator('#reistijddeel').screenshot({ path: `${UIT}/reistijden.png` });
    // Eén zaal kiezen, een blok wijzigen, er een bijzetten en weer weghalen (0.61.0).
    const meld = async (stap) => { await p.waitForTimeout(400); console.log(`  zaal ${stap}: ${await p.$eval('#zalenmelding', (x) => (x.hidden ? '(geen melding)' : x.innerText))}`); };
    p.removeAllListeners('dialog'); p.on('dialog', (d) => { console.log(`    vraag: ${d.message()}`); d.accept(); });
    // Eén aantal per zaal, vanuit de lijst (S89): het blok met een eigen aantal blijft.
    await p.selectOption('#zalenlijf [data-terreinen="tb"]', '3'); await meld('terreinen'); await foto('zaal-terreinen');
    await p.click('#zalenlijf [data-zaal="tb"]');
    await p.locator('#zalenlijf [data-blok]').first().click();
    await p.$$eval('#zalenlijf .blokzelf', (d) => d.forEach((x) => { x.open = true; }));
    await foto('zaal-blok');
    await p.fill('[data-blokformulier] [data-veld=begin]', '20:30'); await p.fill('[data-blokformulier] [data-veld=einde]', '20:00');
    await p.click('[data-blokformulier] [type=submit]'); await meld('fout uur');
    await p.fill('[data-blokformulier] [data-veld=einde]', '22:00'); await p.keyboard.press('Enter'); await meld('gewijzigd');
    await foto('zaal-na');
    await p.click('#zalenlijf [data-nieuw="5"]'); await p.fill('[data-blokformulier] [data-veld=begin]', '18:00'); await p.fill('[data-blokformulier] [data-veld=einde]', '19:30');
    await p.click('[data-blokformulier] [type=submit]'); await meld('erbij');
    await p.click('#zalenlijf .dagblokken:nth-of-type(5) [data-blok]'); await p.$$eval('#zalenlijf .blokzelf', (d) => d.forEach((x) => { x.open = true; })); await p.click('[data-blokformulier] [data-verwijder]'); await meld('weg');
    await p.check('#zaalfeestdagen'); await meld('feestdagen');
    console.log(`  zaalkeuze volgt: sluiten staat op ${await p.$eval('#sluitingzaal', (x) => x.selectedOptions[0].text)}, vinkje ${await p.isChecked('#zaalfeestdagen')}`);
    await p.fill('#nieuwezaalnaam', 'Zaal <Nieuw>'); await p.click('#zaalmaken'); await meld('nieuw');
    console.log(`    open: ${await p.$eval('#zaalfilter', (x) => x.selectedOptions[0].text)}`);
    await p.selectOption('#zaalfilter', '');
    p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
  }
  if (t === 'personen') {
    // Wie raakt niet binnen (0.68.0): hulp vragen op het aanmeldscherm, en dan koppelen.
    const c = await b.newContext({ viewport: p.viewportSize(), colorScheme: process.argv[4] === 'donker' ? 'dark' : 'light' }); const q = await c.newPage();
    q.on('pageerror', (e) => fouten.push(`aanmelden: ${e.message}`));
    // De proefserver kent iedereen als aangemeld. Hier niet: enkel wat ook zonder aanmelding antwoordt, gaat door.
    await q.route('**/api/**', (r) => (/\/api\/(config|aanmeldhulp)/.test(r.request().url()) ? r.continue() : r.fulfill({ status: 401, json: { fout: 'aanmelden vereist' } })));
    await q.route('**/api/aanmeldlink', (r) => r.fulfill({ json: { boodschap: 'Is dat adres bij ons bekend, dan is er een link onderweg. Ze blijft een uur geldig.' } }));
    await q.goto(`http://localhost:${poort}/`); await q.waitForSelector('#aanmelden:not([hidden])');
    for (const [adres, naam] of [['niels.nieuw@voorbeeld.be', 'Niemand Niels'], ['iemand.met.een.heel.lang.adres@sportclub-voorbeeld.be', 'Oma Van Lena'], ['cora@x.be', 'Cora']]) {
      if (await q.isVisible('#anderadres')) await q.click('#anderadres');
      await q.fill('#email', adres); await q.click('#aanmeldknop'); await q.waitForSelector('#aanmeldstap2:not([hidden])');
      await q.$eval('#hulpsectie', (d) => { d.open = true; }); await q.fill('#hulpnaam', naam); await q.click('#hulpknop'); await q.waitForSelector('#hulpmelding:not([hidden])'); await q.waitForTimeout(150);
    }
    await q.screenshot({ path: `${UIT}/hulp.png` }); console.log(`  hulp: ${await q.$eval('#hulpmelding', (x) => x.innerText)}`); await c.close();
    await p.evaluate(async () => (await import('/js/schermen/aanmeldingen.js')).laadAanmeldingen()); await p.$eval('#aanmeldingen', (d) => { d.open = true; });
    const lang = p.locator('#aanmeldingenlijst > ul > li', { hasText: 'Oma' }); await lang.locator('input').fill('lena'); await lang.locator('button[type=submit]').click(); await p.waitForTimeout(300);
    await p.locator('#aanmeldingen').screenshot({ path: `${UIT}/aanmeldingen.png` }); console.log(`  ${await p.$eval('#aanmeldingentitel', (x) => x.innerText)}`);
    await p.evaluate(() => { window.confirm = (v) => { window.vraagtekst = v; return true; }; }); await p.click('#aanmeldingenlijst [data-koppel="nul"]'); await p.waitForSelector('#aanmeldingenmelding:not([hidden])');
    console.log(`    ${(await p.evaluate(() => window.vraagtekst)).replace(/\n+/g, ' / ')} — ${await p.$eval('#aanmeldingenmelding', (x) => x.innerText)} — ${await p.$eval('#aanmeldingentitel', (x) => x.innerText)}`);
    if (uitgezet.has('leden')) continue;
    await p.reload(); await p.waitForSelector('#app:not([hidden])'); await naarTab('personen');
    // Op een trage computer (GitHub) luistert het scherm pas even later: wachten op wat er moet staan, niet op de klok.
    for (let i = 0; i < 20 && !(await p.$('#zonderploeglijst input')); i += 1) {
      await p.$eval('#zonderploeg', (d) => { d.open = false; }); await p.waitForTimeout(100);
      await p.$eval('#zonderploeg', (d) => { d.open = true; }); await p.waitForTimeout(500);
    }
    // Wie nergens meer bij hoort (0.63.0): iemand aanduiden.
    await p.waitForSelector('#zonderploeglijst input');
    console.log(`  zonder ploeg: ${await p.$$eval('#zonderploeglijst li', (x) => x.map((y) => y.innerText.replace(/\s+/g, ' ')).join(' | '))}`);
    p.removeAllListeners('dialog'); p.on('dialog', (d) => { console.log(`    vraag: ${d.message()}`); d.accept(); });
    await p.check('#zonderploeglijst input'); await p.click('#zonderploegweg'); await p.waitForTimeout(500);
    console.log(`    ${await p.$eval('#zonderploegmelding', (x) => x.innerText)} — nog ${(await p.$$('#zonderploeglijst li')).length}`);
    p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
  }
  if (await p.isVisible('#startlijf') || (t === 'planning' && await p.$('#startlijf tr'))) {
    // Vanaf welke dag elke ploeg traint (0.87.0).
    await p.evaluate(() => { document.querySelector('#startlijf').closest('details').open = true; });
    if (await p.isVisible('#startbewaren')) {
      await p.fill('#startalle', await p.$eval('#startalle', (x) => x.max.replace('06-30', '02-01')));
      await p.click('#startinvullen'); await p.waitForTimeout(100);
      await foto('trainingsstart-ingevuld');
      await p.click('#startbewaren'); await p.waitForTimeout(500);
      await p.locator('#startmelding').scrollIntoViewIfNeeded();
      await foto('trainingsstart-bewaard');
      console.log(`  trainingsstart: ${(await p.$eval('#startmelding', (x) => x.innerText)).replace(/\s+/g, ' ').slice(0, 300)}`);
    }
  }
  if (t === 'techniek' && await p.isVisible('#moduleslijst')) {
    // Een module uit en weer aan (0.84.0), en wat de vraag zegt.
    p.removeAllListeners('dialog'); p.on('dialog', (d) => { console.log(`    vraag: ${d.message()}`); d.accept(); });
    const zet = async (code) => { await p.click(`#moduleslijst [data-module=${code}]`); await p.waitForTimeout(300); console.log(`  modules: ${await p.$eval('#modulesmelding', (x) => x.innerText)}`); };
    if (!uitgezet.has('officials')) {
      await zet('officials');
      await p.locator('details:has(> #moduleslijst)').screenshot({ path: `${UIT}/modules.png` });
      if (await p.isEnabled('#moduleslijst [data-module=vergoedingen]')) fouten.push('Vergoedingen is nog aan te vinken zonder officials');
      await zet('officials');
    } else await p.locator('details:has(> #moduleslijst)').screenshot({ path: `${UIT}/modules.png` });
    p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
  }
  if (t === 'indeling' && await p.isVisible('#seizoenblok')) {
    // Nieuw seizoen (0.67.0): eerst zoals het nu is, dan alsof het 1 mei voorbij is.
    const echt = async () => { await p.waitForSelector('#seizoenlijf h3', { state: 'attached' }); await p.$eval('#seizoenblok', (d) => { d.open = true; }); await p.locator('#seizoenblok').scrollIntoViewIfNeeded(); };
    await echt(); await p.locator('#seizoenblok').screenshot({ path: `${UIT}/seizoen.png` });
    console.log(`  seizoen: startknop ${Boolean(await p.$('#seizoenstart'))}, ${await p.$eval('#seizoenlijf', (x) => x.innerText.split('\n').length)} regels`);
    await p.route('**/api/admin/seizoen', async (r) => { const a = await r.fetch(); const j = await a.json(); await r.fulfill({ response: a, json: { ...j, mag_starten: true, mag_terug: true, vorig: { code: '2025-26', naam: '2025-2026' } } }); });
    await p.evaluate(async () => (await import('/js/schermen/seizoen.js')).laadSeizoen()); await p.waitForSelector('#seizoenstart'); await p.locator('#seizoenblok').screenshot({ path: `${UIT}/seizoen-start.png` });
    await p.evaluate(() => { window.confirm = () => true; }); await p.click('#seizoenstart'); await p.waitForSelector('#seizoenmelding:not([hidden])'); console.log(`    te vroeg: ${await p.$eval('#seizoenmelding', (x) => x.innerText)}`);
    await p.unroute('**/api/admin/seizoen');
  }
  if (t === 'configuratie' && await p.isVisible('#clubinfoblok')) {
    // De privacyverklaring (0.65.0): eerst geweigerd, dan ingevuld en gepubliceerd.
    const stand = () => p.$eval('#privacystand', (x) => x.innerText);
    const na = async () => { await p.waitForTimeout(500); return p.$eval('#instellingmelding', (x) => x.innerText); };
    await p.waitForSelector('#privacyontwerp h2'); console.log(`  privacy: ${await stand()}`);
    await p.click('[data-sleutel="privacy_gepubliceerd"]'); console.log(`    zonder adres: ${await na()}, vinkje ${await p.isChecked('[data-sleutel="privacy_gepubliceerd"]')}`);
    for (const [k, w] of [['privacy_contact', 'privacy@voorbeeld.be'], ['privacy_zetel', 'vzw Voorbeeld, Straat 1, 3000 Leuven']]) { await p.fill(`[data-sleutel="${k}"]`, w); await p.press(`[data-sleutel="${k}"]`, 'Tab'); await na(); }
    await p.click('[data-sleutel="privacy_gepubliceerd"]'); console.log(`    ${await na()} ${await stand()} link ${await p.$eval('#naammenu-privacy', (x) => !x.hidden)}`);
    await p.locator('#privacystand').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${UIT}/privacy-beheer.png` });
    const q = await b.newPage({ viewport: p.viewportSize(), colorScheme: process.argv[4] === 'donker' ? 'dark' : 'light' }); await q.goto(new URL('/privacy.html', p.url()).href); await q.waitForSelector('#privacytekst h2');
    await q.screenshot({ path: `${UIT}/privacy.png`, fullPage: true });
    console.log(`    pagina: ${(await q.$$('h2')).length} delen, breder dan het scherm: ${await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)}`); await q.close();
    const [dagKeuze, maandKeuze] = await p.$$('[data-dagmaand] select');
    await maandKeuze.selectOption('02'); await dagKeuze.selectOption('30'); await p.waitForTimeout(300);
    console.log(`  opkuisdag 30 februari: ${await p.$eval('#instellingmelding', (x) => x.innerText)}`);
    await maandKeuze.selectOption('09'); await p.waitForTimeout(300);
    console.log(`    30 september: ${await p.$eval('#instellingmelding', (x) => x.innerText)}`);
    await p.locator('[data-dagmaand]').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${UIT}/opkuisdag.png` });
  }
  if (t === 'techniek' && await p.isVisible('#testblok')) {
    // De backup (0.64.0): downloaden, iets wijzigen, terugzetten.
    const melding = async (id, tot) => { await p.waitForFunction(([i, m]) => new RegExp(m).test(document.getElementById(i).innerText), [id, tot], { timeout: 20000 }); return p.$eval(`#${id}`, (x) => x.innerText); };
    const neem = async (knop) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(knop)]); const pad = `${UIT}/${d.suggestedFilename()}`; await d.saveAs(pad); return pad; };
    p.removeAllListeners('dialog'); p.on('dialog', (d) => { console.log(`    vraag: ${d.message()}`); d.accept(); });
    // Is er een IT-beheerder, dan heeft de clubbeheerder enkel nog de volledige backup (0.75.0).
    const metClub = await p.isVisible('#backupdownload');
    const club = metClub && await neem('#backupdownload');
    console.log(`  backup: ${metClub ? await melding('backupmelding', 'gedownload') : 'enkel de volledige'}`);
    if (await p.isVisible('#backupvolledig')) {
      await p.fill('#backupwachtwoord', 'kort'); await p.click('#backupvolledig');
      console.log(`    te kort: ${await melding('backupvolledigmelding', 'minstens')}`);
      for (const v of ['#backupwachtwoord', '#backupwachtwoord2']) await p.fill(v, 'een lang wachtwoord');
      const vol = await neem('#backupvolledig');
      console.log(`    volledig: ${await melding('backupvolledigmelding', 'gedownload')}`);
      await p.setInputFiles('#backupbestand', vol);
      await p.waitForSelector('#backupontgrendelveld:not([hidden])');
      await p.fill('#backupontgrendel', 'fout wachtwoord'); await p.click('#backupbekijk');
      console.log(`    fout wachtwoord: ${await melding('backupterugmelding', 'lukte niet')}`);
      db._sqlite.exec(`DELETE FROM personen WHERE id = 'weg2'`);
      await p.fill('#backupontgrendel', 'een lang wachtwoord'); await p.click('#backupbekijk');
      console.log(`    ${await melding('backupterugmelding', 'niets gewijzigd')} ${await p.$eval('#backupvergelijking', (x) => x.innerText.replace(/\s+/g, ' '))}`);
      await p.click('#backupterug'); console.log(`    ${await melding('backupterugmelding', 'Klaar|lukte niet')}`);
    }
    if (metClub) {
      db._sqlite.exec(`DELETE FROM zaal_sluitingen; UPDATE trainingsreeksen SET begin = '18:15'; UPDATE instellingen SET waarde = 'Fout' WHERE sleutel = 'clubnaam'`);
      await p.setInputFiles('#backupbestand', club); await p.click('#backupbekijk');
      console.log(`    club: ${await melding('backupterugmelding', 'niets gewijzigd|lukte niet')} ${await p.$eval('#backupvergelijking', (x) => x.innerText.replace(/\s+/g, ' '))}`);
      await p.locator('#backupdownload').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${UIT}/backup.png` });
      await p.locator('#backupterug').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${UIT}/backup2.png` });
      await p.click('#backupterug'); console.log(`    ${await melding('backupterugmelding', 'Klaar|lukte niet')}`);
    }
    p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
  }
  if (t === 'ploegen') {
    for (const k of await p.$$('#ploegenlijf button[data-toon]')) {
      if ((await k.getAttribute('data-toon')).includes('G14')) { await k.click(); break; }
    }
    await p.waitForTimeout(700);
    await foto('tab-ploegen-ploeg');
    if (uitgezet.has('ploegwerking')) continue;
    await trainingWijzigen();
    await losseTraining();
    // Een bericht aan de ploeg (0.70.0).
    if (await p.isVisible('#deelknopbericht')) {
      await p.click('#deelknopbericht');
      await p.fill('#ploegbericht [data-veld=onderwerp]', 'Truitjes en een lange zin over zaterdag');
      await p.fill('#ploegbericht [data-veld=tekst]', 'Breng zaterdag je truitje mee.\nWe vertrekken om 9 uur aan de sporthal.');
      await foto('ploeg-bericht');
      await p.click('#ploegbericht [data-bekijk]'); await p.waitForTimeout(500); await foto('ploeg-bericht-voorbeeld');
      await p.click('#ploegbericht [data-verstuur]'); await p.waitForTimeout(500); await foto('ploeg-bericht-klaar');
      await p.click('#ploegdelen [data-deel=programma]'); await p.waitForTimeout(500);
    }
    const w = await p.$('#programmalijst [data-aanwezigheid=wedstrijd]');
    if (w) {
      await w.click(); await p.waitForTimeout(600); await foto('ploeg-aanwezigheid-wedstrijd');
      await p.click('#aanwezigheidterug'); await p.waitForTimeout(500); }
    // Herinneren (0.71.0), bij een wedstrijd die ver genoeg is: de eerste is al gesloten.
    const ver = p.locator('#programmalijst .wed', { hasText: /Haacht|Lier/ }).locator('[data-aanwezigheid=wedstrijd]').first();
    if (await ver.count()) {
      await ver.click(); await p.waitForTimeout(600);
      if (!(await p.isVisible('#herinnerblok'))) fouten.push('geen knop om te herinneren');
      else {
        await foto('herinner-knop');
        await p.click('#herinnerblok [data-herinner]'); await p.waitForTimeout(500); await foto('herinner-vraag');
        await p.click('#herinnerblok [data-herinner=ja]'); await p.waitForTimeout(500); await foto('herinner-klaar');
      }
      await p.click('#aanwezigheidterug'); await p.waitForTimeout(500);
    }
    // Aan de zaal (0.58.0): iets wat voorbij is, iedereen aanwezig en één uitzondering.
    const v = await p.$('#programmalijst details.voorbij summary');
    if (v) {
      await v.click();
      // Het wedstrijdverloop (0.94.0), met het account dat hierboven bij Mijn gegevens bewaard werd.
      const knop = await p.$('#programmalijst [data-verloop]');
      if (knop) {
        await knop.click(); await p.waitForTimeout(700);
        await p.$$eval('#programmalijst .verloopperiode', (d) => d.slice(0, 1).forEach((x) => { x.open = true; }));
        const tekst = await p.$eval('#programmalijst .verloop:not([hidden])', (x) => x.innerText.replace(/\s+/g, ' '));
        console.log(`  verloop: ${tekst.slice(0, 160)}`);
        if (!/Milan|U14 A/.test(tekst) || !/45/.test(tekst) || /officiële uitslag is 45-40/.test(tekst)) fouten.push('het wedstrijdverloop toont de score of de speler niet');
        await foto('verloop'); await knop.click();
      } else console.log('  verloop: geen knop');
      await p.click('#programmalijst details.voorbij [data-aanwezigheid]'); await p.waitForTimeout(500);
      if (await p.isVisible('#iedereenaanwezig')) {
        await p.click('#iedereenaanwezig'); await p.waitForTimeout(500);
        console.log(`  iedereen aanwezig: ${await p.$eval('#aanwezigheidsamenvatting', (x) => x.innerText)}`);
        await p.click('#aanwezigheidlijf [data-stand=te_laat]'); await p.waitForTimeout(300);
        console.log(`    één te laat: ${await p.$eval('#aanwezigheidsamenvatting', (x) => x.innerText)}`);
      }
      await foto('ploeg-aanwezigheid');
      await p.click('#aanwezigheidterug'); await p.waitForTimeout(400);
    }
    if (await p.isVisible('#ploegterug')) {
      await p.click('#ploegterug'); await p.waitForTimeout(400);
      if (!(await p.isVisible('#ploegenlijf'))) fouten.push('terug toont de lijst van ploegen niet');
    }
  }
  if (t === 'lidgeld') { // een lid openen; het bankbestand heeft eigen tests
    await p.waitForSelector('#lidgeldlijst [data-open]'); await p.click('#lidgeldlijst [data-open]'); await foto('tab-lidgeld-lid');
    console.log(`    lidgeld: ${await p.$$eval('.lidgeldrij', (x) => x.length)} leden, code ${await p.$$eval('#tab-lidgeld svg.qr', (x) => x.length)}`);
  }
  if (t === 'wedstrijdbeheer') await eigenWedstrijden();
  if (t === 'techniek' && await p.isVisible('#smsblok')) {
    await p.$eval('#smsblok', (d) => { d.open = true; }); await p.waitForSelector('#smstest:not([hidden])'); await p.click('#smstest'); await p.waitForSelector('#smsmelding:not([hidden])');
    console.log(`  sms: ${await p.$eval('#smsblok', (x) => x.innerText.replace(/\n+/g, ' | '))}`); await (await p.$('#smsblok')).screenshot({ path: join(UIT, 'smsblok.png') });
  }
  if (t === 'techniek') { if (await p.isVisible('#mailsblok')) await (await p.$('#mailsblok')).screenshot({ path: join(UIT, 'mailsblok.png') }); }
  if (t === 'berichtenbeheer') { if (await p.isVisible('#welkomgroep')) await p.selectOption('#welkomgroep', 'iedereen'); await welkom('welkom', 'groep'); }
  if (t === 'mijnclub') { await p.click('#mijnclubkies'); await foto('tab-mijnclub-kiezer'); await p.click('#mijnclubkies');
    // De volgende en de vorige wedstrijden (S132), en de rangschikkingen: alles open.
    for (const welke of ['later', 'eerder']) {
      const voor = await p.$$eval('#mijnclublijst .wed', (x) => x.length);
      if (!(await p.$(`#mijnclublijst [data-${welke}]`))) continue;
      await p.click(`#mijnclublijst [data-${welke}]`);
      await p.waitForFunction((n) => document.querySelectorAll('#mijnclublijst .wed').length > n, voor, { timeout: 5000 }).catch(() => fouten.push(`Club: de knop ${welke} toont niets nieuws`));
    }
    await foto('tab-mijnclub-meer');
    await p.click('[data-mijnclub="standen"]'); await p.waitForSelector('#mijnclublijst :is(.reeks, .melding)'); await foto('tab-mijnclub-standen');
    console.log(`  rangschikking: ${await p.$$eval('#mijnclublijst :is(h4, h5)', (x) => x.map((y) => y.innerText.replace(/\s+/g, ' ')).join(' | '))}`);
    await p.click('[data-mijnclub="wedstrijden"]');
  }
  if (t === 'cluboverzicht') {
    const v = await p.$('#cluboverzichtlijst [data-voorbij]');
    if (v) { await v.click(); await foto('tab-cluboverzicht-voorbij'); }
  }
}
// Het naammenu en elk paneel.
if (await p.$('#naammenuknop')) {
  await p.click('#naammenuknop');
  await foto('menu');
  const items = await p.$$eval('#naammenu button:not([hidden])', (x) => x.map((y) => y.id));
  console.log(`  menu: ${items.join(', ')}`);
  await p.click('#naammenuknop');
  for (const it of items) {
    if (it === 'naammenu-afmelden') continue;
    if (await p.$eval('#naammenu', (m) => m.hidden)) await p.click('#naammenuknop');
    await p.click(`#${it}`, { timeout: 3000 }).catch((e) => fouten.push(`klik ${it}: ${e.message.split('\n')[0]}`));
    await p.waitForTimeout(500);
    // Alle uitklapsecties open, om ze te zien.
    await p.$$eval('.paneel:not([hidden]) details', (d) => d.forEach((x) => { x.open = true; }));
    // Een paneel schuift binnenin: het scherm even zo hoog maken als zijn inhoud.
    const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.paneel:not([hidden])')].map((x) => x.scrollHeight), 800));
    await p.setViewportSize({ width: breedte, height: Math.min(h + 40, 9000) });
    await p.waitForTimeout(200);
    await meet(`paneel-${it}`);
    if (it === 'naammenu-voorkeuren') await uitproberen();
    await p.screenshot({ path: `${UIT}/paneel-${it.replace('naammenu-', '')}.png` });
    await p.setViewportSize({ width: breedte, height: 800 });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
  }
}
if (tabs.includes('personen')) {
  await naarTab('personen');
  const tekst = (id) => p.$eval(id, (x) => x.innerText.replace(/\n+/g, ' | ').slice(0, 260));
  const eis = async (wat, id) => { if (!(await p.isVisible(id))) fouten.push(`personen: ${wat}`); };
  p.removeAllListeners('dialog'); p.on('dialog', (d) => d.accept());
  for (const [id, waarde] of [['filterrol', 'COACH'], ['filtermist', 'adres'], ['filtermist', 'ouder'], ['filterrol', 'OUVO']]) {
    await p.selectOption(`#${id}`, waarde); await p.waitForTimeout(300);
    console.log(`  personen ${waarde}: ${await tekst('#zoekmelding')} ${await tekst('#zoeklijf')}`);
    if (waarde === 'COACH') await foto('personen-filter');
    await p.selectOption(`#${id}`, '');
  }
  // Vragen om te bevestigen (S104, 0.108.0): eerst wie het krijgt.
  for (const waarde of ['mailopen', 'gsmopen']) {
    await p.selectOption('#filtermist', waarde); await p.waitForSelector('#bevestigvragen:not([hidden])'); await p.click('#bevestigbekijk'); await p.waitForTimeout(400);
    console.log(`  ${waarde}: ${await tekst('#bevestigplan')}`); await foto(`personen-${waarde}`);
    await p.selectOption('#filtermist', '');
  }
  // Gelijkzetten (0.76.0): bekijken, uitvoeren, en vanaf de lijst naar de fiche.
  if (!uitgezet.has('leden')) {
  await p.$eval('#contactgelijk', (d) => { d.open = true; }); await p.click('#contactgelijkbekijken'); await p.waitForTimeout(400);
  console.log(`  gelijkzetten: ${await tekst('#contactgelijkmelding')} ${await tekst('#contactgelijklijst')}`);
  await foto('gelijkzetten');
  await p.click('#contactgelijkuitvoeren'); await p.waitForTimeout(400);
  console.log(`    ${await tekst('#contactgelijkmelding')}`);
  // Het ledenbestand (0.77.0): downloaden, één gsm wijzigen, een nieuw lid, opladen.
  await p.$eval('#ledenbestand', (d) => { d.open = true; });
  const [neer] = await Promise.all([p.waitForEvent('download'), p.click('#ledenbestanddownload')]);
  const { readFileSync, writeFileSync } = await import('node:fs');
  const leden = `${readFileSync(await neer.path(), 'utf8').trimEnd()}\r\n;;;Nora;Nieuw;01/02/2012;;nora.mama@x.be;0470 11 22 33;;;;;;;\r\nfout;;;Wie;Isdat;;;;;;;;;;;\r\n`;
  if (!leden.startsWith('\uFEFF')) fouten.push('het ledenbestand heeft geen BOM');
  writeFileSync(`${await neer.path()}.csv`, leden);
  await p.setInputFiles('#ledenbestandkeuze', `${await neer.path()}.csv`);
  await p.click('#ledenbestandnakijken'); await p.waitForTimeout(600);
  console.log(`  ledenbestand: ${await tekst('#ledenbestandmelding')} ${await tekst('#ledenbestandplan')}`);
  await p.$$eval('#ledenbestandplan details', (d) => d.forEach((x) => { x.open = true; })); await foto('ledenbestand');
  await p.click('#ledenbestanduitvoeren'); await p.waitForTimeout(600);
  console.log(`    ${await tekst('#ledenbestandmelding')}`);
  }
  // Medewerkers met extra rechten (0.76.0, vernieuwd in 0.113.0): een rol geven, weghalen, filteren, en een naam opent de fiche.
  await naarTab('rollen'); await p.waitForTimeout(400); await foto('rollen');
  const open = (rol) => p.$eval(`#rollenoverzicht [data-rol="${rol}"]`, (x) => { x.open = true; });
  await open('COACH'); await foto('rollen-coach');
  await p.click('#rollenoverzicht [data-geef="COACH"]'); await p.fill('#rolgeefzoek', 'petra');
  await p.click('#rolgeeftreffers [data-kies]'); await foto('rollen-geven');
  await p.click('#rolgeefknop'); await p.locator('#rollenoverzicht [data-weg="COACH"][data-wie="petra"]').waitFor();
  console.log(`  rol geven: ${await tekst('#rollenmelding')}`);
  p.removeAllListeners('dialog'); p.once('dialog', (d) => d.accept());
  await p.click('#rollenoverzicht [data-weg="COACH"][data-wie="petra"]');
  await p.locator('#rollenoverzicht [data-weg="COACH"][data-wie="petra"]').waitFor({ state: 'detached' });
  p.on('dialog', (d) => d.dismiss());
  console.log(`  rol weg: ${await tekst('#rollenmelding')}`);
  await p.fill('#rolzoek', 'ann'); await foto('rollen-zoek'); await p.fill('#rolzoek', ''); await open('COACH');
  await p.click('#rollenoverzicht [data-rol="COACH"] [data-persoon]'); await p.waitForTimeout(400);
  await eis('een naam bij Medewerkers met extra rechten opent geen fiche', '#persoonkop'); await p.keyboard.press('Escape');
  await naarTab('personen');
  await p.fill('#zoekterm', 'Anna'); await p.waitForTimeout(700);
  await p.click('#zoeklijf button'); await p.waitForTimeout(500);
  await eis('de fiche opent niet', '#persoonkop');
  if (!(await p.$('#persoonrollenlijf [data-rol-ontkoppelen]'))) fouten.push('de fiche toont geen rollen');
  await meet('fiche'); await p.screenshot({ path: `${UIT}/fiche.png` });
  await p.click('#persoonwijzigen'); await p.waitForTimeout(200);
  await meet('fiche-wijzigen'); await p.screenshot({ path: `${UIT}/fiche-wijzigen.png` });
  // Het veld toont wat er bewaard wordt (0.76.0).
  await p.fill('[data-veld=tel_gsm]', '0470'); await p.press('[data-veld=tel_gsm]', 'Tab');
  if (await p.$eval('[data-veld=tel_gsm]', (x) => x.checkValidity())) fouten.push('een half nummer geeft geen fout');
  await p.fill('[data-veld=tel_gsm]', '0471/22.23.24'); await p.press('[data-veld=tel_gsm]', 'Tab');
  await p.fill('[data-veld=straat]', 'BONDGENOTENLAAN 12a bus 3'); await p.press('[data-veld=straat]', 'Tab');
  console.log(`  invoer: ${await p.$$eval('#persoonvelden input', (x) => x.map((y) => y.value).join(' | '))}`);
  await p.fill('[data-veld="gemeente"]', 'Leuven'); await p.click('#persoonbewaren'); await p.waitForTimeout(500);
  console.log(`  fiche bewaard: ${await tekst('#persoonmelding')}`);
  await eis('geen melding na het bewaren', '#persoonmelding');
  await p.click('#persoonploegerbij > summary'); await p.click('#persoonteamkoppelen'); await p.waitForTimeout(500);
  await p.click('#persoonrolerbij > summary'); await p.selectOption('#persoonrolkeuze', 'PLOEGV');
  await p.click('#persoonrolkoppelen'); await p.waitForTimeout(500);
  console.log(`  fiche: ${await tekst('#persoonploegenlijf')} — ${await tekst('#persoonrollenlijf')}`);
  if (!(await p.$('#persoonploegenlijf [data-team-ontkoppelen]'))) fouten.push('de toegevoegde ploeg staat niet op de fiche');
  await meet('fiche-ploeg'); await p.screenshot({ path: `${UIT}/fiche-ploeg.png` });
  // Een ouder toevoegen die er nog niet in staat.
  await p.click('#persoonfamilieerbij > summary');
  if (await p.isVisible('#persoonnieuweouder')) {
    await p.click('#persoonnieuweouder');
    await p.fill('#persoonnieuw [name=voornaam]', 'Oma'); await p.fill('#persoonnieuw [name=achternaam]', 'Nieuw');
    await p.click('#persoonnieuw [type=submit]'); await p.waitForTimeout(700);
    console.log(`  ouder toegevoegd: ${await tekst('#persoonmelding')} — ${await tekst('#persoonfamilielijf')}`);
    if (!(await tekst('#persoonfamilielijf')).includes('Oma Nieuw')) fouten.push('de nieuwe ouder staat niet op de fiche');
  } else fouten.push('geen knop om een ouder toe te voegen');
  await p.click('#persoon details:has(#andereclubform) > summary');
  await andereClub('#andereclubnaam', '#andereclublijst', '#andereclubzoek', '#persoonmelding', 'fiche-andere-club');
  await p.click('#persoon details.deel summary');
  await welkom('persoonwelkom', 'fiche');
  await p.keyboard.press('Escape');
  // Dezelfde naam nog eens: eerst een vraag.
  await p.click('#persoonnieuwknop');
  await p.fill('#persoonnieuw [name=voornaam]', 'oma'); await p.fill('#persoonnieuw [name=achternaam]', 'NIEUW');
  await p.click('#persoonnieuw [type=submit]'); await p.waitForTimeout(500);
  await eis('geen vraag bij dezelfde naam', '#persoonnieuwtoch');
  await meet('persoon-nieuw'); await p.screenshot({ path: `${UIT}/persoon-nieuw.png` });
  await p.keyboard.press('Escape');
  p.removeAllListeners('dialog'); p.on('dialog', (d) => d.dismiss());
}
// Antwoorden vanuit een mail (0.66.0), zonder aanmelding: afwezig met een reden, en daarna een kapotte link.
if (!uitgezet.has('ploegwerking')) {
  const t = db._sqlite.prepare(`SELECT t.id, ts.persoon_id AS persoon, p.email FROM trainingen t JOIN team_spelers ts ON ts.team_guid = t.team_guid AND ts.seizoen = t.seizoen
    JOIN personen p ON p.id = ts.persoon_id AND p.email IS NOT NULL AND p.actief = 1 LEFT JOIN aanwezigheden a ON a.soort = 'training' AND a.activiteit_id = t.id AND a.persoon_id = p.id
    WHERE t.datum > date('now', '+2 days') AND t.status = 'gepland' AND coalesce(a.uitgesloten, 0) = 0 LIMIT 1`).get();
  if (!t) fouten.push('geen training om op te antwoorden');
  else {
    const link = await maakLink(await antwoordSleutel(db, { maken: true }), { soort: 'training', id: t.id, persoon: t.persoon, door: t.persoon, email: t.email });
    const q = await b.newPage({ viewport: p.viewportSize(), colorScheme: process.argv[4] === 'donker' ? 'dark' : 'light' });
    q.on('pageerror', (e) => fouten.push(`antwoord: ${e.message}`));
    await q.goto(`http://localhost:${poort}/antwoord.html#n.${link}`); await q.waitForSelector('#antwoordform:not([hidden])');
    await q.screenshot({ path: `${UIT}/antwoord-open.png` });
    await q.click('#antwoordknop'); await q.waitForSelector('#antwoordmelding:not([hidden])');
    await q.screenshot({ path: `${UIT}/antwoord-klaar.png` });
    console.log(`  antwoord uit de mail: ${await q.$eval('#antwoordmelding', (x) => x.innerText)} breder: ${await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)}`);
    await q.goto(`http://localhost:${poort}/antwoord.html#j.${link}x`); await q.waitForSelector('#antwoordmelding:not([hidden])');
    console.log(`  kapotte link: ${await q.$eval('#antwoordmelding', (x) => x.innerText)}, formulier ${await q.isVisible('#antwoordform')}`);
    await q.close();
  }
}
// Een e-mailadres bevestigen vanuit een mail (S104, 0.108.0), zonder aanmelding: eerst kijken, dan ja of nee.
{
  const wie2 = db._sqlite.prepare(`SELECT id, lower(email) AS email FROM personen WHERE email IS NOT NULL AND actief = 1 AND is_testpersoon = 0 AND id NOT IN (SELECT persoon_id FROM rollen) AND id <> ? LIMIT 1`).get(wie);
  const q = await b.newPage({ viewport: p.viewportSize(), colorScheme: process.argv[4] === 'donker' ? 'dark' : 'light' });
  q.on('pageerror', (e) => fouten.push(`bevestig: ${e.message}`));
  const open = async (geheim) => {
    db._sqlite.prepare(`INSERT OR REPLACE INTO contactbewijzen (persoon_id, soort, waarde, stand, link_hash, geldig_tot) VALUES (?, 'email', ?, 'gevraagd', ?, datetime('now', '+1 day'))`).run(wie2.id, wie2.email, await afdruk(geheim));
    await q.goto('about:blank'); await q.goto(`http://localhost:${poort}/bevestig.html#${geheim}`); await q.waitForSelector('#bevestigknoppen:not([hidden])');
  };
  const kijk = async (naam) => {
    if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fouten.push(`${naam}: breder dan het scherm`);
    await q.screenshot({ path: `${UIT}/${naam}.png` });
  };
  const uitslag = async () => { await q.waitForSelector('#bevestigmelding:not([hidden])'); return q.$eval('#bevestigmelding', (x) => x.innerText); };
  await open('nazicht1'); await kijk('bevestig-open'); await q.click('#bevestigknoppen [data-antwoord=ja]'); console.log(`  bevestigen, ja: ${await uitslag()}`);
  await q.goto('about:blank'); await q.goto(`http://localhost:${poort}/bevestig.html#nazicht1`); console.log(`  nog eens: ${await uitslag()}`);
  await open('nazicht2'); await q.click('#taalknoppen [data-taal=fr]'); await q.waitForSelector('#bevestigknoppen:not([hidden])'); await kijk('bevestig-frans');
  await q.click('#bevestigknoppen [data-antwoord=nee]'); await q.waitForSelector('#bevestigzeker:not([hidden])'); await kijk('bevestig-zeker'); await q.click('#bevestignee'); console.log(`  bevestigen, nee: ${await uitslag()}`); await kijk('bevestig-klaar');
  if (db._sqlite.prepare('SELECT email FROM personen WHERE id = ?').get(wie2.id).email !== null) fouten.push('bevestigen: het adres staat nog op de fiche');
  db._sqlite.prepare('UPDATE personen SET email = ? WHERE id = ?').run(wie2.email, wie2.id);
  await q.close();
}
// Het aanmeldscherm, en de balk zonder internet (0.95.1).
await aanmelden({ b, uit: UIT, mis: (tekst) => fouten.push(tekst), opties: { viewport: p.viewportSize(), colorScheme: process.argv[4] === 'donker' ? 'dark' : 'light' } });
// De handleiding, vanuit het naammenu.
if (await p.$('#naammenuknop')) {
  await p.click('#naammenuknop'); await p.click('#naammenu-handleiding');
  await p.waitForSelector('h1'); await foto('handleiding');
  console.log(`  handleiding: ${await p.$eval('h1', (x) => x.textContent)}, modus ${await p.$eval('html', (x) => x.dataset.modus)}`);
}
if (plekken.size > 1) fouten.push(`niet elk scherm is even breed: ${[...plekken].join(' / ')}`);
console.log(`  fouten: ${JSON.stringify(fouten)}`);
console.log(`  foute antwoorden: ${JSON.stringify([...new Set(slecht)])}`);
console.log(`  schermafdrukken: ${UIT}`);
await b.close(); server.close();
// STRENG=1: voor de controle op GitHub (S62, 0.93.0). Een fout moet daar rood staan, niet enkel in de tekst.
// Een 400, 404, 409 of 503 hoort erbij: het nazicht vult met opzet ook iets fouts in.
const echtFout = slecht.filter((x) => /^(401|403|5(?!03))/.test(x));
if (process.env.STRENG && (fouten.length || breuken || echtFout.length)) process.exitCode = 1;
