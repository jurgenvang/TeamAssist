# TeamAssist 0.52.0 — eigen wedstrijden

Geen wijziging in D1: enkel de code vervangen.

## Wat er bijkomt (T24, uit YOAssist)

*Dagelijks beheer → Eigen wedstrijden*, voor een beheerder en een YOADM:

- **Oefenwedstrijden en toernooien toevoegen**, thuis of uit, met tegenstander en
  zaal. Wijzigen en verwijderen kan ook.
- **Veel tegelijk via CSV:** sjabloon downloaden, invullen, inlezen. Eerst zie je
  wat er zou bijkomen. Puntkomma's, Belgische datums en accenten uit Excel mogen.
- Daarna is het **een gewone wedstrijd**: in Mijn agenda, bij de ploeg (aanwezigheid,
  selectie, tafeltaken), in Mijn club en in het cluboverzicht. Enkel de link naar
  het wedstrijdblad ontbreekt, want de bond heeft er geen.
- Een **thuiswedstrijd komt meteen in de aanduidingslijst**, ook vanaf U14: de bond
  duidt er nooit iemand voor aan. Zoals altijd kan je ze er weer uit halen.

## Berichten

Bij een wijziging of als ze niet doorgaat, krijgen de begeleiding en wie een taak
heeft bericht. Bij een wijziging ook de aangeduide officials, en wie de ploeg volgt
in Mijn club. Bij een voorbije wedstrijd vertrekt er niets.

## Wat niet kan

- Twee wedstrijden van dezelfde ploeg op hetzelfde moment.
- Een uitwedstrijd van een ploeg die TeamAssist niet volgt.
- Verwijderen terwijl er een official op staat (eerst vrijgeven), of als er een
  vergoeding of een vastgestelde aanwezigheid aan hangt.
- Wijzigen of verwijderen terwijl je als iemand anders aangemeld bent: de
  betrokkenen zouden hun bericht missen.

## Rechtgezet

- De nachtelijke ophaling zou elke eigen wedstrijd als 'niet meer bij de bond'
  gemarkeerd hebben. Ze vergelijkt nu enkel met wat van de bond komt.
- De andere CSV-sjablonen aanvaarden nu ook puntkomma's en accenten uit Excel.
- Datum- en uurvelden hebben dezelfde stijl als de andere velden.

## Tests

1137 tests, waarvan 22 nieuw. Rood gezien tegen 44 fouten, onder meer: de ophaling
die eigen wedstrijden toch meetelt, een bericht dat iemand twee keer of niet krijgt,
en verwijderen terwijl er nog een aanduiding op staat.
