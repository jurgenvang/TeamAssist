# TeamAssist 0.76.1 — een melding tijdens het laden

**Geen SQL.**

- Bij het openen staat er meteen *Bezig met laden …*. Tot nu toe bleef het scherm onder de topbalk leeg.
- Duurt het langer dan acht seconden, dan komt er uitleg bij met *Opnieuw proberen*. Dat werkt ook als er geen enkel script binnenkomt.
- Gaat er bij het openen iets mis, dan zegt de app dat. Vroeger bleef het scherm leeg.
- Sneller: de browser vraagt alle bestanden van de app tegelijk in plaats van laag per laag, en de aanmelding wordt nagekeken terwijl de
  instellingen nog onderweg zijn. Met 300 ms vertraging per oproep: van 2,2 naar 1,1 seconden tot het aanmeldscherm.

## Tests

`test/laden.test.mjs`. Gezien falen bij: een module die niet in de lijst staat, de laadmelding verborgen in de HTML, de laadmelding die
blijft staan na het aanmelden, en `start()` zonder opvang.
