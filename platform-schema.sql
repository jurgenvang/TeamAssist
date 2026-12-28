-- TeamAssist — de centrale databank van het platform (S32, 0.86.0).
--
-- Eén keer uitvoeren in een NIEUWE databank `teamassist-platform`, niet in die van een
-- club. Vul onderaan eerst je eigen adres in, in kleine letters.
--
-- Hier staan geen leden en geen gegevens van clubs: enkel wie het platform beheert,
-- wat hij deed, en hoeveel mails alle clubs samen verstuurden.

CREATE TABLE beheerders (
  email        TEXT PRIMARY KEY CHECK (email = lower(trim(email)) AND instr(email, '@') > 1),
  toegevoegd   TEXT NOT NULL DEFAULT (datetime('now')),
  -- Eén aanmeldlink per minuut, zoals bij een lid.
  laatste_link TEXT
);

-- Zelfde namen als in de databank van een club: src/lib/maildienst.js telt met dezelfde
-- opdrachten, hier of daar.
CREATE TABLE instellingen (
  sleutel   TEXT PRIMARY KEY,
  waarde    TEXT,
  gewijzigd TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE mail_teller (
  uur    TEXT PRIMARY KEY,
  aantal INTEGER NOT NULL
);

CREATE TABLE logboek (
  id       INTEGER PRIMARY KEY,
  tijdstip TEXT NOT NULL DEFAULT (datetime('now')),
  wie      TEXT NOT NULL,
  club     TEXT,
  wat      TEXT NOT NULL,
  details  TEXT
);

INSERT INTO instellingen (sleutel, waarde) VALUES ('mail_daggrens', '100');

INSERT INTO beheerders (email) VALUES ('VUL-HIER-JE-ADRES-IN');
