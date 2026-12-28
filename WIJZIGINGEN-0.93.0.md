# TeamAssist 0.93.0 — sneller, duidelijker, en meer voor ouders, coach en beheer

**Eerst `migratie-0.93.0.sql`**, dan `schema-controle.sql`: bovenaan hoort `ALLES OK`. De vorige versie werkt gewoon door met dit schema.

## Voor iedereen
- De app opent sneller: de schermen voor beheer en coach laden pas als je ze opent (S61).
- *Mijn agenda* is korter: filters achter één knop, *Vandaag* en *Morgen* als titel, *Eerstvolgende* op de eerste kaart (S43 tot S47, S49, S50).
- Van een bericht over een training, wedstrijd of activiteit ga je naar de kaart met *Toon in mijn agenda* (S48).
- Eigen vensters om iets te bevestigen, in plaats van die van de browser (C49).

## Spelers en ouders
- Hebben twee kinderen iets op hetzelfde moment, dan staat dat op beide kaarten (S53).
- *Alle wedstrijden van dit seizoen* per ploeg, met uitslagen (S54).
- Inschrijven voor een stage of kamp: plaatsen, laatste dag, prijs en een wachtlijst die vanzelf opschuift (C44).
- Je ploeg van volgend seizoen, zodra de club ze bekendmaakt (C45).

## Coach en coördinator
- Een nota bij een training of wedstrijd, stil of ook als bericht (S52).
- Wie op een mail van de coach antwoordt, schrijft naar de coach zelf (S51).
- Verstuurde berichten nalezen en opnieuw gebruiken (S57).
- Aanwezigheden aantikken op één regel per speler (S55).
- Een teken als iemand drie keer na elkaar wegbleef zonder bericht (S56). *Wie is er wanneer weg?* voor de komende tien weken (C51).
- Coördinatoren verdelen mee de ploegen van volgend seizoen, voor hun eigen spelers (C45).

## Beheer
- *Aandacht*: wat er wacht, wat er per ploeg ontbreekt, zoeken in Beheer, en eerste stappen voor een nieuwe club (S58, S59, S60, C48).
- *Volgend seizoen*: ploegen maken, spelers plaatsen, en pas zichtbaar na *Bekendmaken* (C45).
- *Blad voor een thuisdag*, om af te drukken (C43).
- Belangrijk nieuws aan de ploegen of leeftijd die je kiest, tot vier tegelijk (C52).
- Twee kolommen bij Personen en Ploegen op een computer (C42). Tarieven met één knop *Bewaren* (C50).

## Techniek
- Mails via Cloudflare kunnen, maar staan uit. Resend blijft de standaard, en wordt later de reserve (S63). Stappen: README, *Mails via Cloudflare*.
- GitHub opent de app bij elke wijziging in een echte browser, voor vijf rollen (S62). Dat houdt niets tegen.

## Beveiliging
De hele app is nagekeken, ook wat nieuw is. Er is geen lek gevonden in wat live staat. Wel strenger gemaakt:
- een aanmeldtoken zonder einde of van een anonieme aanmelding wordt geweigerd;
- aan de wachttijd bij *Stuur me een link* is niet meer te zien of een adres gekend is;
- een meldingsadres mag enkel een gewone naam op het internet zijn; verzoeken zonder aanmelding zijn begrensd in grootte;
- een tekst die in een CSV-bestand op een formule lijkt, wordt in Excel geen formule;
- elke dag kijkt de app na of Supabase nog juist ingesteld staat;
- in de nieuwe code van deze versie: wie vorig seizoen coach of coördinator was, kon met een aangepast adres twee nieuwe schermen gebruiken. Dichtgemaakt voor ze live gingen.

## Nagekeken
Alle tests zijn groen, en alle rollen zijn in de browser bekeken op telefoon en computer.
Niet geprobeerd met een echte dienst: mails via Cloudflare, en een antwoord op een echte mail van een coach.
