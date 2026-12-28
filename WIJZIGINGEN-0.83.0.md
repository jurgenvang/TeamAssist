# TeamAssist 0.83.0 — een losse training, en een zaalbeheerder

**Eerst SQL:** voer `migratie-0.83.0.sql` één keer uit in de D1-console van `teamassist` (na `migratie-0.82.0.sql`), en daarna
`schema-controle.sql` (bovenaan: *ALLES OK*). De tabel `rollen` wordt heropgebouwd, alle rollen gaan mee, en 0.82.0 blijft ermee werken.

De controle ziet geen toegelaten waarden. Kijk dat apart na; hier hoort `1` te staan:

```sql
SELECT count(*) AS zaalbeheerder_toegelaten FROM sqlite_master WHERE name = 'rollen' AND sql LIKE '%ZAALADM%';
```

- *Ploegen → Programma → Training toevoegen*, voor de coach, de coördinator en een beheerder. Eerst zie je wie bericht krijgt en wat er wringt:
  de zaal is bezet of gesloten, of het uur valt buiten de zaaluren van de club.
- Spelers, meelezende ouders en de begeleiding krijgen bericht. Wie de zalen beheert ook, met wat er wringt.
- Wordt een losse training later afgelast, verplaatst of hersteld, dan hoort zaalbeheer dat ook. Bij een vaste training niet.
- Nieuwe rol *Zaalbeheerder* (ZAALADM): zalen, zaaluren, sluitingen en rijtijden. Ziet geen personen. Trainingsuren en vakanties blijven bij de
  clubbeheerder. Zonder zaalbeheerder krijgen de clubbeheerders de berichten.

Nieuw: `POST /api/admin/trainingen/toevoegen`, het recht `zalen.beheren` (ADMIN en ZAALADM) voor alle routes van zalen en rijtijden.

Tests: `test/zaalbeheerder.test.mjs`. Achttien ingespoten fouten, elk gezien, onder meer: een andere ploeg toelaten, een droogloop die bewaart, twee
trainingen na twee keer tikken, een zaalbeheerder die personen ziet, en een waarschuwing die niet bij zaalbeheer aankomt.
