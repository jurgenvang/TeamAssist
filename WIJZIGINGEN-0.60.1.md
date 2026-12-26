# TeamAssist 0.60.1 — de ophalingen vielen stil

Geen SQL nodig.

## Wat er mis was

- *Wedstrijden voor de officials ophalen* liep niet meer, zonder foutmelding. Ze gaat samen met
  *Wedstrijden ophalen* in één beurt, en samen deden ze meer dan duizend opdrachten in de databank.
  Meer staat Cloudflare op het gratis plan niet toe. Ook het noteren van de mislukking lukte dan
  niet meer.
- De storing van 14 december (`status 522`) stond hier los van: toen antwoordde de bond niet.

## Wat er anders is

- Wedstrijden, officials en leden worden in bundels weggeschreven. Een bundel telt als één opdracht.
- *Logboek → Geplande taken*: een taak die elke dag hoort te lopen maar al meer dan dertig uur niets
  noteerde, staat bovenaan met *loopt niet meer*.
- Een wedstrijd waarvoor de bond nog geen datum of uur heeft, telt niet meer bij elke ronde als
  nieuw. Ze staat apart vermeld en komt erbij zodra het moment gekend is.

## Tests

1263 tests. Rood gezien tegen 22 fouten, allemaal opgemerkt. Een test met 36 ploegen en 720
wedstrijden bewaakt de grens.
