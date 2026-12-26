# TeamAssist 0.68.0 — Wie raakt niet binnen?

**Eerst SQL:** `migratie-0.68.0.sql` in de D1-console van `teamassist`, vóór de nieuwe versie live gaat. Daarna
`schema-controle.sql`: bovenaan hoort `ALLES OK` te staan. De vorige versie blijft gewoon werken.

## Op het aanmeldscherm

Een link voor een onbekend adres vertrekt nooit, en dat adres houdt de app bewust niet bij. Wie niets ontving, kan
nu zelf hulp vragen: *Geen mail gekregen, of raak je niet binnen?*, naam invullen, *Hulp vragen*.

- Het antwoord is altijd hetzelfde. Zo kan niemand ermee uitzoeken wie lid is.
- Hoogstens 20 vragen per dag, voor iedereen samen.
- De beheerders krijgen hoogstens één bericht per dag, zonder de tekst van de aanvrager.
- Naam en adres verdwijnen 30 dagen na de laatste poging, en staan niet in het logboek.

## Bij Personen

*Wie raakt niet binnen?* toont wie hulp vroeg, en wie zich bij Supabase aanmeldde met een adres dat bij niemand staat.

- Heeft een lid dezelfde naam, dan staat het als voorstel klaar. Anders zoek je het.
- **Koppelen** zet het adres op de fiche. Een ouder adres werkt dan niet meer en krijgt een bericht. Het nieuwe adres
  krijgt een mail dat aanmelden kan.
- De app kijkt niet na of iemand is wie hij zegt. Daarom koppelt ze nooit zelf, en vraagt ze telkens een bevestiging.
- Het adres van een beheerder is hier niet te vervangen.
- Wie binnen is, verdwijnt vanzelf uit de lijst.

De privacyverklaring vermeldt nu ook de naam bij zo'n vraag.

## Tests

1339 tests. In Chromium bekeken op 360 en 1280 pixels. Niet nagekeken: een echte mail.
