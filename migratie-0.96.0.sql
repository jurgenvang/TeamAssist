-- TeamAssist 0.96.0 — aanmelden in eigen beheer, en indexen zodat de databank minder leest.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- kan geen kwaad.

CREATE TABLE IF NOT EXISTS sessies (
  id            TEXT PRIMARY KEY,
  sleutel_hash  TEXT NOT NULL UNIQUE,
  email         TEXT NOT NULL,
  persoon_id    TEXT,
  toestel       TEXT,
  push_endpoint TEXT,
  gemaakt       TEXT NOT NULL DEFAULT (datetime('now')),
  laatst_gezien TEXT NOT NULL DEFAULT (datetime('now')),
  geldig_tot    TEXT NOT NULL,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE TABLE IF NOT EXISTS aanmeldcodes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL,
  doel        TEXT NOT NULL CHECK (doel IN ('aanmelden', 'adres')),
  persoon_id  TEXT,
  poging_hash TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  link_hash   TEXT UNIQUE,
  pogingen    INTEGER NOT NULL DEFAULT 0,
  gemaakt     TEXT NOT NULL DEFAULT (datetime('now')),
  geldig_tot  TEXT NOT NULL,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX IF NOT EXISTS idx_sessies_persoon ON sessies (persoon_id);
CREATE INDEX IF NOT EXISTS idx_aanmeldcodes_poging ON aanmeldcodes (poging_hash);
CREATE INDEX IF NOT EXISTS idx_logboek_wat ON logboek (wat, tijdstip);
CREATE INDEX IF NOT EXISTS idx_logboek_open ON logboek (soort) WHERE afgehandeld = 0;
CREATE INDEX IF NOT EXISTS idx_aanwezigheden_team ON aanwezigheden (team_guid, seizoen);
CREATE INDEX IF NOT EXISTS idx_wedstrijdtaken_wedstrijd ON wedstrijdtaken (wedstrijd_id, persoon_id);
