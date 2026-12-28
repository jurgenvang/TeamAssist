# TeamAssist 0.89.0 — terreinen, ploegen toekennen en meldingen over de app

**Eerst `migratie-0.89.0.sql` uitvoeren in de databank `teamassist`, dan `schema-controle.sql`, dan pas live zetten.** De vorige versie blijft werken met het nieuwe schema.

## Zaalbeheer
- Een blok heeft een aantal **terreinen** (standaard 1). Je ziet hoeveel er vrij zijn, ook in het weekoverzicht: *nog 1 van 2 vrij*.
- **Ploeg toekennen**: tik op een blok, kies de ploeg en de periode, en zie eerst hoeveel trainingen erbij komen. De trainingen worden meteen gemaakt.
- **Verplaatsen en weghalen** op dezelfde plaats. Blijft de ploeg op dezelfde dag trainen, dan verhuizen de antwoorden mee. Anders verdwijnt een training zonder
  antwoord, en staat ze als afgelast als er al iemand antwoordde. Wat een coach met de hand wijzigde, blijft. Er vertrekt geen bericht.
- Volzet is een waarschuwing. Een thuiswedstrijd neemt de hele zaal in.
- Een coach die een training verplaatst, krijgt pas een waarschuwing als alle terreinen bezet zijn.
- Het zaalbestand heeft een kolom `terreinen`. Een ouder bestand zonder die kolom blijft werken.
- Een reeks die al gestopt is, houdt een blok niet langer bezet.

## Vraag, probleem of idee (naammenu)
- **Over de club**: gaat als bericht naar de clubbeheerders en staat open in het logboek.
- **Over de app**: een probleem of een idee, met vaste vragen. Scherm, toestel, rol en versie vult de app in. De melder ziet de status en het antwoord.
- **Meldingen over de app** bij *Dagelijks beheer*: status, prioriteit en antwoord, zonder de naam van de melder.
- `GET /api/extern/meldingen` met `MELDINGEN_SLEUTEL`: enkel lezen, zonder de melder (README).

Tests: `test/terreinen.test.mjs`, `test/appmeldingen.test.mjs`, `test/schema-089.test.mjs`.
