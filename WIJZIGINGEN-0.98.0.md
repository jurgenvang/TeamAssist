# TeamAssist 0.98.0 — vragen beantwoorden, Face ID, zaaluren en de U10

**Met SQL. In deze volgorde:**
1. `migratie-0.98.0.sql` in de D1-console van `teamassist`.
2. `schema-controle.sql`: bovenaan hoort `ALLES OK`. De vorige versie werkt gewoon door met dit schema.
3. De nieuwe versie live zetten.

## Iedereen
- **Aanmelden met Face ID of een vingerafdruk**: instellen bij *Mijn gegevens*, per toestel. De code uit de mail blijft werken. Je gezicht of vingerafdruk verlaat je toestel niet (C61).
- Een antwoord op je vraag aan de club staat in de app, naast je vraag (S81).
- Het aanmeldscherm staat nu ook volledig in het Frans en het Engels.

## Coach
- Voeg je een training toe of verplaats je ze, dan zie je meteen welke zaaluren nog vrij zijn, die dag en de zes erna. Eén tik vult het uur en de zaal in (C60).
- **Wisselschema U10**, bij de aanwezigheid van een wedstrijd: het slangensysteem van de bond, met één vervanging per quarter. Werkt zonder internet en is af te drukken (C56).

## Beheer
- **Vragen aan de club**, bij *Dagelijks beheer*: antwoord in de app. De andere beheerders zien dat het gebeurd is (S81).
- **Uren per maand**, bij *Zaalbeheer*: gehuurd, gebruikt en leeg per zaal, ook als bestand voor Excel (C59).
- **Voor Give & Go**, bij *Cijfers*: trainingen per week, meisjesploegen, diploma's en nieuwe spelers vanaf U14 (C57).

## Goed om te weten
- Een sleutel voor Face ID hoort bij het adres van de app. Verhuist de app naar een ander adres, dan stelt iedereen het opnieuw in.
- *Uren per maand* klopt enkel als de blokken en het aantal terreinen bij de zalen juist ingevuld zijn.

## Nagekeken
- Alle 1901 tests zijn groen. De nieuwe schermen zijn in de browser bekeken op telefoon en computer, licht en donker, en het aanmelden met een nagemaakt toestel.
- **Niet geprobeerd op een echte telefoon:** Face ID en een vingerafdruk.
