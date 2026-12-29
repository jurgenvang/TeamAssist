# TeamAssist 0.96.0 — aanmelden in eigen beheer, en een databank die minder leest

**In deze volgorde:**
1. **De afzender van de mails nakijken.** Vanaf deze versie verstuurt de app de aanmeldcode zelf. Lukt dat niet, dan raakt niemand nieuw binnen. *Configuratie → Instellingen*: een
   afzender op een domein dat bij Resend *Verified* is. Zonder keuze gebruikt de app `noreply@clubassist.org`. Daarna *Mijn voorkeuren → Testbericht sturen* en kijken of de mail aankomt.
2. `migratie-0.96.0.sql` in de D1-console, dan `schema-controle.sql`: bovenaan hoort `ALLES OK`. De vorige versie werkt gewoon door met dit schema.
3. De nieuwe versie live zetten, je op één toestel afmelden en weer aanmelden.
4. In Supabase nieuwe accounts en de eigen mailserver uitzetten (README, *Overstappen van Supabase*). Het project mag na een maand weg.

## Aanmelden zonder Supabase (M19)
- De app maakt de code en de link zelf. Pauzeert Supabase, dan merkt niemand daar nog iets van.
- **Wie aangemeld is, blijft dat**, zolang hij de app één keer opent voor het Supabase-project weg is.
- De code werkt een half uur, één keer, en enkel op het toestel waar ze gevraagd werd. Na vijf foute pogingen is ze op. Ze staat in het onderwerp van de mail, in de taal van het lid.
- De link werkt ook in een andere browser, maar vraagt daar eerst een klik. Tik je er op een iPhone op, dan blijft de code in de app geldig.
- In de databank staan enkel afdrukken van codes en aanmeldingen, en ze gaan nooit mee in een backup.
- Vertrekt een aanmeldmail niet, dan krijgen de IT-beheerders een melding op hun toestel.

## Aanmeldscherm
- **Op een iPhone in Safari** staat er vooraf dat je de app best eerst op je beginscherm zet: enkel zo krijg je er meldingen. In een andere browser of in het venster van een andere app staat er waar je beter
  verdergaat, met een knop om het adres te kopiëren. In de app zelf en op een computer staat er niets extra.

## Waar ben je aangemeld? (S69)
- Bij *Mijn gegevens*: elk toestel, en wanneer het laatst gebruikt werd. Eén afmelden kan, of alle andere samen. Dan stoppen ook de meldingen daar.

## De databank leest minder (M20)
Gemeten met een volle club (1.093 personen, 2.212 trainingen, 16.128 aanwezigheden). Gratis mag de databank 5 miljoen rijen per dag lezen; daarboven werkt niets meer tot 's nachts.

| | was | is |
|---|---|---|
| De app openen, ouder | 2.918 | 472 |
| De app openen, coach | 691 | 263 |
| De app openen, official | 1.438 | 1.010 |
| *Aandacht* | 43.462 | 5.347 |
| *Logboek*, 30 dagen | 58.461 | 22.176 |
| Geplande taken, per dag | 576.662 | 136.683 |

Een ouder kan de app nu een 10.500 keer per dag openen voor de grens in zicht komt; vroeger 1.500 keer.

## Fouten in gewone woorden (S71)
- Geen *interne fout* of nummers meer. Een balk zegt dat niet alles opgehaald kon worden, met *Opnieuw proberen*. Dat haalt het open scherm opnieuw op.

## Beveiliging (S68)
- **Wijzigt de club je e-mailadres**, dan krijgt het oude adres daar een mail van.
- **Krijgt iemand een beheerrol** of komt er een nieuwe backupsleutel, dan horen alle clubbeheerders dat. Het adres van zo iemand wijzigen kan niet meer via *Wie raakt niet binnen?*.
- **De agendalink** kan je uitzetten met *Link uitzetten*.
- **De woensdaglijst** telt enkel nog als Cloudflare bevestigt dat ze echt van de bond komt. Anders krijgt de officialsbeheerder bericht, en haalt de app de wedstrijden om 20 uur zelf op.
- Grenzen op wat iemand kan insturen en hoe vaak: bestanden, hulp bij het aanmelden, vragen, meldingen van een probleem.
- Instellingen met een adres of een link worden nagekeken voor ze bewaard worden.
- Tijdens de eerste uren van de dag rekende de app soms nog met gisteren. Nu overal met de Belgische dag.
- De lidkaart is er enkel nog voor wie in de ploeg zit, en een fiche geeft enkel nog door wat ze toont.
- Staan de berichten uit, dan bewaart het logboek geen adres of tekst meer.

## Nagekeken
- Alle tests groen. Elke nieuwe test is eerst rood gezien met een ingespoten fout.
- Aanmelden nagespeeld in een echte browser tegen de echte Worker: code, link in dezelfde en in een andere browser, een link twee keer gebruiken, de tips per toestel, en een toestel afmelden.
- Alle schermen geopend als acht soorten gebruikers.
- **Niet geprobeerd**: een echte aanmeldmail van de app, een echte iPhone, en een echte woensdagmail van de bond door de nieuwe controle.
