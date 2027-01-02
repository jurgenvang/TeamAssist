# TeamAssist 0.113.0 — de mentor, wie een taak mag doen, Medewerkers met extra rechten, en *Club*

**Met SQL**: eerst `migratie-0.113.0.sql` in de D1-console van `teamassist`, daarna `schema-controle.sql` (bovenaan `ALLES OK`), en dan pas de nieuwe versie. Drie nieuwe tabellen, en `rollen` wordt
heropgebouwd omdat er een rol bij komt. Alle rollen gaan mee. De vorige versie blijft ermee werken.

## Nieuw
- **Youth Official Mentor (S128).** Een eigen rol: iemand begeleidt de officials tijdens een wedstrijd.
  - De mentor zegt in *Beschikbaarheden* waar hij kan komen. Wie ook fluit, kiest bovenaan *Fluiten* of *Mentor*: twee aparte antwoorden.
  - De Youth Official Admin duidt aan, hoogstens één per wedstrijd. Een mentor telt niet mee bij de officials die nog nodig zijn.
  - De mentor krijgt bericht, een herinnering, en de wedstrijd in zijn agenda. De official ziet wie hem begeleidt.
  - Eén bedrag per wedstrijd, in te vullen bij *Vergoedingen*, *Tarieven*. Het begint op nul, en het scherm waarschuwt als je een maand met een mentor afsluit zonder bedrag. In de berekening en de mail staat het op een eigen regel.
- **Wie mag een taak doen? (S130)** Voor elke taak is een lidnummer van Basketbal Vlaanderen nodig.
  - Aan de tafel (tijdopnemer, 24 seconden, DWF/aantekenaar) mag dat bij om het even welke club zijn.
  - Een ploegafgevaardigde is aangesloten bij de club zelf, en is 18 op de dag van de wedstrijd. Te jong: geweigerd. Geen geboortedatum: het mag, met de melding dat 18 jaar de regel is.
  - Zonder lidnummer toont de app *Hoe sluit ik aan?*. Welke pagina dat opent, kiest de club bij *Club*, *Instellingen*, *Pagina over aansluiten*. Standaard is het de handleiding van de bond.
  - Hetzelfde geldt als de begeleiding iemand aanduidt: wie het niet mag, staat in de lijst met de reden. Wie al een taak had, blijft staan, en de coach ziet wat er scheelt.
- **Rollen heet nu *Medewerkers met extra rechten* (S131)**, met een eigen thema onder *Beheer*: wie mag meer dan een gewoon lid?
  - Elke rol staat dichtgeklapt met de eerste namen, in drie groepen. Zoeken op naam kan.
  - Bij elke naam staat *via de bond* of *zelf gegeven*, en je kan op allebei filteren.
  - Een rol geven en weghalen kan op het scherm zelf. Wat van de bond komt, haal je niet weg: de volgende ophaling zet het terug.
- **Club (S132).**
  - *Wedstrijden* toont één week, van maandagmiddag tot maandagmiddag. Het voorbije weekend staat er dus tot maandag 12 uur. Bovenaan haal je de vorige wedstrijden erbij, onderaan de volgende.
  - *Rangschikking* staat helemaal open: eerst de huidige, daaronder de voorbije, met je eigen ploegen bovenaan. Enkel competitie, geen beker.

## Ook
- README, *Een club erbij*: de databank van een club heet zoals het eerste deel van haar adres. Dus `demo` voor `demo.clubassist.org`.

## Wijziging in de API
- Nieuw: `/api/officials/mentor`, `/api/admin/officials/mentor` en `/api/admin/officials/mentor/vrijgeven`.
- `GET /api/admin/rollen` geeft ook `bron`, `team_guid` en `ik`. `GET /api/admin/wedstrijdtaken/kandidaten` geeft per persoon `niet`.
- `GET /api/mijnclub` geeft ook `eerder` en `later`, en `tot` is nu een maandag. `GET /api/mijnclub/standen` geeft `huidig` en `voorbij`, per reeks, in plaats van `ploegen`.
- Een geweigerde taak geeft `reden`, en zonder lidnummer ook `aansluiten`.

## Tests
2164 tests. Van de 33 fouten die met opzet ingebouwd werden, zagen de nieuwe tests er eerst 32: onder meer een tweede mentor die de eerste vervangt, een mentor betaald aan het tarief van de reeks, 18 jaar gerekend op vandaag in plaats van op
de wedstrijd, een rol van de bond die weg te halen is, en een week die om 12 uur nog niet omslaat. Voor de laatste, de naam van een thema die er twee keer stond, kwam er een test bij.
