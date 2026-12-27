# TeamAssist 0.72.0 — Langere afwezigheid

**Eerst SQL:** `migratie-0.72.0.sql`, in de D1-console van `teamassist`, vóór de nieuwe versie live gaat. Daarna
`schema-controle.sql`: bovenaan hoort `ALLES OK` te staan. De vorige versie blijft gewoon werken.

Met vakantie of geblesseerd? In *Mijn agenda* staat nu **Langere afwezigheid opgeven**. Een speler doet het voor
zichzelf, een ouder ook voor zijn kinderen.

- **Eerst zien, dan bevestigen.** De app zegt hoeveel trainingen en wedstrijden op afwezig komen, en welke daarvan nu
  op aanwezig staan. Ze waarschuwt ook als je in die periode moet fluiten of een taak hebt: dat zeg je hiermee niet af.
- **Ook wat er later bijkomt.** Nieuwe of verplaatste trainingen en wedstrijden in die periode komen vanzelf op
  afwezig, hoogstens een uur later. Schuift een wedstrijd uit de periode, dan vraagt de app opnieuw of je komt.
- **Eén dag toch aanwezig?** Tik daar gewoon op *Aanwezig*. Wat je zelf antwoordt, blijft staan.
- **Vroeger terug, of duurt het langer?** Wijzig het einde, of schrap de periode.

De coach ziet het zoals elke afwezigheid, met de reden, en je krijgt voor die dagen geen herinnering.

De periode wordt gewist op de dag dat ook de redenen van het vorige seizoen verdwijnen (standaard 1 augustus). Ze
staat bij *Mijn gegevens*, in de privacyverklaring en enkel in de volledige backup.

## Verder

- In de README staat hoe je de sleutels voor pushmeldingen in de browser maakt, zonder iets te installeren.

## Tests

1406 tests. In Chromium bekeken op 360 en 1280 pixels, licht en donker. 0.71.0 loopt ook met het nieuwe schema.
