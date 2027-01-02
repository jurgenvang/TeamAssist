# TeamAssist 0.111.0 — een andere zaal, een andere keuze voor heen en terug

**Met SQL: eerst `migratie-0.111.0.sql`, dan pas de nieuwe versie.** De vorige versie blijft werken met het nieuwe schema. Zet de versie er kort na live: wat een gezin tussen de SQL en de nieuwe versie nog kiest bij *Per training*, gaat niet mee.

## Gewijzigd
- **De zaal hoort bij het trainingsmoment (S127).** Gaat de training naar een andere zaal, dan stelt het gezin heen en terug daar opnieuw in. Tot dan geldt wat bij *Altijd* staat. Dat is ook zo voor één training die eenmalig elders doorgaat.
- **Ook de bus.** Een andere zaal is een andere halte, dus de bus van de vorige zaal staat er niet meer bij.
- **In *Mijn voorkeuren* staat de zaal bij elk moment.** Begint er straks een reeks in een andere zaal, dan staat die er al, met *vanaf*: zo kan je het op voorhand instellen.

## Goed om te weten
- Wat een gezin al koos, blijft staan, voor de zaal waar de volgende training op die dag doorgaat.
- Een ander terrein in dezelfde zaal telt niet als een andere zaal, en een ander uur ook niet.
- Komt de training later terug naar de vorige zaal, dan geldt de keuze van daar weer.
- Traint een ploeg twee keer op dezelfde dag in twee zalen, dan heeft elk zijn eigen keuze.

## Onder de motorkap
- **Een vaste test voor het laden.** `tools/meet-laden.mjs` meet hoe lang het duurt tot je agenda er staat, en geeft een fout als dat meer dan 10% trager is dan nu (zwak net 2,2 s en daarna 1,4 s, goed 4G 0,9 s en daarna 0,6 s), of als de app merkbaar meer ophaalt.

## Tests
2144 tests. Zestien fouten die met opzet ingebouwd werden, zagen de nieuwe tests allemaal: onder meer een keuze die toch naar de andere zaal meegaat, een bus van de vorige zaal die blijft staan, en SQL die de zaal van één verplaatste training neemt in plaats van de gewone.
