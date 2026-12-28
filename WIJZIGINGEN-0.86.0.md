# TeamAssist 0.86.0 — het platform

**Geen SQL in de databank van de club.** Zonder een databank voor het platform verandert er niets. Opzetten: README, *Het platform*.

- *Platformbeheer* (`/platform.html`), onder je naam in het menu: elke club met wat er aandacht vraagt, zoals SQL die nog niet uitgevoerd is, geplande
  taken die niet lopen of mislukken, en een verkeerd adres in de mails. Aantallen, geen leden.
- De platformbeheerder kiest welke modules een club kan gebruiken. De club kan een module die ze niet krijgt, niet zelf aanzetten.
- Alle clubs tellen hun mails samen, met één grens. De wachtende mails blijven in de databank van hun club.
- Meekijken bij een club kan enkel als een clubbeheerder dat toelaat, voor één, drie of zeven dagen. Dan ziet hij wat die beheerder ziet, zonder te
  wijzigen, zonder ledenlijst of backup te downloaden, en zonder persoonlijke berichten. Het staat in beide logboeken en in de privacyverklaring.
- De rijtijd (0.82.0): adressen opzoeken geeft de sleutel mee zoals openrouteservice.org het vraagt. Nog niet getest met een echte sleutel.

Tests: `test/platform.test.mjs` (14).
