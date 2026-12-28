-- TeamAssist 0.82.0 — het uur van afspraak bij een wedstrijd, en de rijtijd.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort 'ALLES OK' te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- faalt ('duplicate column name'): dan is het al gebeurd.

ALTER TABLE teams ADD COLUMN afspraak_minuten INTEGER NOT NULL DEFAULT 45 CHECK (afspraak_minuten BETWEEN 0 AND 180);

CREATE TABLE reistijden (
  acc_guid  TEXT PRIMARY KEY,
  naam      TEXT,
  club_guid TEXT,
  adres     TEXT,
  lon       REAL,
  lat       REAL,
  minuten   INTEGER CHECK (minuten BETWEEN 0 AND 600),
  bron      TEXT NOT NULL DEFAULT 'dienst' CHECK (bron IN ('dienst', 'club')),
  vanaf     TEXT,
  gezocht   TEXT,
  melding   TEXT
);
