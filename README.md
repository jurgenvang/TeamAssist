# TeamAssist — installatie en beheer

Het huidige versienummer staat in `src/versie.js` en op `/api/versie`. Het staat
bewust niet in deze titel: daar liep het stil achter.

Dit document beschrijft hoe je TeamAssist opzet en draaiende houdt. Wat elke
versie toevoegt, staat in de bijhorende `WIJZIGINGEN-x.y.z.md`.

Broncode: https://github.com/jurgenvang/TeamAssist — uitgebracht onder de EUPL-1.2, zie `LICENSE`.

## Wat er staat

- Het schema voor personen, accounts, rollen, ploegen, spelers,
  ouder-kindkoppelingen, logboek, instellingen en taken.
- Aanmelden via Supabase Auth met een magic link, geverifieerd in de Worker. De
  link wordt aangevraagd via `/api/aanmeldlink`, die eerst nakijkt of het adres
  bij een actieve persoon hoort — anders kan iedereen via de app mails laten
  sturen naar willekeurige adressen, op ons quota.
- De rechtenlaag: één functie die zegt wat iemand mag, met een testreeks die
  voor elke rol en elk recht zowel bewijst dat het mag als dat het niet mag.
- De uurplanner, met daarin de `supabase-ping`, elk uur.
- Ploegen ophalen bij Basketbal Vlaanderen en aanvinken welke de club beheert.
- Spelers en staf van elke gevolgde ploeg ophalen, met matching op de
  relatie-GUID en een lijst twijfelgevallen die niemand automatisch samenvoegt.
- Eén scherm: wie ben je, wat mag je, en voor een beheerder de ploegen en een
  venster op de ruwe gegevens van de bond.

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
VALUES ('p-jurgen', 'Jurgen', 'van Geijstelen', 'jurgenvang@gmail.com');

INSERT INTO rollen (persoon_id, rol)
VALUES ('p-jurgen', 'ADMIN');
```

Dit is enkel voor het allereerste seizoen. Elk volgend seizoen start je in de app, bij *Configuratie → Nieuw
seizoen* (0.67.0).

Waar het bij de rol op aankomt: `team_guid` en `seizoen` blijven leeg. ADMIN
geldt clubbreed en over seizoenen heen, en het schema weigert de rij als er toch
een ploeg bij staat. `p-jurgen` is enkel een interne sleutel; die mag alles zijn
zolang hij uniek is.

Waar het bij het adres op aankomt: het moet **letterlijk** overeenkomen met wat
je bij Supabase gebruikt, in kleine letters. Daarop wordt gematcht bij je eerste
aanmelding, en daarop kijkt `/api/aanmeldlink` of er iets mag vertrekken. Bij
Gmail is dat een valkuil: punten vóór het apenstaartje negeert Gmail, maar wij
niet. Meld je je aan als `jurgen.vang@gmail.com`, dan komt de mail wel aan maar
vindt TeamAssist geen persoon en beland je in de wachtrij.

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

Een IT-beheerder (ITADM, sinds 0.75.0) is iets anders: die doet enkel de techniek en kan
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

Drie tabellen, elk met een eigen taak. `personen` zegt wie je bent, met het
e-mailadres als sleutel. `rollen` zegt wat je mag. `accounts` zegt hoe je
binnenkomt: die rij ontstaat pas bij je eerste geslaagde aanmelding en legt de
Supabase-identiteit (`sub`) vast bij je persoon.

Raak je niet binnen, kijk dan in `aanmeldingen_wachtrij`. Daar staat het adres
waarmee je binnenkwam; het verschil met `personen.email` is meestal een
hoofdletter of een plusadres.

## Supabase opzetten

Drie dingen, in deze volgorde.

**1. Het project aanmaken, met regio EU.** Dat kies je bij het aanmaken en het
verhuist niet zomaar; er komen e-mailadressen van ouders en spelers in. Zet het
op een clubadres en niet op een persoonlijke mailbox, en voeg meteen een tweede
persoon toe als organisatielid.

**2. De ping-tabel.** Een gratis project dat een week lang te weinig
databankactiviteit krijgt, wordt gepauzeerd, en dan raakt niemand meer binnen.
De uurcron schrijft daarom elk uur een tijdstip weg. Voer daarvoor
`supabase-ping.sql` uit in Supabase (SQL Editor, niet in de D1-console); een
tweede keer uitvoeren kan geen kwaad. Ontbreekt de schrijffunctie, dan leest de
ping enkel, en staat dat in `taak_runs`.

Een garantie is het niet: Supabase zegt niet hoeveel activiteit volstaat, en
enkel een betalend plan wordt nooit gepauzeerd. Bij twee mislukkingen na elkaar
krijgen de beheerders een mail, ook als `bericht_modus` op *uit* staat.

De ping stuurt de sleutel enkel in de `apikey`-kop en niet in een
`Authorization`-kop: een publishable-sleutel daarin levert een 401 op.

**3. De aanmeldmethode.** Authentication, dan URL Configuration. Twee velden, en
allebei zijn ze nodig:

- **Site URL** — het adres waarop de app draait, bijvoorbeeld
  `https://teamassist.jurgenvang.workers.dev`. Standaard staat hier
  `http://localhost:3000`.
