# TeamAssist 0.53.0 — welkomstmail en handleiding

Geen wijziging in D1: enkel de code vervangen.

## Welkomstmail (T24, uit YOAssist)

*Dagelijks beheer → Welkomstmail*, voor een beheerder:

- **Een groep kiezen:** de officials, de begeleiding, één ploeg, of iedereen met
  een ploeg of rol.
- **Voorbereiden** toont wie ze krijgt, wie niet en waarom, en de mail zelf. Pas
  daarna staat *Versturen* er.
- **Afgestemd op de persoon:** een ouder leest niets over fluiten, een official
  niets over de selectie. Verder: aanmelden, de app op je telefoon, de handleiding.
- **Een extra zin** bovenaan kan, bijvoorbeeld dat TeamAssist YOAssist vervangt.
- **Niet twee keer:** een groep slaat over wie al een account heeft of de mail al
  kreeg. Mislukt het versturen, dan telt die persoon niet als verwelkomd.
- **Eén persoon:** onderaan zijn fiche. Daar kan ze ook opnieuw.

Zolang `bericht_modus` op *omleiden* staat, gaat er één voorbeeld naar het
omleidadres en krijgt niemand anders iets.

**Let op:** het gratis plan van Resend laat honderd mails per dag toe, voor alles
samen. Verstuur dus per groep of ploeg.

## Handleiding

Onder je naam rechtsboven, en op `/handleiding.html`. Per rol een deel, ook te
lezen zonder aan te melden en af te drukken in zwart-wit.

## Rechtgezet

- Een mededeling aan een grote groep deed één databankquery per ontvanger. Dat is
  er nu één per honderd, zodat D1 ze niet afbreekt.
- Je keuze voor licht of donker wordt nu ook onthouden op een toestel waar je ze
  niet zelf instelde. Tot nu toe begon de app daar even in de verkeerde kleuren.

## Tests

1159 tests, waarvan 22 nieuw. Rood gezien tegen 48 fouten, onder meer: iemand die de
mail twee keer krijgt, een ontvanger met de tekst van een ander, en een knop in de
handleiding die niet meer bestaat.
