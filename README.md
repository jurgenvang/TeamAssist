# TeamAssist — installatie en beheer

Het huidige versienummer staat in `src/versie.js` en op `/api/versie`. Het staat
bewust niet in deze titel: daar liep het stil achter.

Dit document beschrijft hoe je TeamAssist opzet en draaiende houdt. Wat elke
versie toevoegt, staat in de bijhorende `WIJZIGINGEN-x.y.z.md`.

Broncode: https://github.com/jurgenvang/TeamAssist — uitgebracht onder de EUPL-1.2, zie `LICENSE`.

## Wat de app doet

Voor de leden:
- **Agenda en aanwezigheid**: trainingen, wedstrijden, andere activiteiten en taken van het hele gezin; antwoorden kan ook vanuit
  de mail. Een ouder handelt voor zijn kind.
- **Rond een wedstrijd**: taken, vervoer, uur van afspraak en vertrek, selectie, en het wedstrijdverloop.
- **Berichten** per mail en als melding op het toestel, in het Nederlands, Frans of Engels.
- **Aanmelden** met een code of een link uit een mail, of met Face ID of een vingerafdruk.

Voor de begeleiding en de club:
- Ploegen, leden en wedstrijden komen van Basketbal Vlaanderen; een beheerder kiest welke ploegen de club volgt.
- Zalen en trainingsuren, ploegindeling van volgend seizoen, youth officials aanduiden, en de vergoedingen van officials en coaches.
- Een logboek, een backup met en zonder persoonsgegevens, en een privacyverklaring.

Hoe het in elkaar zit:
- Eén Worker bij Cloudflare met een D1-databank per club (`src/clubs.js`). De schermen staan in `public/`, zonder bouwstap en zonder pakketten.
- Wat iemand mag, komt enkel uit `src/lib/rechten.js`. De tests bewijzen per rol wat mag en wat niet.
- Onderdelen die een club niet gebruikt, zet ze uit als module (`src/lib/modules.js`).
- Elk uur loopt een planner (`src/lib/planner.js`), met een hartslag: zo valt het op als hij zelf stilvalt.

Alles wat gegevens aanmaakt of wegzet, is eerst een droogloop.

De tests draaien met `cd test && npm test`, zonder netwerk en zonder één
dependency: `node:sqlite` doet dienst als D1. Node 22 of nieuwer is nodig.

## Databank — eerste installatie

Bij een verse installatie geen ALTER maar een volledige opbouw. Voer
`schema-alles-in-een.sql` uit in de D1-console. Dat bestand begint met de
DROP's, zodat het ook later herbruikbaar is bij een schemawijziging die niet met
`ALTER TABLE ... ADD COLUMN` kan.

**Controleer daarna of het gelukt is.** Plak `schema-controle.sql` in dezelfde
console. Die query wijzigt niets en vergelijkt wat er staat met wat er hoort te
staan. Bovenaan verschijnt `ALLES OK`, of een aantal met daaronder de tabellen,
indexen en kolommen die ontbreken. Doe dit bij elke release waar de databank
mee verandert — de fout die dit vangt, is de ALTER die je vergat, en die meldt
zich anders pas weken later met `no such column`.

### De eerste twee dingen die er handmatig in moeten

Het schema levert een lege databank op. Twee dingen ontbreken dan nog, en zonder
allebei raakt niemand binnen: een actief seizoen — elke route weigert met een 409
zonder — en één persoon met de rol ADMIN.

Dat handmatig invoeren is meteen het bootstrapmechanisme. Er staan geen adressen
in de code: een hardcoded beheerder zou een achterdeur zijn die elke
databankwijziging overleeft, en ze wijzigen zou een deploy vragen. De D1-console
is ook de weg terug als er ooit niemand meer binnen raakt.

```sql
INSERT INTO seizoenen (code, naam, actief)
VALUES ('2026-27', '2026-2027', 1);

INSERT INTO personen (id, voornaam, achternaam, email)
VALUES ('p-beheerder', 'Voornaam', 'Achternaam', 'adres@example.org');

INSERT INTO rollen (persoon_id, rol)
VALUES ('p-beheerder', 'ADMIN');
```

Dit is enkel voor het allereerste seizoen. Elk volgend seizoen start je in de app, bij *Volgend seizoen → Nieuw
seizoen* (0.67.0).

Waar het bij de rol op aankomt: `team_guid` en `seizoen` blijven leeg. ADMIN
geldt clubbreed en over seizoenen heen, en het schema weigert de rij als er toch
een ploeg bij staat. `p-beheerder` is enkel een interne sleutel; die mag alles zijn
zolang hij uniek is.

Waar het bij het adres op aankomt: het moet **letterlijk** overeenkomen met wat
je bij het aanmelden intypt, in kleine letters. Bij Gmail is dat een valkuil: punten
vóór het apenstaartje negeert Gmail, maar wij niet. Is het adres anders, dan vertrekt
er geen mail; in het logboek staat dan `aanvraag voor een onbekend adres`.

### Controleren of het klopt

```sql
SELECT p.email, p.actief, r.rol, s.code AS seizoen
  FROM personen p
  JOIN rollen r ON r.persoon_id = p.id
  LEFT JOIN seizoenen s ON s.actief = 1
 WHERE r.rol = 'ADMIN';
```

Eén rij, met `actief = 1` en een seizoen ingevuld. Staat er `NULL` bij seizoen,
dan ontbreekt die eerste insert nog.

### Waarom de eerste beheerder handmatig moet

Er staat geen enkel e-mailadres in de code, en dat is een keuze.

Een beheerder hardcoderen zou een achterdeur zijn die elke databankwijziging
overleeft: wie het bestand ooit leest, weet welk adres altijd binnen raakt. Ze
wijzigen zou bovendien een deploy vragen, en het adres zou in een repo staan die
op GitHub gepubliceerd is.

Het alternatief — een scherm dat de eerste gebruiker tot beheerder maakt — is
erger. Zo'n scherm staat open tot iemand het gebruikt, en wie als eerste toevallig
de app opent, is beheerder van een club met gegevens van minderjarigen.

Daarom: de eerste rij komt via de D1-console binnen. Wie daar toegang toe heeft,
beheert de installatie sowieso al. Dat is meteen ook de weg terug wanneer er ooit
niemand meer binnen raakt.

### Een tweede beheerder

Een IT Admin (ITADM, sinds 0.75.0) is iets anders: die doet enkel de techniek en kan
geen rollen geven. Je geeft die rol in de app, bij *Personen*.

Doen vóór je verdergaat. Nu hangt alle toegang aan één rij; raakt dat adres
onbruikbaar, dan blijft enkel de D1-console over.

```sql
INSERT INTO personen (id, voornaam, achternaam, email)
VALUES ('p-tweede', 'Voornaam', 'Achternaam', 'adres@example.org');

INSERT INTO rollen (persoon_id, rol) VALUES ('p-tweede', 'ADMIN');
```

