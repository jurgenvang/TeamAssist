-- TeamAssist 0.107.0 - de bus naar de training, en vervoer bij trainingen standaard uit
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. De laatste opdracht zet een
-- kolom bij: wie het bestand een tweede keer uitvoert, krijgt daar de fout
-- "duplicate column name". Dat kan geen kwaad, want dan stond alles er al.

CREATE TABLE IF NOT EXISTS gezinsbussen (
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

ALTER TABLE personen ADD COLUMN vervoer_training INTEGER NOT NULL DEFAULT 0 CHECK (vervoer_training IN (0, 1));
