# TeamAssist 0.87.0 — vanaf welke dag een ploeg traint

**Eerst `migratie-0.87.0.sql`**, dan `schema-controle.sql`: bovenaan hoort `ALLES OK`. De vorige versie werkt gewoon door met dit schema.

- *Zaalbeheer → Begin van de trainingen*: één dag voor alle ploegen, en daarna aan te passen per ploeg. Je ziet eerst wat er verandert.
- Voor één ploeg ook bij *Ploegen → een ploeg → Instellingen → Vaste trainingen*.
- Later beginnen: trainingen voor die dag verdwijnen. Antwoordde er al iemand op, dan staan ze als afgelast.
- Eerder beginnen: de ontbrekende trainingen komen erbij, zonder vakanties en feestdagen, en nooit in het verleden.
- Een vaste training die bewust later in het seizoen begint, blijft staan. Wat iemand zelf verzette ook.
- Nieuwe vaste trainingen, ook uit het sjabloon, beginnen nooit voor die dag.
- De dag gaat niet mee naar een nieuw seizoen.

Tests: `test/trainingsstart.test.mjs` (10).
