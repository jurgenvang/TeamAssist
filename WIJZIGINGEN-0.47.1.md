# TeamAssist 0.47.1 — Supabase wakker houden, en een alarm dat aankomt

**D1:** geen wijziging. **Supabase:** voer `supabase-ping.sql` uit in de SQL
Editor van het Supabase-project (niet in de D1-console). De volgorde maakt niet
uit: zonder het script leest de ping zoals vroeger.

## Waarom

Supabase pauzeerde het project op 29 november 2026, hoewel de app elke nacht
een ping deed. Bijna een maand lang kon niemand aanmelden, en het alarm van
0.30.1 bereikte geen enkele beheerder.

## Wat er verandert

- **De ping loopt elk uur en schrijft** een tijdstip weg, in plaats van een
  keer per dag te lezen. De publieke sleutel kan daarmee niets anders wijzigen
  dan dat ene tijdstip.
- **Het alarm negeert `bericht_modus`.** Stond die op *uit*, of op *omleiden*
  zonder adres, dan vertrok er niets. Dit is de enige uitzondering op die
  instelling, en ze gaat enkel naar beheerders.
- **'Beheerders verwittigd' staat er enkel nog als het waar is.** Tot nu toe
  noteerde het logboek dat altijd, en bleef het daarna een week stil. Kwam het
  bij niemand aan, dan staat dat er als openstaande regel, en volgt er na een
  dag een nieuwe poging.
- **Het logboek loopt niet vol:** enkel de eerste twee mislukkingen van een
  reeks krijgen een regel. Elke run staat in `taak_runs`.

Een garantie is dit niet: Supabase zegt niet hoeveel activiteit volstaat. Enkel
een betalend plan wordt zeker niet gepauzeerd.

## Tests

1063 tests, waarvan 7 nieuw. Rood gezien tegen: de ping enkel om 4 uur; geen
terugval op lezen; een alarm dat `bericht_modus` volgt; een gewoon bericht dat
ze negeert; 'verwittigd' noteren zonder dat iemand bereikt is; elk uur opnieuw
proberen; een logregel per mislukking. `supabase-ping.sql` is uitgevoerd op
Postgres 16: vanaf de oude tabel, een tweede keer, en op een lege databank.
