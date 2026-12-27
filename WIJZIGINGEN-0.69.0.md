# TeamAssist 0.69.0 — De daggrens van de mails

**Eerst SQL:** `migratie-0.68.0.sql` (als dat nog niet gebeurde), dan `migratie-0.69.0.sql`, in de D1-console van
`teamassist`, vóór de nieuwe versie live gaat. Daarna `schema-controle.sql`: bovenaan hoort `ALLES OK` te staan. De
vorige versie blijft gewoon werken.

Het gratis plan van Resend laat honderd mails per dag toe, de aanmeldcodes inbegrepen. De app houdt daar nu zelf
rekening mee.

- **Tellen.** De app telt de mails van de laatste 24 uur. Zegt Resend dat het er meer zijn, dan telt dat getal.
- **Voorrang.** Gewone berichten, zoals herinneringen en nieuws, vertrekken tot 60 mails. Dringende berichten, zoals
  een afgelasting, tot 90. De laatste 10 blijven vrij voor aanmeldcodes.
- **Uitstellen.** Wat er niet bij kan, vertrekt later, elk uur tussen 7 en 20 uur, dringend eerst. Heeft een mail dan
  geen zin meer, dan vertrekt ze niet en staat dat in het logboek. In *Mijn berichten* staat het bericht meteen.
- **Verwittigen.** De beheerders krijgen hoogstens één keer per 24 uur een bericht in de app.
- **Instelbaar.** Bij *Configuratie*: *Hoogstens zoveel mails per dag*. Met een betalend plan zet je dat hoger.

Bij *Dagelijks beheer* toont **Mails** de stand en wat er wacht. Na een afgelasting, mededeling of welkomstmail zegt
de app hoeveel mails later vertrekken.

## Tests

1358 tests. In Chromium bekeken op 360 en 1280 pixels. Niet nagekeken: een echte mail via Resend.
