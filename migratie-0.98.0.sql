-- TeamAssist 0.98.0 — vragen aan de club beantwoorden, en aanmelden met Face ID of een vingerafdruk.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- kan geen kwaad.

CREATE TABLE IF NOT EXISTS clubvragen (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  soort         TEXT NOT NULL DEFAULT 'vraag' CHECK (soort IN ('vraag', 'gegevens')),
  persoon_id    TEXT NOT NULL,
  over_id       TEXT,
  tekst         TEXT NOT NULL,
  aangemaakt    TEXT NOT NULL DEFAULT (datetime('now')),
  antwoord      TEXT,
  afgehandeld_door TEXT,
  afgehandeld_op TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (over_id) REFERENCES personen (id),
  FOREIGN KEY (afgehandeld_door) REFERENCES personen (id)
);

CREATE TABLE IF NOT EXISTS passkeys (
  id              TEXT PRIMARY KEY,
  persoon_id      TEXT NOT NULL,
  email           TEXT NOT NULL,
  sleutel         TEXT NOT NULL,
  alg             INTEGER NOT NULL CHECK (alg IN (-7, -257)),
  teller          INTEGER NOT NULL DEFAULT 0,
  toestel         TEXT,
  sessie_id       TEXT,
  gemaakt         TEXT NOT NULL DEFAULT (datetime('now')),
  laatst_gebruikt TEXT,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE TABLE IF NOT EXISTS passkey_uitdagingen (
  hash       TEXT PRIMARY KEY,
  persoon_id TEXT,
  geldig_tot TEXT NOT NULL,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX IF NOT EXISTS idx_clubvragen_open ON clubvragen (id) WHERE afgehandeld_op IS NULL;
CREATE INDEX IF NOT EXISTS idx_clubvragen_persoon ON clubvragen (persoon_id);
CREATE INDEX IF NOT EXISTS idx_passkeys_persoon ON passkeys (persoon_id);
