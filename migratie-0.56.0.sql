-- TeamAssist 0.56.0 — een training verplaatsen, en de herinnering voor de aanwezigheid.
--
-- Eén keer uitvoeren in de D1-console van `teamassist` VOOR de nieuwe versie live
-- gaat, daarna schema-controle.sql: bovenaan hoort 'ALLES OK' te staan. Geen
-- heropbouw: twee kolommen erbij. Een tweede keer uitvoeren faalt op de eerste
-- ALTER ('duplicate column name'): dan is het al gebeurd.

ALTER TABLE teams ADD COLUMN herinnering_opgave INTEGER NOT NULL DEFAULT 0 CHECK (herinnering_opgave IN (0, 1));
ALTER TABLE trainingen ADD COLUMN oorspronkelijke_datum TEXT;
