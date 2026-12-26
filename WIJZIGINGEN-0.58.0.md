# TeamAssist 0.58.0 — een ploeg in drie delen, iedereen aanwezig in één tik

Geen migratie: de kolommen bestonden al. De stappen in D1 van 0.55.0, 0.56.0 en 0.57.0
blijven nodig voor deze versie live gaat.

## Ploegen

Een ploeg openen vervangt nu de lijst, met een knop terug. Per ploeg zijn er drie delen:

- **Programma**: trainingen en wedstrijden door elkaar, op datum. Op elke kaart staat hoeveel
  spelers komen, niet komen of nog niet antwoordden. Wat voorbij is, staat dichtgeklapt onderaan.
- **Spelers**: één lijst met hoe vaak iemand kwam, en daaronder de begeleiding.
- **Instellingen**: tot wanneer iemand kan antwoorden (apart voor training en wedstrijd, of
  niet vragen), de herinnering, werken met een selectie, en de vaste trainingen. Voor de
  termijn en de selectie bestond nog geen scherm. Ook een ploegverantwoordelijke mag dit.

## Aan de zaal

- **Iedereen aanwezig**: één tik, vanaf de dag zelf. Wie afwezig meldde, komt op afwezig. Wat al
  aangetikt was, blijft staan. Wie uitgesloten is of niet op de gepubliceerde selectie staat,
  krijgt niets.
- Per speler drie knoppen in plaats van een keuzelijst. Nog eens tikken haalt het weg.

## Mijn agenda

- Bij een wedstrijd staat of je geselecteerd bent, zodra de selectie gepubliceerd is.
- Kan er niet meer geantwoord worden, dan staan de knoppen er niet meer, maar wel wat te doen.
  Sluit het antwoorden vroeger dan de dag zelf, dan staat er tot wanneer het kan.

## Rechtgezet

- Het scherm zei "Bewaard" bij een aanwezigheid, ook als de server ze weigerde. Nu springt de
  knop terug en staat er waarom.
- Bij een gepubliceerde selectie stond dat de hele ploeg de namen zag. Dat klopte niet: elke
  speler krijgt bericht over zichzelf.
- Een ploegverantwoordelijke zag knoppen voor aanwezigheid die hij niet mocht gebruiken.
- De herinnering ging ook naar wie niet geselecteerd was.

`POST /api/admin/trainingen/herinnering` bestaat niet meer; het zit in
`/api/admin/ploeg/instellingen`.

## Tests

1238 tests, waarvan 14 nieuw. Rood gezien tegen 80 fouten; twee bleven eerst ongezien, daarvoor
zijn de tests aangescherpt. Nazicht in Chromium als coach, coördinator, ouder, official, lid
zonder rol en beheerder, op 360, 390 en 1280 pixels, zonder fouten.

Werk je met de delta-zip: `public/js/schermen/aanwezigheid-overzicht.js` mag weg, het heet nu
`ploeg-spelers.js`.
