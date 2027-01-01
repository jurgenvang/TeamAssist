-- TeamAssist 0.105.0 - heen en terug binnen het gezin, en zelf je andere club invullen
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Wat een gezin al had
-- aangeduid bij een wedstrijd, wordt overgenomen. De laatste opdracht zet een
-- kolom bij: wie het bestand een tweede keer uitvoert, krijgt daar de fout
-- "duplicate column name". Dat kan geen kwaad, want dan stond alles er al.

CREATE TABLE IF NOT EXISTS gezinsritten (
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

CREATE INDEX IF NOT EXISTS idx_gezinsritten_kind ON gezinsritten (kind_id);
CREATE INDEX IF NOT EXISTS idx_gezinsritten_ouder ON gezinsritten (ouder_id);

CREATE TABLE IF NOT EXISTS gezinsgewoonten (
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

CREATE INDEX IF NOT EXISTS idx_gezinsgewoonten_ouder ON gezinsgewoonten (ouder_id);

INSERT INTO gezinsritten (soort, activiteit_id, kind_id, richting, hoe, ouder_id)
SELECT 'wedstrijd', wedstrijd_id, kind_id, 'heen', 'ouder', ouder_id FROM vervoer_gezin
 WHERE NOT EXISTS (SELECT 1 FROM gezinsritten);

ALTER TABLE personen ADD COLUMN lid_club_zelf_op TEXT;
