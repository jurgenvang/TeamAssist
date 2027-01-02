-- TeamAssist 0.108.0 - e-mail en gsm laten bevestigen, en aanmelden met een code per sms
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. De laatste opdracht zet een
-- kolom bij: wie het bestand een tweede keer uitvoert, krijgt daar de fout
-- "duplicate column name". Dat kan geen kwaad, want dan stond alles er al.
-- Wie zich al aanmeldde met het adres op zijn fiche, geldt meteen als bevestigd.

CREATE TABLE IF NOT EXISTS gsmcodes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  gsm         TEXT NOT NULL,
  doel        TEXT NOT NULL CHECK (doel IN ('aanmelden', 'bevestigen')),
  persoon_id  TEXT,
  poging_hash TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  pogingen    INTEGER NOT NULL DEFAULT 0,
  gemaakt     TEXT NOT NULL DEFAULT (datetime('now')),
  geldig_tot  TEXT NOT NULL,
  FOREIGN KEY (persoon_id) REFERENCES personen (id)
);

CREATE INDEX IF NOT EXISTS idx_gsmcodes_poging ON gsmcodes (poging_hash);

CREATE TABLE IF NOT EXISTS contactbewijzen (
  persoon_id    TEXT NOT NULL,
  soort         TEXT NOT NULL CHECK (soort IN ('email', 'gsm')),
  waarde        TEXT NOT NULL,
  stand         TEXT NOT NULL CHECK (stand IN ('gevraagd', 'ja', 'nee')),
  gevraagd_op   TEXT,
  gevraagd_door TEXT,
  beantwoord_op TEXT,
  link_hash     TEXT UNIQUE,
  geldig_tot    TEXT,
  PRIMARY KEY (persoon_id, soort),
  FOREIGN KEY (persoon_id) REFERENCES personen (id),
  FOREIGN KEY (gevraagd_door) REFERENCES personen (id)
);

INSERT OR IGNORE INTO contactbewijzen (persoon_id, soort, waarde, stand, beantwoord_op)
  SELECT p.id, 'email', lower(p.email), 'ja', a.laatste_aanmelding
    FROM accounts a JOIN personen p ON p.id = a.persoon_id WHERE lower(a.email) = lower(p.email);

ALTER TABLE personen ADD COLUMN taal_gekozen INTEGER NOT NULL DEFAULT 0 CHECK (taal_gekozen IN (0, 1));
