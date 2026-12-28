# TeamAssist 0.90.0 — spelers toevoegen uit de ledenlijst van de bond

**Geen SQL nodig.**

## Ploegen → Spelers
- **Toevoegen uit de ledenlijst van de bond**, voor ploegen zonder spelerslijst bij Basketbal Vlaanderen (U8, U10, soms U12). Enkel voor wie de leden beheert.
- Je ziet de leden met de juiste leeftijd, eerst wie nog geen ploeg heeft. Anderen vind je op naam.
- Bij elk lid staat de registratie en de datum: *Speler sinds 1/7/2026*. Wie als *Lid* aangesloten is, kan geen speler worden, wel **ploegverantwoordelijke**.
- Eerst een voorstel, dan pas bewaren. Wie de app al kent, krijgt geen tweede fiche; bij twijfel doet de app niets en zegt ze dat.
- Enkel wie je kiest, komt in de app. De nachtelijke ophaling laat hen staan.
- **Weghalen** kan op dezelfde plaats.

## Verder
- Een vervallen aanmelding staat niet langer als fout in het logboek.
- De dagelijkse controle van de bond kijkt ook naar de categorie en de registratie.

Tests: `test/ledentoewijzen.test.mjs`, `test/veiligheid.test.mjs`.
