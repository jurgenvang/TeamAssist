# TeamAssist 0.82.0 — hoe laat ter plaatse, en hoe laat vertrekken

**Eerst SQL:** voer `migratie-0.82.0.sql` één keer uit in de D1-console van `teamassist`, en daarna `schema-controle.sql` (bovenaan: *ALLES OK*).
Een kolom erbij (`ALTER TABLE`) en één nieuwe tabel; er wordt niets heropgebouwd, en 0.81.0 blijft ermee werken.

- Bij elke wedstrijd staat hoe laat de ploeg ter plaatse is: standaard 45 minuten vooraf, per ploeg te kiezen bij *Ploegen → Instellingen*.
- Bij een uitwedstrijd staat er ook wanneer je vertrekt, als de rijtijd gekend is.
- Te zien in *Mijn agenda*, bij *Ploegen*, in de agendalink, en in het bericht bij een selectie of een gewijzigde wedstrijd. Niet voor wie
  afwezig of niet geselecteerd is, en niet bij een afgelaste wedstrijd.
- *Zaalbeheer → Rijtijd naar uitwedstrijden*: de lijst van sporthallen met hun minuten. De app zoekt ze op bij openrouteservice, of je vult
  ze zelf in. Wat je zelf invult, wijzigt de app niet meer.

Instellen: *Vertrekplaats voor een uitwedstrijd* bij *Instellingen*, en de *Secret* `REISTIJD_SLEUTEL` (stappen in `README.md`).
Naar de dienst gaan enkel adressen van sporthallen en de vertrekplaats.

**Niet getest tegen de echte dienst**: dat kan pas met een sleutel. De vorm van de oproepen komt uit de documentatie van openrouteservice.

Nieuw: `GET`/`POST /api/admin/reistijden`, `POST /api/admin/reistijden/opzoeken` (recht `systeem.beheren`), geplande taak `reistijden` (11, 13, 15
en 17 uur). De wedstrijden in `/api/mij/agenda` en `/api/admin/wedstrijden` krijgen `afspraak`.

Tests: `test/afspraak.test.mjs`. Vijftien ingespoten fouten, elk gezien, onder meer: een vertrek bij een thuiswedstrijd, een zelf ingevulde tijd
die overschreven wordt, de sleutel in een adres, te veel oproepen per ronde, en een uur voor wie niet geselecteerd is.
