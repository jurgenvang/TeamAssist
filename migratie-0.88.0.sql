-- TeamAssist 0.88.0 — alles wat goedgekeurd was, in één keer.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort 'ALLES OK' te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- faalt ('duplicate column name'): dan is het al gebeurd.

ALTER TABLE personen ADD COLUMN taal TEXT NOT NULL DEFAULT 'nl' CHECK (taal IN ('nl', 'fr', 'en'));
ALTER TABLE personen ADD COLUMN agenda_weergave TEXT NOT NULL DEFAULT 'lijst' CHECK (agenda_weergave IN ('lijst', 'week', 'maand'));
ALTER TABLE personen ADD COLUMN lid_club TEXT;
ALTER TABLE personen ADD COLUMN lid_club_bewezen_op TEXT;
ALTER TABLE personen ADD COLUMN foto_toestemming INTEGER CHECK (foto_toestemming IN (0, 1));
ALTER TABLE personen ADD COLUMN foto_op TEXT;
ALTER TABLE personen ADD COLUMN foto_door TEXT;
ALTER TABLE personen ADD COLUMN rondleiding_op TEXT;
ALTER TABLE personen ADD COLUMN diploma TEXT CHECK (diploma IN ('geen', 'initiator', 'instructeur_b', 'trainer_b', 'trainer_a'));
ALTER TABLE rollen ADD COLUMN functie TEXT CHECK (functie IN ('hoofd', 'assistent', 'geen'));
ALTER TABLE team_spelers ADD COLUMN rugnummer TEXT;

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
