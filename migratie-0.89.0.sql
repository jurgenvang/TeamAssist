-- TeamAssist 0.89.0 — terreinen per zaalblok, en meldingen over de app.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- faalt (duplicate column name): dan is het al gebeurd.

ALTER TABLE zaal_blokken ADD COLUMN terreinen INTEGER NOT NULL DEFAULT 1 CHECK (terreinen BETWEEN 1 AND 6);

CREATE TABLE app_meldingen (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  soort       TEXT NOT NULL CHECK (soort IN ('probleem', 'idee')),
  titel       TEXT NOT NULL,
  uitleg      TEXT NOT NULL,
  gebeurd     TEXT,
  belang      INTEGER NOT NULL CHECK (belang BETWEEN 1 AND 3),
  scherm      TEXT,
  versie      TEXT,
  toestel     TEXT,
  rol         TEXT,
  persoon_id  TEXT,
  status      TEXT NOT NULL DEFAULT 'nieuw' CHECK (status IN ('nieuw', 'bekeken', 'gepland', 'klaar', 'niet')),
  prioriteit  TEXT CHECK (prioriteit IN ('must', 'should', 'could', 'wont')),
  antwoord    TEXT,
  aangemaakt  TEXT NOT NULL DEFAULT (datetime('now')),
  gewijzigd   TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_app_meldingen_status ON app_meldingen (status, id);
CREATE INDEX idx_app_meldingen_persoon ON app_meldingen (persoon_id);
