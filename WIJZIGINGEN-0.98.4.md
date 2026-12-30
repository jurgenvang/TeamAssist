# TeamAssist 0.98.4 — altijd de nieuwste versie, en een kopie voor zonder internet

**Geen SQL.**

## Openen
- De app komt bij elke start van het net. Een nieuwe versie heb je dus meteen, zonder tikken of twee keer openen.
- Op de achtergrond houdt de app een kopie van zichzelf bij. Die opent enkel als er geen verbinding is, of als er na drie seconden geen antwoord komt.
- Is de kopie ouder dan de versie op de server, dan zegt een balk dat zodra het net terug is.
- **Een iPhone van voor iOS 27** krijgt geen kopie: daar kan ze de app doen vastlopen. Openen zonder internet lukt daar niet, pushmeldingen wel.

## De kleur van de club
- De app onthoudt de kleur, de naam en het logo van de club. Kwam er geen antwoord, dan was de balk bovenaan plots zwart.

## Nagekeken
- Alle tests zijn groen (1909).
- In een echte browser nagespeeld: een server die niet antwoordt, geen verbinding, een nieuwe versie die maar half binnenkomt, een service worker die vastzit, en de overgang van 0.98.2 en 0.98.3.
- **Niet geprobeerd op een echte iPhone.** De kopie op iOS 27 is enkel in Chromium nagespeeld.
