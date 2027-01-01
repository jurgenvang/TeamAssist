# TeamAssist 0.101.1 — Trainingen plannen gaat open

**Zonder SQL.**

## Hersteld
- *Trainingen plannen* gaf "er is geen actief seizoen ingesteld" en toonde niets. Het seizoen was wel ingesteld: het scherm vroeg het op een manier die de app anders las.

## Onder de motorkap
- Een test vraagt het scherm nu op langs dezelfde weg als de echte app, voor dit seizoen en voor het volgende. Gezien dat hij faalt met de oude code. Het nazicht doet hetzelfde.
- Alle 67 plaatsen waar de app een bericht stuurt, zijn één voor één uitgezet om te zien of een test het merkt. Twee keer niet: een aanduiding die ingetrokken wordt, en een ouder die weigert dat een kind de kopie uitzet. Die tests zijn er nu. De berichten zelf klopten.
- Vier tests hingen van de dag af: ze faalden rond nieuwjaar, na half januari of in de zomer. De app zelf deed wat ze moest doen.
