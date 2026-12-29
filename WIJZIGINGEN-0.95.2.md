# TeamAssist 0.95.2 — geen zwart scherm meer, en meldingen aanzetten

**Geen SQL.** Enkel live zetten.

## Zwart scherm (gemeld door Jurgen)
- **De app opent van je toestel.** Tot nu vroeg ze bij elke start elk bestand eerst aan het net, zonder grens in tijd. Antwoordde dat niet, dan
  bleef het scherm zwart, ook al stond alles al op het toestel. Nagespeeld in een browser: vroeger opende de app dan niet, nu in een tiende van een seconde.
- **Een nieuwe versie** komt op de achtergrond binnen. Een balk zegt het, met *Nu openen*. Doe je niets, dan opent ze de volgende keer vanzelf.
- **Nooit twee versies door elkaar**: een nieuwe versie neemt pas over als elk bestand binnen is en klopt. Lukt dat na drie keer openen niet, dan komt
  alles weer van het net.
- Het versienummer bovenaan is dat van de app op je toestel, niet dat van de server.

## Meldingen aanzetten (gemeld door Jurgen)
- **Een oude inschrijving wordt eerst weggehaald**, op het toestel en bij de app. Tot nu bleef ze staan, ook als Apple ze intussen geschrapt had.
- **Aanzetten wacht niet meer op het downloaden van de app.** De eerste keer moesten daarvoor een vijftigtal bestanden binnen zijn.
- Heb je meldingen op een iPhone geblokkeerd, dan staat er nu waar je dat terugzet.

## Icoon
- Het icoon staat vooraan in de pagina en ook op de vaste plaats waar een iPhone zoekt. Zonder icoon tekent iOS zelf een letter.

## Kleine fout
- De balk *Geen internet* kon meteen weer verdwijnen als er nog een antwoord onderweg was toen het net wegviel.

## Nagekeken
- 1838 tests groen. Zeventien ingespoten fouten, allemaal gezien.
- Nieuw: `tools/nazicht-schil.mjs` speelt in een echte browser een net na dat niet antwoordt, een nieuwe versie en een onvolledige versie. Loopt ook op GitHub.
- Ook de overgang vanaf 0.95.1 is nagespeeld.
- **Niet geprobeerd op een echte iPhone.** Dat het zwarte scherm daar dezelfde oorzaak had, is waarschijnlijk, niet bewezen.

## Voor wie de app al op het beginscherm heeft
Haal ze één keer weg en voeg ze opnieuw toe: open de app in Safari, wacht tot ze er staat, en kies *Zet op beginscherm*. Daarna aanmelden met de code
en bij *Mijn voorkeuren* de meldingen aanzetten.
