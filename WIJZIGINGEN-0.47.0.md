# TeamAssist 0.47.0 — ploeggenoten, de agenda van de begeleiding (T23)

Geen schemawijziging: er hoeft niets in de databank te gebeuren.

## Wat er nieuw is

**1. Spelers en ouders zien de ploeggenoten.** Op het Overzicht, bij *Mijn
ploegen*, klapt een ploeg open met de begeleiding en de spelers.
- Enkel namen: geen geboortedatum, contactgegevens of aanwezigheden. Ook het
  antwoord van de server bevat niets anders, zelfs geen id's.
- Wie de bond niet meer in de ploeg heeft, of wie inactief is, staat er niet
  bij. De begeleiding ziet zo iemand nog wel bij Ploegen.
- De namen worden pas opgehaald als iemand de ploeg opent.

**2. De begeleiding ziet haar ploeg in Mijn agenda.** Onder de eigen agenda
komt een sectie per functie: *Als coach*, *Als coördinator*, *Als
ploegverantwoordelijke*.
- Elke sectie heeft de trainingen en wedstrijden van deze en volgende maand,
  met haar eigen knop *Toon ook wat later komt*.
- *Aanwezigheid →* opent meteen die training of wedstrijd bij Ploegen, ook
  als iemand dat tabblad uit zijn tabbalk haalde.
- Er zijn geen knoppen aanwezig/afwezig: een coach geeft zichzelf niet op.
- Wie twee functies heeft bij dezelfde ploeg, ziet ze in beide secties.
- Een beheerder zonder functie bij een ploeg krijgt geen sectie. Kijkt hij
  als coach van een ploeg, dan ziet hij wat die coach ziet.

**3. De tabel *Rechten*** staat dichtgeklapt onderaan het Overzicht, en is er
enkel nog voor een beheerder — ook terwijl hij met een andere rol kijkt.

**Kleiner:**
- Gemelde problemen en woensdaglijsten tonen `za 21 november` in plaats van
  `2026-11-21`. Het tijdstip van ontvangst van een woensdaglijst stond in
  UTC, een of twee uur te vroeg; nu in Brusselse tijd.
- Op een laptop passen zeven tabbladen naast elkaar; *Personen* viel half weg.

## Wijzigingen in API-antwoorden

- Nieuw: `GET /api/ploeg/namen?team=…` →
  `{ploeg, spelers: [naam], begeleiding: [{naam, functies}]}`.
- `GET /api/mij/agenda`: `eigen` en `begeleiding: [{functie, agenda}]` erbij;
  `tonen` is nu ook waar voor wie enkel begeleidt.
- `GET /api/mij`: `rechten_tonen` erbij.
- `GET /api/admin/officials/problemen`: `datum` staat apart; `wedstrijd`
  begint nu met het uur.

## Tests

1056 tests, waarvan 16 nieuw (`test/t23.test.mjs`). Elke nieuwe test is een
keer rood gezien, tegen een fout die er met opzet in gezet werd:
- de route met `team.bekijken` in plaats van `team.spelers.namen`;
- zonder de filter op `bij_bond`, zonder die op `actief`, zonder de 404;
- namen die niet ontsmet worden;
- `tonen` zonder de begeleiding; geschrapte wedstrijden erbij; de functies in
  een andere volgorde;
- *Kijken als …* zonder de doorsnede, of met de eigen functies van de
  beheerder;
- één gebonden parameter per ploeg (de grens van D1);
- het venster dat alles toont; opgaveknoppen op de kaart van een coach;
- de rechtentabel die verdwijnt bij *Kijken als …*, of van bij het begin
  zichtbaar is;
- een probleem zonder datum; een tijdstip in UTC; een link die op de
  tabbladknop tikt.

Ook in Chromium nagekeken met `tools/nazicht.mjs`, op telefoon- en
laptopbreedte, licht en donker. Nieuw in dat script: *cora*, coördinator van
twee ploegen en ploegverantwoordelijke van één, en de stap van Mijn agenda
naar de aanwezigheid.
