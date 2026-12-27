# TeamAssist 0.73.0 — Je eigen account van Basketbal Vlaanderen

**Eerst SQL:** `migratie-0.72.0.sql` (als dat nog niet gebeurd is) en daarna `migratie-0.73.0.sql`, in de D1-console van
`teamassist`, vóór de nieuwe versie live gaat. Dan `schema-controle.sql`: bovenaan hoort `ALLES OK` te staan.

**Daarna een secret:** `BOND_SLEUTEL` bij de Worker. Hoe je die maakt, staat in de README.

## Je eigen account

Bij *Mijn gegevens* staat **Account van Basketbal Vlaanderen (niet verplicht)**, met de uitleg waarom je het zou invullen.

- **Meteen getest.** De app meldt zich aan bij de bond. Lukt dat niet, dan wordt er niets bewaard en zegt ze waarom.
- **Versleuteld bewaard.** De sleutel staat niet in de databank. Niemand krijgt het wachtwoord in de app te zien, en het zit
  in geen enkele backup.
- **Bevestiging.** Op het scherm, en ook als bericht. Was jij het niet, dan weet je het meteen.
- **Vijf pogingen per dag**, zodat de bond je account niet afsluit.
- **Wissen** kan altijd. Wie geen lid meer is, verliest het binnen een dag.
- Enkel voor jezelf: een ouder kan het niet voor een kind, en een beheerder niet via *Aanmelden als*.

Wie het mag invullen, kies je bij *Instellingen*: niemand, de begeleiding en de beheerders (standaard), of iedereen.

Het wedstrijdverloop zelf zit er nog niet in. Dat volgt als het aanmelden met een echt account lukt.

## Elke dag nakijken of de bond iets wijzigde

Elke dag om 10 uur doet de app elke oproep bij de bond één keer: ploegen, leden, wedstrijden per ploeg en per club, en de
aanmeldpagina. De beheerders krijgen een bericht als

- een veld dat de app nodig heeft weg is of er anders uitziet;
- de bond geen gegevens meer geeft, of twee dagen na elkaar niet antwoordt;
- er een veld bijkwam of verdween dat de app niet gebruikt (ter info);
- het weer werkt.

Hetzelfde probleem wordt één keer gemeld. Bij *Logboek → Geplande taken* staat het resultaat van elke dag. Enkel de namen van
de velden worden bewaard, nooit de inhoud.

## Tests

1430 tests. De controle liep één keer tegen de echte bond: alles in orde, behalve `TeamDetailByGuid`, die al sinds 24 november
2026 niets meer geeft en die de app niet meer nodig heeft. Het aanmelden is bij de bond enkel nagekeken met een account dat
niet bestaat; met een echt account is het nog nooit gelopen. In Chromium bekeken op 360 en 1280 pixels, licht en donker.
