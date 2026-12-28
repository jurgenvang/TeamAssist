# TeamAssist 0.80.0 — bellen en berichten door de begeleiding

**Geen SQL.**

- *Ploegen → Spelers*: onder elke naam staat het gsm-nummer, met *bellen* en *WhatsApp*. Bij een minderjarige ook dat van de ouders. Coach,
  coördinator en ploegverantwoordelijke zien het, enkel van hun eigen ploeg en enkel dit seizoen. Ook de nummers van de begeleiding zelf.
- E-mailadres, adres en geboortedatum blijven voor de beheerder.
- De privacyverklaring en *Wat bewaren we?* zeggen het erbij.
- Een ploegverantwoordelijke mag nu ook berichten sturen naar de ploeg en herinneren wie nog niet antwoordde.

Gewijzigd antwoord: `/api/admin/team-leden` geeft per persoon `nummers`, als je ze mag zien.

Tests: `test/telefoon.test.mjs`. Acht ingespoten fouten, elk gezien: de ouder van een volwassene, een vorig seizoen, geen recht, wie de ploeg verliet
(speler en ouder), een inactieve ouder, de privacytekst en het nieuwe recht van de ploegverantwoordelijke. Ook hersteld: een test van het
bondaccount die heel soms bij toeval faalde.
