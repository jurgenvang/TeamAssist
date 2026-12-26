-- TeamAssist 0.64.0 — de rol BACKUP, en de lijst van gewiste personen.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, in één keer, VOOR de
-- nieuwe versie live gaat. Daarna schema-controle.sql: bovenaan hoort 'ALLES OK'
-- te staan. De vorige versie blijft gewoon werken met dit schema.
--
-- `rollen` wordt heropgebouwd omdat SQLite een CHECK niet kan wijzigen. Alle
-- rollen gaan mee, met hun nummer, en niets verwijst naar die tabel. Een tweede
-- keer uitvoeren faalt op de eerste regel ('already exists'): dan is het al
-- gebeurd.

CREATE TABLE gewiste_personen (
  id       TEXT PRIMARY KEY,
  gewist_op TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE rollen_nieuw (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  persoon_id TEXT NOT NULL,
  rol        TEXT NOT NULL
             CHECK (rol IN ('ADMIN', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'BACKUP', 'COORD', 'COACH', 'PLOEGV')),
  team_guid  TEXT,
  seizoen    TEXT,
  bron       TEXT NOT NULL DEFAULT 'club' CHECK (bron IN ('club', 'vbl')),
  aangemaakt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  CHECK (
    (rol IN ('ADMIN', 'FINADM', 'YOADM', 'YO', 'YOPLUS', 'BACKUP') AND team_guid IS NULL AND seizoen IS NULL)
    OR
    (rol IN ('COORD', 'COACH', 'PLOEGV') AND team_guid IS NOT NULL AND seizoen IS NOT NULL)
  )
);

INSERT INTO rollen_nieuw (id, persoon_id, rol, team_guid, seizoen, bron, aangemaakt)
SELECT id, persoon_id, rol, team_guid, seizoen, bron, aangemaakt FROM rollen;

DROP TABLE rollen;
ALTER TABLE rollen_nieuw RENAME TO rollen;

CREATE UNIQUE INDEX idx_rollen_uniek
  ON rollen (persoon_id, rol, ifnull(team_guid, ''), ifnull(seizoen, ''));
CREATE INDEX idx_rollen_persoon ON rollen (persoon_id);