- **Redirect URLs** — hetzelfde adres, plus een regel met `/**` eronder
  (`https://teamassist.jurgenvang.workers.dev/**`) zodat ook paden werken.

**Dit is de meest verwarrende stap van de hele opzet, dus expliciet:** Supabase
honoreert enkel redirect-adressen die op die tweede lijst staan. Staat een adres
er niet op, dan wordt het **stil vervangen** door de Site URL — geen foutmelding
bij het versturen, geen spoor in het logboek. De link komt dan uit op localhost
en het lijkt alsof de applicatie het adres niet meegeeft, terwijl Supabase het
weigert.

Draait de app op meerdere adressen — het workers.dev-adres én een eigen domein —
dan moeten ze allebei in de lijst. De applicatie stuurt namelijk het adres mee
van de pagina waar de link gevraagd werd, en dat kan van keer tot keer
verschillen.

**Nakijken zonder in te loggen.** Vraag een link aan en bekijk in de mail de
parameter `redirect_to` in de URL. Staat daar jouw adres, dan is het rond. Staat
er `localhost`, dan ontbreekt het adres in Redirect URLs.

Zet daarna bij Providers e-mail aan en wachtwoorden uit.

**De code in de mail.** De mail bevat standaard enkel een link. Op een iPhone
waar de app op het beginscherm staat, helpt die link niet: hij opent in
Safari, en de app ziet daar niets van. Ook de ingebouwde browser van de
Gmail-app is een andere browser dan die waarin de app openstaat. Daarvoor is
er de code, maar die staat pas in de mail als je ze in de sjabloon zet. Het
aanmeldscherm vraagt sinds 0.95.1 enkel nog om de code, dus zonder deze stap
raakt niemand binnen op een iPhone. Bij Authentication, dan Email Templates, in
**twee** sjablonen:

- **Magic Link** — voor wie zich al eens aanmeldde;
- **Confirm signup** — voor de allereerste aanmelding met een adres. Wie
  enkel *Magic Link* aanpast, ziet bij de eerste aanmelding nog altijd geen
  code.

Zet in beide als onderwerp (*Subject*):

```
{{ .Token }} is je code voor TeamAssist
```

Dan staat de code al in de melding van de mail, en hoeft niemand de mail te
openen. En als tekst, de code eerst:

```
Je code voor TeamAssist:

{{ .Token }}

Typ ze in de app. Ze werkt één keer, en een uur lang.

Meld je je aan in een gewone browser op dit toestel? Dan kan je ook hier
klikken: {{ .ConfirmationURL }}
```

De code en de link zijn hetzelfde bewijs: wie op de link tikt, kan de code
daarna niet meer gebruiken. En een nieuwe mail maakt de vorige waardeloos.

**Sjablonen die de app niet gebruikt.** Iedereen kan rechtstreeks bij Supabase
een mail *Change Email Address* of *Reset Password* laten vertrekken, naar om
het even welk adres en in naam van de club. De app gebruikt die twee nooit.
Wie in zo'n mail op de link tikt, kan zijn adres aan het account van een
ander geven. Haal daarom in beide `{{ .ConfirmationURL }}`, `{{ .Token }}` en
`{{ .TokenHash }}` weg, en zet er enkel:

```
Deze mail heb je niet nodig. Je mag ze weggooien.
```

Het codeveld in de app neemt 6 tot 10 cijfers: de lengte is instelbaar bij
Providers, dan Email (*Email OTP Length*).

