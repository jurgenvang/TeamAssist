-- TeamAssist — schema opnieuw opbouwen, in één keer uitvoerbaar.
--
-- Dit wist alle gegevens. Gebruik het bij een schemawijziging die niet met een
-- ALTER TABLE kan: een gewijzigde CHECK, een hernoemde tabel of een nieuwe
-- foreign key. Een gewone kolom erbij hoort met ALTER te gebeuren.
--
-- De volgorde van de DROP's is omgekeerd aan die van de foreign keys.

DROP TABLE IF EXISTS lidgeld_betalingen;
DROP TABLE IF EXISTS lidgelden;
DROP TABLE IF EXISTS lidgeld_bedragen;
DROP TABLE IF EXISTS trainingsplannen;
DROP TABLE IF EXISTS blijfantwoorden;
DROP TABLE IF EXISTS blijfvragen;
DROP TABLE IF EXISTS clubvragen;
DROP TABLE IF EXISTS indeling_spelers;
DROP TABLE IF EXISTS indeling_ploegen;
DROP TABLE IF EXISTS ploegberichten;
DROP TABLE IF EXISTS activiteit_notas;
DROP TABLE IF EXISTS app_meldingen;
DROP TABLE IF EXISTS ledenbestand_invoer;
DROP TABLE IF EXISTS ouder_vragen;
DROP TABLE IF EXISTS coach_vergoeding_regels;
DROP TABLE IF EXISTS coach_maanden;
DROP TABLE IF EXISTS coach_vast;
DROP TABLE IF EXISTS coach_tarieven;
DROP TABLE IF EXISTS te_wissen_accounts;
DROP TABLE IF EXISTS mail_problemen;
DROP TABLE IF EXISTS zaal_botsingen;
DROP TABLE IF EXISTS standen;
DROP TABLE IF EXISTS activiteit_antwoorden;
DROP TABLE IF EXISTS activiteit_ploegen;
DROP TABLE IF EXISTS activiteiten;
DROP TABLE IF EXISTS gezinsmomentbussen;
DROP TABLE IF EXISTS gezinsmomenten;
DROP TABLE IF EXISTS gezinsbussen;
DROP TABLE IF EXISTS gezinsstandaard;
DROP TABLE IF EXISTS gezinsgewoonten;
DROP TABLE IF EXISTS gezinsritten;
DROP TABLE IF EXISTS vervoer_gezin;
DROP TABLE IF EXISTS vervoer_passagiers;
DROP TABLE IF EXISTS vervoer_autos;
DROP TABLE IF EXISTS reistijden;
DROP TABLE IF EXISTS gewiste_personen;
DROP TABLE IF EXISTS officials_vbl_lijsten;
DROP TABLE IF EXISTS officials_volg_wedstrijden;
DROP TABLE IF EXISTS officials_volg_clubs;
DROP TABLE IF EXISTS mijnclub_ploegen;
DROP TABLE IF EXISTS officials_vbl_aanduidingen;
DROP TABLE IF EXISTS officials_vbl_clubs;
DROP TABLE IF EXISTS officials_voorkeuren;
DROP TABLE IF EXISTS officials_mentor_verwerkt;
DROP TABLE IF EXISTS officials_vergoeding_verwerkt;
DROP TABLE IF EXISTS officials_vergoeding_regels;
DROP TABLE IF EXISTS officials_maanden;
DROP TABLE IF EXISTS officials_mentors;
DROP TABLE IF EXISTS officials_mentor_beschikbaarheid;
DROP TABLE IF EXISTS officials_problemen;
DROP TABLE IF EXISTS officials_aanduidingen;
DROP TABLE IF EXISTS officials_beschikbaarheid;
DROP TABLE IF EXISTS officials_wedstrijd;
DROP TABLE IF EXISTS officials_categorieen;
DROP TABLE IF EXISTS taak_runs;
DROP TABLE IF EXISTS wedstrijdtaken;
DROP TABLE IF EXISTS wedstrijdselecties;
DROP TABLE IF EXISTS bond_controles;
DROP TABLE IF EXISTS bond_accounts;
DROP TABLE IF EXISTS afwezigheden;
DROP TABLE IF EXISTS aanwezigheden;
DROP TABLE IF EXISTS wedstrijd_toestand;
DROP TABLE IF EXISTS wedstrijden;
DROP TABLE IF EXISTS trainingen;
DROP TABLE IF EXISTS trainingsreeksen;
DROP TABLE IF EXISTS periodes;
DROP TABLE IF EXISTS zaal_sluitingen;
DROP TABLE IF EXISTS zaal_blokken;
DROP TABLE IF EXISTS zalen;
DROP TABLE IF EXISTS instellingen;
DROP TABLE IF EXISTS mededeling_gezien;
DROP TABLE IF EXISTS mededelingen;
DROP TABLE IF EXISTS push_abonnementen;
DROP TABLE IF EXISTS mail_wachtrij;
DROP TABLE IF EXISTS mail_teller;
DROP TABLE IF EXISTS berichten;
DROP TABLE IF EXISTS logboek;
DROP TABLE IF EXISTS ouder_toestemming;
DROP TABLE IF EXISTS ouder_kind;
DROP TABLE IF EXISTS team_spelers;
DROP TABLE IF EXISTS rollen;
DROP TABLE IF EXISTS teams;
DROP TABLE IF EXISTS aanmeldingen_wachtrij;
DROP TABLE IF EXISTS passkey_uitdagingen;
DROP TABLE IF EXISTS passkeys;
DROP TABLE IF EXISTS contactbewijzen;
DROP TABLE IF EXISTS gsmcodes;
DROP TABLE IF EXISTS aanmeldcodes;
DROP TABLE IF EXISTS sessies;
DROP TABLE IF EXISTS accounts;
DROP TABLE IF EXISTS personen;
DROP TABLE IF EXISTS seizoenen;

-- TeamAssist — schema
-- Bron van waarheid voor de databank. Elke wijziging hier hoort in de
-- release-uitleg te staan met een ALTER of een DROP erbij.
--
-- Let op: CREATE TABLE IF NOT EXISTS voegt geen kolommen toe aan een bestaande
-- tabel en meldt dat ook niet. Vandaar geen IF NOT EXISTS in dit bestand.

