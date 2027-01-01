-- TeamAssist 0.106.0 - een standaard voor heen en terug naar de training
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- kan geen kwaad: dan verandert er niets.

CREATE TABLE IF NOT EXISTS gezinsstandaard (
  kind_id  TEXT NOT NULL,
  richting TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  hoe      TEXT NOT NULL CHECK (hoe IN ('voet', 'ouder', 'ander')),
  ouder_id TEXT,
  PRIMARY KEY (kind_id, richting),
  CHECK ((hoe = 'ouder') = (ouder_id IS NOT NULL)),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

CREATE INDEX IF NOT EXISTS idx_gezinsstandaard_ouder ON gezinsstandaard (ouder_id);
