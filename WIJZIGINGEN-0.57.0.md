# TeamAssist 0.57.0 — agendalink voor iedereen, overzicht per speler

## Eerst in D1 (databank `teamassist`), vóór de nieuwe versie live gaat

1. De stappen van 0.55.0 (controlequery) en 0.56.0 (`migratie-0.56.0.sql`), als die nog niet gebeurd zijn.
2. `migratie-0.57.0.sql`, één keer:

```sql
ALTER TABLE personen ADD COLUMN agenda_sleutel_alles TEXT;
CREATE UNIQUE INDEX idx_personen_agenda_alles ON personen (agenda_sleutel_alles);
```

3. `schema-controle.sql`: bovenaan hoort 'ALLES OK' te staan.

## Agendalink

- *Mijn voorkeuren → Mijn agenda in je eigen agenda-app → Link tonen*. Voor spelers, ouders en
  begeleiding: alles uit Mijn agenda, ook van de kinderen en de begeleide ploegen.
- Dezelfde training van twee kinderen is één afspraak, met beide voornamen.
- Afgelast: de afspraak blijft staan met AFGELAST ervoor en houdt je agenda vrij.
- Er staat nooit in of waarom iemand afwezig of uitgesloten is.
- Wie geen coach meer is, ziet die ploeg bij de volgende ophaling niet meer.
- De bestaande link van de officials blijft werken en heet nu *Agendalink enkel voor fluiten*.

## Overzicht per speler

*Ploegen → Trainingen → Overzicht per speler*, voor de begeleiding: hoe vaak kwam elke speler,
naar training en naar wedstrijden. De vaststelling telt, anders de opgave. Weet de app niets,
dan staat er 'niets ingevuld', nooit afwezig. Afgelast, forfait, uitgesloten en niet
geselecteerd tellen niet als afwezig. Redenen staan er niet in.

## Rechtgezet

De fiche van een persoon gaf de sleutel van diens agendalink mee aan een beheerder. Niet meer.

## Tests

1225 tests, waarvan 14 nieuw. Rood gezien tegen 48 fouten. Nazicht in Chromium als coach,
ouder en beheerder, zonder fouten.
