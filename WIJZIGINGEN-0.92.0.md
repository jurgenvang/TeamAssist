# TeamAssist 0.92.0 — een keuzelijst met spelers zonder ploeg

**Geen SQL nodig.**

## Ploegen → een ploeg → Spelers → Toevoegen uit de ledenlijst van de bond
- Het zoekveld is nu een **keuzelijst**. Tik erop en je ziet de spelers van de juiste leeftijd die nog geen ploeg hebben.
- **Leeftijd**: standaard die van de ploeg. Je kan een andere kiezen, of alle leeftijden. Achter elke leeftijd staat hoeveel spelers nog geen ploeg hebben.
- **Typen** maakt de lijst meteen korter, zonder knop *Zoeken*. Je zoekt dan altijd in alle leeftijden, ook bij wie al een ploeg heeft.
- Wie je aanvinkt, komt **onder het veld** te staan en blijft gekozen terwijl je verder zoekt. Met het kruisje haal je iemand er weer af.
- Een **ploegverantwoordelijke** zoek je op naam, in alle leden.

Tests: `test/ledentoewijzen.test.mjs`.
