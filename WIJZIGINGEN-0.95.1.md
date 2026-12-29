# TeamAssist 0.95.1 — aanmelden hersteld, en 'geen internet' meteen op het scherm

**Geen SQL.** Enkel live zetten.

## Aanmelden (gemeld door Jurgen)
- **De app op je beginscherm vraagt om de code.** Op een iPhone opent de link uit de mail Safari en niet de app, en daarna werkt de code uit die
  mail ook niet meer: link en code zijn hetzelfde bewijs. Het scherm zegt dat nu, en vraagt enkel nog om de code. In een gewone browser werkt de link nog.
- **Eén mail, hoe vaak je ook tikt.** Twee tikken na elkaar gaven twee mails in dezelfde seconde, elk met een andere code, en maar één werkte.
  Nu beslist de databank wie eerst was. De knop zegt dat hij bezig is en laat geen tweede tik toe.
- **Grens per adres**: één mail per minuut, vijf per uur, twaalf per dag. Het scherm telt af tot je een nieuwe mag vragen.
- **Opnieuw proberen maakt het scherm leeg**: de oude melding en de oude code verdwijnen meteen.
- **Sluit je de app om de mail te lezen**, dan sta je bij het openen terug bij de code.
- **Eerder gebruikte adressen** staan als suggestie onder het veld, enkel op dat toestel en enkel wat hier echt binnenraakte. Een tik vult in;
  het kruisje haalt weg. Ook de suggesties van de browser zelf werken nu.
- **Afmelden** meldt enkel dit toestel af. Tot nu gingen alle andere toestellen mee.

## Geen internet
- De balk *Geen internet* komt zodra het net wegvalt, ook als je enkel kijkt en ook op het aanmeldscherm, en verdwijnt vanzelf.
- Duurt een antwoord langer dan acht seconden, dan staat er dat de app nog bezig is.
- Een bestand downloaden of opladen zonder internet bleef op *Bezig …* staan. Nu komt er een melding.

## Beveiliging: vier gaten gedicht
- **Rechten van een vorig seizoen.** Een coach van vorig jaar kon met een aangepast adres nog een activiteit maken en de ploeg mailen. Een ander
  seizoen openen kan nu enkel een beheerder; dat geldt voor elke route tegelijk.
- **Gsm-nummers.** Wie niet meer bij een ploeg hoort, kon langs dezelfde weg de nummers van nu zien.
- **Volledige backup.** Wie de rol *Backup* heeft, kon de gegevens per tabel opvragen zonder dat het in het logboek kwam. Nu staat elke lezing er.
- **Een wachtwoord dat een ander zette.** De app werkt zonder wachtwoorden, maar bij Supabase kan iedereen rechtstreeks een account met wachtwoord
  maken op het adres van een ander. Tikte dat lid daarna op de mail die dan komt, dan kon die ander mee binnen. Dat kon enkel bij wie zich nog
  nooit aanmeldde. De app weigert nu elke aanmelding met een wachtwoord. Gelezen in de code van Supabase, niet geprobeerd op het echte project.
- Een activiteit die voorbij is, kan je niet meer afgelasten.

## Kleine schermfouten
Gevonden bij het nazicht van alle schermen, per rol, op telefoon en computer.
- **Een storing is geen 'er is niets'.** Lukte het ophalen niet, dan stond er *Je begeleidt dit seizoen geen enkele ploeg*, of *Er staat nu geen
  nieuws*. Nu staat er dat het ophalen niet lukte. Ook bij het blad voor een thuisdag.
- **Grotere knoppen op een telefoon**: bellen en WhatsApp bij een ploeggenoot van de official, vinkjes, filters en het kruisje van een melding.
- Belangrijk nieuws toont de einddatum voluit in plaats van als code, en een lege lijst met schoolvakanties zegt dat ze leeg is.
- De tabel met rollen in de handleiding past nu ook op een smalle telefoon.

## Nagekeken
- 1832 tests groen. Elke nieuwe test is gezien falen tegen de fout die hij moet vangen: een vijftigtal ingespoten fouten.
- Alle schermen als ouder, coach, official en beheerder, op telefoon en computer, licht en donker: geen fouten, niets schuift opzij.
- Het aanmeldscherm en de balk zitten nu ook in de controle in de browser (`tools/nazicht-aanmelden.mjs`), op telefoon en computer, licht en
  donker. Tot nu begon die altijd aangemeld, en zag niemand dit scherm na.
- **Niet geprobeerd op een echte iPhone.**

## Naar keuze
Zet in Supabase de code in het **onderwerp** van de twee sjablonen (*Magic Link* en *Confirm signup*): `{{ .Token }} is je code voor TeamAssist`.
Dan staat ze al in de melding op je telefoon. De tekst staat in `README.md`, *De code in de mail*.

Haal bij Supabase ook de link en de code uit de sjablonen *Change Email Address* en *Reset Password*: de app gebruikt die twee niet. De tekst staat in
`README.md`, *Sjablonen die de app niet gebruikt*.
