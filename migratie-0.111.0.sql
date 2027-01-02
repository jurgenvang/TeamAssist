-- TeamAssist 0.111.0 - heen en terug naar de training: een andere zaal is een ander moment
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Wat een gezin al koos, gaat
-- mee, met de zaal waar de volgende training op die dag doorgaat. Zet de versie er
-- kort na live: wat een gezin intussen nog kiest, gaat niet mee. Een tweede keer
-- uitvoeren verandert niets zodra er iets in de nieuwe tabellen staat.

CREATE TABLE IF NOT EXISTS gezinsmomenten (
  kind_id   TEXT NOT NULL,
  team_guid TEXT NOT NULL,
  seizoen   TEXT NOT NULL,
  weekdag   INTEGER NOT NULL CHECK (weekdag BETWEEN 1 AND 7),
  zaal      TEXT NOT NULL,
  richting  TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  hoe       TEXT NOT NULL CHECK (hoe IN ('voet', 'ouder', 'ander')),
  ouder_id  TEXT,
  PRIMARY KEY (kind_id, team_guid, seizoen, weekdag, zaal, richting),
  CHECK ((hoe = 'ouder') = (ouder_id IS NOT NULL)),
  FOREIGN KEY (kind_id) REFERENCES personen (id),
  FOREIGN KEY (ouder_id) REFERENCES personen (id)
);

CREATE INDEX IF NOT EXISTS idx_gezinsmomenten_ouder ON gezinsmomenten (ouder_id);

CREATE TABLE IF NOT EXISTS gezinsmomentbussen (
  kind_id      TEXT NOT NULL,
  team_guid    TEXT NOT NULL,
  seizoen      TEXT NOT NULL,
  weekdag      INTEGER NOT NULL CHECK (weekdag BETWEEN 1 AND 7),
  zaal         TEXT NOT NULL,
  richting     TEXT NOT NULL CHECK (richting IN ('heen', 'terug')),
  halte        TEXT NOT NULL CHECK (length(halte) = 6),
  halte_naam   TEXT NOT NULL,
  lijn         INTEGER NOT NULL,
  lijn_richting TEXT NOT NULL CHECK (lijn_richting IN ('HEEN', 'TERUG')),
  lijn_publiek TEXT NOT NULL,
  bestemming   TEXT,
  uur          TEXT NOT NULL CHECK (length(uur) = 5),
  PRIMARY KEY (kind_id, team_guid, seizoen, weekdag, zaal, richting),
  FOREIGN KEY (kind_id) REFERENCES personen (id)
);

INSERT INTO gezinsmomenten (kind_id, team_guid, seizoen, weekdag, zaal, richting, hoe, ouder_id)
SELECT kind_id, team_guid, seizoen, weekdag, zaal, richting, CASE WHEN hoe IN ('fiets', 'bus') THEN 'voet' ELSE hoe END, ouder_id
  FROM (SELECT g.*, (SELECT coalesce(t.zaal_id, t.locatie_tekst, '') FROM trainingen t
           WHERE t.team_guid = g.team_guid AND t.seizoen = g.seizoen AND t.datum >= date('now') AND (strftime('%w', t.datum) + 6) % 7 + 1 = g.weekdag
           ORDER BY t.handmatig_gewijzigd, t.datum LIMIT 1) AS zaal FROM gezinsgewoonten g)
 WHERE zaal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gezinsmomenten);

INSERT INTO gezinsmomentbussen (kind_id, team_guid, seizoen, weekdag, zaal, richting, halte, halte_naam, lijn, lijn_richting, lijn_publiek, bestemming, uur)
SELECT kind_id, team_guid, seizoen, weekdag, zaal, richting, halte, halte_naam, lijn, lijn_richting, lijn_publiek, bestemming, uur
  FROM (SELECT g.*, (SELECT coalesce(t.zaal_id, t.locatie_tekst, '') FROM trainingen t
           WHERE t.team_guid = g.team_guid AND t.seizoen = g.seizoen AND t.datum >= date('now') AND (strftime('%w', t.datum) + 6) % 7 + 1 = g.weekdag
           ORDER BY t.handmatig_gewijzigd, t.datum LIMIT 1) AS zaal FROM gezinsbussen g)
 WHERE zaal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gezinsmomentbussen);