**4. Resend als SMTP-server.** Dit is geen verfijning maar een voorwaarde. De
ingebouwde mailservice van Supabase stuurt **twee berichten per uur** en is
uitdrukkelijk enkel voor testen bedoeld — er is geen garantie op levering en het
aantal kan zonder aankondiging wijzigen. Met een paar honderd leden komt daar
niets van terecht, en zelfs tijdens het opzetten loop je er binnen het halfuur
tegenaan.

Authentication, dan SMTP Settings, en Enable Custom SMTP aanzetten:

| Veld | Waarde |
|---|---|
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` (letterlijk dat woord) |
| Password | een API-sleutel uit het Resend-dashboard |
| Sender email | een adres op een domein dat in Resend geverifieerd is |
| Sender name | TeamAssist |

Het afzenderadres moet op een geverifieerd domein staan, anders weigert Resend
het bericht. Controleer de exacte host en poort in het Resend-dashboard onder
SMTP; die kunnen wijzigen.

**Verhoog daarna de limiet.** Zodra er een eigen SMTP-server staat, legt Supabase
zelf een voorzichtige grens van dertig berichten per uur op, om de reputatie van
een nieuw domein te beschermen. Dat is te weinig voor het moment waarop je een
ploeg in één keer uitnodigt. De instelling staat bij Authentication, dan Rate
Limits.

**Bent u al geblokkeerd?** De limiet loopt per uur; een uur wachten volstaat.
Wat er precies misging, staat in Logs, dan Auth: daar verschijnt de melding over
de overschreden limiet. In TeamAssist zelf zie je dat niet — daar staat enkel
`aanmeldlink niet verstuurd` in het logboek, want de reden van Supabase hoort niet
op het scherm van wie een link vroeg.

## Waar je de sleutels vindt

**Het adres van het project.** Settings, dan API Keys — of de knop Connect
bovenaan. Het heeft de vorm `https://<project-ref>.supabase.co`.

**De publieke sleutel.** Settings, dan API Keys, tabblad met de publishable en
secret keys. Kopieer de publishable sleutel; ze begint met `sb_publishable_`.
Toont dat tabblad enkel een knop om nieuwe sleutels aan te maken, dan staat het
project nog op de oude sleutels — die knop is veilig en laat de bestaande
sleutels ongemoeid. Een ouder project kan ook de `anon`-sleutel uit het tabblad
Legacy gebruiken; die werkt nog, maar wordt eind 2026 afgevoerd.

**De secret key heb je niet nodig om te starten.** De Worker verifieert tokens en
doet een publieke leesoproep. Enkel om accounts vanzelf te wissen vraagt de app ze:
zie *Accounts bij Supabase vanzelf wissen*.

**Het JWT-geheim, enkel indien nodig.** Settings, dan JWT Keys. Staat het project
nog op het oude gedeelde geheim, dan heb je het nodig; ben je overgestapt op JWT
signing keys, dan niet. Dat laatste is het advies: dan verifieert de Worker de
handtekening zelf, zonder bij elke oproep de Auth-server te bevragen.

## Secrets bij de Worker

```
npx wrangler secret put SUPABASE_URL                # https://xxx.supabase.co
npx wrangler secret put SUPABASE_PUBLISHABLE_KEY    # sb_publishable_...
npx wrangler secret put SUPABASE_JWKS_URL           # de JWKS-URL uit het dashboard
```

Met die drie is het rond. `SUPABASE_JWKS_URL` is strikt genomen optioneel — zonder
die instelling leidt de Worker het adres af uit `SUPABASE_URL` en probeert hij de
twee paden die Supabase gebruikt. Ze invullen is beter: geen giswerk, en geen
mislukte oproep bij elke koude start.

**`SUPABASE_SECRET_KEY` is iets anders dan het JWT-geheim**, ook al klinken de namen
gelijk: het eerste geeft toegang tot alles, het tweede controleert handtekeningen.
Ze is niet verplicht: zie *Accounts bij Supabase vanzelf wissen*.

**`SUPABASE_JWT_SECRET`** bestaat nog als terugval, voor een project dat nog met
een gedeeld geheim ondertekent (Settings, dan JWT Keys). Ben je overgestapt op JWT
signing keys — en dat is het geval zodra het dashboard je een JWKS-URL toont — dan
heb je hem niet nodig en laat je hem leeg. Staat er per ongeluk een `sb_secret_`
in, dan weigert de Worker elk token met een duidelijke melding in plaats van
stilzwijgend iets anders te doen.

