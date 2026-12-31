-- TeamAssist 0.100.0 - het aantal terreinen per zaal
--
-- Eén keer uitvoeren in de D1-console van `teamassist`, VOOR de nieuwe versie
-- live gaat. Daarna schema-controle.sql: bovenaan hoort ALLES OK te staan. De
-- vorige versie blijft gewoon werken met dit schema. Een tweede keer uitvoeren
-- geeft duplicate column name: dan was het al gebeurd.

ALTER TABLE zalen ADD COLUMN terreinen INTEGER CHECK (terreinen BETWEEN 1 AND 6);