-- ---------------------------------------------------------------------------
-- Seizoenen
-- ---------------------------------------------------------------------------
-- Alles wat een koppeling is, draagt een seizoen. Er is er precies één actief;
-- die vlag bepaalt waarmee de app standaard werkt.
CREATE TABLE seizoenen (
  code        TEXT PRIMARY KEY,                     -- '2026-27'
  naam        TEXT NOT NULL,
  actief      INTEGER NOT NULL DEFAULT 0 CHECK (actief IN (0, 1)),
  aangemaakt  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- Personen
-- ---------------------------------------------------------------------------
-- Iedereen die de club kent: spelers, ouders, coaches, coördinatoren. Een
-- persoon is niet hetzelfde als iemand die zich aanmeldt — een speler van tien
-- staat hier wel en logt nooit in.
--
-- rel_guid en lid_nr zijn optioneel: niet iedereen is aangesloten bij
-- Basketbal Vlaanderen. De sleutel is daarom een eigen id.
--
-- De _bron-kolommen zeggen wie een gegeven mag overschrijven. Staat er 'club',
-- dan heeft iemand het handmatig gezet en laat de synchronisatie het met rust.
CREATE TABLE personen (
  id                 TEXT PRIMARY KEY,
  voornaam           TEXT NOT NULL DEFAULT '',
  achternaam         TEXT NOT NULL DEFAULT '',
  naam_vbl           TEXT,                          -- zoals de bond ze geeft
  naam_bron          TEXT NOT NULL DEFAULT 'club'
                     CHECK (naam_bron IN ('club', 'afgeleid')),
  rel_guid           TEXT UNIQUE,                   -- sleutel bij de bond
  lid_nr             TEXT,
  geboortedatum      TEXT,                          -- 'jjjj-mm-dd'
  geboortedatum_bron TEXT NOT NULL DEFAULT 'club'
                     CHECK (geboortedatum_bron IN ('club', 'vbl')),
  email              TEXT UNIQUE,                   -- mag leeg zijn
  tel_vast           TEXT,
  tel_gsm            TEXT,
  gsm_delen          TEXT NOT NULL DEFAULT 'begeleiding'
                     CHECK (gsm_delen IN ('begeleiding', 'team')),
  straat             TEXT,
  nummer             TEXT,
  bus                TEXT,
  postcode           TEXT,
  gemeente           TEXT,
  actief             INTEGER NOT NULL DEFAULT 1 CHECK (actief IN (0, 1)),
  inactief_sinds     TEXT,                          -- gezet bij 'te verwijderen'
  -- Wanneer er voor het laatst een aanmeldlink gevraagd werd. Houdt tegen dat
  -- iemand herhaaldelijk mails naar een bekend adres laat sturen.
  laatste_aanmeldlink TEXT,
  -- Mijn voorkeuren (T6). Een voorkeur van de persoon zelf, geen instelling
  -- van de club — vandaar hier, niet in `instellingen`. 'systeem' volgt de
  -- OS-voorkeur van het toestel; enkel bij een expliciete keuze wijkt iemand
  -- daarvan af.
  donkere_modus      TEXT NOT NULL DEFAULT 'systeem'
                     CHECK (donkere_modus IN ('systeem', 'licht', 'donker')),
  -- Kanaal_voorkeur ligt hier al klaar sinds fase 5 werd uitgeklaard, ook al
  -- bestaat er nog geen push-kanaal: verwittigen.js gebruikt vandaag hoe dan
  -- ook enkel mail. Vroeg opslaan voorkomt een latere migratie enkel voor dit
  -- veld zodra push er wel is.
  kanaal_voorkeur    TEXT NOT NULL DEFAULT 'mail'
                     CHECK (kanaal_voorkeur IN ('mail', 'push', 'beide')),
  aangemaakt         TEXT NOT NULL DEFAULT (datetime('now')),
  gewijzigd          TEXT NOT NULL DEFAULT (datetime('now')),
  -- De persoonlijke agendalink (0.30.0, uit YOAssist): een lange, willekeurige
  -- sleutel in de URL zelf, want een agenda-app kan geen header meesturen.
  -- Bij de migratie overgenomen zoals hij was, zodat de agenda-abonnementen
  -- van de officials blijven werken. Uniek via een aparte index: een ALTER
  -- kan geen UNIQUE toevoegen.
  agenda_sleutel     TEXT,
  -- Krijgen de ouders de berichten van dit kind mee (0.32.0)? NULL: de
  -- standaard volgens de leeftijd (minderjarig aan, meerderjarig uit); 1/0:
  -- een gemaakte keuze. Een kind zonder e-mailadres krijgt ze altijd mee.
  -- Zie src/lib/namens.js.
  ouders_meelezen    INTEGER CHECK (ouders_meelezen IN (0, 1)),
  -- Welke tabbladen iemand voor zichzelf verborg (0.42.0, I1 fase 4e), als
  -- JSON-lijst van tabblad-id's. NULL: de standaard — Regio uit, de rest aan,
  -- zoals in YOAssist. Zie src/lib/tabbladen.js.
  verborgen_tabs     TEXT,
  -- Aanmelden als iemand anders (T12, 0.51.0). Per beheerder, voor zichzelf:
  -- aan betekent dat hij na het aanmelden een profiel kiest. Zonder
  -- systeem.beheren doet het niets. Zie src/lib/aanmeldenals.js.
  aanmelden_als      INTEGER NOT NULL DEFAULT 0 CHECK (aanmelden_als IN (0, 1)),
  -- De vaste testpersoon. Hoort in geen enkele lijst met echte mensen:
  -- test/testpersoon.test.mjs loopt elke query op deze tabel na.
  is_testpersoon     INTEGER NOT NULL DEFAULT 0 CHECK (is_testpersoon IN (0, 1)),
  -- De agendalink met alles uit Mijn agenda (0.57.0). Een eigen sleutel, los van
  -- agenda_sleutel: wie die link van zijn wedstrijden als official ooit doorgaf,
  -- gaf niet de trainingen van zijn kinderen door.
  agenda_sleutel_alles TEXT,
  -- De taal van de app en van elk bericht (C11, 0.88.0): die van de ontvanger.
  -- Wat een coach zelf typt, wordt niet vertaald.
  taal               TEXT NOT NULL DEFAULT 'nl' CHECK (taal IN ('nl', 'fr', 'en')),
  -- Hoe iemand Mijn agenda wil zien (S21, 0.88.0).
  agenda_weergave    TEXT NOT NULL DEFAULT 'lijst' CHECK (agenda_weergave IN ('lijst', 'week', 'maand')),
  -- Aangesloten bij een andere club (S23, 0.88.0): dan is `lid_nr` dat van daar, en
  -- laat de synchronisatie hem met rust. `bewezen_op`: hij meldde zich met zijn eigen
  -- account van de bond aan, en de bond gaf hetzelfde nummer.
  lid_club           TEXT,
  lid_club_bewezen_op TEXT,
  -- Wanneer iemand zijn andere club en zijn nummer zelf invulde (S117, 0.105.0). Leeg: een beheerder deed het.
  lid_club_zelf_op TEXT,
  -- Mag de club foto's van deze persoon gebruiken (C27, 0.88.0)? NULL: nog niet
  -- gezegd. `foto_door`: wie het aanduidde, hijzelf of een ouder.
  foto_toestemming   INTEGER CHECK (foto_toestemming IN (0, 1)),
  foto_op            TEXT,
  foto_door          TEXT,
  -- Toont Mijn agenda bij een training hoe iemand gaat en terugkomt (S122, 0.107.0)? Standaard niet.
  -- Ieder kiest dat voor zichzelf, ook binnen één gezin.
  vervoer_training   INTEGER NOT NULL DEFAULT 0 CHECK (vervoer_training IN (0, 1)),
  -- 1: de taal is gekozen, door de persoon zelf of op de fiche. Zolang niet vertrekken de eerste
  -- berichten in drie talen (0.108.0, src/lib/drietalig.js).
  taal_gekozen       INTEGER NOT NULL DEFAULT 0 CHECK (taal_gekozen IN (0, 1)),
  -- Wanneer de rondleiding bekeken of weggeklikt werd (C20, 0.88.0).
  rondleiding_op     TEXT,
  -- Het trainersdiploma, voor de vergoeding van coaches (S34, 0.88.0). NULL: niet
  -- ingevuld, en dat is iets anders dan 'geen'.
  diploma            TEXT CHECK (diploma IN ('geen', 'initiator', 'instructeur_b', 'trainer_b', 'trainer_a'))
);

CREATE INDEX idx_personen_email ON personen (email);
CREATE INDEX idx_personen_relguid ON personen (rel_guid);
CREATE UNIQUE INDEX idx_personen_agenda ON personen (agenda_sleutel);
CREATE UNIQUE INDEX idx_personen_agenda_alles ON personen (agenda_sleutel_alles);

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------
-- Wie zich ooit aanmeldde, en wanneer. Waarmee iemand nu aangemeld is, staat in `sessies`.
CREATE TABLE accounts (
  sub                TEXT PRIMARY KEY,              -- 'eigen:' en een nummer; van voor 0.96.0 het nummer bij Supabase
  persoon_id         TEXT NOT NULL UNIQUE,
  email              TEXT NOT NULL,
  eerste_aanmelding  TEXT NOT NULL DEFAULT (datetime('now')),
  laatste_aanmelding TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

-- Elke aanmelding, per toestel (M19, 0.96.0). `sleutel_hash` is de afdruk van wat er in de cookie
-- staat. Geldt enkel zolang het adres nog dat van de persoon is (src/lib/sessies.js).
CREATE TABLE sessies (
  id            TEXT PRIMARY KEY,                   -- om ze in een lijst aan te wijzen; opent niets
  sleutel_hash  TEXT NOT NULL UNIQUE,
  email         TEXT NOT NULL,                      -- het adres dat iemand bewees
  persoon_id    TEXT,                               -- leeg bij een platformbeheerder die geen lid is
  toestel       TEXT,
  push_endpoint TEXT,                               -- de meldingen die hier aanstaan: ze stoppen met de sessie
  gemaakt       TEXT NOT NULL DEFAULT (datetime('now')),
  laatst_gezien TEXT NOT NULL DEFAULT (datetime('now')),
  geldig_tot    TEXT NOT NULL,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_sessies_persoon ON sessies (persoon_id);

-- De codes en links uit de aanmeldmails, enkel als afdruk (src/lib/aanmeldcodes.js).
CREATE TABLE aanmeldcodes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL,
  doel        TEXT NOT NULL CHECK (doel IN ('aanmelden', 'adres')),
  persoon_id  TEXT,                                 -- enkel bij 'adres': wie zijn adres wijzigt
  poging_hash TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  link_hash   TEXT UNIQUE,
  pogingen    INTEGER NOT NULL DEFAULT 0,
  gemaakt     TEXT NOT NULL DEFAULT (datetime('now')),
  geldig_tot  TEXT NOT NULL,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_aanmeldcodes_poging ON aanmeldcodes (poging_hash);

-- Dezelfde codes, maar per sms (S123, 0.108.0): om aan te melden, of om een nummer te bevestigen.
CREATE TABLE gsmcodes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  gsm         TEXT NOT NULL,
  doel        TEXT NOT NULL CHECK (doel IN ('aanmelden', 'bevestigen')),
  persoon_id  TEXT,                                 -- enkel bij 'bevestigen'
  poging_hash TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  pogingen    INTEGER NOT NULL DEFAULT 0,
  gemaakt     TEXT NOT NULL DEFAULT (datetime('now')),
  geldig_tot  TEXT NOT NULL,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_gsmcodes_poging ON gsmcodes (poging_hash);

-- Is dit adres of dit nummer echt van deze persoon? (S104, 0.108.0, src/lib/contactbewijs.js)
-- `waarde` is waarover het gaat: wijzigt het adres, dan telt een oud antwoord vanzelf niet meer.
-- Bij 'nee' staat hier nog het adres dat van de fiche verdween.
CREATE TABLE contactbewijzen (
  persoon_id    TEXT NOT NULL,
  soort         TEXT NOT NULL CHECK (soort IN ('email', 'gsm')),
  waarde        TEXT NOT NULL,
  stand         TEXT NOT NULL CHECK (stand IN ('gevraagd', 'ja', 'nee')),
  gevraagd_op   TEXT,
  gevraagd_door TEXT,
  beantwoord_op TEXT,
  link_hash     TEXT UNIQUE,                        -- de link in de mail, enkel als afdruk
  geldig_tot    TEXT,
  PRIMARY KEY (persoon_id, soort),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (gevraagd_door) REFERENCES personen (id)
);

-- Aanmelden met Face ID of een vingerafdruk (C61, 0.98.0): enkel de publieke sleutel, waarmee
-- niemand iets kan openen. `sessie_id` zegt op welk toestel ze het laatst diende, zodat
-- een toestel op afstand afmelden ook deze sleutel wegneemt. Zie src/lib/passkeys.js.
CREATE TABLE passkeys (
  id              TEXT PRIMARY KEY,
  persoon_id      TEXT NOT NULL,
  email           TEXT NOT NULL,
  sleutel         TEXT NOT NULL,
  alg             INTEGER NOT NULL CHECK (alg IN (-7, -257)),
  teller          INTEGER NOT NULL DEFAULT 0,
  toestel         TEXT,
  sessie_id       TEXT,
  gemaakt         TEXT NOT NULL DEFAULT (datetime('now')),
  laatst_gebruikt TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_passkeys_persoon ON passkeys (persoon_id);

-- Een getal dat het toestel moet ondertekenen, vijf minuten en één keer geldig, enkel als
-- afdruk. `persoon_id` is leeg bij het aanmelden: dan weten we nog niet wie het is.
CREATE TABLE passkey_uitdagingen (
  hash       TEXT PRIMARY KEY,
  persoon_id TEXT,
  geldig_tot TEXT NOT NULL,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

-- Wie vroeg om hulp bij het aanmelden, tot een beheerder hem koppelt (0.68.0).
CREATE TABLE aanmeldingen_wachtrij (
  sub            TEXT PRIMARY KEY,
  email          TEXT NOT NULL,
  eerste_poging  TEXT NOT NULL DEFAULT (datetime('now')),
  laatste_poging TEXT NOT NULL DEFAULT (datetime('now')),
  pogingen       INTEGER NOT NULL DEFAULT 1,
  naam           TEXT                               -- enkel bij wie zelf hulp vroeg; `sub` is dan 'vraag:' + adres
);

-- ---------------------------------------------------------------------------
-- Teams
-- ---------------------------------------------------------------------------
-- Eén rij per ploeg per seizoen: een ploeg-GUID keert elk jaar terug maar hoort
-- bij andere spelers.
CREATE TABLE teams (
  guid           TEXT NOT NULL,                     -- 'BVBL1125J16  2'
  seizoen        TEXT NOT NULL,
  naam           TEXT NOT NULL,
  -- De interne, verkorte naam ('U12 A'), afgeleid uit naam + categorie + de
  -- clubnaam-instelling (src/lib/categorie.js, verkorteTeamnaam). Bewaard in
  -- plaats van telkens herberekend, zodat een matching (bijvoorbeeld het
  -- trainingsuren-sjabloon) er rechtstreeks op kan filteren. Kan null zijn
  -- als de afleiding niet lukte — dan geldt enkel de volledige naam.
  naam_kort      TEXT,
  categorie      TEXT,                              -- 'J16', 'G12', 'HSE'
  -- Bepaalt welke examenperiodes op deze ploeg slaan. Afgeleid uit de
  -- categorie, maar te overschrijven: in een U19 zitten vaak al studenten.
  onderwijsgroep TEXT NOT NULL DEFAULT 'geen'
                 CHECK (onderwijsgroep IN ('geen', 'secundair', 'hoger')),
  gevolgd        INTEGER NOT NULL DEFAULT 0 CHECK (gevolgd IN (0, 1)),
  selectie_aan   INTEGER NOT NULL DEFAULT 0 CHECK (selectie_aan IN (0, 1)),
  -- Of vooraf opgeven toegelaten is, en hoeveel uur op voorhand het sluit —
  -- apart voor trainingen en wedstrijden, want een ploeg met selectie heeft
  -- voor wedstrijden een langere termijn nodig (de coach moet zijn lijst
  -- kunnen maken vóór de dag zelf; 48 uur is de aanbevolen waarde in het
  -- scherm zodra selectie_aan staat, maar wordt hier niet afgedwongen).
  opgave_toegelaten_training  INTEGER NOT NULL DEFAULT 1 CHECK (opgave_toegelaten_training IN (0, 1)),
  opgave_toegelaten_wedstrijd INTEGER NOT NULL DEFAULT 1 CHECK (opgave_toegelaten_wedstrijd IN (0, 1)),
  opgave_termijn_training_uren  INTEGER NOT NULL DEFAULT 1,
  opgave_termijn_wedstrijd_uren INTEGER NOT NULL DEFAULT 1,
  -- Staat de ploeg nog bij de bond? Verdwijnt ze daar, dan gaat deze vlag op 0
  -- en blijft de rij bestaan: er hangen spelers en aanwezigheden aan.
  bij_bond       INTEGER NOT NULL DEFAULT 1 CHECK (bij_bond IN (0, 1)),
  laatst_gezien  TEXT,
  aangemaakt     TEXT NOT NULL DEFAULT (datetime('now')),
  -- Zorgt de club voor officials bij de thuiswedstrijden van deze ploeg?
  -- (0.30.0, de module Officials.) Bewust los van `gevolgd`: dat zegt of de
  -- club de ploeg in TeamAssist beheert (spelers, trainingen, aanwezigheden).
  -- Een ploeg kan officials krijgen zonder dat ze in TeamAssist beheerd
  -- wordt — zoals vandaag in YOAssist, waar dit `volgen` heette.
  officials      INTEGER NOT NULL DEFAULT 1 CHECK (officials IN (0, 1)),
  -- Krijgt wie nog niet antwoordde één herinnering, de avond voor de dag waarop
  -- de opgavetermijn sluit (0.56.0)? Standaard uit: de begeleiding zet het aan.
  herinnering_opgave INTEGER NOT NULL DEFAULT 0 CHECK (herinnering_opgave IN (0, 1)),
  -- Hoeveel minuten voor een wedstrijd is de ploeg ter plaatse (0.82.0)? 0: de
  -- app toont geen uur van afspraak.
  afspraak_minuten INTEGER NOT NULL DEFAULT 45 CHECK (afspraak_minuten BETWEEN 0 AND 180),
  -- Vanaf welke dag de ploeg dit seizoen traint (0.87.0), 'jjjj-mm-dd'. NULL: niet
  -- gekozen, dan zegt de vroegste reeks het.
  trainingen_vanaf TEXT,
  -- Hoe vaak de ploeg per week traint, en hoelang (S96, 0.101.0). Enkel voor het plannen
  -- van de trainingen: ze zeggen hoeveel blokjes er nog te plaatsen zijn, en hoe groot.
  trainingen_per_week INTEGER NOT NULL DEFAULT 2 CHECK (trainingen_per_week BETWEEN 0 AND 7),
  training_minuten INTEGER NOT NULL DEFAULT 90 CHECK (training_minuten BETWEEN 30 AND 240),
  PRIMARY KEY (guid, seizoen),
  FOREIGN KEY (seizoen) REFERENCES seizoenen (code)
);

-- ---------------------------------------------------------------------------
-- Rollen
-- ---------------------------------------------------------------------------
-- Enkel de toegekende rollen staan hier. SPELER volgt uit team_spelers en OUVO
-- uit ouder_kind — die twee afleiden in plaats van bewaren voorkomt dat er twee
-- bronnen van waarheid ontstaan die uit elkaar lopen.
--
-- ADMIN en FINADM gelden clubbreed en over seizoenen heen; de andere rollen
-- gelden voor één ploeg in één seizoen. De CHECK legt dat verschil vast.
--
-- Sinds 0.30.0 (I1, de module Officials) drie clubbrede rollen erbij:
--   YO      Youth Official: geeft beschikbaarheid op voor U10/U12
--   YOPLUS  YO+: ook vanaf U14, voor de wedstrijden die de club zelf invult
--   YOADM   beheert de officials — aanduiden, woensdagregel, Regio,
--           vergoedingen — zonder beheerder van de hele club te zijn
-- Een CHECK-wijziging, dus een heropbouw van de tabel (migratie-0.30.0.sql).
-- Sinds 0.75.0 ook ITADM: de techniek, zonder personen of rollen (T27).
-- Sinds 0.83.0 ook ZAALADM: de zalen, zonder personen (S35).
-- Sinds 0.113.0 ook MENTOR: begeleidt de youth officials tijdens een wedstrijd (S128).
CREATE TABLE rollen (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id TEXT NOT NULL,
  rol        TEXT NOT NULL
             CHECK (rol IN ('ADMIN', 'ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'MENTOR', 'BACKUP', 'COORD', 'COACH', 'PLOEGV')),
  team_guid  TEXT,
  seizoen    TEXT,
  bron       TEXT NOT NULL DEFAULT 'club' CHECK (bron IN ('club', 'vbl')),
  aangemaakt TEXT NOT NULL DEFAULT (datetime('now')),
  -- Voor de vergoeding (S34, 0.88.0), enkel bij COACH. NULL: nog niet gekozen.
  functie    TEXT CHECK (functie IN ('hoofd', 'assistent', 'geen')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  CHECK (
    (rol IN ('ADMIN', 'ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'MENTOR', 'BACKUP') AND team_guid IS NULL AND seizoen IS NULL)
    OR
    (rol IN ('COORD', 'COACH', 'PLOEGV') AND team_guid IS NOT NULL AND seizoen IS NOT NULL)
  )
);

-- Dezelfde rol twee keer toekennen heeft geen betekenis en zou de
-- rechtenberekening dubbel werk geven.
CREATE UNIQUE INDEX idx_rollen_uniek
  ON rollen (persoon_id, rol, ifnull(team_guid, ''), ifnull(seizoen, ''));
CREATE INDEX idx_rollen_persoon ON rollen (persoon_id);

-- ---------------------------------------------------------------------------
-- Spelers in een ploeg
-- ---------------------------------------------------------------------------
-- bij_bond onthoudt of de speler nog in de spelerslijst van Basketbal
-- Vlaanderen staat. Verdwijnt hij daar, dan gaat die vlag op 0 — de rij blijft,
-- want er hangen aanwezigheden aan.
CREATE TABLE team_spelers (
  persoon_id TEXT NOT NULL,
  team_guid  TEXT NOT NULL,
  seizoen    TEXT NOT NULL,
  bron       TEXT NOT NULL DEFAULT 'vbl' CHECK (bron IN ('club', 'vbl')),
  bij_bond   INTEGER NOT NULL DEFAULT 1 CHECK (bij_bond IN (0, 1)),
  aangemaakt TEXT NOT NULL DEFAULT (datetime('now')),
  -- Tekst, want 0 en 00 zijn in basketbal twee nummers (C25, 0.88.0).
  rugnummer  TEXT,
  PRIMARY KEY (persoon_id, team_guid, seizoen),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_team_spelers_team ON team_spelers (team_guid, seizoen);

-- ---------------------------------------------------------------------------
-- Ouder en kind
-- ---------------------------------------------------------------------------
-- Meerdere ouders per kind kan; ketens niet. Een ouder erft de ploegen van zijn
-- kinderen, dus deze tabel bepaalt mee wat hij ziet.
CREATE TABLE ouder_kind (
  ouder_id   TEXT NOT NULL,
  kind_id    TEXT NOT NULL,
  aangemaakt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (ouder_id, kind_id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  CHECK (ouder_id <> kind_id)
);

CREATE INDEX idx_ouder_kind_kind ON ouder_kind (kind_id);

-- Een minderjarige die de berichten aan zijn ouders wil uitzetten, heeft de
-- toestemming van elke ouder nodig (0.32.0). Eén rij per ouder zolang de
-- vraag openstaat; is ze beslist (iedereen ja, of één nee), dan gaan de rijen
-- weg en staat de uitkomst in het logboek.
CREATE TABLE ouder_toestemming (
  kind_id       TEXT NOT NULL,
  ouder_id      TEXT NOT NULL,
  gevraagd_op   TEXT NOT NULL DEFAULT (datetime('now')),
  antwoord      TEXT CHECK (antwoord IN ('ja', 'nee')),
  beantwoord_op TEXT,
  PRIMARY KEY (kind_id, ouder_id),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

-- ---------------------------------------------------------------------------
-- Logboek
-- ---------------------------------------------------------------------------
-- Loggen mag de actie zelf nooit laten mislukken: elke schrijfpoging hierin
-- staat in een try/catch.
CREATE TABLE logboek (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  tijdstip    TEXT NOT NULL DEFAULT (datetime('now')),
  soort       TEXT NOT NULL,                        -- 'beheer', 'sync', 'taak', 'fout'
  wie         TEXT,                                 -- persoon_id, of NULL bij het systeem
  wat         TEXT NOT NULL,
  details     TEXT,
  afgehandeld INTEGER NOT NULL DEFAULT 1 CHECK (afgehandeld IN (0, 1))
);

CREATE INDEX idx_logboek_tijdstip ON logboek (tijdstip);
-- Hoeveel keer iets vandaag al gebeurde, en wat er nog openstaat (M20, 0.96.0).
CREATE INDEX idx_logboek_wat ON logboek (wat, tijdstip);
CREATE INDEX idx_logboek_open ON logboek (soort) WHERE afgehandeld = 0;

-- ---------------------------------------------------------------------------
-- Berichten
-- ---------------------------------------------------------------------------
-- Wat een persoon zelf ontving — enkel bij succes. Een mislukte poging hoort
-- in het logboek, niet hier: deze tabel is de bron voor 'Mijn berichten', en
-- iemand daar iets tonen dat nooit aankwam zou verwarrend zijn.
--
-- Bewaard als samenvatting (onderwerp + inhoud), geen kopie of verwijzing
-- naar de wedstrijd/training zelf: die kan intussen verplaatst of gewijzigd
-- zijn, en dit bericht moet correct blijven staan voor wat er destijds echt
-- verstuurd is.
--
-- Sinds 0.28.0 (Mijn berichten, I1) drie kolommen erbij, alle drie met een
-- gewone ALTER toe te voegen:
--   soort      waar het over gaat ('wedstrijd', 'selectie', 'taak', 'nieuws');
--              bewust zonder CHECK — een nieuwe soort mag geen DROP vragen
--   kort       één regel voor de lijst; leeg = de eerste regel van inhoud
--   gelezen_op pas gezet bij het aantikken van één bericht, niet bij het
--              openen van de lijst: zo kan iemand eerst scannen zonder dat de
--              stipjes al verdwijnen (zoals in YOAssist)
-- `inhoud` blijft de volledige tekst zoals verstuurd; dat is wat 'lees meer'
-- toont.
CREATE TABLE berichten (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id TEXT NOT NULL,
  kanaal     TEXT NOT NULL CHECK (kanaal IN ('mail', 'push')),
  onderwerp  TEXT NOT NULL,
  inhoud     TEXT,
  verzonden  TEXT NOT NULL DEFAULT (datetime('now')),
  soort      TEXT,
  kort       TEXT,
  gelezen_op TEXT,
  -- Waarover het gaat (0.93.0): 'training:12', 'wedstrijd:34', 'activiteit:5'.
  activiteit TEXT,
  -- Verstuurd terwijl een beheerder als deze persoon aangemeld was (0.51.0).
  is_test    INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1)),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_berichten_persoon ON berichten (persoon_id, verzonden);

-- ---------------------------------------------------------------------------
-- De daggrens van de mails (0.69.0, src/lib/maildienst.js)
-- ---------------------------------------------------------------------------
-- Hoeveel mails er per uur vertrokken, en welke nog moeten. `persoon_id` leeg: een
-- vast adres (het testadres, de penningmeester). Anders telt het adres van de
-- persoon op het moment van versturen.
CREATE TABLE mail_teller (
  uur    TEXT PRIMARY KEY,
  aantal INTEGER NOT NULL
);

CREATE TABLE mail_wachtrij (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id TEXT,
  email      TEXT,
  onderwerp  TEXT NOT NULL,
  tekst      TEXT NOT NULL,
  html       TEXT,
  dringend   INTEGER NOT NULL DEFAULT 0 CHECK (dringend IN (0, 1)),
  geldig_tot TEXT NOT NULL,
  aangemaakt TEXT NOT NULL DEFAULT (datetime('now')),
  -- Naar wie een antwoord op deze mail gaat (S51, 0.93.0).
  antwoord_aan TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  CHECK (persoon_id IS NOT NULL OR email IS NOT NULL)
);

-- ---------------------------------------------------------------------------
-- Pushabonnementen: de toestellen die meldingen krijgen (0.29.0, uit YOAssist)
-- ---------------------------------------------------------------------------
-- Eén rij per toestel (per browser), niet per persoon: iemand met een gsm en
-- een laptop heeft er twee. De browser levert endpoint, p256dh en auth bij het
-- inschrijven; zonder alle drie kan er niets versleuteld verstuurd worden.
--
-- laatst_ok en mislukt zeggen of het toestel nog werkt. Een abonnement dat de
-- pushdienst als verlopen meldt (404/410) wordt meteen gewist; een gewone
-- mislukking telt op, want die kan voorbijgaan.
CREATE TABLE push_abonnementen (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id  TEXT NOT NULL,
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  toestel     TEXT,
  aangemaakt  TEXT NOT NULL DEFAULT (datetime('now')),
  laatst_ok   TEXT,
  mislukt     INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_push_persoon ON push_abonnementen (persoon_id);

-- ---------------------------------------------------------------------------
-- Mededelingen: belangrijk nieuws (0.28.0, uit YOAssist)
-- ---------------------------------------------------------------------------
-- Eén actieve tegelijk; een nieuwe zet de vorige op inactief. Ze staat als
-- banner bovenaan bij wie tot de doelgroep hoort, tot geldig_tot of tot hij
-- ze wegklikt. Wie een account heeft en tot de doelgroep hoort, krijgt ze ook
-- als bericht (mail, en in Mijn berichten) — dat staat dan in `berichten`,
-- en blijft daar ook nadat de banner verdwenen is.
--
-- De doelgroep wordt bij het plaatsen gekozen: iedereen, de begeleiding
-- (COORD, COACH, PLOEGV van een ploeg in het seizoen), of één ploeg (spelers,
-- hun ouders en de begeleiding). Een coach plaatst zelf geen mededeling;
-- enkel wie systeem.beheren heeft.
--
-- team_guid zonder foreign key naar teams: een reset van de ploegen mag een
-- mededeling niet laten mislukken of meenemen. gezet_door zonder foreign key
-- naar personen, om dezelfde reden als logboek.wie: een verantwoordingsspoor
-- blijft staan nadat iemand vertrokken is.
CREATE TABLE mededelingen (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  tekst       TEXT NOT NULL,
  link        TEXT,
  link_tekst  TEXT,
  doelgroep   TEXT NOT NULL DEFAULT 'iedereen'
              CHECK (doelgroep IN ('iedereen', 'begeleiding', 'ploeg')),
  team_guid   TEXT,
  -- Meer dan één ploeg (C52, 0.93.0): een JSON-lijst. `team_guid` is dan de eerste.
  ploegen     TEXT,
  seizoen     TEXT,
  geldig_tot  TEXT NOT NULL,                     -- UTC, ISO 8601 met Z: vergelijkbaar als tekst
  gezet_door  TEXT NOT NULL,                     -- persoon_id
  gezet_op    TEXT NOT NULL DEFAULT (datetime('now')),
  actief      INTEGER NOT NULL DEFAULT 1 CHECK (actief IN (0, 1)),
  CHECK ((doelgroep = 'ploeg') = (team_guid IS NOT NULL AND seizoen IS NOT NULL))
);

-- Wie welke mededeling wegklikte. Per persoon: wegklikken is een persoonlijke
-- handeling, verlopen geldt voor iedereen.
CREATE TABLE mededeling_gezien (
  mededeling_id INTEGER NOT NULL,
  persoon_id    TEXT NOT NULL,
  weggeklikt_op TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (mededeling_id, persoon_id),
  FOREIGN KEY (mededeling_id) REFERENCES mededelingen (id) ON DELETE CASCADE,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

-- ---------------------------------------------------------------------------
-- Instellingen
-- ---------------------------------------------------------------------------
-- Clubbrede instellingen als sleutel/waarde. 'bericht_modus' bepaalt wat er met
-- uitgaande berichten gebeurt en staat bewust op 'omleiden' tot de club
-- werkelijk van start gaat — er is geen aparte testomgeving.
CREATE TABLE instellingen (
  sleutel   TEXT PRIMARY KEY,
  waarde    TEXT,
  gewijzigd TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO instellingen (sleutel, waarde) VALUES
  ('bericht_modus', 'omleiden'),
  ('bericht_omleidadres', ''),
  ('mail_afzender', 'TeamAssist <noreply@clubassist.org>'),
  ('clubnaam', 'AB InBev Leuven Bears'),
  ('club_guid', 'BVBL1125'),
  -- Laat een beheerder kiezen met welke rol hij wil werken, om te zien wat een
  -- coach of een ouder ziet. Staat uit, en hoort uit te staan zodra de club er
  -- echt mee werkt.
  ('testrol_toegelaten', '0'),
  -- Vensters waarin de bond de kalender toch herschikt (nieuw seizoen, tweede
  -- ronde). Een wijziging binnen zo'n venster wordt niet gemeld. Formaat:
  -- JSON-lijst van {van_dag, tot_dag} in 'mm-dd'.
  ('stille_periodes', '[{"van_dag":"06-01","tot_dag":"08-15"},{"van_dag":"12-28","tot_dag":"01-03"}]'),
  -- De module Officials (0.30.0, uit YOAssist). Wie de verzamelstaat van de
  -- vergoedingen krijgt (adressen, door komma's gescheiden; de penningmeester
  -- hoeft geen gebruiker te zijn), wat er met een eigen aanduiding gebeurt bij
  -- een forfait ('vrijgeven' of 'melden'), en of de externe API en de
  -- agendafeed volledige namen tonen of enkel initialen.
  ('facturatie_ontvangers', ''),
  ('forfait_aanduiding', 'vrijgeven'),
  ('extern_namen', 'initialen');

-- ---------------------------------------------------------------------------
-- Zalen
-- ---------------------------------------------------------------------------
-- Een zaal is niet altijd beschikbaar. Ze heeft blokken (maandag 18-20u in
-- zaal A) die de club over haar ploegen verdeelt. Door die blokken apart te
-- bewaren, weet de app welke blokken nog vrij zijn — nuttig zodra een zaal
-- wegvalt en er een alternatief gezocht moet worden.
CREATE TABLE zalen (
  id           TEXT PRIMARY KEY,
  naam         TEXT NOT NULL,
  adres        TEXT,
  vbl_acc_guid TEXT,                              -- koppeling met accGUID bij VBL
  actief       INTEGER NOT NULL DEFAULT 1 CHECK (actief IN (0, 1)),
  -- Standaard uit: een feestdag sluit een training van deze zaal uit, tenzij
  -- de zaal zelf op feestdagen open is. Een keuze van de zaal, los van
  -- trainingsreeksen.vakantie_doorlopen — dat laatste is een keuze van het
  -- team voor een echte vakantieweek, dit is een fysieke beperking van de
  -- locatie zelf.
  open_op_feestdagen INTEGER NOT NULL DEFAULT 0 CHECK (open_op_feestdagen IN (0, 1)),
  -- Hoeveel terreinen de zaal heeft (S89). NULL = nog niet ingevuld. Een blok krijgt dit
  -- aantal, en wijkt af als er bij het blok iets anders staat.
  terreinen    INTEGER CHECK (terreinen BETWEEN 1 AND 6),
  aangemaakt   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- weekdag: 1 = maandag ... 7 = zondag, dezelfde telling als de rest van de app.
CREATE TABLE zaal_blokken (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  zaal_id  TEXT NOT NULL,
  seizoen  TEXT NOT NULL,
  weekdag  INTEGER NOT NULL CHECK (weekdag BETWEEN 1 AND 7),
  begin    TEXT NOT NULL,                         -- 'uu:mm'
  einde    TEXT NOT NULL,
  -- Hoeveel ploegen er samen kunnen trainen (S38, 0.89.0). Dezelfde zaal kan op
  -- maandag twee terreinen hebben en op woensdag een.
  terreinen INTEGER NOT NULL DEFAULT 1 CHECK (terreinen BETWEEN 1 AND 6),
  FOREIGN KEY (zaal_id) REFERENCES zalen (id),
  FOREIGN KEY (seizoen) REFERENCES seizoenen (code),
  CHECK (einde > begin)
);

CREATE INDEX idx_zaal_blokken_zaal ON zaal_blokken (zaal_id, seizoen);

-- Een dag of een periode dat een zaal niet bruikbaar is. Raakt elke training
-- die in dat venster op die zaal gepland staat.
CREATE TABLE zaal_sluitingen (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  zaal_id TEXT NOT NULL,
  van     TEXT NOT NULL,                          -- 'jjjj-mm-dd'
  tot     TEXT NOT NULL,
  reden   TEXT,
  FOREIGN KEY (zaal_id) REFERENCES zalen (id),
  CHECK (tot >= van)
);

CREATE INDEX idx_zaal_sluitingen_zaal ON zaal_sluitingen (zaal_id, van, tot);

-- ---------------------------------------------------------------------------
-- Periodes: vakanties en examens
-- ---------------------------------------------------------------------------
-- Vakanties en examens zijn hetzelfde soort ding: een periode waarin een ploeg
-- mogelijk niet traint. Ze in twee tabellen zetten zou de regels errond
-- verdubbelen. Het onderscheid zit in doelgroep: examens van het secundair
-- raken andere ploegen dan die van het hoger onderwijs, en vallen op andere
-- data.
--
-- bron 'openholidays' komt van de automatische ophaling en wordt bij de
-- volgende ophaling overschreven; 'club' is door een beheerder gezet of
-- gecorrigeerd en blijft dan staan.
CREATE TABLE periodes (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  seizoen   TEXT NOT NULL,
  naam      TEXT NOT NULL,
  van       TEXT NOT NULL,                        -- 'jjjj-mm-dd'
  tot       TEXT NOT NULL,
  soort     TEXT NOT NULL CHECK (soort IN ('vakantie', 'examens', 'feestdag')),
  doelgroep TEXT NOT NULL DEFAULT 'iedereen'
            CHECK (doelgroep IN ('iedereen', 'secundair', 'hoger')),
  bron      TEXT NOT NULL DEFAULT 'club' CHECK (bron IN ('openholidays', 'club')),
  FOREIGN KEY (seizoen) REFERENCES seizoenen (code),
  CHECK (tot >= van)
);

CREATE INDEX idx_periodes_seizoen ON periodes (seizoen, van, tot);

-- ---------------------------------------------------------------------------
-- Trainingsreeksen
-- ---------------------------------------------------------------------------
-- Eén reeks per vast trainingsmoment van een ploeg (een ploeg met twee vaste
-- momenten per week heeft dus twee reeksen). Ze genereert concrete trainingen;
-- ze vervangt ze niet, zodat één training verplaatst of afgelast kan worden
-- zonder de reeks te breken.
--
-- van/tot: de eigen trainingsperiode van de ploeg, binnen de grenzen van het
-- seizoen (ten vroegste 1 augustus, ten laatste 30 juni). Een U8 begint vaak
-- later dan de senioren.
--
-- zaal_id is optioneel: een ploeg die in een schoolzaal traint waar de club
-- geen blokken van beheert, gebruikt locatie_tekst in de plaats.
CREATE TABLE trainingsreeksen (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  team_guid     TEXT NOT NULL,
  seizoen       TEXT NOT NULL,
  weekdag       INTEGER NOT NULL CHECK (weekdag BETWEEN 1 AND 7),
  begin         TEXT NOT NULL,                    -- 'uu:mm'
  einde         TEXT NOT NULL,
  zaal_id       TEXT,
  locatie_tekst TEXT,
  van           TEXT NOT NULL,                    -- 'jjjj-mm-dd', binnen het seizoen
  tot           TEXT NOT NULL,
  -- Loopt de reeks door tijdens een vakantieperiode die op de ploeg van
  -- toepassing is? Standaard niet: een training die niet doorgaat maar wel in
  -- de agenda staat, kost iemand een verplaatsing.
  vakantie_doorlopen INTEGER NOT NULL DEFAULT 0 CHECK (vakantie_doorlopen IN (0, 1)),
  actief        INTEGER NOT NULL DEFAULT 1 CHECK (actief IN (0, 1)),
  aangemaakt    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (team_guid, seizoen) REFERENCES teams (guid, seizoen),
  FOREIGN KEY (zaal_id) REFERENCES zalen (id),
  CHECK (einde > begin),
  CHECK (tot >= van),
  CHECK (zaal_id IS NOT NULL OR locatie_tekst IS NOT NULL)
);

CREATE INDEX idx_trainingsreeksen_team ON trainingsreeksen (team_guid, seizoen);

-- ---------------------------------------------------------------------------
-- Trainingen
-- ---------------------------------------------------------------------------
-- Losse rijen, uitgeschreven uit een reeks of handmatig toegevoegd. Apart van
-- wedstrijden gehouden: andere bron (de club versus de bond), andere
-- synchronisatie, en een training die per ongeluk als wedstrijd behandeld
-- wordt is een fout die niemand wil debuggen.
CREATE TABLE trainingen (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  team_guid     TEXT NOT NULL,
  seizoen       TEXT NOT NULL,
  reeks_id      INTEGER,                          -- NULL bij een losse training
  datum         TEXT NOT NULL,                    -- 'jjjj-mm-dd'
  begin         TEXT NOT NULL,
  einde         TEXT NOT NULL,
  zaal_id       TEXT,
  locatie_tekst TEXT,
  status        TEXT NOT NULL DEFAULT 'gepland'
                CHECK (status IN ('gepland', 'afgelast', 'verplaatst', 'zaal_niet_beschikbaar')),
  bron          TEXT NOT NULL DEFAULT 'reeks' CHECK (bron IN ('reeks', 'handmatig')),
  -- Een handmatige aanpassing (uur, zaal) op een rij die uit een reeks komt,
  -- overleeft het herschrijven van die reeks. Zonder deze vlag zou het
  -- verplaatsen van één training verdwijnen zodra de reeks wijzigt.
  handmatig_gewijzigd INTEGER NOT NULL DEFAULT 0 CHECK (handmatig_gewijzigd IN (0, 1)),
  opmerking     TEXT,
  aangemaakt    TEXT NOT NULL DEFAULT (datetime('now')),
  -- De dag waarop de training stond voor ze verplaatst werd (0.56.0); NULL als
  -- ze nooit verplaatst werd. Zonder die dag vindt het genereren van de reeks
  -- een verplaatste training niet terug, en zet het er een nieuwe op de oude dag.
  oorspronkelijke_datum TEXT,
  FOREIGN KEY (team_guid, seizoen) REFERENCES teams (guid, seizoen),
  FOREIGN KEY (reeks_id) REFERENCES trainingsreeksen (id),
  FOREIGN KEY (zaal_id) REFERENCES zalen (id),
  CHECK (einde > begin)
);

CREATE INDEX idx_trainingen_team ON trainingen (team_guid, seizoen, datum);
CREATE INDEX idx_trainingen_reeks ON trainingen (reeks_id);

-- ---------------------------------------------------------------------------
-- Wedstrijden
-- ---------------------------------------------------------------------------
-- Komt van Basketbal Vlaanderen. wijzigingshash dekt datum, uur, locatie en
-- tegenstander; wijzigt die hash buiten de stille periodes (1/6-15/8 en
-- 28/12-3/1), dan krijgen COORD, COACH en PLOEGV bericht. De uitslag zit
-- bewust niet in de hash: die komt vanzelf binnen en is geen wijziging.
CREATE TABLE wedstrijden (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Niet uniek op zich: een wedstrijd tussen twee eigen ploegen staat er
  -- twee keer, één rij per ploeg (0.30.1). Uniek is de combinatie, hieronder.
  wedstrijd_guid  TEXT NOT NULL,
  team_guid       TEXT NOT NULL,
  seizoen         TEXT NOT NULL,
  datum           TEXT NOT NULL,                  -- 'jjjj-mm-dd'
  begin           TEXT NOT NULL,
  thuis           INTEGER NOT NULL CHECK (thuis IN (0, 1)),
  tegenstander    TEXT,
  locatie_tekst   TEXT,                           -- accNaam bij VBL
  vbl_acc_guid    TEXT,                            -- accGUID bij VBL
  uitslag         TEXT,
  status          TEXT NOT NULL DEFAULT 'gepland'
                  CHECK (status IN ('gepland', 'afgelast', 'verplaatst')),
  wijzigingshash  TEXT,
  bij_bond        INTEGER NOT NULL DEFAULT 1 CHECK (bij_bond IN (0, 1)),
  laatst_gezien   TEXT,
  -- Een selectie is een klad tot ze gepubliceerd wordt. Zolang deze vlag op 0
  -- staat, ziet enkel de begeleiding wie erop staat in wedstrijdselecties.
  selectie_gepubliceerd INTEGER NOT NULL DEFAULT 0 CHECK (selectie_gepubliceerd IN (0, 1)),
  aangemaakt      TEXT NOT NULL DEFAULT (datetime('now')),
  -- 'handmatig': een wedstrijd die een beheerder zelf invoerde (0.30.0, uit
  -- YOAssist). De synchronisatie laat ze met rust; anders zou ze elke nacht
  -- als verdwenen gemarkeerd worden, want de bond kent ze niet.
  bron            TEXT NOT NULL DEFAULT 'vbl' CHECK (bron IN ('vbl', 'handmatig')),
  FOREIGN KEY (team_guid, seizoen) REFERENCES teams (guid, seizoen),
  UNIQUE (wedstrijd_guid, team_guid)
);

CREATE INDEX idx_wedstrijden_team ON wedstrijden (team_guid, seizoen, datum);

-- Wat de bond met een wedstrijd deed waardoor ze niet doorgaat zoals gepland
-- (S101, 0.103.0): van de kalender gehaald, de datum weggehaald, of forfait (en
-- wie het gaf). Hier staat ook of het al gemeld is: zo krijgt niemand hetzelfde
-- twee keer, en hoort wie het wist het ook als ze toch doorgaat. De officials
-- hebben hun eigen kolom, officials_wedstrijd.forfait, maar die kent geen
-- uitwedstrijden.
CREATE TABLE wedstrijd_toestand (
  wedstrijd_id INTEGER PRIMARY KEY,
  wat          TEXT NOT NULL CHECK (wat IN ('weg', 'uitgesteld', 'forfait')),
  forfait_van  TEXT CHECK (forfait_van IN ('thuis', 'uit', 'beide')),
  gemeld       INTEGER NOT NULL DEFAULT 0 CHECK (gemeld IN (0, 1)),
  sinds        TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Aanwezigheden
-- ---------------------------------------------------------------------------
-- Drie velden, geen twee: de opgave (wat de speler of ouder vooraf invulde),
-- de selectie (enkel bij wedstrijden, in een eigen tabel hieronder — wie de
-- coach meeneemt is geen aanwezigheid), en de vaststelling (wat de coach
-- achteraf noteerde). De coach overschrijft de opgave nooit: wie zich afmeldde
-- en toch kwam, blijft zichtbaar als precies dat.
--
-- soort + activiteit_id verwijst naar trainingen.id of wedstrijden.id,
-- afhankelijk van soort. Geen foreign key over twee tabellen — SQLite kan dat
-- niet — vandaar de test die controleert dat elke rij bij een bestaande
-- training of wedstrijd hoort.
--
-- persoon_id met hoedanigheid, niet team_spelers.id: bij een wedstrijd moet
-- ook een ouder kunnen opgeven of hij aanwezig is, voor de tafeltaken die
-- later komen (klok, 24 seconden, tablet, ploegafgevaardigde — backlog T1).
--
-- Uitsluiting is een eigen soort afwezigheid, los van opgave en vaststelling:
-- een coach kan een speler vooraf op afwezig zetten (disciplinair, of een
-- blessure die de coach kent), waarna de speler zichzelf niet meer op
-- aanwezig kan zetten. De reden is verplicht — een maatregel zonder motief is
-- door niemand anders te beoordelen.
CREATE TABLE aanwezigheden (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  soort               TEXT NOT NULL CHECK (soort IN ('training', 'wedstrijd')),
  activiteit_id       INTEGER NOT NULL,
  team_guid           TEXT NOT NULL,
  seizoen             TEXT NOT NULL,
  -- Nullable sinds T15 (opruiming): een persoon die 180 dagen inactief is,
  -- wordt definitief verwijderd — team_spelers/rollen/wedstrijdselecties gaan
  -- dan volledig mee weg, maar een aanwezigheidsrij blijft bestaan met enkel
  -- persoon_id (en de drie _door-kolommen hieronder) losgekoppeld. Nuttig voor
  -- clubstatistieken (aanwezigheidsgraad per team/seizoen) zonder de
  -- identiteit te bewaren. Kon niet met een gewone ALTER TABLE: SQLite laat
  -- een NOT NULL-beperking niet los zonder tabel-heropbouw.
  persoon_id          TEXT,
  hoedanigheid        TEXT NOT NULL CHECK (hoedanigheid IN ('SPELER', 'OUVO')),

  opgave_status       TEXT CHECK (opgave_status IN ('aanwezig', 'afwezig')),
  opgave_reden        TEXT CHECK (opgave_reden IN ('ziek', 'gekwetst', 'ander')),
  opgave_toelichting  TEXT,
  -- opgave_door, uitgesloten_door en vaststelling_door bevatten ook een
  -- persoon_id (de speler zelf, een ouder namens, of een beheerder) zonder
  -- eigen FK-afdwinging. Bij het verwijderen van een inactieve persoon worden
  -- ook deze drie losgekoppeld waar ze naar hem verwijzen — anders zou zijn
  -- identiteit hier alsnog blijven staan, ook op ándermans aanwezigheidsrij.
  opgave_door         TEXT,                          -- persoon_id: de speler zelf, of een ouder namens
  opgave_tijdstip     TEXT,

  uitgesloten         INTEGER NOT NULL DEFAULT 0 CHECK (uitgesloten IN (0, 1)),
  uitgesloten_reden   TEXT,
  uitgesloten_door    TEXT,
  uitgesloten_tijdstip TEXT,

  vaststelling_status TEXT CHECK (vaststelling_status IN ('aanwezig', 'afwezig', 'te_laat')),
  vaststelling_door   TEXT,
  vaststelling_tijdstip TEXT,

  aangemaakt          TEXT NOT NULL DEFAULT (datetime('now')),
  -- Kwam het antwoord van een langere afwezigheid (0.72.0)? Enkel dan mag de
  -- app het zelf weer weghalen. Geen foreign key: het nummer verdwijnt samen
  -- met de periode, en wordt nooit hergebruikt (AUTOINCREMENT).
  afwezigheid_id      INTEGER,
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (team_guid, seizoen) REFERENCES teams (guid, seizoen),
  CHECK (uitgesloten = 0 OR uitgesloten_reden IS NOT NULL)
);

-- Eén rij per persoon per activiteit: de opgave en de vaststelling van
-- dezelfde speler op dezelfde training horen samen te vallen, niet in twee
-- rijen te kunnen staan.
CREATE UNIQUE INDEX idx_aanwezigheden_uniek ON aanwezigheden (soort, activiteit_id, persoon_id);
CREATE INDEX idx_aanwezigheden_activiteit ON aanwezigheden (soort, activiteit_id);
CREATE INDEX idx_aanwezigheden_persoon ON aanwezigheden (persoon_id, seizoen);
CREATE INDEX idx_aanwezigheden_team ON aanwezigheden (team_guid, seizoen);
CREATE INDEX idx_aanwezigheden_afwezigheid ON aanwezigheden (afwezigheid_id) WHERE afwezigheid_id IS NOT NULL;

-- Een langere afwezigheid (0.72.0): vakantie of blessure, van en tot en met.
-- Twee periodes van dezelfde persoon overlappen nooit (routes/afwezigheid.js).
-- `opgegeven_op` telt voor de antwoordtermijn, en schuift op als het einde
-- wijzigt. Verdwijnt samen met de redenen van het vorige seizoen (opkuis.js).
CREATE TABLE afwezigheden (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id   TEXT NOT NULL,
  van          TEXT NOT NULL,
  tot          TEXT NOT NULL,
  reden        TEXT NOT NULL CHECK (reden IN ('ziek', 'gekwetst', 'ander')),
  toelichting  TEXT,
  door         TEXT,                                 -- persoon_id: de speler zelf, of een ouder namens
  opgegeven_op TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  CHECK (tot >= van)
);
CREATE INDEX idx_afwezigheden_persoon ON afwezigheden (persoon_id, tot);

-- Het account van iemand bij Basketbal Vlaanderen (0.73.0). `versleuteld` bevat
-- gebruikersnaam en wachtwoord samen (src/lib/kluis.js); de sleutel staat als
-- secret bij de Worker. Gaat nooit mee in een backup, ook niet in de volledige.
CREATE TABLE bond_accounts (
  persoon_id   TEXT PRIMARY KEY,
  versleuteld  TEXT NOT NULL,
  getest_op    TEXT NOT NULL DEFAULT (datetime('now')),
  geweigerd_op TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

-- De dagelijkse controle van de oproepen bij de bond (0.73.0, bondcontrole.js).
-- `vorm`: de namen van de velden, als JSON, nooit wat erin staat.
CREATE TABLE bond_controles (
  oproep   TEXT PRIMARY KEY,
  stand    TEXT NOT NULL,
  melding  TEXT,
  dagen    INTEGER NOT NULL DEFAULT 0,
  gemeld   INTEGER NOT NULL DEFAULT 0,
  vorm     TEXT NOT NULL,
  tijdstip TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- Wedstrijdselecties
-- ---------------------------------------------------------------------------
-- Wie de coach meeneemt. Een aparte tabel, geen kolom op aanwezigheden: een
-- selectie is een klad tot ze gepubliceerd wordt (wedstrijden.selectie_gepubliceerd),
-- en 'niet geselecteerd' is geen afwezigheid — dat zou een speler bestraffen
-- voor een beslissing van zijn coach.
CREATE TABLE wedstrijdselecties (
  wedstrijd_id INTEGER NOT NULL,
  persoon_id   TEXT NOT NULL,
  aangemaakt   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (wedstrijd_id, persoon_id),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

-- ---------------------------------------------------------------------------
-- Wedstrijdtaken (T1)
-- ---------------------------------------------------------------------------
-- Tafeltaken bij een wedstrijd: klok, 24 seconden, tablet, ploegafgevaardigde.
-- Welke taken een wedstrijd nodig heeft, hangt af van categorie en thuis/uit
-- (zie src/lib/wedstrijdtaken.js) — de rijen ontstaan automatisch bij de
-- synchronisatie, als open slots (persoon_id NULL) die een beheerder vult.
-- Eerst de behoefte, dan de invulling, hetzelfde patroon als aanduidingen bij
-- YOAssist.
--
-- Kandidaten: om het even welk actief clublid, geen beperking tot ouders van
-- spelers in dat team (bevestigd bij het uitklaren van dit punt). Toewijzen
-- mag wie de selectie mag beheren (team.selectie.beheren) — geen apart recht.
--
-- Eerlijke verdeling/rotatie over het seizoen is bewust buiten scope: enkel
-- handmatige toewijzing, zoals bij YOAssist vóór de latere automatische
-- aanvulling er kwam.
CREATE TABLE wedstrijdtaken (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  wedstrijd_id         INTEGER NOT NULL,
  taak                 TEXT NOT NULL CHECK (taak IN ('klok', '24seconden', 'tablet', 'ploegafgevaardigde')),
  persoon_id           TEXT,
  toegewezen_door      TEXT,
  toegewezen_tijdstip  TEXT,
  -- Een toegewezen persoon kan zijn taak niet zelf wijzigen, wel een probleem
  -- melden — hetzelfde patroon als aanwezigheid uitsluiten/opgeven.
  probleem_gemeld      INTEGER NOT NULL DEFAULT 0 CHECK (probleem_gemeld IN (0, 1)),
  probleem_reden       TEXT,
  probleem_tijdstip    TEXT,
  aangemaakt           TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  CHECK (probleem_gemeld = 0 OR probleem_reden IS NOT NULL)
);

-- Eén rij per taaksoort per wedstrijd — nooit twee keer 'klok' op dezelfde
-- wedstrijd.
CREATE UNIQUE INDEX idx_wedstrijdtaken_uniek ON wedstrijdtaken (wedstrijd_id, taak);
CREATE INDEX idx_wedstrijdtaken_persoon ON wedstrijdtaken (persoon_id);
CREATE INDEX idx_wedstrijdtaken_wedstrijd ON wedstrijdtaken (wedstrijd_id, persoon_id);

-- ---------------------------------------------------------------------------
-- Taken
-- ---------------------------------------------------------------------------
-- Eén rij per uitvoering van een geplande taak. De supabase-ping hangt hiervan
-- af: mislukt hij twee keer na elkaar, dan moeten de beheerders bericht krijgen
-- vóór het project na een week gepauzeerd wordt.
CREATE TABLE taak_runs (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  taak      TEXT NOT NULL,
  gestart   TEXT NOT NULL DEFAULT (datetime('now')),
  geeindigd TEXT,
  status    TEXT NOT NULL DEFAULT 'bezig'
            CHECK (status IN ('bezig', 'ok', 'deels', 'fout')),
  melding   TEXT
);

CREATE INDEX idx_taak_runs_taak ON taak_runs (taak, gestart);

-- ===========================================================================
-- De module Officials (0.30.0, I1 — het vroegere YOAssist)
-- ===========================================================================
-- Alles wat enkel de officials aanbelangt, in eigen tabellen met het
-- voorvoegsel `officials_`. Wat gedeeld is — personen, ploegen, wedstrijden,
-- berichten, logboek — staat hierboven. Zo raakt een wijziging aan de
-- aanwezigheden de woensdagregel niet, en omgekeerd.
--
-- Een persoon is hier altijd een `persoon_id`, nooit een e-mailadres zoals in
-- YOAssist: in TeamAssist kan iemand zonder e-mailadres bestaan (een kind dat
-- een ouder laat invullen), en een adres kan wijzigen.

-- Categorieën en tarieven. Enkel voor de officials: TeamAssist zelf leidt de
-- categorie af uit de ploeg-GUID en heeft geen tarieven nodig. auto_scope:
-- wedstrijden van deze categorie komen vanzelf in de aanduidingslijst (U10/U12,
-- waar de bond nooit scheidsrechters aanduidt).
CREATE TABLE officials_categorieen (
  code        TEXT PRIMARY KEY,                -- 'G12', 'J16', 'HSE'
  label       TEXT NOT NULL,
  groep       TEXT NOT NULL,
  tarief_cent INTEGER NOT NULL,
  auto_scope  INTEGER NOT NULL DEFAULT 0 CHECK (auto_scope IN (0, 1)),
  volgorde    INTEGER NOT NULL DEFAULT 0
);

INSERT INTO officials_categorieen (code, label, groep, tarief_cent, auto_scope, volgorde) VALUES
  ('G10', 'U10',            'U10U12', 1500, 1, 10),
  ('G12', 'U12',            'U10U12', 1500, 1, 20),
  ('M12', 'U12 meisjes',    'U10U12', 1500, 1, 30),
  ('G14', 'U14',            'U14',    2000, 0, 40),
  ('M14', 'U14 meisjes',    'U14',    2000, 0, 50),
  ('J16', 'U16',            'U16',    2000, 0, 60),
  ('M16', 'U16 meisjes',    'U16',    2000, 0, 70),
  ('J18', 'U18',            'U18',    2000, 0, 80),
  ('M19', 'U19 meisjes',    'U19',    2000, 0, 90),
  ('J21', 'U21',            'U21',    2000, 0, 100),
  ('HSE', 'Heren senioren', 'SEN',    2500, 0, 110),
  ('DSE', 'Dames senioren', 'SEN',    2500, 0, 120),
  -- Geen reeks maar een eigen bedrag: wie een official begeleidt (S128). Op nul tot de club het invult.
  ('MENTOR', 'Mentor',      'MENTOR', 0,    0, 900);

-- Wat een wedstrijd voor de officials betekent: of ze in de aanduidingslijst
-- staat (scope) en waarom, hoeveel scheidsrechters de bond aanduidde, en een
-- forfait. Eén rij per thuiswedstrijd waarvoor de club officials regelt; de
-- wedstrijd zelf (datum, uur, zaal, tegenstander) staat in `wedstrijden`.
--
-- off_namen: de namen van de scheidsrechters volgens de bond (JSON), na de
-- wedstrijd gewist (off_gewist) — persoonsgegevens van mensen die geen lid
-- zijn. bond_officials: het aantal volgens de woensdaglijst, dat wint van de
-- API als het hoger is. scope_reden heeft een CHECK: een vierde reden vraagt
-- een heropbouw, maar enkel van deze tabel, niet van `wedstrijden`.
CREATE TABLE officials_wedstrijd (
  wedstrijd_id        INTEGER PRIMARY KEY,
  cat_code            TEXT,
  poule_naam          TEXT,
  off_namen           TEXT,
  off_aantal          INTEGER NOT NULL DEFAULT 0,
  off_gewist          INTEGER NOT NULL DEFAULT 0 CHECK (off_gewist IN (0, 1)),
  scope               INTEGER NOT NULL DEFAULT 0 CHECK (scope IN (0, 1)),
  scope_reden         TEXT CHECK (scope_reden IN ('auto', 'admin', 'woensdag')),
  scope_op            TEXT,
  scope_uit           INTEGER NOT NULL DEFAULT 0 CHECK (scope_uit IN (0, 1)),
  refs_bevestigd      INTEGER NOT NULL DEFAULT 0 CHECK (refs_bevestigd IN (0, 1)),
  refs_bevestigd_door TEXT,                    -- persoon_id, spoor zonder foreign key
  refs_bevestigd_op   TEXT,
  forfait             TEXT CHECK (forfait IN ('thuis', 'uit', 'beide')),
  bond_officials      INTEGER,
  hash                TEXT,
  aangemaakt          TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE
);

CREATE INDEX idx_officials_wedstrijd_scope ON officials_wedstrijd (scope);

CREATE TABLE officials_beschikbaarheid (
  persoon_id   TEXT NOT NULL,
  wedstrijd_id INTEGER NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('ja', 'nee')),
  gewijzigd    TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persoon_id, wedstrijd_id),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE
);

CREATE INDEX idx_officials_beschikbaarheid_wedstrijd ON officials_beschikbaarheid (wedstrijd_id, status);

-- Een vrijgave blijft als rij staan (status 'vrijgegeven'): de facturatie en
-- het logboek moeten kunnen zien dat iemand er stond.
CREATE TABLE officials_aanduidingen (
  wedstrijd_id    INTEGER NOT NULL,
  persoon_id      TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'toegewezen' CHECK (status IN ('toegewezen', 'vrijgegeven')),
  toegewezen_door TEXT,                         -- persoon_id of 'systeem'; leeg na opruiming
  toegewezen_op   TEXT NOT NULL DEFAULT (datetime('now')),
  gewijzigd_op    TEXT,
  PRIMARY KEY (wedstrijd_id, persoon_id),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_officials_aanduidingen_persoon ON officials_aanduidingen (persoon_id, status);

-- Een aangeduide official kan zijn beschikbaarheid niet meer wijzigen, wel
-- een probleem melden.
CREATE TABLE officials_problemen (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wedstrijd_id INTEGER NOT NULL,
  persoon_id   TEXT NOT NULL,
  bericht      TEXT NOT NULL,
  gemeld_op    TEXT NOT NULL DEFAULT (datetime('now')),
  afgehandeld  INTEGER NOT NULL DEFAULT 0 CHECK (afgehandeld IN (0, 1)),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_officials_problemen_open ON officials_problemen (afgehandeld, gemeld_op);

-- De Youth Official Mentor (S128, 0.113.0; officials/mentor.js). In eigen
-- tabellen: overal waar geteld wordt hoeveel officials er nog nodig zijn, telt
-- een mentor niet mee. Wie fluit en begeleidt, geeft beide apart op.
CREATE TABLE officials_mentor_beschikbaarheid (
  persoon_id   TEXT NOT NULL,
  wedstrijd_id INTEGER NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('ja', 'nee')),
  gewijzigd    TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persoon_id, wedstrijd_id),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE
);

CREATE INDEX idx_officials_mentor_beschikbaarheid_wedstrijd ON officials_mentor_beschikbaarheid (wedstrijd_id);

-- De sleutel is de wedstrijd: er is er hoogstens één. Vrijgeven wist de rij;
-- wat al vergoed was, staat in officials_mentor_verwerkt.
CREATE TABLE officials_mentors (
  wedstrijd_id    INTEGER PRIMARY KEY,
  persoon_id      TEXT NOT NULL,
  toegewezen_door TEXT,                         -- persoon_id; leeg na opruiming
  toegewezen_op   TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_officials_mentors_persoon ON officials_mentors (persoon_id);

-- Facturatie met momentopnames. Een afgesloten maand ligt vast; wat nadien
-- verandert, komt als correctieregel in de volgende maand.
--
-- In de twee vergoedingstabellen is persoon_id bewust geen foreign key: een
-- uitbetaald bedrag hoort te blijven staan, ook nadat iemand vertrokken is
-- en na 180 dagen inactiviteit uit `personen` verdwijnt. De naam staat daarom
-- in de regel zelf. vergoeding_verwerkt verwijst naar de wedstrijd via haar
-- GUID, niet via het id, om dezelfde reden.
CREATE TABLE officials_maanden (
  maand            TEXT PRIMARY KEY,           -- 'jjjj-mm'
  seizoen          TEXT NOT NULL,
  afgesloten_op    TEXT NOT NULL DEFAULT (datetime('now')),
  afgesloten_door  TEXT NOT NULL,
  totaal_cent      INTEGER NOT NULL DEFAULT 0,
  aantal_officials INTEGER NOT NULL DEFAULT 0,
  verstuurd_op     TEXT,
  verstuurd_naar   TEXT
);

CREATE TABLE officials_vergoeding_regels (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  maand         TEXT NOT NULL,
  persoon_id    TEXT NOT NULL,
  naam          TEXT NOT NULL,
  soort         TEXT NOT NULL DEFAULT 'wedstrijd' CHECK (soort IN ('wedstrijd', 'correctie')),
  betreft_maand TEXT,
  cat_code      TEXT NOT NULL,
  cat_label     TEXT,
  aantal        INTEGER NOT NULL,
  tarief_cent   INTEGER NOT NULL,
  bedrag_cent   INTEGER NOT NULL,
  FOREIGN KEY (maand) REFERENCES officials_maanden (maand) ON DELETE CASCADE
);

CREATE INDEX idx_officials_vergoeding_maand ON officials_vergoeding_regels (maand, persoon_id);
CREATE INDEX idx_officials_vergoeding_persoon ON officials_vergoeding_regels (persoon_id, maand);

CREATE TABLE officials_vergoeding_verwerkt (
  wedstrijd_guid TEXT NOT NULL,
  persoon_id     TEXT NOT NULL,
  maand          TEXT NOT NULL,                -- de maand waarin het meetelde
  cat_code       TEXT NOT NULL,
  tarief_cent    INTEGER NOT NULL,
  aantal         INTEGER NOT NULL DEFAULT 1,   -- 1, of -1 na een correctie
  PRIMARY KEY (wedstrijd_guid, persoon_id, maand)
);

CREATE INDEX idx_officials_verwerkt_persoon ON officials_vergoeding_verwerkt (persoon_id);

-- Hetzelfde voor de mentors (S128). Apart, want de sleutel hierboven laat per
-- wedstrijd en persoon maar één regel toe. De categorie is altijd MENTOR.
CREATE TABLE officials_mentor_verwerkt (
  wedstrijd_guid TEXT NOT NULL,
  persoon_id     TEXT NOT NULL,
  maand          TEXT NOT NULL,
  tarief_cent    INTEGER NOT NULL,
  aantal         INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (wedstrijd_guid, persoon_id, maand)
);

-- Voorkeuren die enkel over de officials gaan. Wie geen rij heeft, krijgt de
-- standaard: herinneringen aan, gsm-nummer gedeeld met wie samen fluit.
CREATE TABLE officials_voorkeuren (
  persoon_id       TEXT PRIMARY KEY,
  herinner_avond   INTEGER NOT NULL DEFAULT 1 CHECK (herinner_avond IN (0, 1)),
  herinner_ochtend INTEGER NOT NULL DEFAULT 1 CHECK (herinner_ochtend IN (0, 1)),
  gsm_delen        INTEGER NOT NULL DEFAULT 1 CHECK (gsm_delen IN (0, 1)),
  bond_naam        TEXT,                       -- naam bij de bond; NULL = de gewone naam (0.50.0)
  bond_agenda      INTEGER NOT NULL DEFAULT 1 CHECK (bond_agenda IN (0, 1)),  -- aanduidingen van de bond in agendalink en herinneringen
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

-- De eigen aanduidingen van de bond (V43, 0.50.0; officials/bond.js).
-- Elke club van Vlaanderen, gevonden via de tegenstanders, met wanneer ze
-- laatst aan de beurt was: NULL = nog nooit.
CREATE TABLE officials_vbl_clubs (
  guid       TEXT PRIMARY KEY,
  geprobeerd TEXT
);

-- Enkel wat bij een eigen official hoort. Los van `wedstrijden`: ze tellen
-- niet mee voor vergoeding, woensdagregel of automatisch aanvullen.
CREATE TABLE officials_vbl_aanduidingen (
  guid       TEXT NOT NULL,                    -- wedstrijd-GUID van de bond
  persoon_id TEXT NOT NULL,
  club       TEXT,                             -- de thuisclub
  datum      TEXT NOT NULL,
  uur        TEXT NOT NULL,
  cat_code   TEXT,
  thuis_naam TEXT NOT NULL,
  uit_naam   TEXT NOT NULL,
  acc_naam   TEXT,
  acc_guid   TEXT,
  PRIMARY KEY (guid, persoon_id),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_officials_vbl_aanduidingen_persoon ON officials_vbl_aanduidingen (persoon_id, datum);

-- Mijn club (T7, 0.46.0): per persoon en per gevolgde ploeg of hij die ploeg
-- in Mijn club wil zien, en of hij op de hoogte gehouden wil worden.
--   tonen         NULL = de standaard (mijn ploegen, of alle als ik aan geen
--                 enkele ploeg hang); 1/0 = een gemaakte keuze. Een keuze
--                 geldt voor alle ploegen samen (mijnclub.js).
--   op_de_hoogte  standaard uit: na elke ophaling één bericht met wat er
--                 veranderde (datum, uur, zaal, uitslag).
-- Geen foreign key naar teams: de GUID van een ploeg blijft over de seizoenen
-- dezelfde, en een keuze mag een nieuw seizoen overleven.
CREATE TABLE mijnclub_ploegen (
  persoon_id   TEXT NOT NULL,
  team_guid    TEXT NOT NULL,
  tonen        INTEGER CHECK (tonen IN (0, 1)),
  op_de_hoogte INTEGER NOT NULL DEFAULT 0 CHECK (op_de_hoogte IN (0, 1)),
  gewijzigd    TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persoon_id, team_guid),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_mijnclub_op_de_hoogte ON mijnclub_ploegen (team_guid, op_de_hoogte);


-- Regio: wedstrijden bij gevolgde, externe clubs met nul of één
-- scheidsrechter van de bond. Een eigen, lichte synchronisatie.
CREATE TABLE officials_volg_clubs (
  guid            TEXT PRIMARY KEY,
  naam            TEXT,
  toegevoegd_door TEXT NOT NULL,               -- persoon_id, spoor zonder foreign key
  toegevoegd      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE officials_volg_wedstrijden (
  guid           TEXT PRIMARY KEY,
  club_guid      TEXT NOT NULL,
  club_naam      TEXT,
  thuis_naam     TEXT NOT NULL,
  uit_naam       TEXT NOT NULL,
  datum          TEXT NOT NULL,
  uur            TEXT NOT NULL,
  cat_code       TEXT,
  vbl_aantal     INTEGER NOT NULL DEFAULT 0,
  vbl_naam       TEXT,
  laatst_gezien  TEXT NOT NULL DEFAULT (datetime('now')),
  bond_officials INTEGER,
  FOREIGN KEY (club_guid) REFERENCES officials_volg_clubs (guid) ON DELETE CASCADE
);

CREATE INDEX idx_officials_volg_datum ON officials_volg_wedstrijden (datum, uur);
CREATE INDEX idx_officials_volg_club ON officials_volg_wedstrijden (club_guid);

-- De woensdaglijst van de bond, zoals ontvangen per mail. Bewaard, ook als ze
-- niet te verwerken was: dan staat de reden in `fout`.
CREATE TABLE officials_vbl_lijsten (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  ontvangen    TEXT NOT NULL DEFAULT (datetime('now')),
  onderwerp    TEXT,
  bestand      TEXT,
  weekend_van  TEXT,
  weekend_tot  TEXT,
  aantal_rijen INTEGER,
  eigen        TEXT,                           -- JSON: eigen thuiswedstrijden
  meldingen    TEXT,                           -- JSON: niet te koppelen rijen
  status       TEXT NOT NULL CHECK (status IN ('ontvangen', 'verwerkt', 'dubbel', 'fout')),
  fout         TEXT,
  verwerkt_op  TEXT,
  volg         TEXT                            -- JSON: Regio
);

CREATE INDEX idx_officials_vbl_lijsten_weekend ON officials_vbl_lijsten (weekend_van, status);

-- ---------------------------------------------------------------------------
-- Wie gewist is (0.64.0)
-- ---------------------------------------------------------------------------
-- Enkel het interne nummer, geen naam. Zonder deze lijst zou een oude backup
-- iemand terugbrengen die de club moest wissen.
CREATE TABLE gewiste_personen (
  id       TEXT PRIMARY KEY,
  gewist_op TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- De zalen waar een ploeg op verplaatsing speelt, en hoe ver ze zijn (0.82.0)
-- ---------------------------------------------------------------------------
-- Eén rij per zaal van de bond. Een rijtijd opzoeken kost een oproep bij een
-- dienst van buitenaf, dus gebeurt dat één keer. `bron = 'club'`: iemand vulde de
-- minuten zelf in, en dan blijft de app eraf.
CREATE TABLE reistijden (
  acc_guid  TEXT PRIMARY KEY,
  naam      TEXT,
  -- De thuisploeg van de wedstrijd: bij die club geeft de bond het adres.
  club_guid TEXT,
  adres     TEXT,
  lon       REAL,
  lat       REAL,
  minuten   INTEGER CHECK (minuten BETWEEN 0 AND 600),
  bron      TEXT NOT NULL DEFAULT 'dienst' CHECK (bron IN ('dienst', 'club')),
  -- Vanaf welk adres gerekend is. Verhuist de club, dan telt de rij niet meer.
  vanaf     TEXT,
  gezocht   TEXT,
  melding   TEXT
);

-- ---------------------------------------------------------------------------
-- Vervoer naar een uitwedstrijd (S3, 0.88.0)
-- ---------------------------------------------------------------------------
-- De ouders regelen het zelf: wie rijdt, zet zijn auto erbij met het aantal vrije
-- plaatsen, en wie meerijdt neemt er een. `wedstrijd_id` staat ook bij de
-- passagier: zo kan niemand in twee auto's zitten.
CREATE TABLE vervoer_autos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wedstrijd_id INTEGER NOT NULL,
  persoon_id   TEXT NOT NULL,
  plaatsen     INTEGER NOT NULL CHECK (plaatsen BETWEEN 1 AND 8),
  vertrek      TEXT,
  nota         TEXT,
  aangemaakt   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (wedstrijd_id, persoon_id),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE TABLE vervoer_passagiers (
  wedstrijd_id INTEGER NOT NULL,
  persoon_id   TEXT NOT NULL,
  auto_id      INTEGER NOT NULL,
  aangemaakt   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (wedstrijd_id, persoon_id),
  FOREIGN KEY (auto_id) REFERENCES vervoer_autos (id) ON DELETE CASCADE,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_vervoer_passagiers_auto ON vervoer_passagiers (auto_id);

-- Welke ouder zijn kind zelf brengt (S100, 0.103.0). Los van vervoer_autos, want enkel het
-- gezin ziet dit: zo kan een lijst voor de ploeg het nooit per ongeluk tonen.
CREATE TABLE vervoer_gezin (
  wedstrijd_id INTEGER NOT NULL,
  kind_id      TEXT NOT NULL,
  ouder_id     TEXT NOT NULL,
  aangemaakt   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (wedstrijd_id, kind_id),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE,
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

CREATE INDEX idx_vervoer_gezin_ouder ON vervoer_gezin (ouder_id);

-- Hoe iemand gaat en terugkomt (S114, 0.105.0), bij een training en bij een wedstrijd. Enkel het
-- gezin ziet dit. De opvolger van vervoer_gezin, dat blijft staan tot een volgende versie met SQL:
-- de vorige versie leest het nog. Geen verwijzing naar de activiteit, want er zijn er twee soorten.
CREATE TABLE gezinsritten (
  soort         TEXT NOT NULL CHECK (soort IN ('training', 'wedstrijd')),
  activiteit_id INTEGER NOT NULL,
  kind_id       TEXT NOT NULL,
  richting      TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  hoe           TEXT NOT NULL CHECK (hoe IN ('fiets', 'bus', 'voet', 'ouder', 'ander', 'open')),
  ouder_id      TEXT,
  PRIMARY KEY (soort, activiteit_id, kind_id, richting),
  CHECK ((hoe = 'ouder') = (ouder_id IS NOT NULL)),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

CREATE INDEX idx_gezinsritten_kind ON gezinsritten (kind_id);
CREATE INDEX idx_gezinsritten_ouder ON gezinsritten (ouder_id);

-- Wat bij de trainingen van deze ploeg op deze dag van de week altijd geldt. Aan de dag en niet
-- aan de reeks: een andere zaal of een nieuwe planning maakt nieuwe reeksen.
CREATE TABLE gezinsgewoonten (
  kind_id   TEXT NOT NULL,
  team_guid TEXT NOT NULL,
  seizoen   TEXT NOT NULL,
  weekdag   INTEGER NOT NULL CHECK (weekdag BETWEEN 1 AND 7),
  richting  TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  hoe       TEXT NOT NULL CHECK (hoe IN ('fiets', 'bus', 'voet', 'ouder', 'ander')),
  ouder_id  TEXT,
  PRIMARY KEY (kind_id, team_guid, seizoen, weekdag, richting),
  CHECK ((hoe = 'ouder') = (ouder_id IS NOT NULL)),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

CREATE INDEX idx_gezinsgewoonten_ouder ON gezinsgewoonten (ouder_id);

-- Wat bij elke training van dit kind geldt (S119, 0.106.0), in elke ploeg en elk seizoen. 'voet'
-- betekent sinds 0.106.0 in deze drie tabellen: zelf. Zie src/lib/gezinsvervoer.js.
CREATE TABLE gezinsstandaard (
  kind_id  TEXT NOT NULL,
  richting TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  hoe      TEXT NOT NULL CHECK (hoe IN ('voet', 'ouder', 'ander')),
  ouder_id TEXT,
  PRIMARY KEY (kind_id, richting),
  CHECK ((hoe = 'ouder') = (ouder_id IS NOT NULL)),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

CREATE INDEX idx_gezinsstandaard_ouder ON gezinsstandaard (ouder_id);

-- De bus van wie zelf gaat (S120, 0.107.0), elke week op deze dag. Enkel voor het gezin: de halte
-- zegt ongeveer waar iemand woont. `lijn` en `lijn_richting` zijn hoe De Lijn de rit kent,
-- `lijn_publiek` is wat op de bus staat. `uur` is het uur uit de dienstregeling, aan de halte.
CREATE TABLE gezinsbussen (
  kind_id      TEXT NOT NULL,
  team_guid    TEXT NOT NULL,
  seizoen      TEXT NOT NULL,
  weekdag      INTEGER NOT NULL CHECK (weekdag BETWEEN 1 AND 7),
  richting     TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  halte        TEXT NOT NULL CHECK (length(halte) = 6),
  halte_naam   TEXT NOT NULL,
  lijn         INTEGER NOT NULL,
  lijn_richting TEXT NOT NULL CHECK (lijn_richting IN ('HEEN', 'TERUG')),
  lijn_publiek TEXT NOT NULL,
  bestemming   TEXT,
  uur          TEXT NOT NULL CHECK (length(uur) = 5),
  PRIMARY KEY (kind_id, team_guid, seizoen, weekdag, richting),
  FOREIGN KEY (kind_id) REFERENCES personen (id)
);

-- Sinds 0.111.0 (S127) hoort de zaal bij het trainingsmoment: in een andere zaal stelt het gezin het opnieuw in.
-- `zaal` is het id van de zaal, of de tekst als de training op een losse plaats doorgaat. `gezinsgewoonten`
-- en `gezinsbussen` hierboven leest de app niet meer; ze mogen weg zodra niemand nog 0.110.0 draait.
CREATE TABLE gezinsmomenten (
  kind_id   TEXT NOT NULL,
  team_guid TEXT NOT NULL,
  seizoen   TEXT NOT NULL,
  weekdag   INTEGER NOT NULL CHECK (weekdag BETWEEN 1 AND 7),
  zaal      TEXT NOT NULL,
  richting  TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  hoe       TEXT NOT NULL CHECK (hoe IN ('voet', 'ouder', 'ander')),
  ouder_id  TEXT,
  PRIMARY KEY (kind_id, team_guid, seizoen, weekdag, zaal, richting),
  CHECK ((hoe = 'ouder') = (ouder_id IS NOT NULL)),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

CREATE INDEX idx_gezinsmomenten_ouder ON gezinsmomenten (ouder_id);

CREATE TABLE gezinsmomentbussen (
  kind_id      TEXT NOT NULL,
  team_guid    TEXT NOT NULL,
  seizoen      TEXT NOT NULL,
  weekdag      INTEGER NOT NULL CHECK (weekdag BETWEEN 1 AND 7),
  zaal         TEXT NOT NULL,
  richting     TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  halte        TEXT NOT NULL CHECK (length(halte) = 6),
  halte_naam   TEXT NOT NULL,
  lijn         INTEGER NOT NULL,
  lijn_richting TEXT NOT NULL CHECK (lijn_richting IN ('HEEN', 'TERUG')),
  lijn_publiek TEXT NOT NULL,
  bestemming   TEXT,
  uur          TEXT NOT NULL CHECK (length(uur) = 5),
  PRIMARY KEY (kind_id, team_guid, seizoen, weekdag, zaal, richting),
  FOREIGN KEY (kind_id) REFERENCES personen (id)
);

-- ---------------------------------------------------------------------------
-- Andere activiteiten (S4, 0.88.0)
-- ---------------------------------------------------------------------------
-- Een ploegfeest, een stage, een vergadering. Los van trainingen en wedstrijden:
-- ouders en begeleiding antwoorden hier ook voor zichzelf, en het telt niet mee
-- in de opkomst. Bij doelgroep 'ploegen' staan de ploegen in activiteit_ploegen.
CREATE TABLE activiteiten (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  seizoen      TEXT NOT NULL,
  naam         TEXT NOT NULL,
  datum        TEXT NOT NULL,
  tot          TEXT,
  begin        TEXT NOT NULL,
  einde        TEXT,
  plaats       TEXT,
  uitleg       TEXT,
  doelgroep    TEXT NOT NULL CHECK (doelgroep IN ('ploegen', 'iedereen', 'begeleiding', 'officials')),
  antwoord     INTEGER NOT NULL DEFAULT 1 CHECK (antwoord IN (0, 1)),
  status       TEXT NOT NULL DEFAULT 'gepland' CHECK (status IN ('gepland', 'afgelast')),
  gemaakt_door TEXT,
  -- Inschrijven (C44, 0.93.0). Wie na de laatste plaats komt, staat op de wachtlijst.
  plaatsen     INTEGER CHECK (plaatsen BETWEEN 1 AND 1000),
  -- De laatste dag om in te schrijven.
  inschrijven_tot TEXT,
  -- Enkel om te tonen: betalen gebeurt buiten de app.
  prijs        TEXT,
  aangemaakt   TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (seizoen) REFERENCES seizoenen (code),
  CHECK (tot IS NULL OR tot >= datum)
);

CREATE INDEX idx_activiteiten_datum ON activiteiten (seizoen, datum);

CREATE TABLE activiteit_ploegen (
  activiteit_id INTEGER NOT NULL,
  team_guid     TEXT NOT NULL,
  PRIMARY KEY (activiteit_id, team_guid),
  FOREIGN KEY (activiteit_id) REFERENCES activiteiten (id) ON DELETE CASCADE
);

CREATE TABLE activiteit_antwoorden (
  activiteit_id INTEGER NOT NULL,
  persoon_id    TEXT NOT NULL,
  komt          INTEGER NOT NULL CHECK (komt IN (0, 1)),
  door          TEXT,
  tijdstip      TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (activiteit_id, persoon_id),
  FOREIGN KEY (activiteit_id) REFERENCES activiteiten (id) ON DELETE CASCADE,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_activiteit_antwoorden_persoon ON activiteit_antwoorden (persoon_id);

-- ---------------------------------------------------------------------------
-- De stand per reeks (S8, 0.88.0)
-- ---------------------------------------------------------------------------
-- Eén rij per reeks van de bond, met de hele tabel als JSON. Welke ploeg in welke
-- reeks speelt, volgt uit de GUID van haar wedstrijden: die begint met de reeks.
CREATE TABLE standen (
  poule_guid TEXT PRIMARY KEY,
  seizoen    TEXT NOT NULL,
  naam       TEXT,
  rijen      TEXT NOT NULL,
  opgehaald  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- Gemelde botsingen in een zaal (S10, 0.88.0)
-- ---------------------------------------------------------------------------
-- Een training en een thuiswedstrijd op hetzelfde moment in dezelfde zaal. De rij
-- zegt enkel dat er al bericht over vertrok; is de botsing weg, dan gaat ze weg.
CREATE TABLE zaal_botsingen (
  training_id    INTEGER NOT NULL,
  wedstrijd_guid TEXT NOT NULL,
  gemeld_op      TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (training_id, wedstrijd_guid),
  FOREIGN KEY (training_id) REFERENCES trainingen (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Mails die niet aankwamen (S26, 0.88.0)
-- ---------------------------------------------------------------------------
-- Resend meldt het zelf (src/routes/mailgebeurtenis.js). Enkel wat misging, nooit de
-- inhoud. `gebeurtenis` is het nummer van Resend: hetzelfde komt soms twee keer.
CREATE TABLE mail_problemen (
  gebeurtenis TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  soort       TEXT NOT NULL CHECK (soort IN ('geweigerd', 'spam', 'vertraagd')),
  onderwerp   TEXT,
  uitleg      TEXT,
  tijdstip    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_mail_problemen_email ON mail_problemen (email);

-- ---------------------------------------------------------------------------
-- Accounts die bij het aanmeldsysteem nog weg moeten (S14, 0.88.0)
-- ---------------------------------------------------------------------------
-- Wie hier gewist wordt, moet ook daar weg. Lukt dat niet meteen, dan probeert de
-- nachtelijke opkuis het opnieuw. Enkel het nummer van het account.
CREATE TABLE te_wissen_accounts (
  sub      TEXT PRIMARY KEY,
  sinds    TEXT NOT NULL DEFAULT (datetime('now')),
  pogingen INTEGER NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- Vergoeding van coaches (S34, 0.88.0)
-- ---------------------------------------------------------------------------
-- Per maand. Een tarief geldt vanaf een maand; een ouder tarief blijft staan voor de
-- maanden ervoor. Een vast bedrag geldt voor de persoon in totaal en gaat voor op
-- het diploma; `bedrag_cent` leeg: vanaf dan weer volgens diploma.
CREATE TABLE coach_tarieven (
  functie     TEXT NOT NULL CHECK (functie IN ('hoofd', 'assistent')),
  diploma     TEXT NOT NULL CHECK (diploma IN ('geen', 'initiator', 'instructeur_b', 'trainer_b', 'trainer_a')),
  vanaf       TEXT NOT NULL,
  bedrag_cent INTEGER NOT NULL CHECK (bedrag_cent >= 0),
  PRIMARY KEY (functie, diploma, vanaf)
);

CREATE TABLE coach_vast (
  persoon_id  TEXT NOT NULL,
  vanaf       TEXT NOT NULL,
  bedrag_cent INTEGER CHECK (bedrag_cent >= 0),
  PRIMARY KEY (persoon_id, vanaf),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

-- Zoals bij de officials: een afgesloten maand ligt vast, met de naam erin en zonder
-- foreign key naar de persoon.
CREATE TABLE coach_maanden (
  maand           TEXT PRIMARY KEY,
  seizoen         TEXT NOT NULL,
  afgesloten_op   TEXT NOT NULL DEFAULT (datetime('now')),
  afgesloten_door TEXT NOT NULL,
  totaal_cent     INTEGER NOT NULL DEFAULT 0,
  verstuurd_naar  TEXT
);

CREATE TABLE coach_vergoeding_regels (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  maand       TEXT NOT NULL,
  persoon_id  TEXT NOT NULL,
  naam        TEXT NOT NULL,
  soort       TEXT NOT NULL CHECK (soort IN ('vast', 'diploma')),
  ploeg       TEXT,
  functie     TEXT,
  diploma     TEXT,
  bedrag_cent INTEGER NOT NULL,
  FOREIGN KEY (maand) REFERENCES coach_maanden (maand) ON DELETE CASCADE
);

CREATE INDEX idx_coach_vergoeding_maand ON coach_vergoeding_regels (maand, persoon_id);
CREATE INDEX idx_coach_vergoeding_persoon ON coach_vergoeding_regels (persoon_id, maand);

-- ---------------------------------------------------------------------------
-- Een ouder vraagt een tweede ouder (C29, 0.88.0)
-- ---------------------------------------------------------------------------
-- Een beheerder keurt goed: wie ouder is, ziet het kind. Na de beslissing verdwijnt
-- de rij en staat de uitkomst in het logboek.
CREATE TABLE ouder_vragen (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind_id      TEXT NOT NULL,
  aanvrager_id TEXT NOT NULL,
  voornaam     TEXT NOT NULL,
  achternaam   TEXT NOT NULL,
  email        TEXT NOT NULL,
  gsm          TEXT,
  gevraagd_op  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (kind_id, email),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (aanvrager_id) REFERENCES personen (id)
);

-- ---------------------------------------------------------------------------
-- Een opgeladen ledenbestand (C38, 0.88.0)
-- ---------------------------------------------------------------------------
-- Wat er voor elke wijziging stond, om ze ongedaan te kunnen maken. Bevat gegevens
-- van leden: de opkuis wist het na dertig dagen.
CREATE TABLE ledenbestand_invoer (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  tijdstip  TEXT NOT NULL DEFAULT (datetime('now')),
  door      TEXT NOT NULL,
  wijziging TEXT NOT NULL,
  terug_op  TEXT
);

-- ---------------------------------------------------------------------------
-- Meldingen over de app (S37, 0.89.0)
-- ---------------------------------------------------------------------------
-- Wat niet werkt en wat beter kan, over de app zelf. Een vraag over de club hoort
-- hier nooit in: die gaat als bericht naar de clubbeheerders. `persoon_id` dient
-- enkel om de melder zijn antwoord te geven en gaat nooit mee naar buiten.
CREATE TABLE app_meldingen (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  soort       TEXT NOT NULL CHECK (soort IN ('probleem', 'idee')),
  titel       TEXT NOT NULL,
  uitleg      TEXT NOT NULL,
  gebeurd     TEXT,
  belang      INTEGER NOT NULL CHECK (belang BETWEEN 1 AND 3),
  scherm      TEXT,
  versie      TEXT,
  toestel     TEXT,
  rol         TEXT,
  persoon_id  TEXT,
  status      TEXT NOT NULL DEFAULT 'nieuw' CHECK (status IN ('nieuw', 'bekeken', 'gepland', 'klaar', 'niet')),
  prioriteit  TEXT CHECK (prioriteit IN ('must', 'should', 'could', 'wont')),
  antwoord    TEXT,
  aangemaakt  TEXT NOT NULL DEFAULT (datetime('now')),
  gewijzigd   TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_app_meldingen_status ON app_meldingen (status, id);
CREATE INDEX idx_app_meldingen_persoon ON app_meldingen (persoon_id);

-- ---------------------------------------------------------------------------
-- Een nota van de coach bij een training of wedstrijd (S52, 0.93.0)
-- ---------------------------------------------------------------------------
-- Staat in de agenda van de ploeg, zonder dat er een bericht vertrekt. Niet in
-- `trainingen.opmerking`: daar staat waarom een training niet doorgaat.
CREATE TABLE activiteit_notas (
  soort         TEXT NOT NULL CHECK (soort IN ('training', 'wedstrijd')),
  activiteit_id INTEGER NOT NULL,
  tekst         TEXT NOT NULL,
  door          TEXT,
  gewijzigd     TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (soort, activiteit_id),
  FOREIGN KEY (door) REFERENCES personen (id)
);

-- ---------------------------------------------------------------------------
-- Wat de begeleiding aan een ploeg stuurde (S57, 0.93.0)
-- ---------------------------------------------------------------------------
-- Om na te lezen en opnieuw te gebruiken, door de hele begeleiding. De opkuis wist
-- het samen met het vorige seizoen.
CREATE TABLE ploegberichten (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  team_guid  TEXT NOT NULL,
  seizoen    TEXT NOT NULL,
  persoon_id TEXT,
  groep      TEXT NOT NULL,
  onderwerp  TEXT NOT NULL,
  tekst      TEXT NOT NULL,
  dringend   INTEGER NOT NULL DEFAULT 0 CHECK (dringend IN (0, 1)),
  ontvangers INTEGER NOT NULL DEFAULT 0,
  verstuurd  TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_ploegberichten_team ON ploegberichten (team_guid, seizoen, id);

-- ---------------------------------------------------------------------------
-- De ploegindeling van volgend seizoen (C45, 0.93.0)
-- ---------------------------------------------------------------------------
-- Een voorbereiding: de ploegen van volgend seizoen bestaan bij de bond nog niet.
-- Zolang `bekend_op` leeg is, ziet enkel wie eraan werkt wie er in de ploeg staat.
CREATE TABLE indeling_ploegen (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  seizoen   TEXT NOT NULL,
  naam      TEXT NOT NULL,
  bekend_op TEXT,
  UNIQUE (seizoen, naam)
);

CREATE TABLE indeling_spelers (
  seizoen    TEXT NOT NULL,
  persoon_id TEXT NOT NULL,
  ploeg_id   INTEGER NOT NULL,
  door       TEXT,
  gewijzigd  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (seizoen, persoon_id),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (ploeg_id) REFERENCES indeling_ploegen (id) ON DELETE CASCADE,
  FOREIGN KEY (door) REFERENCES personen (id)
);

CREATE INDEX idx_indeling_spelers_ploeg ON indeling_spelers (ploeg_id);

-- ---------------------------------------------------------------------------
-- Vragen aan de club (S81, 0.98.0)
-- ---------------------------------------------------------------------------
-- Een vraag van een lid, met het antwoord van een beheerder. Tot 0.97.0 was dat een mail en een
-- regel in het logboek: een tweede beheerder zag niet of er al geantwoord was. 'gegevens' is een
-- vraag over bewaarde gegevens, waar de club een maand voor heeft; `over_id` is dan soms het kind.
CREATE TABLE clubvragen (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  soort         TEXT NOT NULL DEFAULT 'vraag' CHECK (soort IN ('vraag', 'gegevens')),
  persoon_id    TEXT NOT NULL,
  over_id       TEXT,
  tekst         TEXT NOT NULL,
  aangemaakt    TEXT NOT NULL DEFAULT (datetime('now')),
  antwoord      TEXT,
  afgehandeld_door TEXT,
  afgehandeld_op TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (over_id) REFERENCES personen (id),
  FOREIGN KEY (afgehandeld_door) REFERENCES personen (id)
);

CREATE INDEX idx_clubvragen_open ON clubvragen (id) WHERE afgehandeld_op IS NULL;
CREATE INDEX idx_clubvragen_persoon ON clubvragen (persoon_id);

-- ---------------------------------------------------------------------------
-- Blijf je volgend seizoen? (S77, 0.99.0)
-- ---------------------------------------------------------------------------
-- Eén vraag per seizoen; `seizoen` is het volgende. Na `tot` kan niemand nog antwoorden.
CREATE TABLE blijfvragen (
  seizoen      TEXT PRIMARY KEY,
  tot          TEXT NOT NULL,
  gesteld      TEXT NOT NULL DEFAULT (datetime('now')),
  herinnerd_op TEXT
);

-- Wie speelt en ook coacht, antwoordt twee keer. `door` is een ouder, of het lid zelf.
CREATE TABLE blijfantwoorden (
  seizoen    TEXT NOT NULL,
  persoon_id TEXT NOT NULL,
  als        TEXT NOT NULL CHECK (als IN ('speler', 'coach')),
  antwoord   TEXT NOT NULL CHECK (antwoord IN ('ja', 'nee', 'twijfel')),
  door       TEXT,
  gewijzigd  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (seizoen, persoon_id, als),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (door) REFERENCES personen (id)
);

CREATE INDEX idx_blijfantwoorden_persoon ON blijfantwoorden (persoon_id);

-- ---------------------------------------------------------------------------
-- Trainingen plannen (S96, 0.101.0)
-- ---------------------------------------------------------------------------
-- Het ontwerp van een seizoen, tot het toegepast is. Voor dit seizoen enkel wat anders is dan
-- nu; voor volgend seizoen, dat nog niet bestaat, ook de zaaluren en wat elke ploeg nodig heeft.
-- Daarom geen verwijzing naar seizoenen. `versie` telt elke wijziging: wie toepast, past toe
-- wat hij zag, ook als er iemand anders mee plant.
CREATE TABLE trainingsplannen (
  seizoen   TEXT PRIMARY KEY,
  inhoud    TEXT NOT NULL CHECK (json_valid(inhoud)),
  versie    INTEGER NOT NULL DEFAULT 1,
  gewijzigd TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- Lidgeld (C64 tot C67, 0.104.0)
-- ---------------------------------------------------------------------------
-- Het bedrag per ploeg. Wie in twee ploegen speelt, betaalt het hoogste, één keer.
CREATE TABLE lidgeld_bedragen (
  seizoen     TEXT NOT NULL,
  team_guid   TEXT NOT NULL,
  bedrag_cent INTEGER NOT NULL CHECK (bedrag_cent BETWEEN 0 AND 1000000),
  PRIMARY KEY (seizoen, team_guid)
);

-- Eén rij per lid en per seizoen. Uit `id` komt de gestructureerde mededeling: daarom wordt een nummer
-- nooit hergebruikt. Een eigen bedrag komt in de plaats van dat van de ploeg; waarom staat er bewust niet bij.
CREATE TABLE lidgelden (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id        TEXT NOT NULL,
  seizoen           TEXT NOT NULL,
  eigen_bedrag_cent INTEGER CHECK (eigen_bedrag_cent BETWEEN 0 AND 1000000),
  UNIQUE (persoon_id, seizoen),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

-- Wat er binnenkwam. `kenmerk` is een onomkeerbare vingerafdruk van een verrichting uit een bankbestand, zodat
-- dezelfde geen tweede keer telt. Naam en rekening van wie betaalde, bewaart de app niet.
CREATE TABLE lidgeld_betalingen (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  lidgeld_id  INTEGER NOT NULL,
  bedrag_cent INTEGER NOT NULL CHECK (bedrag_cent BETWEEN 1 AND 1000000),
  datum       TEXT NOT NULL,
  bron        TEXT NOT NULL CHECK (bron IN ('manueel', 'bank')),
  kenmerk     TEXT UNIQUE,
  door        TEXT,
  aangemaakt  TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (lidgeld_id) REFERENCES lidgelden (id) ON DELETE CASCADE,
  FOREIGN KEY (door) REFERENCES personen (id)
);

CREATE INDEX idx_lidgeld_betalingen_lid ON lidgeld_betalingen (lidgeld_id);
