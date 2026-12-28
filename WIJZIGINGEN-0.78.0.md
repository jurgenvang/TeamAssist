# TeamAssist 0.78.0 — een eigen adres per club, en tests bij elke push

**Geen SQL.** Wel twee instellingen bij Cloudflare en Supabase: zie `README.md`, *De app naar een ander adres*.

- *Beheer → Configuratie → Instellingen → Adres van de app*: het adres dat in elke mail staat. Je typt het niet in. Open de app op het
  nieuwe adres, meld je aan en tik daar op de knop. Zo staat vast dat de app en het aanmelden er werken.
- Op het oude adres staat vanaf dan bovenaan waar de app nu is. Ze stuurt niet vanzelf door: agendalinks blijven werken, en je raakt er
  altijd nog binnen.
- Een backup zonder persoonsgegevens neemt het adres niet mee.
- De tests lopen vanzelf op GitHub bij elke push (tabblad *Actions*). Cloudflare wacht daar niet op.

Gewijzigd antwoord: `/api/branding` geeft ook `adres` (leeg zolang niemand koos).

Tests in `test/adres.test.mjs`, elk gezien falen tegen de fout die hij moet vangen: een ingetypt adres, een vergeten adres in de mail, het
workers.dev-adres, en geen verwijzing op het oude adres.
