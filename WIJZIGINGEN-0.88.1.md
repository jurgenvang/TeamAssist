# TeamAssist 0.88.1 — handleiding nagekeken, rijtijd op het nieuwe adres

**Geen SQL.**

- **Rijtijd naar uitwedstrijden**: openrouteservice sloot het oude adres in november 2026. De app gebruikt nu `api.heigit.org`. Een bestaande
  sleutel (`REISTIJD_SLEUTEL`) blijft werken. De sleutel staat niet langer in het adres van een aanvraag. Nog niet getest met een echte sleutel.
- **Handleiding**: de stappen uitgevoerd per soort gebruiker en aangevuld waar er een ontbrak, onder meer je e-mailadres wijzigen,
  je kind kiezen, een afwezigheid bevestigen, een maand afsluiten, een spelerslijst opladen en wie nergens meer bij hoort.
- **Datums** in de berichten aan officials, bij taken en in het cluboverzicht staan voluit: *zaterdag 12 september* in plaats van *2026-09-12*, ook in het Frans en het Engels.
- **Een ploegverantwoordelijke** ziet nu de activiteiten van de ploeg bij *Ploegen → Programma*, en wie komt. Tot nu ontbraken ze daar zonder uitleg.
  Maken en wijzigen blijft voor de coach en de coördinator.
- Eén speler in de selectie heet niet langer *1 spelers*.

Tests: `test/afspraak.test.mjs`, `test/vervoer-en-activiteiten.test.mjs`, `test/talen.test.mjs`.