De `alg` uit het token bepaalt nooit welke weg gekozen wordt; dat is precies het
lek dat je niet wil.

### Accounts bij Supabase vanzelf wissen (sinds 0.88.0)

Wie in de app gewist wordt, heeft bij Supabase nog een account met zijn e-mailadres.
Met de secret key wist de app dat elke dag om 14 uur mee. Zonder moet je het zelf
doen, bij Supabase onder *Authentication → Users*. De privacyverklaring zegt vanzelf
welke van de twee het is.

1. Supabase → *Project Settings → API Keys → Secret keys*. Maak een nieuwe, met de naam
   `teamassist`, en kopieer ze (`sb_secret_…`).
2. Cloudflare → *Workers & Pages* → de Worker → *Settings → Variables and Secrets →
   Add*: type *Secret*, naam `SUPABASE_SECRET_KEY`.

Deze sleutel omzeilt alle beveiliging van het Supabase-project. Stuur ze nooit door. De
code gebruikt ze op één plaats: `src/lib/accountswissen.js`.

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
4. In de app: *Configuratie → Instellingen → Mails vertrekken via*: kies Cloudflare. Stuur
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
4. In de app, met de rol *Volledige backup*: *Configuratie → Backup → Elke nacht een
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
geplande taken al meer dan twee uur stilliggen. Er staat niets in over de club.

### De kalender op de clubwebsite (sinds 0.88.0)

*Configuratie → Instellingen → Kalender voor de clubwebsite* aanzetten, en daarna bij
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
door. Zonder sleutel zie je ze enkel in de app, bij *Dagelijks beheer → Meldingen over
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
*Zaalbeheer → Rijtijd naar uitwedstrijden*. Met een sleutel zoekt de app ze op:

1. Maak een gratis account op https://openrouteservice.org en daar een sleutel
   (*API key*) voor het gratis plan. Heb je er al een voor een andere app, dan mag je die ook
   hier gebruiken; ze delen dan het aantal aanvragen per dag. De app gebruikt het
   nieuwe adres `api.heigit.org`; een bestaande sleutel werkt daar gewoon.
2. Cloudflare → *Workers & Pages* → de Worker → *Settings* → *Variables and
   Secrets* → *Add*: type *Secret*, naam `REISTIJD_SLEUTEL`, waarde de sleutel.
3. In de app: *Configuratie → Instellingen → Vertrekplaats voor een
   uitwedstrijd*, een volledig adres.
4. *Zaalbeheer → Rijtijd naar uitwedstrijden → Nu opzoeken*. Daarna doet de app
   het vier keer per dag zelf, een paar zalen per keer.

Naar buiten gaan enkel de vertrekplaats en de adressen van sporthallen, nooit
iets over een lid. De rijtijd houdt geen rekening met files.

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

De publishable key is geen geheim — ze staat in de pagina, zoals bedoeld. Ze gaat
hier toch als secret mee, omdat wat in `wrangler.toml` staat bij elke deploy
overschreven wordt.

De D1-databank heet `teamassist` en heeft id
`0180e02c-f331-4f75-9e29-3f8f004ca1b5`; dat staat al ingevuld in
`wrangler.toml`. Het is geen geheim maar een verwijzing — zonder toegang tot het
Cloudflare-account valt er niets mee te doen. Als secret of variabele kan het
overigens niet: een binding wordt bij het deployen opgelost, vóór er iets van
`env` bestaat.

## De app achter clubassist.org

Er verandert niets aan de code: alles gebeurt in Cloudflare, Supabase en
Resend. Het workers.dev-adres blijft werken, dus overstappen kan in stappen.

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
4. **Supabase** (Authentication → URL Configuration): *Site URL* op
   `https://teamassist.clubassist.org`, en bij *Redirect URLs*
   `https://teamassist.clubassist.org/**` erbij. De workers.dev-regel mag
   blijven staan. Vergeten: de aanmeldlink gaat stil naar het oude adres
   (zie *Supabase opzetten*).
5. **Resend**: Domains → Add domain → `clubassist.org`, de DNS-records laten
   zetten (*Auto configure* met Cloudflare) of zelf toevoegen, en wachten tot
   *Verified*. Tot dan weigert Resend mail vanaf `noreply@clubassist.org`.
6. **Pushmeldingen** hangen aan het adres: op het nieuwe adres zet iedereen
   ze één keer opnieuw aan; op een iPhone ook de app opnieuw op het
   beginscherm zetten, vanaf het nieuwe adres.
