# TeamAssist 0.79.0 — een verplaatste wedstrijd: iedereen weet het

**Geen SQL.**

- Wijzigt de bond de dag, het uur of de zaal van een wedstrijd, dan krijgen nu ook de **spelers en de ouders die meelezen** bericht, naast de
  begeleiding. Ook wie een taak heeft bij de wedstrijd. Hetzelfde geldt voor een eigen wedstrijd die je zelf wijzigt.
- **Een andere dag**: eerdere antwoorden vervallen en de app vraagt opnieuw. Een gepubliceerde selectie wordt weer een klad; de begeleiding krijgt
  de vraag om ze na te kijken en opnieuw te publiceren. **Enkel een ander uur of een andere zaal**: alles blijft staan.
- Meer wijzigingen bij dezelfde ophaling komen in één bericht per persoon.
- In de rustige periodes (nieuw seizoen, tweede ronde) zweeg de app over elke wijziging. Speel je binnen twee weken, dan komt er nu toch bericht.
- Een rechtzetting van een gespeelde wedstrijd geeft geen bericht meer.
- Officials krijgen dit bericht pas na de overstap; tot dan doet YOAssist dat.

Tests: `test/wedstrijdbericht.test.mjs`, en aanvullingen bij de eigen wedstrijden en de officials. Tien ingespoten fouten, elk gezien: onder
meer spelers vergeten, het antwoord dat blijft staan of net te vaak vervalt, de training met hetzelfde nummer, en zwijgen vlak voor de wedstrijd.
