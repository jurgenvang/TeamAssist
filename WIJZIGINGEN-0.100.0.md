# TeamAssist 0.100.0 — terreinen per zaal, duidelijkere meldingen en één breedte

**Met SQL. In deze volgorde:** eerst `migratie-0.100.0.sql` in de D1-console van `teamassist`, dan `schema-controle.sql` (bovenaan hoort `ALLES OK`), dan pas live. De vorige versie blijft gewoon werken met dit schema. Er komt één kolom bij, er verdwijnt niets.

## Zaalbeheer
- **Het aantal terreinen per zaal**, te kiezen in de lijst van alle zalen. Elk blok krijgt dat aantal, dit seizoen en later. Een blok waar iets anders staat, blijft.
- Is het op een bepaald uur anders, kies het dan bij dat blok, onder **Uur en terreinen wijzigen**.
- Blokken die elkaar overlappen, tellen niet meer op boven het aantal van de zaal. De waarschuwing dat alles bezet is, en *Uren per maand*, kloppen dan.
- In het zaaluren-sjabloon mag de kolom *terreinen* leeg blijven: dan telt het aantal van de zaal.

## Meldingen
- Wat er na een tik gebeurt, staat **onderaan het scherm waar je bezig bent**. De pagina springt niet meer naar boven. Gelukt verdwijnt vanzelf of als je verder tikt, een fout blijft staan.
- Geen groen vinkje meer bij *Er is nog niets gewijzigd*, en gewone woorden in plaats van *modus uit*.

## Agenda en ploeg
- **Hersteld:** een tik op *Programma*, *Spelers*, *Bericht* of *Instellingen* bij een ploeg opende sinds 0.97.0 ook het deelvenster van je telefoon.
- *Delen* heet **doorsturen**. Op een computer zegt de app dat ploeg, uur en zaal gekopieerd zijn.
- Het label *Eerstvolgende* is weg: de lijst begint er al mee, onder *Vandaag* of *Morgen*.
- **Vervoer**: een korte samenvatting (*Jij rijdt · 2 plaatsen vrij*), en een rood kruisje om iemand weg te halen.
- Het icoon van DWF/aantekenaar is een liggende tablet.
- Bij *YO* staat voor welk kind je invult, ook als er maar één is.

## Op een computer
- Elk scherm is even breed, dus menu en balk blijven staan.

Tests: gezien dat ze falen als de blokken niet volgen, als een afwijkend blok of een vorig seizoen mee verandert, als overlappende blokken weer optellen, als een onderdeel van een ploeg het deelvenster opent, als een melding een vinkje krijgt terwijl er niets gebeurde of niet weggaat, en als één scherm smaller is dan de rest (dat laatste in het nazicht).