7. **Controleren**: `https://teamassist.clubassist.org` openen en een
   aanmeldlink vragen — wijst de link naar het nieuwe adres, dan klopt stap 4.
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
2. **Supabase**: Authentication → URL Configuration → *Redirect URLs* →
   `https://leuvenbears.clubassist.org/**` erbij, en *Site URL* op
   `https://leuvenbears.clubassist.org`.
3. **De app** openen op het nieuwe adres en aanmelden.
4. **Beheer → Configuratie → Instellingen → Adres van de app**: de knop met het
   nieuwe adres. Vanaf dan staat het in elke mail, en toont het oude adres waar
   de app nu is.
5. Op elk toestel: meldingen uitzetten op het oude adres, de app van het
   beginscherm halen, en alles opnieuw doen op het nieuwe.
6. Bestaat er een doorverwijzing van `clubassist.org` naar de app, pas ze aan.

## YOAssist overzetten (I1)

```
node tools/migreer-yoassist.mjs yoassist-backup.json teamassist-backup.json            # enkel het rapport
node tools/migreer-yoassist.mjs yoassist-backup.json teamassist-backup.json --sql uit.sql
```

Een YOAssist-adres dat eigenlijk van een ouder is, zet je in een keuzebestand
en geef je mee met `--keuzes keuzes.json`:

