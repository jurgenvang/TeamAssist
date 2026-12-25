# TeamAssist 0.56.0 — training wijzigen en herinnering

## Eerst in D1 (databank `teamassist`), vóór de nieuwe versie live gaat

1. Staat 0.55.0 nog niet live: de controlequery uit `WIJZIGINGEN-0.55.0.md`.
2. `migratie-0.56.0.sql`, één keer:

```sql
ALTER TABLE teams ADD COLUMN herinnering_opgave INTEGER NOT NULL DEFAULT 0 CHECK (herinnering_opgave IN (0, 1));
ALTER TABLE trainingen ADD COLUMN oorspronkelijke_datum TEXT;
```

3. `schema-controle.sql`: bovenaan hoort 'ALLES OK' te staan.

De versie die nu live staat, blijft met deze twee kolommen gewoon werken.

## Eén training afgelasten of verplaatsen

- *Ploegen → Trainingen → Afgelasten of verplaatsen*. Een coach of coördinator voor zijn
  ploeg, een beheerder voor elke ploeg. Een ploegverantwoordelijke niet.
- Je ziet eerst wie bericht krijgt, wat erin staat, wie geen mailadres heeft en of de zaal
  bezet of gesloten is. Dat laatste is een waarschuwing, geen weigering: de app weet niet
  hoeveel terreinen een zaal heeft.
- Bericht aan de spelers, de meelezende ouders en de andere begeleiders.
- Naar een andere dag: de antwoorden vervallen en iedereen antwoordt opnieuw. Enkel een ander
  uur of een andere zaal: de antwoorden blijven staan.
- *Toch laten doorgaan* zet een afgelaste training terug.
- In Mijn agenda staat *afgelast* of *verplaatst van …*, met de reden.
- De reeks opnieuw genereren laat de wijziging staan.

## Herinnering

*Ploegen → Trainingen → Herinner wie nog niet antwoordde*, per ploeg, standaard uit. Om 19 uur,
op de avond voor de dag waarop het antwoorden sluit, krijgt wie niets liet weten één bericht
met alles samen, ook voor wedstrijden. Hoogstens honderd spelers per avond; zijn het er meer,
dan staat dat in het logboek.

## Rechtgezet

- De opgavetermijn sloot een uur (winter) of twee uur (zomer) te laat: het uur werd als UTC
  gelezen. Bij een termijn van één uur kon je dus nog antwoorden tot de training begon.
- Op een training die niet doorgaat, kan je niet meer antwoorden, en ze botst niet meer met
  fluiten.

## Tests

1211 tests, waarvan 28 nieuw. Rood gezien tegen 78 fouten. Nazicht in Chromium met zeven
soorten gebruikers, geen fouten.
