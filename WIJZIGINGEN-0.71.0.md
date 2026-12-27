# TeamAssist 0.71.0 — Bundelen en herinneren

**Geen eigen SQL.** Wel eerst die van 0.68.0 en 0.69.0, als dat nog niet gebeurde.

## Herinner wie nog niet antwoordde

Bij de aanwezigheid van een training of wedstrijd staat een nieuwe knop, voor de coach, de coördinator en de beheerder.

- Je ziet eerst wie het krijgt. Pas daarna vertrekt het.
- De ouders die meelezen, krijgen het ook. In de mail staan de knoppen *Aanwezig* en *Afwezig*.
- Het kan één keer per dag per activiteit, zolang er nog geantwoord kan worden.
- Wie uitgesloten is of niet op de gepubliceerde selectie staat, krijgt niets.

## Mails gebundeld

Een Worker op het gratis plan mag vijftig oproepen per verzoek doen. Bij een grote groep konden de laatste mails dus
mislukken. Deze mails vertrekken nu samen in één oproep, elk met hun eigen tekst:

- een training afgelasten of verplaatsen;
- een maand afsluiten voor de officials;
- een selectie publiceren;
- de herinnering van 19 uur.

Weigert Resend een bundel door één slecht adres, dan zoekt de app dat adres op en krijgt de rest zijn mail.
Meldingen op een toestel blijven aparte oproepen: na 25 per bundel gaat het per mail.

Op het testadres komt elke verschillende tekst nu één keer, met voor hoeveel mensen ze bedoeld was.

## De balk bovenaan

De donkere kleur begint onder het uur en de batterij van het toestel. Dat stuk houdt de kleur van de pagina.

## API

- `GET /api/admin/aanwezigheid` geeft ook `herinneren`: hoeveel spelers een herinnering kunnen krijgen.
- Nieuw: `POST /api/admin/aanwezigheid/herinneren`, zonder `uitvoeren: true` een droogloop.

## Tests

1383 tests. 39 fouten met opzet ingebracht, allemaal gezien. In Chromium bekeken op 360 en 1280 pixels, de balk ook met
een nagebootste inkeping. Niet nagekeken: een echte mail via Resend, en de balk op een echte iPhone.
