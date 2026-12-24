-- TeamAssist 0.51.0 — aanmelden als iemand anders (T12).
--
-- Eén keer uitvoeren in de D1-console VOOR de nieuwe versie live gaat, daarna
-- schema-controle.sql: bovenaan hoort 'ALLES OK' te staan. Geen heropbouw: drie
-- kolommen erbij. Een tweede keer uitvoeren faalt op de eerste ALTER
-- ('duplicate column name'): dan is het al gebeurd.

ALTER TABLE personen ADD COLUMN aanmelden_als INTEGER NOT NULL DEFAULT 0 CHECK (aanmelden_als IN (0, 1));
ALTER TABLE personen ADD COLUMN is_testpersoon INTEGER NOT NULL DEFAULT 0 CHECK (is_testpersoon IN (0, 1));
ALTER TABLE berichten ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1));
