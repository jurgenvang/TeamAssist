# TeamAssist 0.54.0 — de topbalk van YOAssist, en drie kleine functies

Geen wijziging in D1: enkel de code vervangen.

## Topbalk

- Op een telefoon staat het clublogo er niet meer in: het duwde de eigen naam over
  twee regels. Op een breder scherm blijft het staan.
- Het naammenu heeft de vorm van dat van YOAssist.
- **Zelf te doen voor de donkere balk:** *Configuratie → Instellingen*, bij
  `clubkleur_topbalk` op *Standaard* tikken. De kleur is een instelling van de
  club; een nieuwe versie wijzigt ze niet.

## Uit YOAssist

- **Testbericht sturen** (*Mijn voorkeuren → Uitproberen*): een mail én een melding
  naar jezelf, ook over het kanaal dat je uitzette. Het scherm zegt per kanaal wat er
  gebeurde. Vervangt *Testmelding sturen*, dat enkel meldingen testte. Mislukt de mail,
  dan staat de reden in het logboek. Hoogstens vijf per persoon per uur: het gratis plan
  van Resend laat honderd mails per dag toe voor de hele club.
- **Documenten** (onder je naam): de spelregels van U10, U12 en U14, de
  FIBA-wijzigingen van 2026 en de documentenbibliotheek van de bond. Links, geen kopieën.
- **Link kopiëren** bij de agendalink. De knop *Agendalink* kopieert ze al, maar Safari
  kan dat weigeren omdat er eerst een oproep naar de server tussen zit.

## Rechtgezet

- De agendalink viel op elk scherm buiten het paneel; ze breekt nu af.

## Tests

1170 tests, waarvan 11 nieuw. Rood gezien tegen 32 fouten, onder meer: een testmail die bij
*omleiden* toch naar de echte persoon gaat, en een grens per uur die voor iedereen
samen telt.
