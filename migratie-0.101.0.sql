-- TeamAssist 0.101.0 - trainingen plannen
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- geeft duplicate column name: dan was het al gebeurd.

ALTER TABLE teams ADD COLUMN trainingen_per_week INTEGER NOT NULL DEFAULT 2 CHECK (trainingen_per_week BETWEEN 0 AND 7);
ALTER TABLE teams ADD COLUMN training_minuten INTEGER NOT NULL DEFAULT 90 CHECK (training_minuten BETWEEN 30 AND 240);

CREATE TABLE IF NOT EXISTS trainingsplannen (
  seizoen   TEXT PRIMARY KEY,
  inhoud    TEXT NOT NULL CHECK (json_valid(inhoud)),
  versie    INTEGER NOT NULL DEFAULT 1,
  gewijzigd TEXT NOT NULL DEFAULT (datetime('now'))
);
