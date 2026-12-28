# TeamAssist 0.76.2 — meldingen op een iPhone, en kinderen zonder ploeg

**Geen SQL.**

## Meldingen aanzetten
- De app zegt dat ze bezig is, en bij welke stap het misgaat, met de reden van Apple of Google. Die reden staat ook in het logboek, zonder naam.
- Het inschrijven wordt een tweede keer geprobeerd: vlak na de toestemming kan het op een iPhone een eerste keer mislukken.
- Een stap die niet antwoordt, stopt na 20 seconden met uitleg (het inschrijven na 40).
- Een inschrijving met een oude sleutel van de club wordt vervangen.
- *Meldingen staan aan* staat er enkel als ook de server het toestel kent.
- `VAPID_CONTACT` mag met of zonder `mailto:` ingevuld zijn.
- Op de iPhone van Jurgen lukte het uiteindelijk, maar het duurde lang en de app zei dat niet. Zie ook 0.77.0.

## Mijn agenda
- Een kind dat dit seizoen in geen enkele ploeg zit, staat nu ook bij de keuze, met uitleg. Vroeger viel het stil weg.
- *Langere afwezigheid opgeven* staat onder de agenda. Tik je bij een training op *Afwezig*, dan staat er een link naartoe.

## Tests
`test/meldingen-en-gezin.test.mjs`, met een nagemaakte pushdienst. Elke test is gezien falen tegen de fout die hij moet vangen.
