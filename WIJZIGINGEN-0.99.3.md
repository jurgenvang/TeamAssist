# TeamAssist 0.99.3 — De taken bij een wedstrijd, elk in een eigen vak

**Geen SQL.**

- Op de kaart van een wedstrijd staan de taken en het vervoer elk in een eigen, even breed vak: onder elkaar op een telefoon, naast elkaar op een computer. Ze houden altijd dezelfde volgorde.
- Doet iemand de taak, dan staat er enkel nog het icoon met de naam. Je eigen taak is groen, met *Jij*. Een schermlezer hoort nog altijd welke taak het is.
- Doet nog niemand ze, dan staat er welke taak het is en *nog niemand*. *Ploegafgevaardigde* heet daar *Ploegafg.*, zodat het op één regel past. Een vak met een donkere rand kan je aantikken om de taak op te nemen; een gestreept vak is enkel om te weten.
- Het vervoer volgt dezelfde regel: rijdt er iemand, dan volstaat de auto met het aantal vrije plaatsen.
- *Teruggeven* en *Probleem melden* staan onder de vakken.
- De documentatie is nagekeken: de lijst met acties, de planning en wat ondertussen gebouwd of achterhaald is. Voorbeelden in tests en commentaar hebben verzonnen namen.

Tests: gezien dat ze falen als de volgorde wegvalt, als een taak die het gezin zelf doet twee keer verschijnt, als een genomen taak haar naam weer voluit toont, en als een vrije taak voor het kind aan te tikken is.
