-- TeamAssist 0.93.0 — nota van de coach, verstuurde berichten, inschrijven, ploegindeling.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- faalt (duplicate column name): dan is het al gebeurd.

ALTER TABLE berichten ADD COLUMN activiteit TEXT;
ALTER TABLE mail_wachtrij ADD COLUMN antwoord_aan TEXT;
ALTER TABLE mededelingen ADD COLUMN ploegen TEXT;
ALTER TABLE activiteiten ADD COLUMN plaatsen INTEGER CHECK (plaatsen BETWEEN 1 AND 1000);
ALTER TABLE activiteiten ADD COLUMN inschrijven_tot TEXT;
ALTER TABLE activiteiten ADD COLUMN prijs TEXT;

-- ---------------------------------------------------------------------------
-- Een nota van de coach bij een training of wedstrijd (S52, 0.93.0)
-- ---------------------------------------------------------------------------
-- Staat in de agenda van de ploeg, zonder dat er een bericht vertrekt. Niet in
-- `trainingen.opmerking`: daar staat waarom een training niet doorgaat.
CREATE TABLE activiteit_notas (
  soort         TEXT NOT NULL CHECK (soort IN ('training', 'wedstrijd')),
  activiteit_id INTEGER NOT NULL,
  tekst         TEXT NOT NULL,
  door          TEXT,
  gewijzigd     TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (soort, activiteit_id),
  FOREIGN KEY (door) REFERENCES personen (id)
);

-- ---------------------------------------------------------------------------
-- Wat de begeleiding aan een ploeg stuurde (S57, 0.93.0)
-- ---------------------------------------------------------------------------
-- Om na te lezen en opnieuw te gebruiken, door de hele begeleiding. De opkuis wist
-- het samen met het vorige seizoen.
CREATE TABLE ploegberichten (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  team_guid  TEXT NOT NULL,
  seizoen    TEXT NOT NULL,
  persoon_id TEXT,
  groep      TEXT NOT NULL,
  onderwerp  TEXT NOT NULL,
  tekst      TEXT NOT NULL,
  dringend   INTEGER NOT NULL DEFAULT 0 CHECK (dringend IN (0, 1)),
  ontvangers INTEGER NOT NULL DEFAULT 0,
  verstuurd  TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX idx_ploegberichten_team ON ploegberichten (team_guid, seizoen, id);

-- ---------------------------------------------------------------------------
-- De ploegindeling van volgend seizoen (C45, 0.93.0)
-- ---------------------------------------------------------------------------
-- Een voorbereiding: de ploegen van volgend seizoen bestaan bij de bond nog niet.
-- Zolang `bekend_op` leeg is, ziet enkel wie eraan werkt wie er in de ploeg staat.
CREATE TABLE indeling_ploegen (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  seizoen   TEXT NOT NULL,
  naam      TEXT NOT NULL,
  bekend_op TEXT,
  UNIQUE (seizoen, naam)
);

CREATE TABLE indeling_spelers (
  seizoen    TEXT NOT NULL,
  persoon_id TEXT NOT NULL,
  ploeg_id   INTEGER NOT NULL,
  door       TEXT,
  gewijzigd  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (seizoen, persoon_id),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (ploeg_id) REFERENCES indeling_ploegen (id) ON DELETE CASCADE,
  FOREIGN KEY (door) REFERENCES personen (id)
);

CREATE INDEX idx_indeling_spelers_ploeg ON indeling_spelers (ploeg_id);
