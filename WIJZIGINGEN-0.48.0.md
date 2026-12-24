# TeamAssist 0.48.0 — het logboek in de app

**D1:** geen wijziging. Alles werd al bewaard; er was enkel geen scherm voor.

## Waarom

YOAssist heeft een tabblad *Logboek*, TeamAssist niet: het was bij het
overzetten vergeten en stond nergens als openstaand. Wat er misging, zag je
enkel in de D1-console. De vraag kwam er door de supabase-ping: loopt die nog?

## Wat er verandert

- **Een tabblad *Logboek*** voor wie het systeem beheert (ADMIN). Per dag, met
  filters per soort en periode, zoeken op naam, ploeg of tekst, en *Enkel open*.
  Regels zijn af te vinken, één voor één of allemaal.
- **Geplande taken bovenaan**, met de ping: wanneer elke taak laatst liep, of het
  lukte, en de laatste 24 runs. Mislukt er een, dan staat ze vooraan en klapt
  het blok vanzelf open.
- **Staat de cron stil, dan zegt het scherm dat.** Dan mislukt er namelijk niets:
  er loopt gewoon niets. Het teken is de ping, die langer dan drie uur uitblijft.

## Verschillen met YOAssist, met opzet

- Een geslaagde ping is geen logregel: 24 per dag verdringen wat aandacht vraagt.
- *Enkel open* kent geen periode: een vergeten probleem blijft in beeld.
- *Alles afvinken* raakt enkel wat al op het scherm stond, en wordt zelf gelogd.
- Het tabblad staat standaard aan. Uitzetten kan bij *Mijn voorkeuren*.

## Tests

1075 tests, waarvan 12 nieuw. Rood gezien tegen 18 fouten, onder meer: open
regels die na dertig dagen verdwijnen; `%` als jokerteken in het zoekveld;
alles afvinken voorbij wat op het scherm stond; de laatste in plaats van de
eerste mislukking van een reeks; een verse installatie die 'staat stil' meldt;
niet-ontsmette details; de UTC-dag als dagkop; de taken open voor wie enkel de
officials beheert.

Bekeken in de browser op 390 en 1280 pixels, licht en donker, als beheerder, en
als coach (die het tabblad niet krijgt).
