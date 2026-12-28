# TeamAssist 0.77.0 — alle leden in één bestand

**Geen SQL.**

## Ledenbestand (Personen → Ledenbestand)
- Downloaden: alle actieve leden en ouders, met puntkomma's, zodat een Belgische Excel het meteen in kolommen opent.
- Aanpassen in Excel, bewaren als CSV, *Bestand nakijken*. Je ziet wat er verandert en wat overgeslagen wordt, met de reden.
- Pas met *Wijzigingen uitvoeren* wordt er iets bewaard.
- Een lege cel wijzigt niets. `WISSEN` maakt een veld leeg.
- Een nieuw lid is een rij zonder id. Bij twijfel (dezelfde naam, een adres dat al bestaat) gebeurt er niets en staat de rij in de lijst.
- Ouders (kolom `email_ouder`) en ploegen komen er enkel bij. Er wordt nooit iemand verwijderd en er worden geen rollen gegeven.
- Een eigen lijst van de club kan ook: koppen zoals *gsm*, *familienaam* en *huisnummer* worden herkend.
- Hoogstens 3000 rijen. Het plan voor 1000 leden vraagt lokaal ongeveer 10 tot 25 ms rekentijd; op Cloudflare zelf is dat niet gemeten.

## Meldingen aanzetten
- De app zegt bij welke van de drie stappen ze zit, dat het een minuut kan duren, en daarna *Gelukt* of *Niet gelukt* met de reden.
- Elke stap krijgt een minuut in plaats van 20 seconden: op een trage verbinding lukt het soms pas laat.
- *Testbericht sturen* toont dat het bezig is, en zegt het als er geen antwoord komt.
- Is er geen testadres ingevuld, dan zegt de app waar dat moet.

## Tests
`test/ledenbestand.test.mjs`. De fouten die de tests moeten vangen, zijn ingespoten en gezien.
