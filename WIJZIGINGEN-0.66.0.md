# TeamAssist 0.66.0 — Antwoorden vanuit de mail

Geen SQL nodig.

- **De herinnering voor de aanwezigheid** heeft nu bij elke activiteit twee knoppen: *Aanwezig* en
  *Afwezig*. Wie er een aantikt, komt op een pagina die zegt waarover het gaat, en tikt op *Bevestigen*.
  Aanmelden hoeft niet.
- **Elke link** geldt voor één speler, één activiteit en één ontvanger, tot de antwoordtermijn voorbij is.
  Dezelfde regels als in de app: uitgesloten of afgelast is ook hier niet te beantwoorden.
- **Een oude mail vervalt** als het mailadres van de ontvanger wijzigt, als hij vertrekt, of als hij geen ouder
  meer is van die speler.
- **Openen alleen doet niets**: een mailscanner die elke link opent, antwoordt dus niet in iemands plaats.
- **Een reden** (ziek, gekwetst) staat nooit op die pagina. *Mijn berichten*, meldingen en het logboek krijgen
  de links niet.
- **Berichten omgeleid naar het testadres?** Dan toont de link alles, maar wordt er niets bewaard.

De herinnering staat per ploeg uit tot je ze aanzet, bij *Ploegen → Instellingen*. Wie enkel meldingen op zijn
toestel kiest, krijgt geen mail en dus ook geen knoppen.

De app maakt zelf een geheime sleutel aan in `instellingen` (`antwoord_sleutel`). Die staat niet in een backup.
Verwijder je die rij, dan werkt geen enkele verstuurde link nog.

## Tests

1313 tests. In Chromium doorlopen op 360 en 1280 pixels, ook met een kapotte link.