```json
{ "ruud@voorbeeld.be": { "ouder": { "voornaam": "Ruud", "achternaam": "Cuyvers" } } }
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
   het logboek bij *mail genegeerd* welk adres het stuurde.
3. Beheer → Configuratie: *Automatische taken voor de officials* aanzetten
   (`officials_automatisch`). Zonder lopen de
   woensdagregel om 14 uur, de terugval om 20 uur en de avondcontrole niet.

Of de lijst binnenkomt: `GET /api/admin/officials/woensdaglijst`.

## Mensen uitnodigen (sinds 0.53.0)

*Dagelijks beheer → Welkomstmail*, of onderaan de fiche van één persoon. Eerst
*Voorbereiden*, dan *Versturen*. Vooraf nodig: het afzenderdomein bij Resend,
`{{ .Token }}` in de twee sjablonen van Supabase, en `bericht_modus` op `normaal`.
Op `omleiden` gaat er één voorbeeld naar het omleidadres, en telt het niet mee.

Het gratis plan van Resend laat honderd mails per dag toe, voor alles samen.
Sinds 0.69.0 bewaakt de app dat zelf (`src/lib/maildienst.js`, instelling *Hoogstens
zoveel mails per dag*): gewone berichten tot 60 %, dringende tot 90 %, de rest is
voor aanmeldcodes. Wat er niet bij kan, vertrekt later, elk uur tussen 7 en 20 uur.
Met een betalend plan zet je de instelling hoger. Mislukt een batch, dan zit wie
erin zat er de volgende keer gewoon weer bij.

De handleiding voor de gebruikers is `public/handleiding.html`.
De privacyverklaring staat in `src/lib/privacy.js`; `public/privacy.html` toont ze pas na publicatie.

## Bij een volgende versie

`schema-controle.sql` wordt gegenereerd uit `schema.sql` en niet met de hand
bijgehouden:

```
node tools/genereer-controle.mjs
node tools/genereer-schemas.mjs
```

Het tweede bouwt `schema-alles-in-een.sql` en `schema-kaal.sql` opnieuw op
(sinds 0.28.0; daarvoor met de hand).

Een scherm nakijken zoals een gebruiker het ziet (sinds 0.46.1):

```
node tools/nazicht.mjs carl 390 licht     # een coach die geen beheerder is, op telefoonbreedte
node tools/nazicht.mjs petra 390 donker   # een ouder, donkere modus
node tools/nazicht.mjs zara 390 licht     # een zaalbeheerder (0.83.0)
node tools/nazicht.mjs ivo 390 licht      # een IT-beheerder; IT=1 bij een ander: er is er een
```

Het script opent elk tabblad en elk paneel in Chromium, tegen de echte routes
op een testdatabank met verzonnen gegevens. Het meldt JavaScript-fouten,
antwoorden met status 400 of hoger en alles wat buiten het scherm valt, en
bewaart schermafdrukken. Het vraagt Playwright en hoort niet bij `npm test`.
De personen staan bovenaan in het script.

Er staat een test op die faalt zodra de twee uit elkaar lopen. In YOAssist bleef
de backuplijst jarenlang achter op het schema, telkens wanneer er een tabel
bijkwam, precies omdat zo'n test er niet was.

## Hoe lang je aangemeld blijft (sinds 0.39.2)

Tot je afmeldt. Het verversingstoken van Supabase staat in een cookie die de
Worker zelf zet (`ta_sessie`: HttpOnly, Secure, SameSite=Strict, enkel voor
`/api/sessie/`, 400 dagen). Die termijn begint opnieuw bij elke verversing,
dus elke keer dat je de app opent. Supabase laat de sessie op het gratis plan
zelf niet vervallen. Opnieuw aanmelden hoeft dus enkel na afmelden, op een
nieuw toestel, in een andere browser, of na 400 dagen zonder de app te
openen.

Een storing bij Supabase meldt niemand meer af: de app zegt dan dat het
aanmeldsysteem even niet bereikbaar is, en de sessie blijft.

## Beveiliging (sinds 0.55.0)

- **Een ander e-mailadres** bij een persoon sluit het oude meteen af; wie nog
  aangemeld was, meldt zich opnieuw aan met het nieuwe. Het adres van de enige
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
  voorkeuren*. Is de persoon niet meer actief, dan stopt zijn link vanzelf.

## Als er iets misgaat bij het aanmelden

**Er staat geen code in de mail.** De sjablonen in Supabase missen
`{{ .Token }}`; zie *De code in de mail* hierboven. Vergeet *Confirm signup*
niet.

**Je moet toch opnieuw aanmelden.** Kijk of je de app in dezelfde browser
opent als waar je je aanmeldde. Een link in de Gmail-app opent in de browser
van Gmail, een iPhone-app op het beginscherm is een eigen browser. Gebruik
daar de code. Tot 0.95.0 meldde *Afmelden* op één toestel ook alle andere af;
sinds 0.95.1 enkel het toestel zelf.

**De code werkt niet.** Meestal kwam er een tweede mail, of tikte iemand al op
de link: dan is de code uit de eerste mail weg. Neem de code uit de laatste
mail. Per persoon vertrekt er hoogstens één mail per minuut, vijf per uur en
twaalf per dag; wat daarboven gevraagd wordt, staat in het logboek als *te veel
aanmeldmails gevraagd voor hetzelfde adres*.

**De link komt uit op `localhost:3000`.** Het adres van de app staat niet bij
Redirect URLs in Supabase. Zie stap 3 hierboven. Let op de misleiding: Supabase
vervangt een niet-toegelaten adres zonder iets te melden, dus het lijkt op een
fout in de applicatie.

**"Nog geen toegang" na een geslaagde aanmelding.** Het adres uit het token staat
niet bij een actieve persoon. Kijk in de app bij *Personen → Wie raakt niet
binnen?*, of in `aanmeldingen_wachtrij`: daar staat het adres waarmee je binnenkwam. Het verschil met `personen.email` is meestal een
hoofdletter, een plusadres, of bij Gmail een punt.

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

Eén ding blijft over: het duurt iets langer voor het antwoord komt wanneer het
adres bekend is, want dan wordt Supabase aangesproken. Wie meet, ziet dat
verschil. Dat is bewust aanvaard — het wegwerken vraagt een kunstmatige
vertraging in een pad dat elke gebruiker doorloopt, en dat weegt hier niet op
tegen wat het beschermt.

**Er komt geen mail, terwijl het adres wel klopt.** Kijk eerst naar de
maillimiet. Zonder eigen SMTP-server stuurt Supabase er twee per uur; met Resend
ingesteld dertig, tot je die grens verhoogt. In Logs, dan Auth staat de melding.
In het logboek van TeamAssist verschijnt dan `aanmeldlink niet verstuurd`, als
onafgehandelde regel.

**Er komt geen mail en het adres is misschien onbekend.** `/api/aanmeldlink`
verstuurt enkel naar een adres dat bij een actieve persoon hoort, en het antwoord op het scherm is altijd hetzelfde —
ook wanneer er niets vertrok. Dat is opzettelijk: een verschillend antwoord zou
de route bruikbaar maken om af te tasten wie er lid is van de club. Kijk in het
logboek: `aanvraag voor een onbekend adres` betekent dat het adres niet in
`personen` staat.

Er geldt ook een wachttijd van een minuut per persoon. Twee keer op de knop
tikken levert dus één mail op — bewust, want een tweede mail maakt de code en de
link uit de eerste ongeldig. Tot 0.95.0 glipten twee tikken op hetzelfde moment
er toch door; sinds 0.95.1 beslist de databank wie eerst was.

**Een link die niet meer werkt.** Elke link is eenmalig en vervalt na een uur.
Een fout daarover verschijnt nu op het aanmeldscherm in plaats van stilzwijgend
het formulier opnieuw te tonen.

## Nakijken of alles loopt (sinds 0.48.0)

Het tabblad *Logboek* toont bovenaan elke geplande taak met haar laatste run, ook
de ping die Supabase wakker houdt, en daaronder wat er gebeurde. Wat aandacht
vraagt, blijft staan onder *Enkel open* tot iemand het afvinkt.

## Gekende fouten

Geen openstaande. De laatste, V44 (een woensdagmail zonder link werd als fout
gelezen), is opgelost in 0.39.1 — zie `WIJZIGINGEN-0.39.1.md`.

## Een club erbij (sinds 0.85.0)

Elke club heeft een eigen databank en een eigen adres; het programma en het aanmelden zijn gedeeld.
Voorbeeld: `gent`, op `gent.clubassist.org`. De code is één woord, kleine letters en cijfers.

1. **Cloudflare**: Storage & Databases → D1 → *Create* → `teamassist-gent`. Neem de *Database ID* over.
2. **De tabellen**: `node tools/nieuwe-club.mjs --code gent --naam "Basket Gent" --bond BVBL1234 --seizoen 2026-27
   --email … --voornaam … --achternaam …` maakt `club-gent.sql`, met de eerste beheerder erin. Plak het in de
   *Console* van de **nieuwe** databank, daarna `schema-controle.sql`: `ALLES OK`. In de databank van een
   bestaande club geplakt, stopt het bij de eerste tabel en verandert er niets.
3. **De code**, in één keer naar `main`:
   - `wrangler.toml`: een tweede `[[d1_databases]]` met `binding = "DB_GENT"` en de *Database ID*, en
     `"1 * * * *"` erbij bij `crons`. Enkel in het dashboard gekoppeld is niet genoeg: de volgende deploy haalt het weg.
   - `src/clubs.js`: een regel met `code`, `binding`, `cron` en `adressen`.
   - Vanaf de tweede club moet **elk** adres in `src/clubs.js` staan, ook elk adres van de eerste club: een onbekend
     adres toont niets meer.
4. **Cloudflare**: Workers & Pages → `teamassist` → Settings → Domains & Routes → *Custom domain* → `gent.clubassist.org`.
5. **Supabase**: Authentication → URL Configuration → *Redirect URLs* → `https://gent.clubassist.org/**`.
6. De beheerder van de club meldt zich aan op `https://gent.clubassist.org`. De berichten gaan bij een nieuwe club
   naar het testadres tot die beheerder ze openzet.
