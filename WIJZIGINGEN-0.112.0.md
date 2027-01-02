# TeamAssist 0.112.0 — lid bij een andere club: alle clubs, en je lidnummer erbij

**Zonder SQL.** Wel pas na 0.111.0, waarvan de SQL al uitgevoerd moet zijn.

## Nieuw
- **Alle clubs van Basketbal Vlaanderen (S129).** Bij *Lid bij een andere club* stonden enkel de clubs waartegen we spelen. Nu staan ze er alle 301. Typ een stuk van de naam of de gemeente, en kies.
- **De app zoekt het lidnummer.** Kies de club en tik op *Zoek mijn lidnummer*: de app zoekt bij de bond op naam en geboortedatum, en bewaart het nummer. In *Mijn gegevens* voor jezelf of je minderjarig kind, en voor een beheerder op de fiche, onder *Andere acties*.
- **README: een club erbij, stap voor stap.** Van de databank tot wat de club zelf instelt, met wat de clubs delen en wat er bij elke versie te doen is.

## Goed om te weten
- De bond kan niet op één persoon zoeken. De app haalt dus de ledenlijst op van de club die je kiest, op dat moment, en bewaart enkel jouw nummer. Van de anderen op die lijst blijft niets achter, ook niet in het logboek.
- Zonder geboortedatum zoekt de app niet, en bij twijfel vult ze niets in. Zelf invullen kan nog altijd.
- Staat het gevonden nummer al op een andere fiche, dan leest de beheerder bij wie: waarschijnlijk staat die persoon er dubbel in.
- Iemand zoekt hoogstens tien keer per dag voor zichzelf.
- De dagelijkse controle van de bond kijkt de clublijst nu ook na.

## Wijziging in de API
- `GET /api/mij/clubs` geeft `{ lijst: [{ naam, plaats }] }` in plaats van `{ clubs: [naam] }`.
- Nieuw: `POST /api/mij/andere-club/zoeken` en `POST /api/admin/persoon/andere-club/zoeken`.

## Tests
2153 tests. Vijftien fouten die met opzet ingebouwd werden, zagen de nieuwe tests allemaal: onder meer koppelen zonder dezelfde geboortedatum, kiezen tussen twee naamgenoten, en de naam van een ander tonen aan een lid.
