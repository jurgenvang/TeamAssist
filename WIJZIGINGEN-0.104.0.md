# TeamAssist 0.104.0 — lidgeld met QR-code, en duidelijkere namen bij YO

**Met SQL. In deze volgorde:** eerst `migratie-0.104.0.sql` in de D1-console van `teamassist`, dan `schema-controle.sql` (bovenaan hoort `ALLES OK`), dan pas live. De vorige versie blijft gewoon werken met dit schema. Er komen drie tabellen en een index bij, er verdwijnt niets. Voer het bestand één keer uit: een tweede keer zet *Regio* opnieuw uit.

## Lidgeld
**Staat uit** tot een clubbeheerder of financieel beheerder het aanzet, bij *Beheer*, *Lidgeld*.

Voor leden en ouders, in het menu onder je naam:
- wat er nog te betalen is, met een QR-code die de bankapp invult: rekening, bedrag en mededeling;
- dezelfde gegevens met een knop *Kopiëren*, voor wie op het toestel zelf betaalt;
- een volwassen lid ziet het zijne, een ouder dat van elk kind. Een minderjarige ziet niets, een coach ook niet.

Voor het beheer:
- de rekening van de club en een bedrag per ploeg. In twee ploegen: één keer, het hoogste. Per lid kan een ander bedrag, ook 0;
- wie betaalde, met de hand (een deel, alles, of meerdere leden samen) of uit een bankbestand;
- **bankbestand**: CODA of CAMT.053. Je ziet eerst wat de app herkent, en bevestigt dan. Het bestand blijft op je toestel. Twee keer hetzelfde bestand telt niet dubbel;
- een proefcode om eerst zelf te scannen, en de lijst als bestand voor Excel;
- wijzigt iemand de rekening, dan krijgt elke beheerder van het lidgeld bericht.

## YO
- Het tabblad *Aanduidingen* heet nu **Beschikbaarheden**, en *Cluboverzicht* heet **Aanduidingen**.
- *Regio* gaat bij iedereen één keer uit. Wie ze wil: je naam, *Mijn voorkeuren*, *Tabbladen*.

## Nog niet nagekeken
- Of elke Belgische bankapp de code leest. Scan de proefcode met enkele apps voor je het aanzet.
- Het bankbestand is getest met zelfgemaakte voorbeelden, niet met een bestand van een bank.

## Tests
2056 tests. Fouten die de nieuwe tests zagen toen ze met opzet ingebouwd werden: een verkeerd controlegetal in de mededeling of de rekening, het lidgeld van een ander kind, tonen terwijl het uit staat, een minderjarige die het zelf ziet, het laagste bedrag in plaats van het hoogste, de code die het hele bedrag vraagt na een deelbetaling, een dubbele klik die dubbel telt, een andere rekening zonder bericht; en bij het bankbestand: uitgaven die meetellen, een totaal en zijn delen allebei geteld, niet geboekte of teruggedraaide verrichtingen, en een tweede keer hetzelfde bestand.
