# TeamAssist 0.55.0 — beveiliging

Geen wijziging in D1: enkel de code vervangen.

## Eerst nakijken in D1 (databank `teamassist`)

Vanaf deze versie moet het adres waarmee iemand aanmeldt, het adres zijn dat nu bij die
persoon staat. Deze query toont bij wie dat verschilt; zij melden zich voortaan aan met het
adres in de tweede kolom. Staat daar bij jezelf een fout of leeg adres, zet dat eerst recht.

```sql
SELECT a.email AS meldt_nu_aan_met, p.email AS adres_bij_persoon, p.voornaam, p.achternaam
  FROM accounts a JOIN personen p ON p.id = a.persoon_id
 WHERE lower(a.email) <> lower(coalesce(p.email, ''));
```

## Gedicht

1. **Een ander seizoen.** Een coach van vorig seizoen kon met `?seizoen=` in het adres de
   aanwezigheden, de selectie en de taken van dit seizoen zien en wijzigen. Een gemeld
   probleem bij een taak ging ook naar de begeleiding van vorige seizoenen.
2. **Een ander e-mailadres.** Het oude adres hield toegang en het nieuwe kreeg een fout. Nu
   sluit het oude meteen af. Het adres van de enige beheerder kan niet wijzigen, en een adres
   wordt altijd in kleine letters bewaard: met een hoofdletter raakte die persoon niet binnen.
3. **De mailbox voor de woensdaglijst** stuurde elke mail met 'bevestig' in het onderwerp
   door naar de beheerders. Nu enkel van de bond en van Gmail. Een adres in de náám van de
   afzender telt niet meer als zijn adres.
4. **Het logboek** kon door iemand zonder aanmelding volgeschreven worden. Nu hoogstens vijf
   dezelfde regels per uur.
5. **Beveiligingsheaders** op elke pagina en elk antwoord, met een CSP die enkel eigen code
   toelaat. Antwoorden van de API worden nergens bewaard.
   **Zelf te doen:** Cloudflare → *SSL/TLS → Edge Certificates → Always Use HTTPS* aan.
6. **Aanwezigheid** vaststellen of iemand uitsluiten kan enkel bij spelers van de ploeg.

## Tests

1183 tests, waarvan 13 nieuw (`test/veiligheid.test.mjs`, via de Worker zelf). Rood gezien
tegen 38 fouten. Het nazicht in Chromium loopt voortaan met de headers aan; vijf soorten
gebruikers, geen fouten.
