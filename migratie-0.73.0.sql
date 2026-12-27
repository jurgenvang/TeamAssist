-- TeamAssist 0.73.0 — het eigen account bij Basketbal Vlaanderen, versleuteld, en de
-- dagelijkse controle van wat de bond teruggeeft.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, na migratie-0.72.0.sql en
-- VOOR de nieuwe versie live gaat. Daarna schema-controle.sql: bovenaan hoort
-- 'ALLES OK' te staan. De vorige versie blijft gewoon werken met dit schema. Een
-- tweede keer uitvoeren faalt ('already exists'): dan is het al gebeurd.

CREATE TABLE bond_accounts (
  persoon_id   TEXT PRIMARY KEY,
  versleuteld  TEXT NOT NULL,
  getest_op    TEXT NOT NULL DEFAULT (datetime('now')),
  geweigerd_op TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE TABLE bond_controles (
  oproep   TEXT PRIMARY KEY,
  stand    TEXT NOT NULL,
  melding  TEXT,
  dagen    INTEGER NOT NULL DEFAULT 0,
  gemeld   INTEGER NOT NULL DEFAULT 0,
  vorm     TEXT NOT NULL,
  tijdstip TEXT NOT NULL DEFAULT (datetime('now'))
);