Meerdere beheerders naast elkaar is gewoon: `rollen` staat één rij per persoon en
per rol toe, en ADMIN geldt clubbreed. Iemand de rol weer afnemen gaat met één
regel:

```sql
DELETE FROM rollen WHERE persoon_id = 'p-tweede' AND rol = 'ADMIN';
```

Zijn persoon blijft dan bestaan — met zijn ploegen, zijn aanwezigheden en zijn
geschiedenis. Enkel wat hij mag verandert.

### Waar de toegang in de databank staat

Vier tabellen, elk met een eigen taak. `personen` zegt wie je bent, met het
e-mailadres als sleutel. `rollen` zegt wat je mag. `accounts` zegt dat je je ooit
aanmeldde en wanneer het laatst. `sessies` zegt op welke toestellen je nu aangemeld
bent: van de sleutel in de cookie staat er enkel een afdruk (SHA-256).

Iedereen overal afmelden, bijvoorbeeld na het terugzetten van een backup: `DELETE FROM sessies;`

## Aanmelden: enkel de mail telt

De app maakt de code en de link zelf, en stuurt ze via Resend. Zonder werkende mail raakt niemand
nieuw binnen; wie al aangemeld is, blijft dat. Dit moet dus in orde zijn vóór je iemand uitnodigt:

1. **Resend**: *Domains → Add domain*, de DNS-records laten zetten, en wachten tot *Verified*.
2. **Cloudflare** → *Workers & Pages* → de Worker → *Settings → Variables and Secrets → Add*: type
   *Secret*, naam `RESEND_API_KEY`.
3. **De app** → *Club → Instellingen*: de afzender, als `Naam van de club <adres@domein>`, op dat
   domein. Leeg gebruikt ze `noreply@clubassist.org`.
4. **Nakijken**: meld je af en weer aan, of vraag een code in een venster dat niets onthoudt.

De aanmeldmail trekt zich niets aan van `bericht_modus`: anders kwam niemand binnen om die te wijzigen.
Vertrekt ze niet, dan staat dat in het logboek en krijgen de IT Admins een melding op hun toestel.

Een code werkt een half uur, één keer, en enkel in de browser waar ze gevraagd werd. Na vijf foute
pogingen is ze op. De link in dezelfde mail werkt in elke browser, maar vraagt elders eerst een klik:
een mailprogramma dat links vooraf opent, meldt zo niemand aan.

### Face ID of vingerafdruk (0.98.0)

Een lid stelt dat zelf in bij *Mijn voorkeuren*, want het geldt per toestel. De app stelt het ook één keer zelf voor. Er is niets te configureren. De databank bewaart enkel de
publieke sleutel van het toestel, en die gaat nooit mee in een backup.

**Zo'n sleutel hoort bij één adres van de app.** Verhuist de app naar een ander adres, dan werken de oude niet
meer: iedereen meldt zich één keer aan met een code en stelt het opnieuw in. Kies het definitieve adres dus
best voor je alle leden uitnodigt.

### Overstappen van Supabase (0.95.2 of ouder)

Tot 0.95.2 liep het aanmelden via Supabase. Wie aangemeld was, wordt bij het openen van de app vanzelf
omgezet (`src/lib/overzetten.js`). Daarvoor moet het project nog even blijven bestaan.

1. **Eerst** stap 1 tot 3 hierboven. Bij Supabase stond een eigen afzender; de app gebruikt die niet. Nakijken kan al in
   de oude versie: *Mijn voorkeuren → Testbericht sturen* vertrekt langs dezelfde weg als straks de code.
2. De SQL en de nieuwe versie.
3. **Meteen daarna**, in Supabase: *Authentication → Sign In / Providers*: *Allow new users to sign up* uit, en
   bij *Authentication → Emails → SMTP Settings* de eigen mailserver (*Custom SMTP*) uit. Anders kan iemand daar nog
   aanmeldmails laten vertrekken, op jullie tegoed bij Resend. De bestaande aanmeldingen blijven werken.
4. **Na een maand**, als iedereen de app eens opende: het project verwijderen (*Project Settings → General →
   Delete project*), en bij de Worker de secrets `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL` en `SUPABASE_JWT_SECRET`, voor zover ze er staan. Wie de app
   intussen niet opende, meldt zich één keer opnieuw aan. De privacyverklaring noemt Supabase vanzelf
   niet meer zodra `SUPABASE_URL` weg is.

Zolang `SUPABASE_SECRET_KEY` er staat, wist de app daar elke dag de accounts van wie in de app gewist werd.

### Weten welke mails niet aankomen (sinds 0.88.0)

Resend kan de app melden dat een mail geweigerd werd. Een beheerder ziet dat dan bij
*Personen → Wie mist zijn berichten?*.

1. Resend → *Webhooks → Add Webhook*.
2. Adres: `https://teamassist.clubassist.org/api/mailgebeurtenis` (het adres van je app).
3. Kies `email.bounced`, `email.complained`, `email.delivered`, `email.delivery_delayed`,
   `email.failed` en `email.suppressed`. **Niet** `email.opened` en `email.clicked`: wie
   een mail opent, bewaart de app niet.
4. Open de webhook, kopieer de *Signing Secret* (`whsec_…`) en zet ze bij de Worker als
   *Secret*, naam `RESEND_WEBHOOK_SECRET`. Tot dan antwoordt het adres 404.

### Mails via Cloudflare (sinds 0.93.0, niet verplicht)

De app kan haar mails rechtstreeks via Cloudflare versturen in plaats van via Resend. Dat
vraagt het betalende plan van Workers: $5 per maand voor alle clubs samen, met 3.000 mails
erin en $0,35 per duizend extra. Resend blijft de reserve: lukt een mail niet bij Cloudflare,
dan vertrekt hij via Resend.

1. Cloudflare → *Workers & Pages → Plans*: kies *Workers Paid*.
2. Cloudflare → *Compute → Email Service → Email Sending → Onboard Domain*. Kies het domein
   van je afzender en laat de DNS-records toevoegen. Wacht tot het domein klaarstaat.
3. Haal in `wrangler.toml` de `#` weg voor de twee regels van `MAIL`, onderaan, en zet dat
   op `main`.
4. In de app: *Club → Instellingen → Mails vertrekken via*: kies Cloudflare. Stuur
   daarna een testbericht vanuit *Mijn voorkeuren*.
5. Zet *Hoogstens zoveel mails per dag* pas hoger als dat enkele dagen goed gaat. Cloudflare
   heeft een eigen daggrens, die je op hun pagina ziet.

Terug kan altijd: kies weer Resend, er is geen nieuwe versie voor nodig. Welke mails niet
aankomen, meldt enkel Resend aan de app; bij Cloudflare staat het in hun eigen logboek.

### Elke nacht een backup (sinds 0.88.0)

