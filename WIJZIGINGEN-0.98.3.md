# TeamAssist 0.98.3 — niet meer hangen bij het openen, duidelijkere meldingen

**Geen SQL.**

## De app blijft niet meer hangen bij het openen
- Sinds 0.88.0 ging elk verzoek van de app eerst langs het deel dat op het toestel draait voor meldingen en bewaren (de *service worker*). Zit dat deel vast, dan bleef de app wachten, ook met goed internet. Nagespeeld: met 0.98.2 duurt een antwoord dan 11,7 seconden, met deze versie 2 milliseconden.
- Gegevens gaan voortaan niet meer langs dat deel.
- **Gevolg op een iPhone van voor iOS 27:** de app wordt daar niet meer op het toestel bewaard. Ze komt bij elke start van het net, en opent dus niet zonder internet. Staat ze al open, dan werkt ze verder als het internet wegvalt. Pushmeldingen blijven werken.
- Een nieuwe versie zie je op zo'n iPhone meteen bij de volgende start.

## Minder wachten, duidelijkere balk
- De app wacht bij het openen nog één seconde op het net en toont dan wat ze van de vorige keer heeft. Het nieuwe komt er vanzelf bij.
- De balk zegt welke gegevens je ziet, wat de app intussen doet en of jij iets moet doen. Hij is enkel nog rood als er iets misging.

## Beheer: de keuze van het scherm
- Op een telefoon staat er nu *Kies een scherm*, met het aantal en een duidelijke pijl. Voordien leek het een titel.

## Face ID
- Bij *Mijn voorkeuren* staat uitgelegd wat een passkey is.

## Nagekeken
- Alle tests zijn groen (1908).
- Een service worker die vastzit en de overgang van 0.98.2 zijn nagespeeld in een echte browser.
- **Niet geprobeerd op een echte iPhone.** Dat dit daar de oorzaak is, past bij wat we zagen, maar is niet bewezen.
