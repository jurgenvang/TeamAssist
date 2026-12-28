-- TeamAssist 0.87.0 — vanaf welke dag een ploeg traint.
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort 'ALLES OK' te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- faalt ('duplicate column name'): dan is het al gebeurd.

ALTER TABLE teams ADD COLUMN trainingen_vanaf TEXT;
