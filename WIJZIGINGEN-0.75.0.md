# TeamAssist 0.75.0 — een aparte IT-beheerder

**SQL nodig:** `migratie-0.75.0.sql`, vóór deze versie live gaat. Volgorde vanaf 0.71.0: `migratie-0.72.0.sql`,
`migratie-0.73.0.sql`, `migratie-0.75.0.sql`, en dan `schema-controle.sql`. De tabel `rollen` wordt opnieuw gebouwd,
omdat SQLite een CHECK niet kan wijzigen. Alle rollen gaan mee.

## Twee rollen
| | Clubbeheerder (ADMIN) | IT-beheerder (ITADM) |
|---|---|---|
| Personen, rollen, ploegen, zalen, seizoen, nieuws, huisstijl, privacy | ja | nee |
| Logboek | alles | enkel synchronisatie, taken en fouten, zonder namen |
| Geplande taken, stand van de mails, clubbackup | nee | ja |
| Clubnummer, afzender van de mails, mails per dag | nee | ja |
| Alle andere instellingen | ja | nee |
| Bericht als een taak mislukt, de bond iets wijzigt of de daggrens nadert | nee | ja |
| Bericht over aanmeldhulp of een nieuw seizoen | ja | nee |

- **Zolang niemand IT-beheerder is, houdt de clubbeheerder alles.** Dat geldt ook als de enige IT-beheerder inactief wordt
  of geen e-mailadres meer heeft.
- Iemand kan beide rollen hebben. Enkel een clubbeheerder deelt ze uit.
- De rol vraagt een e-mailadres.
- De rol ADMIN heet op het scherm nu **Clubbeheerder**.

## Bewuste keuzes
- **De clubbeheerder houdt het volledige logboek**: daar staat wie wat deed, en dat is nodig bij een vraag over privacy.
- **Naar wie de berichten gaan** (niemand, het testadres of iedereen) blijft bij de club. Wie dat instelt, kan de mails van
  alle leden naar zichzelf sturen.
- De volledige backup met persoonsgegevens blijft voor een clubbeheerder met de rol BACKUP.

De rollen gelden in de app. Wie in Cloudflare kan, kan altijd aan de databank.

## Nagekeken
- 1455 tests. Van 36 fouten die bewust in de code gezet werden, zagen de tests er geen enkele over het hoofd.
- De drie SQL-bestanden na elkaar op het schema van 0.71.0: `ALLES OK`, alle rollen bewaard.
- In de browser als IT-beheerder (telefoon en laptop, licht en donker) en als clubbeheerder met en zonder IT-beheerder.
