# TeamAssist 0.106.0 — een standaard voor heen en terug naar de training

**Met SQL. In deze volgorde:** eerst `migratie-0.106.0.sql` in de D1-console van `teamassist`, dan `schema-controle.sql` (bovenaan hoort `ALLES OK`), dan pas live. De vorige versie blijft gewoon werken met dit schema. Er komt één tabel bij, er verdwijnt niets. Een tweede keer uitvoeren kan geen kwaad.

## Voor een gezin
- Per kind kies je één keer hoe het naar de training gaat en hoe het terugkomt. Dat geldt dan bij **elke training**. Je vindt het in *Mijn voorkeuren* onder *Heen en terug naar de training*. Een kind met een ouder in de app kan het ook zelf kiezen.
- Of vanuit een training: kies hoe het gaat en tik op **Altijd zo**.
- Is het op één weekdag altijd anders, tik dan op **Elke week op deze dag zo**. Is het één keer anders, wijzig dan enkel die training. De dag wint van de weekdag, en die van de standaard.
- Fiets, bus en te voet zijn één keuze geworden: **Zelf**. Daarnaast blijven de ouders en *Iemand anders*. Wat al ingevuld was, blijft staan.
- Een wedstrijd volgt de standaard niet: die kies je per wedstrijd.
- Enkel het gezin ziet het, zoals voorheen.

## Onder de motorkap
- *Zelf* staat in de databank als `voet`, want de tabellen van 0.105.0 kennen `zelf` niet. Zo hoefde er geen tabel heropgebouwd te worden.
- De standaard verdwijnt met de persoon, en gaat mee in de inzage en in de volledige backup.

## Nog niet nagekeken
- Op een echt toestel met een echt gezin.

## Tests
2082 tests. Fouten die de nieuwe tests zagen toen ze met opzet ingebouwd werden: de standaard die wint van een vaste weekdag; de standaard die ook bij een wedstrijd geldt; fiets of bus van vroeger die verdwijnt; een ouder die geen ouder meer is en toch blijft staan; een keuze die niets wijzigt maar toch bewaard wordt; een bewust leeg gelaten richting die weer gevuld raakt; een oude standaard die blijft staan na *Altijd zo*; het gezin dat zichtbaar is via *Aanmelden als*; en een persoon die niet verwijderd kan worden.