De app bewaart elke nacht alles buiten de databank, in R2, de opslag van Cloudflare. Na
dertig dagen gaat het weg. Het is versleuteld: de app kan het maken, maar niet lezen.

1. Cloudflare → *R2 Object Storage*. De eerste keer vraagt Cloudflare een betaalkaart, ook
   al is het gebruik van één club gratis (tot 10 GB).
2. *Create bucket*, naam `teamassist-backup`, en bij de plaats *Specify jurisdiction →
   European Union*. Laat de publieke toegang uit.
3. Haal in `wrangler.toml` de `#` weg voor de regels van `NACHTBACKUP`, onderaan, en zet dat
   op `main`. Doe dit niet vóór stap 2: zonder bucket mislukt elke deploy. Koppel de bucket
   ook niet in het dashboard, want dat verdwijnt bij de volgende deploy.
4. In de app, met de rol *Volledige backup*: *Techniek → Backup → Elke nacht een
   backup → Sleutelbestand maken*. Bewaar het bestand en het wachtwoord op twee
   verschillende plaatsen, en geef ze ook aan een tweede persoon. **Zonder die twee kan
   niemand een backup nog openen.**
5. *Nu een backup maken*, en daarna *Openen en vergelijken*. Dan weet je dat het werkt.

De backup loopt om 1 uur, en gaat om 2, 4 en 5 uur verder als hij niet in één keer klaar
raakt. Lukt het die nacht niet, dan staat het in het logboek.

**Is de databank zelf weg?** Maak een nieuwe (`schema.sql`, en de eerste beheerder met de
hand, zoals bij een eerste installatie), geef jezelf de rol BACKUP en open de laatste nacht.

### Een dienst die kijkt of de app nog leeft (sinds 0.88.0)

Ligt de app plat, dan kan ze dat zelf niet meer melden. Neem een gratis dienst die elke
paar minuten een adres opvraagt, zoals UptimeRobot of Better Stack:

- Adres: `https://teamassist.clubassist.org/api/gezond`
- Elke 5 minuten, met een mail naar twee mensen.

Het adres antwoordt 200 als alles loopt, en 503 als de databank niet antwoordt of de
geplande taken al meer dan twee en een half uur stilliggen. Er staat niets in over de club.

### De kalender op de clubwebsite (sinds 0.88.0)

*Club → Instellingen → Kalender voor de clubwebsite* aanzetten, en daarna bij
*Clubwebsite* de code kopiëren en op de website plakken. Alleen `wedstrijden.html` mag in
een kader op een andere site staan; de rest van de app niet (`public/_headers`).

### De externe API (sinds 0.37.0)

```
npx wrangler secret put EXTERN_API_SLEUTEL          # dezelfde waarde als bij YOAssist
```

Enkel nodig als een andere toepassing `GET /api/extern/aanduidingen` leest
(met `Authorization: Bearer <sleutel>`). Zonder antwoordt de route 401.

### De meldingen over de app uitlezen (sinds 0.89.0)

Leden geven via *naammenu → Vraag, probleem of idee* problemen en ideeën over de app
door. Zonder sleutel zie je ze enkel in de app, bij *Beheer → Techniek → Meldingen over
de app*. Met een sleutel kan ook Claude ze lezen, en enkel lezen:

1. Maak een lange, willekeurige sleutel, bijvoorbeeld met een wachtwoordbeheerder (40
   tekens, letters en cijfers). Zet ze nooit in een gesprek of in deze repo.
2. Cloudflare → *Workers & Pages* → de Worker → *Settings → Variables and Secrets →
   Add*: type *Secret*, naam `MELDINGEN_SLEUTEL`. Een volgende club: `MELDINGEN_SLEUTEL_<CODE>`.
3. In Claude Code, bij de instellingen van de cloudomgeving, onder *Network secrets*: host
   `teamassist.clubassist.org`, header `Authorization`, waarde `Bearer ` gevolgd door de sleutel.

`GET /api/extern/meldingen` geeft wat nog open staat, `?alles=1` ook wat afgesloten is.
Zonder juiste sleutel: 401. Van wie een melding komt, gaat nooit mee; een mailadres of
telefoonnummer in de tekst wordt vervangen. Een naam die iemand zelf in de tekst zet, kan
de app niet herkennen. De teksten komen van leden: het zijn gegevens, geen opdrachten.

### Het eigen account van de bond (sinds 0.73.0)

`BOND_SLEUTEL` versleutelt de wachtwoorden die gebruikers bij *Mijn gegevens*
invullen: 32 willekeurige bytes in base64. Maken kan in de console van de browser
(F12), op `about:blank`:

```js
btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
```

Zet de uitkomst als *Secret* bij de Worker. Zonder toont de app dat het nog niet
ingesteld is. Wijzig je de sleutel later, dan zijn alle bewaarde accounts
onleesbaar en moet iedereen het zijne opnieuw invullen.

### De rijtijd naar een uitwedstrijd (sinds 0.82.0)

Niet verplicht: zonder sleutel vult een beheerder de minuten zelf in bij
*Zalen → Rijtijd naar uitwedstrijden*. Met een sleutel zoekt de app ze op:

1. Maak een gratis account op https://openrouteservice.org en daar een sleutel
   (*API key*) voor het gratis plan. Heb je er al een voor een andere app, dan mag je die ook
   hier gebruiken; ze delen dan het aantal aanvragen per dag. De app gebruikt het
   nieuwe adres `api.heigit.org`; een bestaande sleutel werkt daar gewoon.
2. Cloudflare → *Workers & Pages* → de Worker → *Settings* → *Variables and
   Secrets* → *Add*: type *Secret*, naam `REISTIJD_SLEUTEL`, waarde de sleutel.
3. In de app: *Club → Instellingen → Vertrekplaats voor een
   uitwedstrijd*, een volledig adres.
4. *Zalen → Rijtijd naar uitwedstrijden → Nu opzoeken*. Daarna doet de app
   het vier keer per dag zelf, een paar zalen per keer.

Naar buiten gaan enkel de vertrekplaats en de adressen van sporthallen, nooit
iets over een lid. De rijtijd houdt geen rekening met files.

### De bus naar de training (sinds 0.107.0)

Niet verplicht: zonder sleutel staat er nergens iets over een bus. Met een sleutel kiest een
gezin een bus van De Lijn bij een training, en toont de app of hij op tijd is.

1. Maak een gratis account op https://data.delijn.be en bevestig je e-mailadres.
2. Ga naar *Products*, open *Open Data Free Subscribe Here*, geef het abonnement een naam en kies
   *Subscribe*. Er is geen goedkeuring nodig.
3. Open je *Profile* en kopieer de *Primary key*.
4. Cloudflare → *Workers & Pages* → de Worker → *Settings* → *Variables and
   Secrets* → *Add*: type *Secret*, naam `DELIJN_SLEUTEL`, waarde de sleutel.

