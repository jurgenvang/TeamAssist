-- TeamAssist 0.50.0 — de eigen aanduidingen van de bond (V43).
--
-- Eén keer uitvoeren in de D1-console VOOR de nieuwe versie live gaat, daarna
-- schema-controle.sql: bovenaan hoort 'ALLES OK' te staan. Geen heropbouw:
-- twee kolommen en twee tabellen erbij. Een tweede keer uitvoeren faalt op de
-- eerste ALTER ('duplicate column name'): dan is het al gebeurd.

ALTER TABLE officials_voorkeuren ADD COLUMN bond_naam TEXT;
ALTER TABLE officials_voorkeuren ADD COLUMN bond_agenda INTEGER NOT NULL DEFAULT 1 CHECK (bond_agenda IN (0, 1));

CREATE TABLE IF NOT EXISTS officials_vbl_clubs (
  guid       TEXT PRIMARY KEY,
  geprobeerd TEXT
);

CREATE TABLE IF NOT EXISTS officials_vbl_aanduidingen (
  guid       TEXT NOT NULL,
  persoon_id TEXT NOT NULL,
  club       TEXT,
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

CREATE INDEX IF NOT EXISTS idx_officials_vbl_aanduidingen_persoon ON officials_vbl_aanduidingen (persoon_id, datum);
