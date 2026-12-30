-- TeamAssist 0.99.0 — blijf je volgend seizoen?
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- kan geen kwaad.

CREATE TABLE IF NOT EXISTS blijfvragen (
  seizoen      TEXT PRIMARY KEY,
  tot          TEXT NOT NULL,
  gesteld      TEXT NOT NULL DEFAULT (datetime('now')),
  herinnerd_op TEXT
);

CREATE TABLE IF NOT EXISTS blijfantwoorden (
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

CREATE INDEX IF NOT EXISTS idx_blijfantwoorden_persoon ON blijfantwoorden (persoon_id);
