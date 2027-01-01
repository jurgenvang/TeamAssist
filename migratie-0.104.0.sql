-- TeamAssist 0.104.0 - lidgeld, en Regio standaard uit
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. De laatste opdracht zet het
-- tabblad Regio uit voor wie het ooit aanzette. Aanzetten kan daarna weer bij
-- Mijn voorkeuren. Een tweede keer uitvoeren zet Regio opnieuw uit en doet
-- verder niets.

CREATE TABLE IF NOT EXISTS lidgeld_bedragen (
  seizoen     TEXT NOT NULL,
  team_guid   TEXT NOT NULL,
  bedrag_cent INTEGER NOT NULL CHECK (bedrag_cent BETWEEN 0 AND 1000000),
  PRIMARY KEY (seizoen, team_guid)
);

CREATE TABLE IF NOT EXISTS lidgelden (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id        TEXT NOT NULL,
  seizoen           TEXT NOT NULL,
  eigen_bedrag_cent INTEGER CHECK (eigen_bedrag_cent BETWEEN 0 AND 1000000),
  UNIQUE (persoon_id, seizoen),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE TABLE IF NOT EXISTS lidgeld_betalingen (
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

CREATE INDEX IF NOT EXISTS idx_lidgeld_betalingen_lid ON lidgeld_betalingen (lidgeld_id);

UPDATE personen SET verborgen_tabs = json_insert(verborgen_tabs, '$[#]', 'regio')
  WHERE verborgen_tabs LIKE '[%]' AND verborgen_tabs NOT LIKE '%"regio"%';
