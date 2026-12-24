# TeamAssist 0.51.0 — aanmelden als iemand anders

**D1: eerst `migratie-0.51.0.sql` uitvoeren, dan pas live zetten.** Drie
kolommen erbij; bestaande gegevens wijzigen niet. Daarna `schema-controle.sql`:
bovenaan hoort 'ALLES OK' te staan.

## Wat er bijkomt (T12)

- **Aanzetten** bij *Mijn voorkeuren*, enkel voor een beheerder en enkel voor
  zichzelf. Vanaf dan kiest hij na het aanmelden als wie hij werkt.
- **Het keuzescherm:** als zichzelf, als de testpersoon, of als iemand van de club
  (zoeken op naam). De app is dan die van die persoon, met diens rechten.
- **Een balk bovenaan** zegt als wie je werkt, met een knop om te stoppen.
- **De testpersoon** is een vaste persoon die in geen enkele lijst staat en niet
  in de backup zit. Op zijn fiche krijgt hij rollen en ploegen.

## De grenzen

- Elke keuze en elke wijziging staat in het logboek, op naam van de beheerder.
- Een keuze geldt twaalf uur, in één venster, tot je afmeldt.
- Berichten gaan enkel naar de gekozen persoon, met `[TEST]` in het onderwerp.
  Wat voor anderen bedoeld was, staat als tegengehouden in het logboek.
- Klopt er iets niet met de keuze, dan weigert de app. Ze gaat nooit stil verder
  als de beheerder zelf.
- Niet mogelijk tijdens zo'n sessie: toestemming over het meelezen van ouders,
  berichten als gelezen zetten of wissen, meldingen en agendalink instellen, een
  mededeling plaatsen, een maand afsluiten, en wedstrijden ophalen. Bij die laatste
  drie zouden anderen hun bericht voorgoed missen.

## Goed om te weten

- Wat je wijzigt als een echte persoon, is echt.
- De testpersoon kan niet aangeduid worden en geen taak krijgen: dan stond hij in
  de echte lijsten.

## Tests

1115 tests, waarvan 16 nieuw. Rood gezien tegen 39 fouten, onder meer: elke
voorwaarde apart weggelaten, een bericht dat toch naar een ander gaat, en een
wijziging op naam van de verkeerde. Eén test loopt elke query op `personen` na:
ze sluit de testpersoon uit, of staat in een lijst met de reden waarom niet.
