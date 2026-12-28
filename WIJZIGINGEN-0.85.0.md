# TeamAssist 0.85.0 — een databank per club

**Geen SQL.** Voor de eigen club verandert er niets: er is nog maar één club.

- De club volgt uit het adres waarop iemand de app opent (`src/clubs.js`). Elke club heeft haar eigen databank; de rest van de app
  krijgt er nooit meer dan één te zien. Rollen gelden dus vanzelf per club.
- Een adres dat bij geen club hoort, toont niets zodra er een tweede club is. Is de databank van een club niet gekoppeld, dan zegt de app dat.
- Elke club heeft haar eigen uurwerk voor de automatische taken, en een eigen adres voor de woensdaglijst.
- `tools/nieuwe-club.mjs` maakt de SQL om een club te starten, met de eerste beheerder erin. In een bestaande databank geplakt, stopt het
  zonder iets te wijzigen. De stappen staan in de README, *Een club erbij*.
- De naam en het clubnummer van de eigen club staan nergens meer in de code. Ontbreekt het clubnummer, dan haalt de app niets op en zegt ze waarom.
  Is er geen afzender ingesteld, dan staat de naam van de club op de mails.
- M17 uitgeklaard: het gratis plan van Cloudflare laat 1000 databankopdrachten per keer toe. Het betalende plan is daarvoor niet nodig.

Nog niet: de platformbeheerder, en de grens van de mails die alle clubs samen delen. Die volgen in 0.86.0.

Tests: `test/clubs.test.mjs` (13), met twee clubs naast elkaar in één Worker.
