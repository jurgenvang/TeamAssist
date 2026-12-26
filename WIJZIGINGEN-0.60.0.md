# TeamAssist 0.60.0 — navigatie

Geen migratie. De stappen in D1 van 0.55.0, 0.56.0 en 0.57.0 blijven nodig voor deze versie
live gaat.

## Hoogstens vijf tabbladen

- **Overzicht, Club, Fluiten, Ploegen, Beheer.** Wie alles is, had er acht. Je ziet enkel wat je
  nodig hebt: een ouder ziet er twee, een coach drie.
- **Op een telefoon staan ze onderaan**, met een tekeningetje. Op een computer blijven ze bovenaan.
- Heeft een tabblad meer dan één scherm, dan staan die er als knoppen boven. De app onthoudt
  welk scherm je per tabblad laatst open had.
- **Beheer** heeft nu alles bij elkaar: Personen, Logboek, Vergoedingen club, Dagelijks beheer,
  Configuratie en Zaalbeheer. De laatste vier stonden onder je naam. Daar blijft wat van jezelf
  is, met *Kijken als …* en *Aanmelden als …* voor een beheerder.
- Een ander scherm begint altijd bovenaan.

## Mijn voorkeuren

- In delen die je opentikt: Berichten, je agendalink, Als official, Mijn club, Uiterlijk en
  tabbladen, Aanmelden als iemand anders.
- Kiezen is bewaren. Enkel bij *Als official* staat nog een knop Bewaren.
- Rechtgezet: na bewaren en opnieuw openen stond de oude keuze er weer.

## Instellingen van de club

Leesbare namen, per groep, met uitleg waar het nodig is. `bericht_modus` heet *Berichten gaan
naar*: *Niemand*, *Enkel het testadres* of *De leden zelf*. De waarden in de databank blijven
dezelfde.

## Ook rechtgezet

- Wie enkel iets beheert, zoals de penningmeester, kreeg sinds 0.59.0 een leeg Overzicht.
- De tabel met zalen paste niet op een smalle telefoon.

## Tests

1257 tests. Rood gezien tegen 49 fouten, allemaal opgemerkt. Nazicht in Chromium als beheerder,
ouder, coach, coördinator, official, beheerder van de officials, penningmeester en lid zonder rol,
tussen 320 en 1280 pixels, zonder fouten. Niet nagekeken op een echte iPhone: de ruimte onder de
balk voor het streepje onderaan.
