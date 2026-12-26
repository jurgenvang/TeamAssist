# TeamAssist 0.64.0 — Backup en terugzetten

**Eerst SQL:** voer `migratie-0.64.0.sql` uit in de D1-console van `teamassist`, daarna
`schema-controle.sql`. Bovenaan hoort *ALLES OK* te staan. Pas dan de nieuwe versie live zetten. De
vorige versie blijft intussen gewoon werken.

- **Backup downloaden** bevat geen persoonsgegevens meer: instellingen, ploegen, zalen, trainingen,
  wedstrijden en tarieven. Voor elke beheerder. Opmerkingen bij een training zitten er niet in, want
  daar kan een naam in staan.
- **Volledige backup** vraagt de nieuwe rol **BACKUP**, naast ADMIN. Het bestand wordt op je toestel
  versleuteld met een wachtwoord dat je zelf kiest; de server krijgt dat wachtwoord nooit. Elke
  download staat in het logboek, en elke beheerder krijgt een bericht als iemand de rol krijgt.
- **Terugzetten** toont eerst wat er verandert. Er wordt nooit iets verwijderd. Wat de club instelt,
  krijgt de waarde van de backup. Wedstrijden en personen worden enkel aangevuld.
- **Wie gewist is, blijft gewist.** Een ingetrokken rol of een oud adres komt ook niet terug.
- Backups van vóór 0.64.0 kan je niet terugzetten.
- `tools/ontgrendel-backup.mjs` opent een volledige backup buiten de app.

## Tests

1299 tests. Schema, SQL en herstel ook nagekeken op de echte D1-motor. In Chromium doorlopen als
beheerder met en zonder de rol BACKUP, op 360, 390 en 1280 pixels.
