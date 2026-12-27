-- TeamAssist 0.72.0 — een langere afwezigheid, van datum tot datum.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort 'ALLES OK' te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- faalt ('already exists'): dan is het al gebeurd.

CREATE TABLE afwezigheden (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id   TEXT NOT NULL,
  van          TEXT NOT NULL,
  tot          TEXT NOT NULL,
  reden        TEXT NOT NULL CHECK (reden IN ('ziek', 'gekwetst', 'ander')),
  toelichting  TEXT,
  door         TEXT,
  opgegeven_op TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  CHECK (tot >= van)
);
CREATE INDEX idx_afwezigheden_persoon ON afwezigheden (persoon_id, tot);

ALTER TABLE aanwezigheden ADD COLUMN afwezigheid_id INTEGER;
CREATE INDEX idx_aanwezigheden_afwezigheid ON aanwezigheden (afwezigheid_id) WHERE afwezigheid_id IS NOT NULL;
