-- TeamAssist 0.69.0 — hoeveel mails er vertrokken, en welke nog moeten.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort 'ALLES OK' te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- faalt ('already exists'): dan is het al gebeurd.

CREATE TABLE mail_teller (
  uur    TEXT PRIMARY KEY,
  aantal INTEGER NOT NULL
);

CREATE TABLE mail_wachtrij (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id TEXT,
  email      TEXT,
  onderwerp  TEXT NOT NULL,
  tekst      TEXT NOT NULL,
  html       TEXT,
  dringend   INTEGER NOT NULL DEFAULT 0 CHECK (dringend IN (0, 1)),
  geldig_tot TEXT NOT NULL,
  aangemaakt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  CHECK (persoon_id IS NOT NULL OR email IS NOT NULL)
);
