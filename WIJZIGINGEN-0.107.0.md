# TeamAssist 0.107.0 — de bus naar de training, en vervoer bij trainingen standaard uit

**Met SQL. In deze volgorde:** eerst `migratie-0.107.0.sql` in de D1-console van `teamassist`, dan `schema-controle.sql` (bovenaan hoort `ALLES OK`), dan pas live. De vorige versie blijft gewoon werken met dit schema. Er komen één tabel en één kolom bij, er verdwijnt niets. Een tweede keer uitvoeren geeft `duplicate column name`; dat kan geen kwaad.

## Voor een gezin
- **Heen en terug bij trainingen staat standaard uit.** Wie het wil zien, zet het aan in *Mijn voorkeuren* onder *Heen en terug naar de training*. Ieder kiest dat voor zichzelf. Ook wie het in 0.106.0 al gebruikte, begint met uit; wat afgesproken was, blijft bewaard en komt terug zodra je het aanzet. Bij wedstrijden verandert er niets.
- **Gaat je kind zelf, dan kies je er een bus van De Lijn bij.** Apart voor heen en terug, en elke week op die dag. Zoek de halte op naam en tik op de bus.
- Van een uur voor de bus tot een half uur erna zegt de kaart hoe het ermee staat: op tijd, een aantal minuten later of vroeger, of hij rijdt niet. Weet De Lijn het zelf niet, dan staat dat er ook; de app zegt nooit *op tijd* zonder live uur.
- Enkel het gezin ziet de bus en de halte.
- *Doorsturen* is weg van alle kaarten.

## Voor de club
- De bus verschijnt pas als de club een gratis sleutel van De Lijn instelt (`DELIJN_SLEUTEL`, stap voor stap in de README). Zonder sleutel staat er nergens iets over een bus, en werkt de rest gewoon.
- Is ook de sleutel voor de rijtijd ingesteld en heeft de zaal een adres, dan stelt de app haltes dicht bij de zaal voor.
- Weigert De Lijn de sleutel of zijn er te veel vragen, dan staat dat in het logboek.

## Onder de motorkap
- Naar De Lijn gaan enkel haltenummers, een datum en wat iemand als halte intikt. Nooit een naam.
- Antwoorden blijven kort bewaard: live uren één minuut, een dienstregeling zes uur.
- De bus gaat mee in de inzage en in de volledige backup, en verdwijnt met het seizoen of met de persoon.

## Nog niet nagekeken
- Met een echte sleutel van De Lijn. De koppeling is gebouwd op hun beschrijving en op voorbeelden van echte antwoorden.
- Op een echt toestel met een echt gezin.

## Tests
2095 tests. Fouten die de nieuwe tests zagen toen ze met opzet ingebouwd werden: vervoer dat aanstaat zonder dat iemand het koos; een bus die zichtbaar is voor een ander gezin, de coach of via *Aanmelden als*; een bus die De Lijn niet kent; een bus die blijft staan als een ouder brengt; *op tijd* zonder live uur; een geschrapte bus die niet als geschrapt getoond wordt; dezelfde bus die dubbel in de lijst staat; en een geweigerde sleutel die nergens te zien is.
