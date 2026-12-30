# TeamAssist 0.98.1 — een nieuwe versie sneller zien

**Geen SQL.**

- Blijft de app op de achtergrond open staan, zoals op een iPhone, dan kijkt ze nu bij elk terugkeren of er een nieuwe versie is. Tot nu hoogstens één keer per uur, en je bleef intussen de oude zien.
- Is er op dat moment nog geen net, dan probeert ze het vijf seconden later opnieuw, en ook zodra er weer internet is. Tot nu wachtte ze dan weer een uur.
- De app herlaadt nooit vanzelf terwijl je bezig bent: bovenaan staat *Er is een nieuwe versie van de app*, met **Nu openen**.

## Nagekeken
- Alle tests zijn groen. `tools/nazicht-schil.mjs` speelt nu ook een app na die open bleef, eerst zonder net. Met de code van 0.98.0 mislukt die proef, met deze niet.
- **Niet geprobeerd op een echte iPhone.**

## Eén keer zelf doen
Deze verbetering werkt pas vanaf 0.98.1. Zie je nog een oudere versie, sluit de app dan volledig en open ze twee keer.
