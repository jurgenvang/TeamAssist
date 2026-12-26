-- TeamAssist 0.57.0 — de agendalink voor spelers, ouders en begeleiding.
--
-- Eén keer uitvoeren in de D1-console van `teamassist` VOOR de nieuwe versie live
-- gaat, na migratie-0.56.0.sql. Daarna schema-controle.sql: bovenaan hoort
-- 'ALLES OK' te staan. Een tweede keer uitvoeren faalt op de ALTER
-- ('duplicate column name'): dan is het al gebeurd.

ALTER TABLE personen ADD COLUMN agenda_sleutel_alles TEXT;
CREATE UNIQUE INDEX idx_personen_agenda_alles ON personen (agenda_sleutel_alles);
