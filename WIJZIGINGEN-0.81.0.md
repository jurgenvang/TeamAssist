# TeamAssist 0.81.0 — ouders nemen zelf een taak op

**Geen SQL.**

- *Mijn agenda* van een ouder: onder een wedstrijd van zijn kind staat *Nog iemand nodig voor*, met de vrije taken. Eén tik en een bevestiging.
  Eén taak per wedstrijd; is iemand anders net voor, dan zegt de app dat.
- Zelf opgenomen, dan ook zelf terug te geven tot twee dagen vooraf. Daarna *Probleem melden*, zodat de begeleiding het weet.
- De begeleiding ziet wie wat doet, kan nog altijd iemand aanduiden, en kan een taak nu ook weer vrijmaken (*niemand*).
- Wie vervangen wordt, krijgt daar nu bericht van. Tot nu toe hoorde die persoon niets.
- Nieuwe namen: *Tijdopnemer* (was Klok) en *DWF/aantekenaar* (was Tablet).

Nieuw: `POST /api/mij/taak/opnemen` en `/api/mij/taak/teruggeven`, recht `team.taak.opnemen`. `/api/mij/agenda` geeft `vrije_taken` en `teruggeven`.

Tests: `test/wedstrijdtaken-routes.test.mjs`. Veertien ingespoten fouten, elk gezien, onder meer: twee ouders tegelijk, een ouder van een andere
ploeg, een voorbije of afgelaste wedstrijd, te laat teruggeven, en een taak vrijmaken door een vergeten veld.
