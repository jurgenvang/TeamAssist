# TeamAssist 0.50.0 — de eigen aanduidingen van de bond

**D1: eerst `migratie-0.50.0.sql` uitvoeren, dan pas live zetten.** Twee
kolommen en twee tabellen erbij; bestaande gegevens wijzigen niet. Daarna
`schema-controle.sql`: bovenaan hoort 'ALLES OK' te staan.

## Wat er bijkomt (V43)

- **Aanduidingen en Mijn agenda** tonen ook de wedstrijden waarvoor Basketbal
  Vlaanderen iemand aanduidt, bij eender welke club, met een eigen label en
  kleur. Enkel om te bekijken. Een ouder ziet die van zijn kind.
- **Botsing:** duidt een beheerder iemand aan die dan voor de bond fluit, dan
  vraagt de app bevestiging. Automatisch aanvullen slaat die persoon over.
- **Agendalink en herinneringen** nemen ze mee; uit te zetten bij Mijn voorkeuren.
- **De naam bij de bond** kan de official zelf aanpassen bij Mijn voorkeuren, of
  een beheerder bij Dagelijks beheer. Standaard de naam die de bond doorgaf bij
  het ophalen van de leden, anders de gewone naam.
- **Niet in de vergoedingen:** de bond betaalt die zelf.

## Hoe het werkt

De bond heeft geen opvraging per scheidsrechter. Daarom leest de app elke nacht
de wedstrijden van alle clubs, 45 per keer om 21, 22, 23, 1, 2 en 4 uur. De clubs
vindt ze via de tegenstanders. Enkel wat bij een eigen official hoort, wordt
bewaard; andere namen worden meteen vergeten.

## Goed om te weten

- Iemand met dezelfde naam als een scheidsrechter elders in Vlaanderen krijgt
  diens wedstrijden te zien. Een andere naam bij de bond invullen lost dat op.
- De bond duidt meestal pas in de laatste twee weken aan.
- Herinneringen vertrekken pas na de overschakeling van YOAssist
  (`officials_automatisch`).
- De rekentijd op Cloudflare zelf is niet te meten vóór het live staat. Wordt een
  ronde afgebroken, dan gaat de volgende verder waar ze stopte. *Dagelijks beheer*
  toont hoeveel clubs de laatste 24 uur aan de beurt kwamen.

## Tests

1099 tests, waarvan 17 nieuw. Rood gezien tegen 38 fouten, onder meer: een
afgelaste of voorbije wedstrijd die toch verschijnt, een storing die
aanduidingen wist, te veel oproepen per keer, een club die nooit aan de beurt
komt, en een botsing die niet gemeld wordt.

Proefgedraaid tegen de echte bond, met een databank in het geheugen: 248 clubs in
zes keer, zonder fouten, en de aanduiding van een testnaam gevonden.
