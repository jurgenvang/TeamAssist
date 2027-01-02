# TeamAssist 0.109.0 — sneller openen

**Zonder SQL.** Er verandert niets aan wat je ziet of kan, behalve hoe snel het er staat.

## Wat er sneller gaat
Gemeten met een nagebootste telefoon, vijf of drie keer na elkaar, tot je agenda er staat:

| | 0.108.0 | 0.109.0 |
|---|---|---|
| Zwak net, eerste keer | 3,0 s | 2,2 s |
| Zwak net, daarna | 2,1 s | 1,4 s |
| Zwak net, in het Frans, daarna | 2,8 s | 1,5 s |
| Goed 4G, eerste keer | 1,2 s | 1,0 s |
| Goed 4G, daarna | 0,9 s | 0,7 s |

- **Alles vertrekt tegelijk.** Wie je bent en je agenda worden samen met de pagina gevraagd. Vroeger pas als elk bestand van de app binnen was.
- **Minder bij het openen**: 46 bestanden in plaats van 61. *Mijn gegevens*, *Lidgeld*, *Documenten* en de andere schermen achter je naam komen binnen zodra je agenda er staat.
- **Eén bestand per taal.** Wie Frans of Engels gebruikt, haalt enkel die taal op, en samen met de rest. De kopie voor zonder internet bevat enkel nog je eigen taal.

## Ook opgelost
- Tikte je in een bericht op iets dat niet meer in je agenda staat, dan gebeurde er niets. Nu zegt de app dat.

## Onder de motorkap
- De vertalingen staan nog altijd samen op één plaats, nu in `src/lib/talen.js`. `node tools/genereer-preload.mjs` maakt er `public/js/talen/fr.js` en `en.js` van.
- Het vooraf gevraagde antwoord geldt één keer, enkel bij het openen, en nooit als een beheerder als iemand anders kijkt of met een andere rol.

## Nog niet nagekeken
- Op een echt toestel. De broncode van Safari zegt dat een iPhone zo'n vooraf gevraagd antwoord hergebruikt; gemeten is het enkel in Chromium.

## Tests
2134 tests. Fouten die de nieuwe tests zagen toen ze met opzet ingebouwd werden: een beheerder die als iemand anders kijkt en zijn eigen antwoord krijgt; een vooraf gevraagd antwoord dat na het aanmelden, na een wijziging of na twintig seconden nog gebruikt wordt; een bericht van de server dat zijn vertaling verliest; een taalbestand dat niet gelijk is aan de bron; en een kopie met talen die niemand leest.
