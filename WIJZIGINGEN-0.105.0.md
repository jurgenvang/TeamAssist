# TeamAssist 0.105.0 — heen en terug binnen het gezin, en een coach vult zijn ploeg aan

**Met SQL. In deze volgorde:** eerst `migratie-0.105.0.sql` in de D1-console van `teamassist`, dan `schema-controle.sql` (bovenaan hoort `ALLES OK`), dan pas live. De vorige versie blijft gewoon werken met dit schema. Er komen twee tabellen en een kolom bij, er verdwijnt niets. Voer het bestand één keer uit: een tweede keer geeft het de fout `duplicate column name`, en dat kan geen kwaad.

## Voor een gezin: hoe ga je, en hoe kom je terug?
- Bij elke **training** en elke **wedstrijd** kiest een gezin met symbolen hoe een kind gaat en hoe het terugkomt: fiets, bus, te voet, welke ouder brengt of haalt, of met iemand anders mee.
- Bij een training kan je dat **elke week zo** laten. Is het één keer anders, dan pas je enkel die dag aan.
- **Enkel het gezin ziet het.** Niet de coach, de ploeg of een beheerder, ook niet via *Aanmelden als*.
- Er vertrekt geen bericht over, en wie niets invult wordt er niet aan herinnerd. Wat bij een wedstrijd al aangeduid was (welke ouder brengt), blijft staan als *heen*.
- Verhuist een training naar een andere dag, dan vervalt wat voor die dag gekozen was. De gewoonte blijft.

## Voor een coach: spelers zonder ploeg toevoegen
- Bij *Ploegen*, *Spelers*. Een coach of coördinator ziet wie als speler aangesloten is, de leeftijd van de ploeg heeft en nog in geen enkele ploeg zit, met naam en geboortejaar. Geen gsm, adres of e-mail, en geen zoekveld over de hele club.
- Aanvinken, nakijken, bevestigen: de speler staat meteen in de ploeg. De coördinator krijgt bericht, of de Club Admins als er geen coördinator is.
- Wie met de hand toegevoegd werd, haalt de coach ook weer weg. Wie de bond in de ploeg zette niet.
- Wie jonger of ouder is, zet een beheerder erbij, zoals voorheen.

## Lid bij een andere club
- Bij het invullen stelt de app clubs voor: die waar onze ploegen tegen spelen. Iets anders typen blijft kunnen.
- Wie elders aangesloten is, vult dat zelf in bij *Mijn gegevens*. Een beheerder ziet op de fiche dat het zelf ingevuld en nog niet nagekeken is.
- Een lidnummer van onze eigen club, of een nummer dat al bevestigd is, past een lid niet zelf aan.

## Namen van de rollen
| Was | Is nu |
|---|---|
| Clubbeheerder | **Club Admin** |
| IT-beheerder | **IT Admin** |
| Zaalbeheerder | **Zaal Admin** |
| Financieel beheerder | **Financieel Admin** |
| Beheerder van de officials | **Youth Official Admin** |

Wie welke rol heeft en wat die mag, verandert niet.

## Zonder internet
De app bewaart weer een kopie voor zonder internet, ook als Cloudflare zijn eigen script in de pagina zet.

## Nog niet nagekeken
- Of de ledenlijst van de bond elke speler zonder ploeg juist geeft. Vergelijk de eerste keer met wat je zelf weet.
- Of de kopie voor zonder internet live opnieuw bewaard wordt: dat kan pas na het live zetten.

## Tests
2077 tests. Fouten die de nieuwe tests zagen toen ze met opzet ingebouwd werden: vervoer dat zichtbaar is voor de ploeg of via *Aanmelden als*, een ouder die niet bij het kind hoort, een gewoonte die wint van de dag zelf; een coach bij een andere ploeg, een lid dat geen speler is, een verkeerde leeftijd, iemand die al een ploeg heeft, twee coaches die tegelijk dezelfde speler kiezen, een dubbel bericht of een bericht aan wie het zelf deed; en een lid dat zijn bevestigde of eigen lidnummer wijzigt.
