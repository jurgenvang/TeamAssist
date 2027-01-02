-- TeamAssist 0.113.0 - de Youth Official Mentor
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, in één keer, VOOR de
-- nieuwe versie live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK
-- te staan. De vorige versie blijft gewoon werken met dit schema.
--
-- `rollen` wordt heropgebouwd omdat SQLite een CHECK niet kan wijzigen. Alle
-- rollen gaan mee, met hun nummer, en niets verwijst naar die tabel. Stopte het
-- halverwege (already exists)? Voer dan eerst dit uit, en begin opnieuw:
--   DROP TABLE rollen_nieuw
-- Enkel als `rollen` zelf nog bestaat.

CREATE TABLE IF NOT EXISTS officials_mentor_beschikbaarheid (
  persoon_id   TEXT NOT NULL,
  wedstrijd_id INTEGER NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('ja', 'nee')),
  gewijzigd    TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persoon_id, wedstrijd_id),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_officials_mentor_beschikbaarheid_wedstrijd ON officials_mentor_beschikbaarheid (wedstrijd_id);

CREATE TABLE IF NOT EXISTS officials_mentors (
  wedstrijd_id    INTEGER PRIMARY KEY,
  persoon_id      TEXT NOT NULL,
  toegewezen_door TEXT,
  toegewezen_op   TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (wedstrijd_id) REFERENCES wedstrijden (id) ON DELETE CASCADE,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX IF NOT EXISTS idx_officials_mentors_persoon ON officials_mentors (persoon_id);

CREATE TABLE IF NOT EXISTS officials_mentor_verwerkt (
  wedstrijd_guid TEXT NOT NULL,
  persoon_id     TEXT NOT NULL,
  maand          TEXT NOT NULL,
  tarief_cent    INTEGER NOT NULL,
  aantal         INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (wedstrijd_guid, persoon_id, maand)
);

INSERT OR IGNORE INTO officials_categorieen (code, label, groep, tarief_cent, auto_scope, volgorde)
VALUES ('MENTOR', 'Mentor', 'MENTOR', 0, 0, 900);

CREATE TABLE rollen_nieuw (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id TEXT NOT NULL,
  rol        TEXT NOT NULL
             CHECK (rol IN ('ADMIN', 'ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'MENTOR', 'BACKUP', 'COORD', 'COACH', 'PLOEGV')),
  team_guid  TEXT,
  seizoen    TEXT,
  bron       TEXT NOT NULL DEFAULT 'club' CHECK (bron IN ('club', 'vbl')),
  aangemaakt TEXT NOT NULL DEFAULT (datetime('now')),
  functie    TEXT CHECK (functie IN ('hoofd', 'assistent', 'geen')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  CHECK (
    (rol IN ('ADMIN', 'ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'MENTOR', 'BACKUP') AND team_guid IS NULL AND seizoen IS NULL)
    OR
    (rol IN ('COORD', 'COACH', 'PLOEGV') AND team_guid IS NOT NULL AND seizoen IS NOT NULL)
  )
);

INSERT INTO rollen_nieuw (id, persoon_id, rol, team_guid, seizoen, bron, aangemaakt, functie)
SELECT id, persoon_id, rol, team_guid, seizoen, bron, aangemaakt, functie FROM rollen;

DROP TABLE rollen;
ALTER TABLE rollen_nieuw RENAME TO rollen;

CREATE UNIQUE INDEX idx_rollen_uniek
  ON rollen (persoon_id, rol, ifnull(team_guid, ''), ifnull(seizoen, ''));
CREATE INDEX idx_rollen_persoon ON rollen (persoon_id);
