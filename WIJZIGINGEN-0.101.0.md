# TeamAssist 0.101.0 — trainingen plannen op een raster

**Met SQL. In deze volgorde:** eerst `migratie-0.101.0.sql` in de D1-console van `teamassist`, dan `schema-controle.sql` (bovenaan hoort `ALLES OK`), dan pas live. De vorige versie blijft gewoon werken met dit schema. Er komen twee kolommen en één tabel bij, er verdwijnt niets.

## Trainingen plannen (Beheer)
- Een raster met alle zaaluren: zalen onder elkaar, dagen naast elkaar. De blokken en trainingen van nu staan er al in.
- Per ploeg kies je hoeveel keer per week (standaard twee) en hoelang (standaard anderhalf uur). Elke training die nog mist, is een blokje.
- **Sleep een ploeg naar een blok**, met de muis of met een vinger (even drukken). Tikken kan ook: ploeg, dan blok. De training begint op het eerste vrije uur; daarna kan je het uur wijzigen.
- Staan er meer ploegen samen dan er terreinen zijn, dan zegt het blok dat. Het mag, als ze een terrein delen. Een ploeg die dan al traint, kan niet.
- Het is een ontwerp tot je toepast. Verschillende clubbeheerders kunnen eraan verder werken, en leden zien er niets van.
- **Nakijken en toepassen** toont per ploeg wat er verandert en vanaf welke dag. Antwoorden verhuizen mee als een ploeg op dezelfde dag blijft trainen. Er vertrekt geen bericht.
- **Volgend seizoen voorbereiden** kan nu al, vertrekkend van dit jaar, met eigen zaaluren. Dat staat in een andere kleur. Toepassen kan pas als dat seizoen gestart is.

## Seizoen
- Het seizoen staat voor iedereen in de balk bovenaan, naast de clubnaam. Op een heel smalle telefoon is daar geen plaats voor.
- Bij *Zaalbeheer* staat het seizoen in de titel.

## Hersteld
- *Zaalbeheer* schoof op een telefoon opzij als een blok met veel terreinen meerdere ploegen had.

Tests: gezien dat ze falen als een ploeg twee keer tegelijk kan trainen, als een volzet blok te vol heet, als het ontwerp van een ander verloren gaat, als toepassen twee keer telt of zonder overzicht schrijft, als antwoorden niet mee verhuizen, als de voorbereiding een knop om toe te passen krijgt of iets van dit seizoen wijzigt, en als de geplande zaaluren bij het starten van het seizoen niet meekomen.