7. Enkel als de club de woensdaglijst wil: Email Routing → `vbl-gent@clubassist.org` → *Send to a Worker*.
8. Enkel als ze de externe API wil: een secret `EXTERN_API_SLEUTEL_GENT`.

**Gedeeld door alle clubs**: de aanmeldmails van Supabase, de honderd mails per dag van Resend, de grenzen van
Cloudflare, en de secrets voor meldingen, bondaccounts en rijtijden. Het gratis plan van Cloudflare kent vijf
uurwerken per account en tien databanken.

**Bij elke versie met SQL**: uitvoeren in **elke** databank, en telkens `schema-controle.sql`. Is er een platform, dan
zegt het platformbeheer bij welke club er nog iets ontbreekt.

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

Meekijken bij een club kan enkel als een clubbeheerder dat toelaat, bij *Configuratie → Platformbeheerder laten meekijken*: één, drie
of zeven dagen, zonder iets te wijzigen, en het staat in beide logboeken. Ben je zelf lid van die club, dan geldt dat niet: je bent er
dan wie je bent, met de rollen die je er hebt.

## Wat er nog niet is

Berichten gaan nog niet naar de leden. De instelling *Berichten gaan naar* (`bericht_modus`) staat
bij een verse installatie op *Enkel het testadres* (`omleiden`) en hoort daar te blijven tot de club van start
gaat — er is geen aparte testomgeving, dus dat is de enige rem.
