-- TeamAssist 0.103.0 - vervoer binnen het gezin, wedstrijd die niet doorgaat
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- kan geen kwaad.

CREATE TABLE IF NOT EXISTS vervoer_gezin (
  wedstrijd_id INTEGER NOT NULL,
  kind_id      TEXT NOT NULL,
  ouder_id     TEXT NOT NULL,
  aangemaakt   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (wedstrijd_id, kind_id),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE,
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

CREATE INDEX IF NOT EXISTS idx_vervoer_gezin_ouder ON vervoer_gezin (ouder_id);

CREATE TABLE IF NOT EXISTS wedstrijd_toestand (
  wedstrijd_id INTEGER PRIMARY KEY,
  wat          TEXT NOT NULL CHECK (wat IN ('weg', 'uitgesteld', 'forfait')),
  forfait_van  TEXT CHECK (forfait_van IN ('thuis', 'uit', 'beide')),
  gemeld       INTEGER NOT NULL DEFAULT 0 CHECK (gemeld IN (0, 1)),
  sinds        TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE
);
