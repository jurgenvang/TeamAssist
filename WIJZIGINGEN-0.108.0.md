# TeamAssist 0.108.0 — e-mail en gsm bevestigen, en aanmelden met een sms

**Met SQL. In deze volgorde:** eerst `migratie-0.108.0.sql` in de D1-console van `teamassist`, dan `schema-controle.sql` (bovenaan hoort `ALLES OK`), dan pas live. De vorige versie blijft gewoon werken met dit schema. Er komen twee tabellen en één kolom bij, er verdwijnt niets. Een tweede keer uitvoeren geeft `duplicate column name`; dat kan geen kwaad.

## Bevestigen (niet verplicht)
- **De club kan vragen of een e-mailadres klopt**: met een knop op de fiche, met een vinkje bij een nieuwe persoon, of voor een groep bij *Personen* met de filter *E-mailadres niet bevestigd*. Je ziet eerst wie de vraag krijgt, wie niet en waarom. Er vertrekt niets vanzelf.
- Het lid krijgt een mail met een knop, zeven dagen geldig, en kiest *Ja, dit is mijn adres* of *Dit ben ik niet*. De link meldt niemand aan.
- **Dit ben ik niet**: er gaat niets meer naar dat adres en niemand kan er nog mee aanmelden. Het staat op de fiche en bij *Aandacht* tot een beheerder het rechtzet. Een ledenbestand zet het niet stil terug.
- **Een lid kan het ook zelf**, in *Mijn gegevens*, voor e-mail en gsm.
- Wie zich al met zijn adres aanmeldde, is meteen bevestigd. Wie niet antwoordt, kan gewoon verder.

## Aanmelden met een sms
- Een lid zonder e-mailadres kan zich de eerste keer aanmelden met het gsm-nummer op zijn fiche. Daarna stelt de app een e-mailadres of Face ID voor; overslaan mag.
- Delen twee volwassenen een nummer, dan kiezen ze na de code wie ze zijn. Met het nummer van een ouder komt een kind niet binnen.
- Wie iets beheert, krijgt nooit een code per sms.
- **Dit verschijnt pas als de club een sms-dienst instelt** (`SMS_SLEUTEL`, stap voor stap in de README). Een sms kost ongeveer 7 cent. Er is een grens per persoon en per dag voor de hele club, en een knop om een test-sms naar jezelf te sturen.

## Drie talen
- De welkomstmail, de mail met je code, de vraag om te bevestigen en elke sms vertrekken in het Nederlands, Frans en Engels, tot iemand een taal kiest of zich aanmeldt. Een beheerder kan de taal ook op de fiche zetten.

## Onder de motorkap
- Codes en links staan enkel als afdruk in de databank. De sleutel van de sms-dienst en de codes komen nooit in het logboek.
- Het antwoord is hetzelfde of een nummer bekend is of niet.
- Een aanmelding met een sms stopt als het nummer wijzigt of als iemand een rol met beheer krijgt.
- Gaat alles naar het testadres, dan toont de link de pagina, maar bewaart ze niets.

## Nog niet nagekeken
- Met een echte sms-dienst. De koppeling met Spryng en Brevo is gebouwd op hun openbare beschrijving.
- Op een echt toestel.

## Tests
2126 tests. Fouten die de nieuwe tests zagen toen ze met opzet ingebouwd werden: een sms aan een beheerder of aan wie al een bevestigd adres heeft; een kind dat met het nummer van een ouder binnenkomt; een code die twee keer werkt of na vijf foute pogingen nog; een grens die niet telt; een link die te lang werkt of voor een ander adres; een geweigerd adres dat nog binnenlaat; een groep die twee keer dezelfde vraag krijgt; de testpersoon die een mail krijgt; en een ledenbestand dat een geweigerd adres terugzet.