Is ook de sleutel voor de rijtijd ingesteld en heeft de zaal een adres, dan stelt de app
haltes dicht bij de zaal voor. Anders zoekt iedereen zijn halte op naam.

Naar De Lijn gaan haltenummers, een datum en wat iemand als halte intikt, nooit een naam. De Lijn
beperkt het aantal vragen zonder te zeggen hoeveel. Is de grens bereikt of wordt de sleutel geweigerd,
dan staat dat in het logboek en toont de kaart enkel het gewone uur.

### Codes per sms (sinds 0.108.0, niet verplicht)

Zonder sleutel staat er nergens iets over sms. Met een sleutel kan een lid zonder e-mailadres zich de
eerste keer aanmelden met zijn gsm-nummer, en kan iedereen zijn nummer bevestigen. De app stuurt enkel
codes, nooit berichten. Een sms kost ongeveer 7 cent.

Met Spryng, zonder abonnement (je koopt vooraf een aantal sms'en):

1. Maak een account op https://www.spryng.be en koop een tegoed.
2. Maak in het portaal bij *Developer Tools* een *API key*, en noteer je accountnummer. Dat begint
   met `SPNL` of `SPBE`.
3. Cloudflare → *Workers & Pages* → de Worker → *Settings* → *Variables and
   Secrets* → *Add*: type *Secret*, naam `SMS_SLEUTEL`, waarde de sleutel.
4. In de app: *Beheer → Instellingen → Club → Instellingen → Codes per sms*. Kies *Spryng* en vul het
   accountnummer in. Heeft de club een IT Admin, dan doet die dit.
5. *Beheer → Instellingen → Techniek → Codes per sms → Een test-sms naar mezelf*. Wat de dienst antwoordt,
   staat op het scherm.

Met Brevo gaat het net zo: de sleutel staat daar bij *SMTP & API*, een accountnummer is niet nodig, en
Brevo kan vragen om de afzender `TeamAssist` eerst te registreren.

De grens per dag (standaard 50) houdt de kosten in toom. Per persoon vertrekken er hoogstens drie per
uur en vijf per dag. Is de grens bereikt of weigert de dienst, dan staat dat in het logboek. In België
vervangt de operator de afzender meestal door een kort nummer; daarom staat de naam van de club in de tekst.

Wie een rol met beheer heeft, krijgt nooit een code per sms: een gsm-nummer is over te nemen. Naar de
dienst gaan enkel het nummer en de code. Sluit met de dienst ook een verwerkersovereenkomst.

### Pushmeldingen (sinds 0.29.0)

```
node tools/maak-vapid.mjs                           # één keer: maakt een sleutelpaar
npx wrangler secret put VAPID_PUBLIEK               # de eerste regel
npx wrangler secret put VAPID_PRIVE                 # de tweede regel
npx wrangler secret put VAPID_CONTACT               # een mailadres, bv. beheer@clubassist.org
```

Zonder Node kan het ook in de console van de browser (F12), op een lege
bladzijde als `about:blank`. Plak dit, en zet de twee uitkomsten in het
dashboard: Workers & Pages → `teamassist` → Settings → Variables and Secrets →
Add, telkens als *Secret*.

```js
(async () => {
  const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const b = new Uint8Array(await crypto.subtle.exportKey('raw', p.publicKey));
  const publiek = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const prive = (await crypto.subtle.exportKey('jwk', p.privateKey)).d;
  console.log('VAPID_PUBLIEK\n' + publiek + '\n\nVAPID_PRIVE\n' + prive);
})();
```

Zonder deze drie werkt alles gewoon per mail; Mijn voorkeuren zegt dan dat
meldingen nog niet ingesteld zijn. Maak het paar maar één keer: een nieuw paar
maakt elk ingeschreven toestel ongeldig. De sleutels van YOAssist kunnen ook,
maar het abonnement hangt aan het domein — officials schrijven zich op
`teamassist.clubassist.org` hoe dan ook opnieuw in.

De D1-databank heet `teamassist` en heeft id
`0180e02c-f331-4f75-9e29-3f8f004ca1b5`; dat staat al ingevuld in
`wrangler.toml`. Het is geen geheim maar een verwijzing — zonder toegang tot het
Cloudflare-account valt er niets mee te doen. Als secret of variabele kan het
overigens niet: een binding wordt bij het deployen opgelost, vóór er iets van
`env` bestaat.

## De app achter clubassist.org

Er verandert niets aan de code: alles gebeurt in Cloudflare en Resend. Het workers.dev-adres blijft werken, dus overstappen kan in stappen.

1. **Het domein in Cloudflare.** Gekocht bij Cloudflare: het staat er al.
   Elders gekocht: *Add a domain*, en bij de registrar de nameservers op die
   van Cloudflare zetten. Wachten tot het op *Active* staat.
2. **De Worker aan `teamassist.clubassist.org`.** Workers & Pages →
   `teamassist` → Settings → Domains & Routes → Add → *Custom domain* →
   `teamassist.clubassist.org`. Cloudflare maakt het DNS-record en het
   certificaat zelf. In het dashboard, niet in `wrangler.toml`: dan blijft
   de deploy vanaf GitHub zoals ze is.
3. **`clubassist.org` zelf stuurt door** (I1: 301 naar de app).
   - DNS → Records: voor `clubassist.org` een record via Cloudflare (oranje
     wolkje), bv. `AAAA` naar `100::`. Zonder record komt het verzoek nooit
     bij Cloudflare aan.
   - Rules → Redirect Rules: *Hostname equals* `clubassist.org` (en eventueel
     `www.clubassist.org`) → *Dynamic*,
     `concat("https://teamassist.clubassist.org", http.request.uri.path)`,
     301, *Preserve query string* aan.
4. **Resend**: Domains → Add domain → `clubassist.org`, de DNS-records laten
   zetten (*Auto configure* met Cloudflare) of zelf toevoegen, en wachten tot
   *Verified*. Tot dan weigert Resend mail vanaf `noreply@clubassist.org`.
5. **Pushmeldingen** hangen aan het adres: op het nieuwe adres zet iedereen
   ze één keer opnieuw aan; op een iPhone ook de app opnieuw op het
   beginscherm zetten, vanaf het nieuwe adres.
6. **Controleren**: `https://teamassist.clubassist.org` openen en je aanmelden.
   `https://clubassist.org` moet doorsturen.

**Nog niet:** `yoassist.org` aan deze Worker hangen. Vanaf dan stuurt
TeamAssist alles van `yoassist.org` door, behalve `/api/kalender/` en
`/api/extern/` — en is YOAssist onbereikbaar terwijl het nog live is. Dat
hoort bij de overstap (fase 5), samen met Email Routing voor de woensdaglijst
en `officials_automatisch`.

**Bij de overstap ook een doorverwijzing in Cloudflare zetten** (Rules → Redirect
Rules) voor `yoassist.org`, behalve `/api/kalender/` en `/api/extern/`. De
Worker stuurt enkel door wat geen bestand is: `/` is `index.html`, en dat geeft
Cloudflare zelf, zonder de Worker te vragen.

## De app naar een ander adres (0.78.0)

Voorbeeld: `leuvenbears.clubassist.org`. Het oude adres blijft werken.

1. **Cloudflare**: Workers & Pages → `teamassist` → Settings → Domains & Routes →
   Add → *Custom domain* → `leuvenbears.clubassist.org`. Wachten tot het
   certificaat *Active* is.
2. **De app** openen op het nieuwe adres en aanmelden.
3. **Beheer → Club → Instellingen → Adres van de app**: de knop met het
   nieuwe adres. Vanaf dan staat het in elke mail, en toont het oude adres waar
   de app nu is.
4. Op elk toestel: meldingen uitzetten op het oude adres, de app van het
   beginscherm halen, en alles opnieuw doen op het nieuwe.
5. Bestaat er een doorverwijzing van `clubassist.org` naar de app, pas ze aan.

## Lidgeld (sinds 0.104.0)

Staat uit tot een Club Admin of Financieel Admin het aanzet, bij *Beheer → Lidgeld*. De stappen staan in de handleiding. Wat er technisch achter zit:

- **QR-code**: de Europese standaard voor overschrijvingen (EPC069-12), getekend in de browser (`public/js/qr.js`). Geen betaaldienst, geen kosten per betaling.
- **Mededeling**: een Belgische gestructureerde mededeling per lid en per seizoen, met controlegetal, uit `lidgelden.id`. Neem die tabel dus mee in de volledige backup, en hernummer nooit.
- **Bankbestand**: CODA of CAMT.053. De browser leest het (`public/js/bankbestand.js`). Naar de server gaan enkel lid, bedrag, datum en een onomkeerbaar kenmerk.
- De rekening zit niet in de clubbackup: wie enkel de techniek doet, kan ze zo niet vervangen. Na een herstel vult een beheerder ze opnieuw in.

## YOAssist overzetten (I1)

```
node tools/migreer-yoassist.mjs yoassist-backup.json teamassist-backup.json            # enkel het rapport
node tools/migreer-yoassist.mjs yoassist-backup.json teamassist-backup.json --sql uit.sql
```

Een YOAssist-adres dat eigenlijk van een ouder is, zet je in een keuzebestand
en geef je mee met `--keuzes keuzes.json`:

```json
{ "ouder@example.org": { "ouder": { "voornaam": "Voornaam", "achternaam": "Achternaam" } } }
```

Het adres gaat dan naar de ouder, het kind blijft zonder adres, en ze worden
gekoppeld. Het rapport noemt de adressen die er vermoedelijk in horen.

Beide backups komen van Beheer → backup in de respectieve app. Die van TeamAssist
moet de volledige zijn (rol BACKUP); open ze eerst met
`BACKUP_WACHTWOORD=… node tools/ontgrendel-backup.mjs`, en gooi het leesbare bestand daarna weg. Lees eerst het
rapport. Met `--sql` komt er `uit.sql`, en ernaast `uit-1.sql`, `uit-2.sql`, …
van elk hoogstens 90 kB: die voer je na elkaar uit in de D1-console. Opnieuw
uitvoeren maakt geen dubbels. Pas bij de overschakeling (fase 5), met verse
backups.

### De woensdaglijst van de bond (sinds 0.34.0)

Basketbal Vlaanderen stuurt elke woensdag een nieuwsbrief met de wedstrijden
zonder officials. De Worker leest die zelf, via een `email()`-handler. Pas bij
de overstap (fase 5), want tot dan komt ze bij YOAssist binnen:

1. Cloudflare → het domein → **Email Routing**: een adres (bv.
   `vbl@clubassist.org`) met als bestemming *Send to a Worker* → `teamassist`.
2. Dat adres inschrijven op de nieuwsbrief van de bond, of er een mailbox naar
   laten doorsturen. Vraagt Gmail of de bond een bevestiging, dan stuurt de app
   die door naar de beheerders: het adres zelf is geen mailbox. Enkel van
   `forwarding-noreply@google.com` en `info@basketbal.vlaanderen` (0.55.0): van een
   ander zou het phishing in naam van de app zijn. Komt er niets door, kijk dan in
   het logboek bij *mail genegeerd* welk adres het stuurde. Sinds 0.96.0 moet Cloudflare
   bovendien bevestigen dat de mail echt van dat domein komt (DMARC of DKIM). Lukt dat niet, dan
   staat *afzender niet bewezen* in het logboek, met het oordeel van Cloudflare erbij.
3. Beheer → Club, *Instellingen*: *Automatische taken voor de officials* aanzetten
   (`officials_automatisch`). Zonder lopen de
   woensdagregel om 14 uur, de terugval om 20 uur en de avondcontrole niet.

Of de lijst binnenkomt: `GET /api/admin/officials/woensdaglijst`.

## Mensen uitnodigen (sinds 0.53.0)

*Beheer → Berichten → Welkomstmail*, of onderaan de fiche van één persoon. Eerst
*Voorbereiden*, dan *Versturen*. Vooraf nodig: het afzenderdomein bij Resend, en
`bericht_modus` op `normaal`.
Op `omleiden` gaat er één voorbeeld naar het omleidadres, en telt het niet mee.

Het gratis plan van Resend laat honderd mails per dag toe, voor alles samen.
Sinds 0.69.0 bewaakt de app dat zelf (`src/lib/maildienst.js`, instelling *Hoogstens
zoveel mails per dag*): gewone berichten tot 60 %, dringende tot 90 %, de rest is
voor aanmeldcodes. Wat er niet bij kan, vertrekt later, elk uur tussen 7 en 20 uur.
Met een betalend plan zet je de instelling hoger. Mislukt een batch, dan zit wie
erin zat er de volgende keer gewoon weer bij.

De handleiding voor de gebruikers is `public/handleiding.html`.
De privacyverklaring staat in `src/lib/privacy.js`; `public/privacy.html` toont ze pas na publicatie.

## Alle sleutels en koppelingen

Een sleutel (*Secret*) zet je bij Cloudflare: Workers & Pages → `teamassist` → *Settings* → *Variables and Secrets*. Zet er nooit een in de
code of in `wrangler.toml`.

| Naam | Waarvoor | Nodig? |
|---|---|---|
| `RESEND_API_KEY` | mails versturen, ook de aanmeldcode | ja |
| `VAPID_PUBLIEK`, `VAPID_PRIVE`, `VAPID_CONTACT` | meldingen op het toestel | anders gaat alles per mail |
| `BOND_SLEUTEL` | het eigen account van Basketbal Vlaanderen versleuteld bewaren | enkel daarvoor |
| `REISTIJD_SLEUTEL` | de rijtijd naar uitwedstrijden opzoeken | anders vult een beheerder ze in |
| `DELIJN_SLEUTEL` | een bus kiezen bij een training, en zien of hij op tijd is | anders staat er niets over een bus |
| `SMS_SLEUTEL` | een code per sms, om aan te melden of een nummer te bevestigen | anders staat er niets over sms |
| `RESEND_WEBHOOK_SECRET` | zien welke mails niet aankomen | naar keuze |
| `MELDINGEN_SLEUTEL` | problemen en ideeën over de app uitlezen | naar keuze |
| `EXTERN_API_SLEUTEL` | de externe API van de officials | naar keuze |
| `SUPABASE_…` | wie voor 0.96.0 aangemeld was, omzetten | mag weg na de overstap |

Koppelingen (*bindings*) staan in `wrangler.toml`: `DB` (de databank) en `ASSETS` (de schermen) altijd; `NACHTBACKUP` (een bucket),
`MAIL` (mails via Cloudflare) en `PLATFORM` (vanaf een tweede club) naar keuze.

## Bij een volgende versie

`schema-controle.sql` wordt gegenereerd uit `schema.sql` en niet met de hand
bijgehouden:

```
node tools/genereer-controle.mjs
node tools/genereer-schemas.mjs
```

Het tweede bouwt `schema-alles-in-een.sql` en `schema-kaal.sql` opnieuw op
(sinds 0.28.0; daarvoor met de hand).

Er staat een test op die faalt zodra ze uit elkaar lopen. In YOAssist bleef
de backuplijst jarenlang achter op het schema, telkens wanneer er een tabel
bijkwam, precies omdat zo'n test er niet was.

Na elke wijziging in `public/`:

```
node tools/genereer-preload.mjs
```

Dat maakt de taalbestanden in `public/js/talen/`, en vernieuwt de lijst van bestanden in `index.html` en de controlegetallen in `sw.js`. Zonder neemt een toestel de
nieuwe versie niet over.

Een nieuwe tekst voor leden krijgt een vertaling in `src/lib/talen.js`, of een regel met de reden in
`tools/talen-niet.txt`. `node tools/teksten.mjs --nieuw` toont wat ontbreekt.

Een scherm nakijken zoals een gebruiker het ziet (sinds 0.46.1):

```
node tools/nazicht.mjs carl 390 licht     # een coach die geen beheerder is, op telefoonbreedte
node tools/nazicht.mjs petra 390 donker   # een ouder, donkere modus
node tools/nazicht.mjs zara 390 licht     # een Zaal Admin (0.83.0)
node tools/nazicht.mjs ivo 390 licht      # een IT Admin; IT=1 bij een ander: er is er een
```

Het script opent elk tabblad en elk paneel in Chromium, tegen de echte routes
op een testdatabank met verzonnen gegevens. Het meldt JavaScript-fouten,
antwoorden met status 400 of hoger en alles wat buiten het scherm valt, en
bewaart schermafdrukken. Het vraagt Playwright en hoort niet bij `npm test`.
De personen staan bovenaan in het script.

Twee delen zijn ook apart te starten: `tools/nazicht-schil.mjs` (opent de app altijd in de nieuwste versie, en ook zonder
internet?) en `tools/nazicht-vast.mjs` (werkt ze nog als de service worker vastloopt?). `tools/nazicht-aanmelden.mjs`,
het aanmeldscherm, loopt mee met `nazicht.mjs`. `tools/nazicht-demo.mjs` opent de demo met elke rol.
Op GitHub lopen de tests en dit nazicht bij een push (`.github/workflows/`).

**Hoe snel opent de app?** `node --no-warnings tools/meet-laden.mjs` (0.111.0) opent ze als ouder, met een nagebootste telefoon
op een zwak net en op goed 4G, en vergelijkt met `tools/laden-grenzen.json`: hoogstens 10% trager, 8 kB zwaarder, twee
verzoeken en twee vragen aan de databank meer. Wordt het met opzet zwaarder, of werd het sneller: zelfde opdracht met
`--bewaar`, en in de backlog waarom. Het aantal bestanden en hun grootte kijken ook de gewone tests na. De meting is een
nabootsing: op een echte telefoon zijn de tijden anders, maar wordt ze hier trager, dan daar ook.

## Hoe lang je aangemeld blijft (sinds 0.39.2)

Tot je afmeldt. De Worker zet een cookie (`__Host-ta`: HttpOnly, Secure, SameSite=Strict, 400 dagen), en die
termijn begint opnieuw telkens je de app opent. Opnieuw aanmelden hoeft dus enkel na afmelden, op een nieuw
toestel, in een andere browser, na een ander e-mailadres, of na 400 dagen zonder de app te openen.

Iedereen ziet bij *Mijn gegevens → Waar ben je aangemeld?* zijn toestellen, en kan er een op afstand
afmelden. De meldingen op dat toestel stoppen dan ook.

## Beveiliging (sinds 0.55.0)

- **Een ander e-mailadres** bij een persoon sluit het oude meteen af; wie nog
  aangemeld was, meldt zich opnieuw aan met het nieuwe, en het oude adres krijgt een bericht (0.96.0). Het adres van de enige
  beheerder kan niet wijzigen in de app: een tikfout zou iedereen buitensluiten.
- **De headers** staan in `src/lib/kopregels.js` en, voor de bestanden in `public/`,
  in `public/_headers`. Een test legt ze naast elkaar. Geen `<script>`, `style=` of
  `onclick=` in de HTML: de browser voert ze niet uit.
- **Enkel https**: Cloudflare → het domein → *SSL/TLS → Edge Certificates → Always Use
  HTTPS*. Dat kan de app niet zelf, want de bestanden gaan buiten de Worker om.
- **Het logboek** bewaart hoogstens vijf dezelfde regels per uur van wat iemand zonder
  aanmelding kan uitlokken.

- **De agendalinks** (`/api/kalender/…`) werken zonder aanmelden: de sleutel in de link is
  het bewijs. Gaf iemand hem door, dan maakt die persoon zelf een nieuwe bij *Mijn
  voorkeuren*, of zet hij de link uit. Is de persoon niet meer actief, dan stopt zijn link vanzelf.
- **Een rol waarmee iemand iets beheert** geven, meldt de app aan elke beheerder (0.96.0).

## Als er iets misgaat bij het aanmelden

**Je moet toch opnieuw aanmelden.** Kijk of je de app in dezelfde browser
opent als waar je je aanmeldde. Een link in de Gmail-app opent in de browser
van Gmail, een iPhone-app op het beginscherm is een eigen browser. Gebruik
daar de code. Tot 0.95.0 meldde *Afmelden* op één toestel ook alle andere af;
sinds 0.95.1 enkel het toestel zelf.

**De code werkt niet.** Ze werkt een half uur, één keer, en enkel op het toestel waar ze gevraagd werd.
Per persoon vertrekt er hoogstens één mail per minuut, vijf per uur en twaalf per dag; wat daarboven
gevraagd wordt, staat in het logboek als *te veel aanmeldmails gevraagd voor hetzelfde adres*.

**"Er is nog geen actief seizoen ingesteld."** Elke route weigert met een 409
zolang er geen rij met `actief = 1` in `seizoenen` staat. Zie het begin van dit
document.

### Waarom sommige meldingen vaag zijn en andere niet

Dat verschil is opzettelijk, en het hoort zo te blijven.

**Het aanmeldformulier blijft vaag.** Wie een code vraagt, krijgt altijd
hetzelfde te lezen: *kent de club dat adres, dan is er een mail met een code onderweg*.
Ook wanneer er niets vertrok. Die route is publiek — iedereen kan er elk adres
invullen — en een verschillend antwoord zou ze bruikbaar maken om af te tasten
wie er lid is van de club. Daar hangen namen van minderjarigen achter.

Wil je weten of er werkelijk iets vertrok, kijk dan in het logboek. Daar staat
`aanmeldlink verstuurd` of `aanvraag voor een onbekend adres`. Van dat laatste
wordt het adres bewust niet bewaard: dat zou gegevens bijhouden van mensen die
niets met de club te maken hebben.

**De meldingen ná een geslaagde aanmelding zijn wél duidelijk.** Om die te zien
moet je op een link geklikt hebben die naar dat adres ging, dus moet je die
mailbox beheren. Je leert er enkel iets over je eigen adres. Vaag blijven zou
daar niets beschermen en wel iemand laten zoeken naar een fout die er niet is.

**Er komt geen mail, terwijl het adres wel klopt.** Kijk in het logboek. Staat er `aanmeldlink niet
verstuurd`, dan staat de reden erbij: meestal een afzender op een domein dat bij Resend niet
geverifieerd is, of een sleutel die ontbreekt. Staat er `aanmeldlink verstuurd`, kijk dan in de spam, en bij
Resend onder *Emails*.

**Er komt geen mail en het adres is misschien onbekend.** `/api/aanmeldlink`
verstuurt enkel naar een adres dat bij een actieve persoon hoort, en het antwoord op het scherm is altijd hetzelfde —
ook wanneer er niets vertrok. Dat is opzettelijk: een verschillend antwoord zou
de route bruikbaar maken om af te tasten wie er lid is van de club. Kijk in het
logboek: `aanvraag voor een onbekend adres` betekent dat het adres niet in
`personen` staat.

Er geldt ook een wachttijd van een minuut per persoon. Twee keer op de knop
tikken levert dus één mail op.

**Een link die niet meer werkt.** Elke link is eenmalig en vervalt na een half uur.

## Nakijken of alles loopt (sinds 0.48.0)

Het tabblad *Logboek* toont bovenaan elke geplande taak met haar laatste run, en daaronder wat er gebeurde. Wat aandacht
vraagt, blijft staan onder *Enkel open* tot iemand het afvinkt.

## Een club erbij (sinds 0.85.0)

Eén programma voor alle clubs. Het adres kiest de club, en elke club heeft **haar eigen databank**: een lid van de ene club
staat nooit in de databank van de andere. Voorbeeld hieronder: `gent`, op `gent.clubassist.org`. Reken op een uur
werk, en daarna het invullen door de club zelf.

### Wat je vooraf nodig hebt
- **Een code** voor de club: één woord, kleine letters en cijfers, zoals `gent`. Ze wordt het eerste deel van het adres, de naam van de databank,
  en staat in het mailadres voor de woensdaglijst. Kies goed: ze later wijzigen betekent voor iedereen opnieuw aanmelden.
- **Het nummer bij de bond**: `BVBL` en vier cijfers. Het staat in het adres van de club op `vblweb.wisseq.eu`.
- **De eerste beheerder**: voornaam, achternaam en e-mailadres.
- **Een afspraak over de gegevens**. De club beslist over de gegevens van haar leden, wie de app beheert verwerkt ze voor haar: dat vraagt een
  verwerkersovereenkomst.

### Stap 1. Een databank maken
Cloudflare → *Storage & Databases* → *D1* → *Create* → naam `gent`: altijd het eerste deel van het adres, wat voor `.clubassist.org` staat. Kies bij *Data location* → *Specify jurisdiction* →
*European Union*: dat kan later niet meer. Neem de *Database ID* over. Zo zie je aan de naam meteen bij welk adres een databank hoort. De eerste databank
heet `teamassist`, zoals `teamassist.clubassist.org`, en blijft zo: een naam wijzigen kan niet in D1.

### Stap 2. De tabellen en de eerste beheerder
1. Maak het SQL-bestand, op een computer met Node en deze repo:
   ```
   node tools/nieuwe-club.mjs --code gent --naam "Basket Gent" --bond BVBL1234 --seizoen 2026-27 --email ann@example.org --voornaam Ann --achternaam Aerts
   ```
   Je krijgt `club-gent.sql`. Er staan een naam en een adres in: zet het niet in de repo.
2. Plak het in de *Console* van de **nieuwe** databank. Per ongeluk in die van een bestaande club geplakt, stopt het bij de eerste tabel en
   verandert er niets.
3. Voer daarna `schema-controle.sql` uit. Bovenaan moet `ALLES OK` staan.

### Stap 3. De club in de code zetten
Alles in één keer naar `main`:
1. `wrangler.toml`: een tweede `[[d1_databases]]`. Enkel in het dashboard koppelen is niet genoeg: de volgende deploy haalt het weg.
   ```
   [[d1_databases]]
   binding = "DB_GENT"
   database_name = "gent"
   database_id = "de Database ID uit stap 1"
   ```
2. `wrangler.toml`: een eigen uurwerk bij `crons`, telkens een minuut later: `crons = ["0 * * * *", "1 * * * *"]`.
3. `src/clubs.js`: de club erbij.
   ```
   { code: 'gent', binding: 'DB_GENT', cron: '1 * * * *', adressen: ['gent.clubassist.org'] },
   ```
4. Kijk bij de tweede club na of **elk** adres van de eerste club in `src/clubs.js` staat. Met één club is elk adres goed; vanaf twee clubs toont
   een onbekend adres niets meer.

Klopt de *Database ID* niet, dan mislukt de deploy en blijft de vorige versie draaien.

### Stap 4. Het adres
Cloudflare → *Workers & Pages* → `teamassist` → *Settings* → *Domains & Routes* → *Add* → *Custom domain* → `gent.clubassist.org`. Wacht tot
het certificaat *Active* is. Doe dit na stap 3: voordien kent de app het adres niet.

### Stap 5. Nakijken
1. Open `https://gent.clubassist.org`. De naam van de nieuwe club staat bovenaan.
2. Meld je aan als de eerste beheerder. De mail komt van `noreply@clubassist.org`, met de naam van de club als afzender.
3. Open het adres van de eerste club. Daar mag niets veranderd zijn.
4. Kijk een uur later bij *Beheer → Logboek* van de nieuwe club: bovenaan staan de geplande taken met hun laatste run.

### Stap 6. De club richt zich in
Dat doet de beheerder van de club zelf. Onder *Beheer* staat een lijst **Eerste stappen**, die afvinkt wat klaar is:

| # | Wat | Waar |
|---|---|---|
| 1 | Naam en nummer bij de bond nakijken | Club → Instellingen |
| 2 | Logo en kleuren | Club → Huisstijl |
| 3 | Een tweede Club Admin | Personen |
| 4 | Ploegen ophalen bij de bond, en aanvinken welke je volgt | tabblad Ploegen |
| 5 | Spelers en staf ophalen | tabblad Ploegen |
| 6 | Elke ploeg een coach geven | Personen |
| 7 | De zalen, met hun uren | Zalen |
| 8 | De vaste trainingen | Trainingen |
| 9 | De privacyverklaring nalezen en publiceren | Club → Privacyverklaring |
| 10 | Elke nacht een backup | Techniek → Backup |
| 11 | **Als laatste**: berichten echt versturen | Club → Instellingen |

Tot stap 11 gaat elk bericht naar het testadres, dus er kan niets per ongeluk bij de leden terechtkomen. Ook te kiezen: welke
modules de club gebruikt (*Club → Modules*).

### Stap 7. Enkel als de club het wil
- **De woensdaglijst van de bond**: *Email Routing* → `vbl-gent@clubassist.org` → *Send to a Worker* → `teamassist`. De club schrijft dat adres in
  op de nieuwsbrief van de bond, of laat de mail ernaar doorsturen.
- **De externe API**: een secret `EXTERN_API_SLEUTEL_GENT` bij de Worker.

### Gedeeld door alle clubs

| Wat | Gratis plan |
|---|---|
| Databanken (D1) | 10 per account, hoogstens 500 MB elk. Een databank van een andere app telt mee, het platform en de demo ook |
| Uurwerken | 5 per account, die van andere apps inbegrepen, dus hoogstens vijf clubs, de demo inbegrepen |
| Mails (Resend) | 100 per dag voor alle clubs samen |
| Secrets | meldingen, bondaccounts, rijtijden, De Lijn, sms: één keer, voor iedereen |

Meer clubs vraagt het betalende plan van Cloudflare. De mails zijn in de praktijk de eerste grens: bij twee clubs met
echte leden is honderd per dag krap.

### Bij elke nieuwe versie
Een versie met SQL vraagt die SQL in **elke** databank, telkens met `schema-controle.sql` erna, en pas dan de push. Is er een
platform (hieronder), dan zegt het platformbeheer bij welke club er nog iets ontbreekt.

### Een club stopt
Neem eerst een backup en geef ze aan de club. Haal dan de club uit `src/clubs.js` en `wrangler.toml`, push, verwijder het *Custom domain*, en pas daarna
de databank. Dat laatste is definitief.

## De demo (sinds 0.114.0)

`demo.clubassist.org` toont een verzonnen club: vijf ploegen, 116 personen, wedstrijden, trainingen, standen en berichten, met datums rond
vandaag. Eerst vraagt ze een wachtwoord, hetzelfde voor iedereen, daarna kies je een rol: ouder, coach, youth official of beheerder.

- **Er vertrekt niets**: geen mail, melding of sms, en geen vraag aan de bond. Knoppen die dat nodig hebben, zeggen *dat kan niet in de demo*.
- **Iedereen kijkt in dezelfde club.** Wat iemand wijzigt, zien de anderen ook. Elke nacht om 4 uur begint ze opnieuw, of meteen met
  *Alles terugzetten zoals het was* op het scherm met de rollen.
- Zoekmachines krijgen te horen dat ze de demo niet mogen tonen.

### Aanzetten
1. **Databank**: Cloudflare → *D1* → *Create* → naam `demo`, *Specify jurisdiction* → *European Union*. Neem de *Database ID* over.
2. **Tabellen**: `node tools/nieuwe-club.mjs --demo` maakt `club-demo.sql`. Plak het in de *Console* van `demo`, en daarna `schema-controle.sql`:
   bovenaan moet `ALLES OK` staan. De verzonnen club zelf vult de app in, bij de eerste die zich aanmeldt.
3. **Wachtwoord**: *Workers & Pages* → `teamassist` → *Settings* → *Variables and Secrets* → *Add* → type *Secret*, naam `DEMO_WACHTWOORD`. Zonder dit
   blijft de demo gesloten. Een ander wachtwoord zet iedereen buiten die nog binnen was.
4. **Code**, in één keer: in `wrangler.toml` het blok `DB_DEMO` zonder hekjes en met de *Database ID*, en de regel `crons` met twee uurwerken in plaats van
   die met één; in `src/clubs.js` de streepjes voor `DEMO,` weg. Klopt de *Database ID* niet, dan mislukt de deploy en blijft de vorige versie draaien.
5. **Adres, pas als stap 4 live staat**: `teamassist` → *Settings* → *Domains & Routes* → *Add* → *Custom domain* → `demo.clubassist.org`. Eerder gekoppeld,
   toont dat adres de echte club.

Een versie met SQL vraagt die SQL ook in `demo`. Wijzigen wat erin staat: `src/demo/gegevens.js`.

## Het platform (sinds 0.86.0)

Pas nodig vanaf een tweede club. Zonder werkt alles zoals met één club. Een platformbeheerder beheert de clubs: welke modules ze
kunnen gebruiken, of hun databank en hun geplande taken in orde zijn, en hoeveel mails alle clubs samen versturen. Leden
ziet hij niet.

1. **Cloudflare**: D1 → *Create* → `teamassist-platform`. Neem de *Database ID* over.
2. Vul in `platform-schema.sql` onderaan je eigen adres in, in kleine letters, en plak het bestand in de *Console* van die databank.
   Vergeet je het adres, dan stopt het met een fout. Begin dan opnieuw met een lege databank.
3. `wrangler.toml`: nog een `[[d1_databases]]`, met `binding = "PLATFORM"` en de *Database ID*. **Pas na stap 2**: vanaf dan tellen
   alle mails in die databank, en zonder de tabellen vertrekt er geen enkele.
4. De app openen: onder je naam staat *Platformbeheer* (`/platform.html`, op het adres van elke club).

Meekijken bij een club kan enkel als een Club Admin dat toelaat, bij *Techniek → Platformbeheerder laten meekijken*: één, drie
of zeven dagen, zonder iets te wijzigen, en het staat in beide logboeken. Ben je zelf lid van die club, dan geldt dat niet: je bent er
dan wie je bent, met de rollen die je er hebt.

## Wat er nog niet is

Berichten gaan nog niet naar de leden. De instelling *Berichten gaan naar* (`bericht_modus`) staat
bij een verse installatie op *Enkel het testadres* (`omleiden`) en hoort daar te blijven tot de club van start
gaat — er is geen aparte testomgeving, dus dat is de enige rem.
