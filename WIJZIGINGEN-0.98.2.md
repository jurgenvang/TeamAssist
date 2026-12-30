# TeamAssist 0.98.2 — niet blijven laden, nieuwe versies, Face ID

**Geen SQL.**

## De app blijft niet meer laden
- Komt er geen antwoord, dan toont de app na vier seconden wat er het laatst stond, met een balk die dat zegt. Intussen probeert ze het opnieuw, en daarna werkt ze zichzelf bij.
- Gebeurt dat, dan staat het in het logboek als *openen duurde lang*, met enkel technische gegevens.

## Een nieuwe versie komt altijd binnen
- Bleef één vraag naar een nieuwe versie hangen, dan hield de browser elke volgende tegen en bleef je de oude versie zien.
- Is de nieuwe na vijftien seconden nog niet binnen, dan komt de balk *Er is een nieuwe versie van de app* toch, en haalt **Nu openen** alles van het net.

## Face ID of vingerafdruk
- Staat nu bij *Mijn voorkeuren*, onder de meldingen: het geldt per toestel, net als die.
- De app stelt het één keer zelf voor op een toestel waar het kan.
- Na een tik op **Instellen op dit toestel** vraagt het toestel meteen je gezicht of vinger. Lukt het niet, dan staat er waarom en wat je kan doen. Het komt ook in het logboek.

## Nagekeken
- Alle tests zijn groen (1905).
- De nieuwe versie overnemen is nagespeeld in Chromium en in WebKit, de motor van de iPhone.
- Aanmelden, Face ID en verzoeken zonder antwoord zijn nagespeeld in Chromium, met een nagemaakt toestel.
- **Niet geprobeerd op een echte iPhone.** Waarom het verzoek daar bleef hangen, is niet bewezen.
