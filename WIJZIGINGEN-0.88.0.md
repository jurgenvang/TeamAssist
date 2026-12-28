# TeamAssist 0.88.0 — alles wat goedgekeurd was, in één keer

**Eerst `migratie-0.88.0.sql`**, dan `schema-controle.sql`: bovenaan hoort `ALLES OK`. De vorige versie werkt gewoon door met dit schema.

## Spelers en ouders
- Mijn agenda als lijst, week of maand (S21).
- Samen rijden naar een uitwedstrijd: ouders regelen het zelf (S3).
- Andere activiteiten, zoals een ploegfeest of stage (S4).
- Rangschikking per ploeg bij Club (S8).
- Contactlijst van de ploeg, standaard uit (C8). Toestemming voor foto's (C27).
- De andere ouder toevoegen; de club keurt goed (C29).
- Lidkaart (C32), rondleiding (C20), uitleg over het beginscherm (C37), Over TeamAssist (C21).
- Frans en Engels, ook in de berichten (C11). Zonder keuze blijft alles Nederlands.
- Agenda en aanwezigheden zonder internet (C23, C34).

## Coach en coördinator
- Opkomst per maand en van al je ploegen (C4, C26), rugnummers (C25).
- Lijsten afdrukken (C36), aanwezigheden als bestand (S13).
- Een waarschuwing als een zaal al bezet is (S10).

## Beheer
- Weekoverzicht van de zalen (S9); een zaalsluiting verwittigt de ploegen (S27).
- Vergoeding van coaches (S34). Cijfers voor het bestuur (C31).
- Dubbele fiches samenvoegen (S24), lidnummer bij een andere club (S23), opladen ongedaan maken (C38).
- Wie mist zijn berichten (S11, S26). Belangrijk nieuws ook als melding (S28).
- Aanduidingen van een hele maand vrijgeven (C19).
- Kalender voor de clubwebsite, standaard uit (C17).

## Techniek
- Elke nacht een versleutelde backup buiten de databank (S25). Vraagt een bucket bij Cloudflare.
- Accounts bij Supabase vanzelf wissen (S14). Vraagt `SUPABASE_SECRET_KEY`.
- Mails die niet aankomen (S26). Vraagt een webhook bij Resend en `RESEND_WEBHOOK_SECRET`.
- `/api/gezond` voor een dienst die van buitenaf kijkt (C35).
- Toegankelijkheid: contrast, namen bij velden, focus in panelen (C22).

Zonder die sleutels werkt de rest gewoon. De stappen staan in `README.md`.

## Licentie
TeamAssist staat onder de EUPL-1.2, zoals YOAssist. Zie `LICENSE`, en *Over TeamAssist* in de app.

## Blijft Nederlands
De schermen voor beheerders, de handleiding en de technische mails. De aanmeldmail van Supabase bestaat in één taal.

## Nagekeken
Alle tests zijn groen. Nieuwe tests werden eerst rood gezien door de fout erin te zetten, op enkele voor toegankelijkheid na.
Niet geprobeerd met een echte dienst: de bucket, het wissen bij Supabase, de webhook van Resend, en werken zonder internet op een echte iPhone.
