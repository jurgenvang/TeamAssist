# TeamAssist 0.77.1 — elke melding apart, en duidelijker uitzetten

**Geen SQL.**

- Elke melding komt er apart bij. Tot nu droegen ze allemaal hetzelfde label, waardoor een nieuwe de vorige stil kon vervangen. Dat gold
  ook voor echte berichten. Waarschijnlijk leek *Testbericht sturen* daardoor na één keer niet meer te werken; op een iPhone zelf is het
  nog niet nagekeken.
- *Testbericht sturen* toont het uur van de test, op het scherm en in de melding.
- *Uitzetten op dit toestel* zegt dat het bezig is, en daarna *Gelukt* of *Niet gelukt*. Het werkt ook als de server niet antwoordt.
- Heeft iemand meerdere toestellen, dan krijgen ze hun melding tegelijk, met een grens van tien seconden per toestel.
- Wie je zelf aan een ploeg toevoegt, bijvoorbeeld een lid van een andere club, kreeg in de spelerslijst onterecht *niet meer bij de bond*.
  Nu staat er *zelf toegevoegd*, en zo iemand staat ook bij de ploeggenoten op het Overzicht.

Tests in `test/meldingen-en-gezin.test.mjs`, elk gezien falen tegen de fout die hij moet vangen.
