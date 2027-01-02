# TeamAssist — lessen en valkuilen

Wat al eens misliep, en hoe het nu zit. Aanvullen bij elke release waarin
iets nieuws boven kwam; nooit inkorten zonder reden.

## Databank (D1)

- **`CREATE TABLE IF NOT EXISTS` voegt geen kolommen toe** en meldt niets.
- **Een gewijzigde CHECK, een UNIQUE in een kolomdefinitie of NOT NULL weg is
  een heropbouw**, geen ALTER.
- **D1 laat de foreign keys niet uitzetten**, en `defer_foreign_keys` helpt
  niet bij een `DROP TABLE` van een tabel waar rijen naar verwijzen. Een
  tabel met kinderen heropbouwen: de rijen van de kinderen apart zetten
  (`CREATE TABLE _bewaar_x AS SELECT * FROM x`), leegmaken, heropbouwen met
  dezelfde id's, terugzetten. Zie `migratie-0.30.1.sql` en zijn test.
- **De D1-console voert een script niet als één transactie uit.** Een script
  dat halverwege stopt, laat een tussenstand achter. Schrijf migraties zo dat
  een tweede keer veilig is, of zeg wat er moet gebeuren als het halverwege
  stopt.
- **De D1-console slikt geen script van honderden kB.** Opdelen, op een grens
  tussen opdrachten — nooit per regel: een tekst kan regeleinden bevatten
  (`tools/migreer-yoassist.mjs`, `deelOp`).
- **D1 zet een eigen tabel `_cf_KV` in `sqlite_master` en weigert elke lezing
  ervan.** Een backup die alle tabellen leest, sloeg daarop stuk (0.30.1).
- **`schema-controle.sql` kijkt naar tabellen, kolommen en indexen, niet naar
  een UNIQUE of CHECK.** Bij zo'n wijziging een eigen controlequery meegeven.
- **Honderd gebonden parameters per query.** De testomgeving dwingt dat niet
  af; let er zelf op bij `IN (?, ?, …)`.

## Basketbal Vlaanderen (VBL)

- **De uitploeg heet `tUGUID`/`tUNaam`**, niet `uTGUID`/`uTNaam` — tot 0.30.1
  stond de tegenstander bij elke thuiswedstrijd leeg. Bij twijfel: de skill
  `vbl-api` en wat YOAssist uit echte antwoorden leest.
- **Een wedstrijd tussen twee eigen ploegen** staat in beide ploegen: één rij
  per wedstrijd én ploeg.
- **De bond haalt soms het uur weg** bij een gekende wedstrijd (verplaatst):
  het oude moment laten staan, niet overschrijven met leeg.
- **`gespeeld` is `'G'`**, niet `'J'`. **`TeamMatchesByGuid` mengt
  competities.**
- **Een lege woensdaglijst komt zonder bijlage.** Is alles gedekt, dan stuurt
  de bond geen Excel maar enkel een zin in de mail (V44, 28 oktober 2026).
  'Geen link' is dus niet altijd een fout; herken de lege lijst aan haar
  tekst, en laat al de rest luid falen.
- **De uitslag komt met opvulspaties** (`' 62- 58'`) en TeamAssist bewaart
  ze zo. Netjes maken bij het tonen (`netteUitslag`), niet bij het bewaren:
  een andere vorm in de databank zou bij de volgende ophaling elke gespeelde
  wedstrijd als 'nieuwe uitslag' melden aan wie een ploeg volgt (0.46.0).
- **De uitslag van de bond is thuis–uit**, ook bij een uitwedstrijd van de
  eigen ploeg. Staat de eigen ploeg vooraan, dan leest `38-61` als een
  nederlaag terwijl ze won. De kaart zet daarom de thuisploeg vooraan
  (0.46.1).
- **De API is niet bereikbaar vanuit de sandbox**; de diagnoseroute in de
  Worker toont een echt antwoord.
- **Een Worker mag per aanroep maar een beperkt aantal uitgaande oproepen
  doen** (50 op het gratis plan). Eén oproep per ploeg loopt snel op; de
  officials gebruiken daarom één `OrgMatchesByGuid` voor de hele club.
- **D1 staat duizend opdrachten per aanroep toe op het gratis plan; een `batch` telt als één.** Alle
  geplande taken van hetzelfde uur delen die duizend. Eén opdracht per wedstrijd ging goed tot het
  seizoen volliep. Boven de grens lukt ook `taak_runs` en het logboek niet meer: de taak laat dan
  geen spoor na. Wat per rij schrijft, gaat dus via `bundel.js` (0.60.1).
- **Een taak die niets noteert, is geen taak die lukt.** Een alarm op mislukkingen ziet ze niet; het
  logboek vergelijkt daarom ook hoe lang de laatste run geleden is (0.60.1).

## Supabase (tot 0.95.2; daarna enkel nog om wie aangemeld was om te zetten)

- **Twee verversingen met hetzelfde token kunnen de sessie intrekken.**
  Supabase draait het verversingstoken bij elk gebruik; een oud token dat
  buiten de wachttijd (10 s) opnieuw opduikt, trekt de hele sessie in. In de
  browser dus nooit twee tegelijk (`vernieuw()` in `api.js`, 0.39.2).
- **Enkel 400/401 bij het verversen betekent 'opnieuw aanmelden'.** Tot
  0.39.2 meldde elke hapering (een 5xx, een onbereikbare JWKS) iemand af.
- **De eerste aanmelding met een adres gebruikt de sjabloon *Confirm
  signup*, niet *Magic Link*.** `{{ .Token }}` moet in beide.
- **Een gratis project wordt na een week zonder activiteit gepauzeerd**, en
  dan geeft alles status 530: aanmelden, de token-controle (jwks), de ping.
  In september–oktober 2026 lag het een maand stil zonder dat iemand het zag.
  Sinds 0.30.1 krijgen de ADMINs een mail bij twee mislukkingen na elkaar.
  Herstellen: Supabase-dashboard → *Restore project*, binnen 90 dagen.
- **Eén leesoproep per dag houdt een gratis project niet zeker wakker.** Op 29
  november 2026 werd het opnieuw gepauzeerd, met een ping elke nacht. Sinds
  0.47.1 schrijft de ping elk uur (`supabase-ping.sql`). Een garantie is ook
  dat niet; enkel een betalend plan is dat.
- **Een alarm mag niet afhangen van een instelling die leden beschermt, en
  niet beweren dat het aankwam.** Het alarm van 0.30.1 volgde `bericht_modus`
  en noteerde 'beheerders verwittigd' ook als er niets vertrok; daarna bleef
  het een week stil. In december 2026 lag het project een maand stil zonder
  dat de app iemand bereikte (0.47.1).

## Bond, berichten en synchronisatie (sinds 0.49.0)

- **Een opvraging bij de bond kan van de ene dag op de andere niets meer geven,
  met status 200.** `TeamDetailByGuid` geeft sinds 24 november 2026 `null` voor
  elke ploeg. `haalVbl()` maakt daar sinds 0.49.0 een fout van. Bij een nieuwe bron
  eerst een droogloop laten nakijken vóór de nachtelijke taak ze gebruikt.

- **Alle clubs van de bond vind je via de tegenstanders**, vertrekkend van de eigen
  club: 248 op 24 december 2026. Een opvraging 'alle clubs' of 'per
  scheidsrechter' bestaat niet. Samen is dat ongeveer 23 MB per ronde.

- **Een grens op berichten hoort in `env`, niet in `ctx`** (0.51.0). Handlers bouwen
  soms zelf een nieuwe ctx, maar zonder env kan niemand versturen.
- **`personen` lezen? Denk aan de testpersoon.** `test/testpersoon.test.mjs` faalt
  tot de query hem uitsluit of met een reden in de lijst staat.
- **Een synchronisatie vergelijkt enkel met wat van die bron komt** (0.52.0): filter
  de bestaande rijen op `bron`. Tot dan beloofde een commentaar in het schema dat
  eigen wedstrijden met rust gelaten werden, maar de code deed dat niet.
- **Veel rijen tegelijk wegschrijven: als JSON, met `json_each(?)`** (0.52.0). Eén
  opdracht en één parameter, hoeveel rijen het er ook zijn.

## Werkwijze

- **Bij het overzetten uit een andere app: de schermen en routes naast elkaar
  leggen, niet enkel de backlog.** Het logboek van YOAssist ontbrak tot 0.48.0
  zonder dat het ergens als openstaand stond; dezelfde vergelijking leverde nog
  zes andere punten op (T24).

- **'Zoals YOAssist' gaat ook over gedrag, niet enkel over welke knoppen er
  zijn.** Het naammenu van 0.27.0 had dezelfde items, maar opende ze als
  secties onderaan de pagina in plaats van als panelen (0.40.1). Bij het
  overzetten van een scherm: ook in de browser naast YOAssist leggen.
- **Een versie op een werkbranch draait niet.** De Worker liep op 0.25.0
  terwijl 0.26.0–0.30.1 al klaarstonden. Cloudflare deployt vanaf `main`.
- **Een tekstvervanging die niets vindt, doet stil niets.** Altijd
  `assert t.count(oud) == 1`.
- **Een vaste datum in een test is een tijdbom.** Datums relatief tegenover
  vandaag rekenen. Ook relatief kan het mis: de zaterdag van 'het lopende
  weekend' is op zondag al voorbij (officials-overzicht, 1 november 2026).
- **Een bericht dat bij de eerste sync na een fix voor iedereen vertrekt.**
  Een fix die een veld in de wijzigingshash aanvult, ziet elke rij als
  gewijzigd: kijk of dat een melding geeft (0.30.1: de tegenstander).
- **`schema-controle.sql` draagt het versienummer.** Ook zonder
  schemawijziging opnieuw genereren na het ophogen van `src/versie.js`; de
  test merkt het, maar in 0.34.0 pas na de commit.
- **De testschil van D1 (`test/d1.mjs`) kende geen `batch()`** tot 0.34.0.
  Gebruikt nieuwe code iets van D1 dat de schil niet heeft, vul dan de schil
  aan zoals D1 het doet (batch: alles of niets), in plaats van de code rond
  de schil te schrijven.
- **De automatische taken van de officials staan uit tot de overstap**
  (`officials_automatisch`, 0.34.0). Een nieuwe geplande taak van de module
  hoort in `OFFICIALS_AUTOMATISCH` (`geplandetaken.js`): zolang YOAssist live
  is, doet dat het werk, en zou TeamAssist dubbel versturen of vals alarm
  geven.
- **Een lijst met wedstrijden of trainingen gaat door `kaart.js`** (T21).
  Een nieuw scherm dat ze toont, hoort ook in de lijst van
  `kaart.test.mjs`; een `<table>` met wedstrijden is een stap terug.
- **Een `button.mini` wint van `.ref-plaats button`**: dezelfde
  specificiteit, en de latere regel wint. Het kruisje in de REF-balk werd een
  wit vakje (0.43.0). In de browser kijken, niet enkel in de code.
- **`bericht_modus` op *omleiden* met een leeg omleidadres** verstuurt niets,
  ook geen alarm. Bij het testen eerst een omleidadres invullen.
- **Een scherm nakijken als wie het gebruikt, niet als beheerder.** Het
  tabblad Ploegen was sinds 0.7 leeg voor een coach die geen ADMIN is: de
  lijst kwam van een route met `systeem.beheren`, en elke controle in de
  browser gebeurde als beheerder (0.46.1). Bij een nieuw scherm: ook openen
  als de rol met de minste rechten die het mag zien, en kijken naar elk
  antwoord met status 403.
- **Een kleur die als vlak werkt, werkt niet vanzelf als tekst.** Het
  donkere groen, rood en amber stonden in donkere modus als tekst op een
  donker vlak. Tekst in een signaalkleur gebruikt `--groen-tekst`,
  `--rood-tekst`, `--amber-tekst` (`stijl.css`), die in donkere modus
  lichter zijn.
- **Een keuzelijst is zo breed als haar langste keuze.** Een lange naam
  duwde een tabel op een telefoon buiten beeld. Het nazicht-script meet dat:
  elk element dat rechts buiten het scherm valt.
- **Een handleiding veroudert stil.** Wat er tussen `<b>` staat, is letterlijk
  een tekst uit de app, en `test/handleiding.test.mjs` faalt als die verdwijnt.
  Een knop hernoemen betekent dus ook `public/handleiding.html` aanpassen. De
  test ziet geen verkeerde uitleg: wijzigt een gedrag, lees de tekst na.
- **Eén query per ontvanger haalt het niet bij een hele club.** D1 begrenst het
  aantal queries per verzoek. `verwittigVelen()` bewaart sinds 0.53.0 per batch
  van honderd in één query, met `json_each`.
- **Safari kopieert enkel rechtstreeks uit een tik.** Zit er een oproep naar de
  server tussen de tik en `navigator.clipboard.writeText()`, dan kan het geweigerd
  worden, en in Chromium merk je dat niet. Geef dan een aparte kopieerknop, die
  zonder `await` ervoor kopieert (0.54.0).
- **De GUID van een ploeg blijft elk seizoen dezelfde.** `rechten.mag(recht, team)` zegt
  dus niets over het seizoen. Gaat het over één training of wedstrijd, gebruik dan
  `magBijActiviteit()` (`rechten.js`), dat ook het seizoen vergelijkt (0.55.0).
- **Fouten inspuiten telt enkel als alle tests vooraf groen zijn.** Faalt er al één, dan
  is elke fout 'gezien'. Bij 0.55.0 bleken er zo twee toch ongezien.
- **De afzender van een mail staat in de laatste haken.** De naam ervoor kiest de
  afzender zelf, en daar kan ook een adres tussen haken in staan (`mime.js`).
- **Een datum en een uur uit de databank zijn Brusselse tijd, en de Worker draait op UTC.**
  `new Date('…T18:30:00')` is daar een of twee uur te laat, en in de tests (ook UTC) merk je
  dat niet. Gebruik `brusselMoment()` (`klok.js`). Zo sloot de opgavetermijn tot 0.56.0 te laat.
- **'verplaatst' is geen 'gaat niet door'.** Controleer niet op `status !== 'gepland'`, maar
  op `GAAT_NIET_DOOR` (`aanwezigheidregels.js`) of `gaatNietDoor()` (`kaart.js`).
- **Een training zoek je in haar reeks op `oorspronkelijke_datum`**, niet op haar huidige dag
  (`trainingsgenerator.js`, 0.56.0).
- **Een kolom achteraan in `personen` breekt de tests die een oud schema uit het nieuwe
  afleiden** (`tabbladen`, `testpersoon`), ook via een index op die kolom. Haal daar beide
  weg (0.57.0).
- **Een sleutel in een URL hoort in geen enkel antwoord aan iemand anders**, ook niet via
  `SELECT *` (de fiche van een persoon gaf tot 0.57.0 `agenda_sleutel` mee), en niet in
  het logboek.
- **Een knop die iets bewaart, kijkt naar het antwoord.** Het aanwezigheidsscherm zei tot
  0.58.0 'Bewaard', ook bij een weigering. Zet de knop terug als het niet lukte.
- **Een id is enkel uniek binnen zijn soort.** Training 1 en wedstrijd 1 bestaan allebei:
  gebruik `soort-id` als sleutel zodra ze in één lijst staan (0.58.0).
- **Een actie op veel rijen tegelijk werkt met een oud scherm.** Laat ze enkel invullen wat
  nog leeg is, ook in de SQL zelf (`ON CONFLICT … WHERE … IS NULL`), en zeg wat er oversloeg.
  Eén antwoord wijzigen mag wel overschrijven: dat is een bewuste tik (0.59.0).
- **Verhuis je iets van een scherm, bekijk dan wie enkel dát had.** Na 0.59.0 was Overzicht
  leeg voor wie enkel beheert (de penningmeester); geen test of fout meldde het. Het nazicht
  als *finn* en *yara* wel (0.60.0).
- **Een nieuwe instelling krijgt `groep`, `naam` en bij een keuze `namen`** in `INSTELBAAR`. Een
  test houdt keuzes en namen naast elkaar: verwisseld zou 'testadres' naar de leden sturen (0.60.0).
- **Het e-mailadres is de sleutel van een account.** Laat het enkel wijzigen met een bewijs dat iemand
  de mailbox heeft, en neem het adres uit dat bewijs, niet uit het verzoek (0.62.0).
- **Een nieuwe tabel of kolom met iets over een persoon hoort in `src/lib/inzage.js`**; een test
  vergelijkt met het schema. Zet een query altijd tussen backticks: `testpersoon.test.mjs` leest enkel die (0.62.0).
- **Een veld dat iemand zelf mag wijzigen, kan elders een recht bepalen.** De geboortedatum bepaalt of
  ouders meelezen (0.62.0).
- **Een termijn die aan een seizoen hangt, reken je op de datum** (`seizoensgrens.js`), niet op het actieve
  seizoen: vergeet iemand het nieuwe aan te zetten, dan loopt de termijn toch (0.63.0).
- **Een herstel mag geen beslissing ongedaan maken** (0.64.0). Een rij die ontbreekt, kan bewust weg zijn: een
  ingetrokken rol, een gewiste persoon. Wat van iemand is, komt enkel terug als die persoon zelf terugkomt.
- **Zwaar rekenwerk hoort in de browser**, niet in de Worker (weinig rekentijd op het gratis plan): versleutelen en
  vergelijken gebeurt daar, de Worker leest bladen en kijkt na wat mag (0.64.0).
- **D1 zelf nabootsen kan met miniflare 4** buiten de repo: zo is nagekeken dat `PRAGMA table_info`,
  `foreign_key_list`, `index_list` en `index_info` er werken (0.64.0).
- **Belooft een tekst iets over de app, haal het dan uit de code** (termijnen, wie iets ziet), of leg er een test
  naast. Een groep in `inzage.js` zonder uitleg in `src/lib/privacy.js` valt daar op (0.65.0).
- **Een persoonlijke link hoort enkel in de mail van wie hem kreeg.** `berichten` wordt ook door ouders gelezen en
  het logboek door beheerders: geef de tekst mét link apart mee (`mailInhoud`), nooit via `inhoud` (0.66.0).
- **Een GET op een link uit een mail mag niets wijzigen**: mailscanners openen elke link (0.66.0).
- **De GUID van een ploeg is elk seizoen dezelfde, die van een wedstrijd niet** (`BVBL2627…`). Alles wat per ploeg
  bij de bond ophaalt, moet op het seizoen in de wedstrijd-GUID filteren: `UNIQUE (wedstrijd_guid, team_guid)`
  kent geen seizoen, dus een wedstrijd in het verkeerde seizoen blokkeert daarna de hele ploeg (0.67.0).
- **Leid het seizoen van iets uit zijn datum af, niet uit wat nu actief is**, als het over het verleden gaat:
  juni wordt afgesloten in juli (0.67.0).
- **Kijk na of een tabel ooit gevuld raakt voor je er een scherm op bouwt.** `aanmeldingen_wachtrij` bestond sinds het
  begin, maar `aanmeldlink` houdt onbekende adressen al vóór Supabase tegen, dus er kwam bijna nooit iets in (0.68.0).
- **De daggrens van Resend geldt ook voor de aanmeldcodes**, en de bronnen spreken elkaar tegen over wanneer ze
  herbegint. Tel daarom over 24 uur en hou een deel vrij. Een nieuwe soort bericht die niet kan wachten, moet in
  `DRINGEND` (`maildienst.js`); een bericht dat snel veroudert, geeft `geldigTot` mee (0.69.0).
- **Eén ongeldig adres laat bij Resend de hele batch mislukken** (400 of 422). In een wachtrij moet zo'n mail eruit,
  anders houdt ze elk uur de rest tegen (0.69.0).
- **Geen extra taak om 21 of 22 uur**: dan gebruikt de bond bijna alle oproepen die een Worker mag doen (0.69.0).
- **Bundel mails aan een ploeg in één oproep** (`verwittigPloeg()`): vijftien kinderen met elk twee ouders geven er al
  meer dan veertig, en een Worker op het gratis plan mag vijftig oproepen per verzoek doen (0.70.0).
- **Een tijdstempel in milliseconden als versie** laat een test af en toe mislukken: twee rondes kunnen in dezelfde
  milliseconde vallen (`officials-regio.test.mjs`, 0.70.0).
- **Veel mails met een eigen tekst: `verwittigBundel()`**, nooit een lus met `verwittig()` (0.71.0). Een test die mails uit
  `fetch` leest, moet een lijst aankunnen: `[JSON.parse(o.body)].flat()`.
- **Safari kleurt zijn rand met de achtergrond van wat bovenaan vastzit.** De kleur van de topbalk staat daarom op
  `::before`, onder `safe-area-inset-top` (0.71.0). Bekijken kan in Chromium met `Emulation.setSafeAreaInsetsOverride`.
- **Een knop die in het nazicht ontbreekt, kan juist zijn**: het nazicht zet zelf een antwoordtermijn van 48 uur (0.71.0).
- **Een periode is geen reden om elk scherm aan te passen**: vul gewone antwoorden in en onthoud welke van de periode
  kwamen. Nieuwe code die een antwoord schrijft of leegmaakt, zet `afwezigheid_id` op NULL (0.72.0).
- **In het nazicht wint de eerste `dialog`-luisteraar**: `p.once` naast de vaste weigeraar werkt niet; eerst
  `removeAllListeners` (0.72.0).
- **De lokale tak `main` loopt achter**: vergelijk met de commit van de vorige versie of met `origin/main` (0.72.0).
- **Een nieuwe oproep bij de bond hoort in `OPROEPEN`** (`src/lib/bondcontrole.js`), met de velden die de app leest. Enkel
  veldnamen bewaren of melden, nooit een stuk van het antwoord: er staan namen van kinderen in (0.73.0).
- **Wat nooit in een backup mag, staat in `NOOIT_IN_BACKUP`** (`backup.js`), niet in `ENKEL_VOLLEDIG` (0.73.0).
- **`bond…` als id of functienaam is van de module Officials** (aanduidingen van de bond); het eigen account heet
  `mijnbond…` (0.73.0).
- **De bond geeft bij een fout wachtwoord HTTP 200**, met `status: "400"` in de JSON (0.73.0).
- **Een `?? []` op een antwoord van de server verbergt een verkeerde veldnaam**: de fiche van een persoon bleef zo zonder
  ploegen en rollen. Test een scherm met het echte antwoord van de route, niet met een nagemaakt object (0.73.1).
- **`input[type=search]` en gewone links hebben hier geen eigen opmaak**: het zoekveld bleef onopgemaakt en een `mailto:`-link
  donkerblauw op zwart. Kijk bij een nieuw soort veld of een link altijd ook in donkere modus (0.74.0).
- **Een nieuwe technische melding gaat naar `techniekbeheerders()`** (`src/lib/techniek.js`), nooit rechtstreeks naar ADMIN. Een
  nieuwe foutregel zonder naam erin hoort in `FOUT_ZONDER_NAAM` (`routes/admin/logboek.js`), anders ziet een IT-beheerder
  enkel de titel (0.75.0).
- **Wie bepaalt waar berichten heen gaan, kan ze allemaal lezen**: `bericht_modus` en het testadres zijn geen technische
  instelling (0.75.0).
- **Een recht dat van andere mensen afhangt** (ADMIN zonder ITADM) hoort terug te vallen als die ander niet meer kan
  aanmelden, anders is er niemand meer die het kan (0.75.0).
- **Elke weg naar `personen` gaat door `klaarmaken()`** (`src/lib/persoonwijzigen.js`), ook om te vergelijken. Vergelijk je de
  ruwe tekst, dan lijkt `0470…` naast `+32 470…` een wijziging (0.76.0).
- **Een strengere regel geldt enkel voor een veld dat wijzigt**: anders houdt een oud, fout nummer elke andere wijziging tegen (0.76.0).
- **`batch()` in `test/d1.mjs` geeft geen rijen terug.** Lees met `Promise.all` (0.76.0).
- **Een nieuw bestand in `public/js` dat `app.js` meteen nodig heeft: `node tools/genereer-preload.mjs`.** Zonder die lijst ontdekt de
  browser de modules laag per laag, en op een traag netwerk is dat seconden wachten op een leeg scherm (0.76.1).
- **Laadtijd meet je met HTTP/2**, zoals Cloudflare: over HTTP/1.1 verbergen de zes verbindingen elk verschil (0.76.1).
- **Wat op het toestel van een lid misgaat, ziet niemand tenzij de app het zegt.** Vang elke stap apart op, met een grens in tijd, en
  noteer ze zonder naam in het logboek (`pushMislukt`, 0.76.2).
- **Een lijst die enkel toont wie iets heeft staan, laat een kind zonder ploeg stil verdwijnen**, en dan lijkt de koppeling stuk. Toon
  het, en zeg waarom er niets staat (0.76.2).
- **Een bestand dat via de browser gedownload wordt, verliest zijn BOM**: `response.text()` haalt hem weg. `downloadCsv()` zet hem terug,
  anders toont Excel é als Ã© (0.77.0).
- **Excel verandert wat het opent**: `12/14` wordt een datum, voorloopnullen vallen weg, en een cel die met `=` begint, wordt uitgerekend. Alles
  wat in een CSV gaat, passeert `voorExcel()` (0.77.0).
- **Een grens in tijd mag geen trage verbinding straffen**: aanzetten van meldingen lukte pas na lang wachten. Zeg wat er bezig is, en geef pas
  na een minuut op (0.77.0).
- **Een vaste `tag` op een pushmelding vervangt de vorige zonder geluid of banner.** Dat lijkt op 'het werkt niet meer', en een ongelezen
  bericht is weg (0.77.1).
- **`team_spelers.bij_bond = 0` betekent twee dingen**: door de bond weggehaald (`bron = 'vbl'`) of door de club toegevoegd (`bron = 'club'`).
  Kijk altijd naar beide (0.77.1).
- **Een bestand in `public/` passeert de Worker niet.** `/` geeft Cloudflare zelf, dus code in `fetch()` (een doorverwijzing, een controle)
  geldt daar niet. Wat voor een pagina moet gelden, staat in `_headers`, in een regel bij Cloudflare of in het script van de pagina (0.78.0).
- **Een mail van de uurplanner hoort bij geen enkel verzoek**: haal het adres van de app uit `appAdres()` (`src/lib/adres.js`) (0.78.0).
- **Bewaar wat gemeld moet worden vlak voor het melden**, in één bundel met alle ploegen: breekt de Worker eerder af, dan ziet de volgende ronde de
  wijziging nog, en mist niemand zijn bericht. Eén bericht per ploeg of per persoon in een lus kan niet: de ophaling gebruikt al één oproep per
  ploeg (0.79.0).
- **Een test met een datum van vandaag kan in een stille periode vallen** (28 december tot 3 januari): dan is niets 'meldbaar' (0.79.0).
- **Zoek in een test nooit een paar letters in versleutelde tekst**: base64 bevat ze af en toe bij toeval (`bondaccount.test.mjs`, 0.80.0).
- **Rechten van een vorig seizoen blijven bestaan, voor het inkijken.** Wat van vandaag is (een gsm-nummer, een bericht sturen), vraagt ook dat het
  seizoen actief is (0.80.0).
- **Een dienst van buitenaf krijgt een tabel als tussenstap, en de app werkt ook zonder** (0.82.0): `reistijden` is met de hand in te vullen, en een
  scherm of bericht wacht nooit op de dienst. Zoek hoogstens een vast aantal per keer op, en onthoud ook wat niet gevonden is, anders vraagt
  de app het elke ronde opnieuw.
- **`OrgDetailByGuid` geeft de sporthallen van een club met hun adres** (`accomms`), en het huisnummer kan `null` zijn (0.82.0).
- **Een recht per ploeg op een route zonder ploeg laat niemand toe behalve een beheerder.** Een zaalsluiting melden stond op
  `team.configureren` 'zodat een coördinator het ook kan', maar zonder `team` in de routetabel werd die altijd geweigerd (0.83.0).
- **Een nieuwe rol in de CHECK van `rollen`** moet ook weg in de tests die een ouder schema afleiden (`backup`, `it-beheerder`,
  `zaalbeheerder`) (0.83.0).
- **Een nieuwe route, recht of geplande taak hoort bij een module** (`src/lib/modules.js`), of met naam bij de basis: `modules.test.mjs`
  faalt tot je kiest. Iets zonder recht (een lijst in Mijn agenda, een tabblad) moet zelf vragen of de module aan staat (0.84.0).
- **Een club kiezen gebeurt enkel in `src/clubs.js`, op het adres van het verzoek** (0.85.0). Routes krijgen een omgeving met
  één databank; geef nooit de hele `env` van Cloudflare door. Geen club als terugval in de code: `clubGuid(db)` gooit, en de
  afzender is de naam van de club (`src/lib/club.js`).
- **`schema-kaal.sql` begint met DROP's.** Voor de databank van een nieuwe club dus `tools/nieuwe-club.mjs`, dat ze weglaat: in de
  verkeerde databank geplakt stopt het dan, in plaats van alles te wissen (0.85.0).
- **Nagelezen in de documentatie van Cloudflare op 28 december 2026 (M17)**: gratis 1000 databankopdrachten per aanroep (een `batch` is er
  één), 50 oproepen naar buiten per aanroep, vijf uurwerken per account, tien databanken van 500 MB. De 50 die eerder voor de databank
  opdook, geldt voor `fetch`. Daarom krijgt elke club haar eigen minuut: elk uurwerk is een eigen aanroep.
- **Het platform (0.86.0) staat buiten elke club**: `src/platform/`, met de hele omgeving van Cloudflare. Een gewone route krijgt die nooit. Wat
  daar over een club naar buiten gaat, zijn aantallen en namen van taken; nooit `taak_runs.melding` of `logboek.details`, want die noemen soms een lid.
- **De mailteller loopt via `teller(db, env)`** (`maildienst.js`): met een platform tellen alle clubs samen. Geef `env` dus altijd mee aan `mailstand`.
- **Meekijken is GET, min `NIET` in `src/lib/meekijken.js`.** Een nieuwe route die een export of iets persoonlijks geeft, hoort in die lijst. Een GET
  die iets wijzigt, zou erdoor glippen.
- **openrouteservice zit op `api.heigit.org`** (0.88.1): `api.openrouteservice.org` is dicht sinds eind november 2026. Adressen: `/pelias/v1/search`, rijtijden:
  `/openrouteservice/v2/matrix/driving-car`. De sleutel gaat mee in de kop `authorization`, zoals in hun Python-bibliotheek.
- **De begindag van een ploeg (0.87.0) verschuift reeksen**, en wist enkel komende trainingen waar niemand zelf op antwoordde. De rest wordt afgelast. Een
  automatisch ingevulde afwezigheid (`afwezigheid_id`) telt niet als antwoord.
- **De eerste minuut na een push naar `main` geeft Cloudflare nog 404 op een nieuw bestand of een nieuwe route**, ook als `/api/config` de
  nieuwe versie al toont. Wacht en vraag opnieuw (0.84.0).
- **Het nazicht opende ook verborgen secties**, en die vragen dan iets op dat een gebruiker nooit vraagt (0.84.0).
- **Een object met een tekst per actie rekent ze allemaal uit**, ook die met een ontbrekende datum. Zet er functies in (0.83.0).
- **Elke nieuwe tekst voor leden hoort in `src/lib/talen.js`** (`nl|fr|en`, `{}` voor wat wisselt), of met reden in `tools/talen-niet.txt`; `talen.test.mjs` faalt tot dat
  gebeurd is. `node tools/teksten.mjs` zoekt de teksten. De code blijft Nederlands schrijven; `vertaal.js` vertaalt bij het tonen en bij het versturen (0.88.0).
- **Wat iemand zelf typte, mag de vertaler nooit raken**: `translate="no"` in het scherm, en `vrij:` bij `verwittigen.js`. Een coach die 'Selectie' typt, krijgt anders 'Sélection' (0.88.0).
- **`translate="no"` op een beheerscherm** houdt het Nederlands. Een nieuw scherm voor beheerders heeft dat nodig, een scherm voor leden mag het niet hebben (0.88.0).
- **`TeamDetailByGuid` geeft `null`, `PouleByGuid?pouleguid=` geeft de stand** (0.88.0).
- **SQLite bij Cloudflare is strenger dan in de tests**: hoogstens 32 argumenten per functie en een uitdrukking hoogstens 100 diep. Splits een lange `OR` of `json_object` (0.88.0).
- **Zet een bucket nooit in `wrangler.toml` vóór hij bestaat**: elke deploy mislukt dan (0.88.0).
- **Geen aanhalingsteken of puntkomma in het commentaar van een SQL-bestand** (0.88.0). Een los aanhalingsteken in "auto's" stond net voor de eerste CREATE TABLE. De D1-console voerde enkel
  uit wat ervoor stond, zonder dat Jurgen een fout meldde. Vermoedelijke oorzaak, niet in de console zelf nagespeeld. Geef bij zo'n halve uitvoering enkel de rest, met `IF NOT EXISTS` en zonder commentaar.
- **Hoeveel terreinen er vrij zijn, rekent enkel `terreinstand()` uit** (`zaalgebruik.js`). Tel nooit zelf hoeveel ploegen een blok overlappen: twee ploegen na elkaar delen
  een terrein, en een reeks die in januari begint staat er in september nog niet (0.89.0).
- **Een nieuw pad onder `/api/extern` hoort in `PADEN_BASIS`**, anders sluit het mee als de club de officials uitzet (0.89.0).
- **Een lange keuzelijst duwt een telefoonscherm open**: `min-width: 0` op het vak en `max-width: 100%` op de lijst (0.89.0).
- **Online backlog**: Must, Should en Could tonen enkel wat open is. Zet een punt op *Live* en verhuis de rij meteen naar *Afgewerkt (live)* onderaan. Werk ook de versie
  bovenaan en *Laatste versies* bij (28 december 2026).
- **`orgLMS` in de ledenlijst van de bond is de registratie**: `BVBLSL` Speler, `BVBLAL` Lid, `BVBLRS` R-BAB, met de datum erachter (soms na een puntkomma in plaats van een komma).
  De categorie heet daar `J12` of `M12`, bij een ploeg `G12`: vergelijk op de leeftijd (`leeftijdVan`) (0.90.0).
- **Wie de agenda filtert, filtert ook het samen beantwoorden**: haal wat openstaat enkel uit `teAntwoorden()`. Anders bevestigt een ouder iets wat niet op het
  scherm staat (0.91.0).
- **Zoek in een test nooit naar een kort woord in een tekst met een willekeurige code** (0.93.0): "U16" stond toevallig in een antwoordlink. Zoek naar "Training U16".
- **Knoei in een test nooit met een vaste tekst** ('AAA' op het einde): die is soms gelijk aan het origineel, en dan faalt de test op GitHub zonder dat er iets
  mis is. Vervang één teken door een ander (0.91.0).
- **Een recht van vorig seizoen bestaat nog**, en `?seizoen=` zet het aan. Een route die iets van nu of straks toont of wijzigt, vraagt eerst `isHuidigSeizoen()` of `magBijActiviteit()`; `rechten.mag()`
  alleen volstaat niet. Twee nieuwe routes vergaten het (0.93.0), en daarna bleken er nog twee. Sinds 0.95.1 mag enkel een beheerder een ander seizoen vragen, in `bouwContext`; `test/vorig-seizoen.test.mjs` probeert elke route.
- **Wacht in het nazicht op wat er moet staan, nooit op de klok**: GitHub is trager dan hier, en dan faalt een stap die lokaal altijd lukt (0.93.0).
- **Meet voor je zegt waarom iets traag is**: 'iedereen laadt de vertalingen' stond in de backlog en klopte niet (S61, 0.93.0).
- **Wie een plaats heeft bij het inschrijven, staat nergens opgeslagen**: het volgt uit de volgorde (`ingeschreven`, `verschoven`). Zet er geen kolom voor (0.93.0).
- **In een SQL-bestand staat commentaar enkel bovenaan, nooit tussen de opdrachten** (0.93.0). Bij 0.88.0 en 0.93.0 voerde de D1-console de ALTER's uit en stopte ze bij het eerste commentaarblok
  daarna, zonder dat het opviel; 0.89.0 had er geen en lukte. De vermoede oorzaak van 0.88.0 (een los aanhalingsteken) was het dus niet: 0.93.0 had er geen. `test/sql-bestand.test.mjs` bewaakt het.
- **De bond kijkt soms enkel in de browser na wie iets mag zien** (jeugdverslag, 0.94.0). Dat de dienst antwoordt, wil niet zeggen dat we het mogen tonen: doe dezelfde controle in de Worker.
- **Een `null` van de bond kan een verkeerde versiecode zijn** (`WQVer`), niet 'er is niets'. Neem de code van de pagina die het op hun site toont (0.94.0).
- **Iets één keer vragen kan zonder kolom**: hou het op het toestel bij, per persoon. Kan het toestel niets onthouden, vraag het dan niet, anders komt het elke keer terug. Zet zo'n paneel na de rondleiding (`startRondleiding(…, na)`), nooit ernaast (0.95.0).
- **`isMinderjarig()` zegt ja als de geboortedatum ontbreekt.** Een ouder zonder geboortedatum telt dus als minderjarig: kijk ook of er ouders in de app staan (`magFotoZetten`) (0.95.0).
- **De link en de code in de aanmeldmail zijn hetzelfde bewijs, één keer te gebruiken.** Wie op de link tikt, kan de code niet meer gebruiken, en een nieuwe mail maakt de vorige waardeloos. Op een iPhone opent de link
  Safari en nooit de app op het beginscherm (0.95.1).
- **Eerst kijken en later noteren is geen slot**: twee tikken op hetzelfde moment kwamen allebei door de wachttijd van een minuut. Neem de beurt in één `UPDATE … WHERE`, vóór het versturen, en kijk naar `meta.changes` (0.95.1).
- **`/auth/v1/logout` zonder `scope=local` meldt iemand overal af** (0.95.1).
- **Dat een toestel 'online' zegt, is geen bewijs van internet** (wifi zonder verbinding). Vraag iets kleins op voor je het gelooft (`kijkNet`). 'Offline' klopt wel altijd (0.95.1).
- **Het nazicht begint altijd aangemeld**, dus het aanmeldscherm zag tot 0.95.0 niemand na. Sinds 0.95.1 staat het in `tools/nazicht-aanmelden.mjs` (0.95.1).
- **Een fout van de server is geen lege lijst.** `body?.ploegen ?? []` maakt van een 502 'je hebt geen ploegen'. Kijk eerst naar `status`, en zeg dat het ophalen niet lukte (0.95.1).
- **De repository is publiek.** Een gat dat nog openstaat, beschrijf je in de online backlog, niet hier of in de README. Een gat dat dicht is, mag er wel in (0.95.1).
- **`min-height` op `.vak button` verliest van `button.alslink`** verderop in de stijl: zelfde gewicht, en de laatste wint. Meet de hoogte in de browser (0.95.1).
- **Supabase is ook zonder de app te bereiken**, met de publieke sleutel uit de browser: iedereen kan er een account met wachtwoord maken op het adres van een lid dat nog nooit aanmeldde. Tikt dat lid daarna op *Confirm signup*, dan blijft
  dat wachtwoord geldig. De app weigert daarom een token met `password` in `amr`. Reken nooit op een grens die enkel in onze eigen route zit (0.95.1).
- **Wat `sw.js` onderschept, mag nooit zonder grens op het net wachten.** Geeft het net geen antwoord, dan staat er niets, ook geen fout: een zwart scherm, terwijl alles op het toestel staat (0.95.2).
- **Na elke wijziging in `public/`: `node tools/genereer-preload.mjs`.** `sw.js` kent elk bestand met zijn controlegetal. Klopt er één niet, dan neemt de nieuwe versie niet over; `laden.test.mjs` zegt het (0.95.2).
- **`clients.get()` in een `fetch` van de service worker loopt vast**: het antwoordt pas als de pagina klaar is, en die wacht net op dat bestand (0.95.2).
- **`navigator.serviceWorker.ready` wacht op alles in `install`.** Laad daar de eerste keer niets, anders wacht wie meldingen aanzet mee (0.95.2).
- **Een inschrijving voor meldingen kan dood zijn zonder dat het toestel het weet.** Zet iemand meldingen opnieuw aan, schrijf dan altijd opnieuw in (0.95.2).
- **`page.waitForFunction` neemt een belofte al voor waar.** Vraag een async voorwaarde zelf telkens opnieuw (0.95.2).
- **SQLite kiest zijn index zelf, en soms de verkeerde.** `CROSS JOIN` legt de volgorde van de tabellen vast, `+kolom` haalt een kolom uit de keuze. Meet `rows_read` met een volle databank, niet met een lege (0.96.0).
- **Een oproep per scherm telt mee bij elke opening.** Het gratis plan rekent gelezen rijen, geen oproepen: één query zonder index op een grote tabel kost meer dan al de rest samen (0.96.0).
- **Haal je code weg, lees dan eerst welke controles erin zaten.** Met `supabase.js` was ook het weigeren van een wachtwoord (`amr`) verdwenen, terwijl het omzetten van oude aanmeldingen dat nog nodig had (0.96.0).
- **Het nazicht van het aanmelden draait op de echte Worker** (`nazicht-aanmelden.mjs`), en `nazicht.mjs` op een proefserver waar iedereen aangemeld is. Een scherm voor een bezoeker vraagt daar 401 op elke route (0.96.0).
- **`.melding` heeft `white-space: pre-line`**: regeleinden in de HTML worden zichtbare witruimte. Een kader met alinea's en een lijst krijgt `.melding.tip` (0.96.0).
- **Een mailprogramma opent links vooraf.** Een link die meteen aanmeldt, is dan al op of meldt een ander aan. Vraag een klik als de link niet in dezelfde browser gevraagd werd (0.96.0).
- **De afzender van een mail bewijst niets.** Cloudflare zet zijn oordeel in `Authentication-Results`; enkel de bovenste daarvan is van Cloudflare zelf (0.96.0).
- **GitHub draait de tests vanuit `test/`**, met `npm test`. Een test die `src` of `.github` zoekt vanaf de huidige map, slaagt hier en faalt daar. Vertrek van `import.meta.url` (0.96.0).
- **De handleiding blijft één gewone pagina.** `handleiding.js` klapt ze in, `handleiding-delen.js` kiest de hoofdstukken per tabblad. Een nieuw beheertabblad hoort in `BIJ_TAB`, anders mist wie enkel dat tabblad heeft zijn hoofdstuk (0.97.0).
- **Een service worker heeft geen `localStorage`.** Het aantal ongelezen berichten staat in de cache `teller`, zodat een melding het cijfer op het icoon kan verhogen als de app dicht is (0.97.0).
- **`nazicht.mjs` haalt `HTMLDialogElement` weg** en weigert browservragen. Wil een stap bevestigen, zet dan `VENSTER=1` of vang `dialog` zelf op (0.97.0).
- **Knoppen met `white-space: nowrap` in een rij zonder `flex-wrap` duwen de pagina breder** zodra iemand zijn tekst vergroot. Meet op 200 % (0.97.0).
- **Een sleutel voor Face ID hoort bij het adres van de app** (`rpId`). Een ander adres maakt alle sleutels waardeloos, zonder fout in onze code (0.98.0).
- **WebAuthn geeft een ES256-handtekening als DER**, en `crypto.subtle` wil de twee getallen naast elkaar: zie `uitDer` (0.98.0).
- **Chromium heeft een nagemaakt toestel voor passkeys** (`WebAuthn.addVirtualAuthenticator`, via CDP). Zo loopt de hele weg in `tools/nazicht-aanmelden.mjs` (0.98.0).
- **Een lijst van bestanden in een test veroudert stil.** Het aanmeldscherm stond niet in `LEDEN` (`tools/teksten.mjs`), dus niemand zag dat er vertalingen ontbraken. Een nieuw scherm hoort nu in `LEDEN` of in de lijst met beheerschermen, anders faalt `talen.test.mjs` (0.98.0).
- **Uren optellen doe je in minuten**, en afronden pas op het einde: drie keer twintig minuten is een uur, drie keer 0,33 niet (0.98.0).
- **Neem het voorbeeld uit het reglement als test.** De uitleg van het slangensysteem is op twee manieren te lezen, het schema eronder niet (0.98.0).
- **`registration.update()` mislukt soms vlak na het terugkeren**, want het net is er dan nog niet. Tel een mislukte poging niet mee, anders blijft het toestel achter (0.98.1).
- **`context.setOffline` in Playwright geldt niet voor het ophalen van `sw.js`**, en Chromium kijkt na het openen zelf nog eens. Laat de server de verbinding verbreken en wacht eerst tot dat voorbij is (0.98.1).
- **Eén vraag naar `sw.js` zonder antwoord blokkeert alle volgende.** De browser zet `register()` en `update()` in één rij per service worker en wacht op de eerste, in Chromium en in WebKit, ook als je de app opnieuw opent. `update()` geeft dan geen fout, ze antwoordt gewoon nooit. Reken er dus nooit op dat een nieuwe versie vanzelf binnenkomt (0.98.2).
- **Een verzoek dat blijft hangen is geen fout.** `fetch` meldt niets, dus een `catch` helpt niet. Alles wat de app nodig heeft om te openen, krijgt een grens en iets om intussen te tonen (0.98.2).
- **WebKit kan je hier niet starten, op GitHub wel.** De taak `schil` in `nazicht.yml` loopt in Chromium en WebKit; bij een fout schrijft `nazicht-schil.mjs` de stand van de service worker in het log (0.98.2).
- **Face ID moet vlak na de tik komen.** Safari kan het weigeren als er tussen de tik en `navigator.credentials` eerst een verzoek naar de server zit (vermoedelijk de reden dat de knop niets leek te doen; niet bewezen). Haal de uitdaging dus op bij het openen van het scherm (0.98.2).
- **`waitForSelector` en `waitForFunction` kijken per beeld**, en op een pagina die niets hertekent kan dat te laat zijn. Geef `polling: 100` mee als je een tijd meet (0.98.2).
- **Wie in `sw.js` naar `fetch` luistert, krijgt elk verzoek**, ook als hij het laat passeren. Zit de service worker vast, dan wacht elk verzoek mee, en WebKit zet daar voor een gewoon verzoek geen grens op (`ServiceWorkerFetchTask.cpp`: enkel voor de pagina zelf, 70 s). `event.addRoutes` geeft `/api/` een eigen weg (Safari 27, Chrome 123); zonder dat beter niet luisteren. `tools/nazicht-vast.mjs` speelt het na (0.98.3).
- **Eerst het net, dan pas het toestel.** Opent een app van het toestel, dan hangt elke nieuwe versie af van iets wat op de achtergrond moet lukken, en dat lukt op een iPhone niet altijd. Een kopie is een vangnet, geen startpunt (0.98.4).
- **Geef een bewaarde versie een eigen adres** in plaats van te onthouden welke pagina ze kreeg: de browser legt een service worker na een halve minuut stil, en dan is dat geheugen weg (0.98.4).
- **Een keuzelijst zonder uitleg lijkt een titel.** Zeg wat je ermee doet en geef de pijl een eigen vak (0.98.3).
- **Wat je leegmaakt in plaats van wist, komt niet terug uit een backup.** Terugzetten vult enkel ontbrekende rijen aan; een taak zonder naam bestaat nog (0.99.0).
- **Een wedstrijd-GUID kan spaties bevatten**, ook tussen de reeks en de laatste twee tekens (korte reekscodes zoals ORRBAB). `PouleByGuid` met die spaties geeft `[]`, zonder ze de reeks (0.99.0).
- **`skipWaiting()` is geen belofte.** Een nieuwe service worker kan toch blijven wachten tot de vorige klaar is. Stuur werk naar `waiting ?? active`, niet enkel naar `active` (0.99.0).
- **Groene tests zeggen niet dat de app opent.** Een ontbrekende `import` in een scherm viel in geen enkele van de 1927 tests op, want die roepen de losse functies aan en niet `koppel…()`. Open na elke wijziging in `public/js` de app één keer in het nazicht (0.99.0).
- **Verzin namen, geboortedatums en lidnummers in tests en voorbeelden meteen bij het schrijven**, ook als je van een echt antwoord vertrekt: de repo is publiek (0.99.2).
- **De reekscode van de bond zegt wat voor wedstrijd het is.** Na `BVBL`, seizoen en regio: `OR…` is oefen, `B` + regio is een beker, `IN…P…` een peanuts-event, de rest competitie (0.99.1).
- **Schuif na een actie nooit naar een melding.** Wie verderop bezig is, verliest zijn plaats. `toon()` zet de tekst vanzelf onderaan het scherm als het vak buiten beeld staat; zonder vak: `meldKort()` (S91).
- **Een `data-`naam die op twee plaatsen iets anders betekent, wordt door beide luisteraars opgepikt.** `data-deel` was al van de onderdelen van een ploeg toen *delen* erbij kwam, en die luisterde op het hele document: elke tik op *Spelers* opende het deelvenster. Een luisteraar op `document` krijgt een eigen, unieke naam (S94).
- **Een breedte per tabblad doet alles verspringen.** `main` en `.topbalk-rij` hebben één breedte; het nazicht vergelijkt ze per scherm. Ook een schuifbalk die er niet altijd is, verschuift de pagina op Windows (S95).
- **`overflow` op `html` neemt `body.paneel-open` zijn werking af**: dan schuift de pagina achter een paneel mee. Gebruik `scrollbar-gutter` (S95).
- **`position: sticky` in een raster (CSS grid) blijft binnen zijn eigen vakje**: een kopregel die moet blijven staan, hoort in een eigen element boven het raster, met dezelfde kolommen (S96).
- **Slepen met een vinger vraagt een `touchmove` met `{ passive: false }` en `preventDefault()`** zodra het blokje loskomt. Zonder dat neemt de telefoon de beweging over en komt er `pointercancel`. Lang drukken om te beginnen, anders kan niemand nog scrollen. Bied altijd ook tikken aan: slepen gaat niet met een toetsenbord (S96).
- **Een ontwerp dat enkel de verschillen bewaart, veroudert niet**: wat elders wijzigt, verschijnt er gewoon in, en wat weer op zijn oude plaats staat, valt vanzelf weg (`src/lib/trainingsplan.js`).
- **Iets dat maar één keer mag gebeuren, claim je eerst**: `UPDATE … SET versie = versie + 1 WHERE versie = ?` en kijk naar `changes`. Vooraf lezen en vergelijken houdt twee gelijktijdige verzoeken niet tegen (S96).
- **`?seizoen=` is van `src/index.js`**: die leest het bij elk verzoek als een seizoenscode, en weigert met "geen actief seizoen" als de code niet bestaat. *Trainingen plannen* gebruikte dezelfde naam voor `nu` of `volgend` en ging live niet open, terwijl 1986 tests en het nazicht slaagden: beide riepen de route rechtstreeks op (0.101.1). Een nieuw scherm krijgt dus minstens één test **door de Worker**, met het adres dat het scherm zelf maakt. Het nazicht kiest het seizoen nu op dezelfde manier.
- **Probeer de tests ook op een andere dag**: `apt-get install faketime`, dan `faketime '2027-07-01 12:00:00' node --test test/*.test.mjs`. Dat vond op 1 januari vier tests die faalden in een stille periode, na een vaste datum of in de zomer. Lastige dagen: 1 januari, half februari, 1 juli, de avond voor de zomertijd.

- **Een standaardwaarde zegt niet dat iemand ze koos (0.102.0).** `personen.taal` is NOT NULL met 'nl': wie Nederlands koos en wie niets koos, zien er hetzelfde uit. Een nieuwe standaard voor de club mag dus niet over iedereen heen. Zelfde val in de browser: 'nl' werd bewaard als leeg, en dan wint de standaard bij het volgende openen.
- **Wat maar enkelen mogen zien, krijgt een eigen tabel (0.103.0).** Een kolom 'privé' bij `vervoer_autos` vraagt van elke query, nu en later, dat ze eraan denkt. `vervoer_gezin` staat los: geen enkele lijst
  van de ploeg leest ze, behalve om een kind uit *Nog geen vervoer* te halen. De test zoekt de naam in het hele antwoord van elke andere kijker, niet in één veld.
- **Een test die zegt 'dit wordt gemarkeerd', zegt niet dat iemand het hoort (0.103.0).** Verdwenen wedstrijden en forfaits waren getest, maar enkel in de databank: niemand kreeg bericht. Bij een vraag 'krijgt iedereen
  bericht als …' eerst de lijst van gevallen maken, en per geval de plaats zoeken die verstuurt.
- **Wat weg gaat, moet ook kunnen terugkomen (0.103.0).** `bij_bond = 0` werd enkel teruggezet als er ook iets wijzigde. Kwam een wedstrijd onveranderd terug, dan bleef ze verborgen.
- **`db.batch()` geeft in de tests geen rijen terug**, bij D1 wel (`test/d1.mjs` voert enkel uit). Lees je iets, gebruik dan `Promise.all` met `.all()` (0.103.0).

## Een proef die nu en dan omvalt, heeft een oorzaak (0.103.0)
`schil (chromium)` mislukte drie keer op GitHub, telkens met dezelfde regel: `waiting installed`, en `schil-0.98.2-x` naast de juiste kopie. Opnieuw laten lopen hielp, dus bleef het staan. Chrome laat een nieuwe service worker wachten zolang de vorige nog werk heeft, ook met `skipWaiting`. De app werkt dan gewoon; enkel de proef eiste te veel. Leg de uitvoer van een tweede mislukking naast de eerste voor je ze opnieuw start.

## Lidgeld, QR-codes en bankbestanden (0.104.0)
- **Een QR-code op je eigen scherm kan je met dat toestel niet scannen.** Zet de gegevens er altijd naast, met een knop om ze te kopiëren.
- **Een bank telt stortingen soms samen in één regel**, met de losse stortingen eronder (CODA soort 1 met 5, CAMT met meerdere `TxDtls`). Tel dan enkel de losse, anders staat alles dubbel.
- **Een verwijzing van de bank is niet altijd uniek.** Het kenmerk van een storting telt daarom ook rekening, dag, bedrag en mededeling mee, en het hoeveelste gelijke exemplaar het is.
- **Een `input` zonder `type="text"` krijgt geen opmaak**: de stijl kiest op het type. Een test ziet dat niet, een schermafdruk wel.
- **Een keuzelijst met een eerste naam die al klaarstaat, wijst vroeg of laat de verkeerde toe.** Weet de app het niet, begin dan met *Kies een lid*.

## Een scherm verhuizen (S111, 0.104.0)
- **Verhuis per onderdeel, en laat de test zeggen waar het hoort**: `frontend.test.mjs` heeft een lijst van scherm naar onderdelen, en `officials-beheer.test.mjs` leidt uit de onderdelen af wie het tabblad moet hebben. Zo verliest geen enkele rol iets.
- **Een luisteraar op een heel tabblad pikt ook op wat er later bij komt.** Het raster van *Trainingen* luistert daarom op `#planner`, niet op `#tab-planning`: een knop met `data-ploeg` of `data-training` in een deel eronder zou anders iets op het raster doen.
- **Wat een scherm noemt, staat ook in mails en foutmeldingen.** Zoek na een nieuwe naam in `src/`, `public/js/`, de handleiding en de README. Twee zinnen in de welkomstmail wezen al sinds 0.60.0 naar een menu dat er niet meer was.
- **Een scherm dat iemand kan verbergen, mag niet de enige plaats zijn voor iets dat nodig is**: kijk ernaar als je er iets bij zet.

## Cloudflare kan de pagina zelf wijzigen (1 januari 2027)
- **Kijk na elke push of de live bestanden nog dezelfde zijn als in de repo.** Met *Bot Fight Mode* zet Cloudflare een script in elke HTML-pagina (`__CF$cv$params`), en dat blijft staan als je *Bot Fight Mode* weer uitzet: `enable_js` is een aparte instelling. Onze CSP houdt dat script tegen, maar het controlegetal in `sw.js` klopt dan niet en het toestel bewaart geen kopie.

## Een recht voor één ploeg, op gegevens van de hele club (0.105.0)
- **Geef een coach een antwoord, geen lijst om in te zoeken.** De server beslist wie in aanmerking komt en stuurt enkel naam en geboortejaar; wie twijfelachtig is, wordt een aantal. Filteren op het scherm is te laat.
- **Nakijken en bewaren zijn twee momenten.** Twee coaches kunnen dezelfde speler kiezen: de voorwaarde staat daarom ook in de `INSERT … SELECT … WHERE NOT EXISTS`, en daarna leest de app terug wie het echt werd. De test bootst dat na met een trigger.
- **Een eigen tabel is niet genoeg als een beheerder zich als iemand anders kan aanmelden.** *Aanmelden als* en *meekijken* toonden het vervoer van een gezin gewoon mee. Wat enkel een gezin mag zien, kijkt dus ook naar `ctx.als`.
- **Een zin met een losse staart is niet te vertalen.** `Niemand toegevoegd.${rest}` wordt één onbekende tekst. Maak hele zinnen en plak ze met een spatie of een nieuwe regel.

## Sneller openen (0.109.0)
- **Meet eerst waar de tijd zit.** De winst zat niet in kleinere bestanden maar in rondes na elkaar: pagina, bestanden, wie ben je, agenda. Op een zwak net kost elke ronde 300 ms.
- **Een `preload` van een API-adres is voor één gebruiker.** Een browser kijkt niet altijd naar de koppen: wie als een ander kijkt, kon zijn eigen antwoord krijgen. Daarom heeft het vooraf gevraagde een eigen adres (`?vooraf`), en gebruikt `api.js` dat enkel voor wie zichzelf is, één keer.
- **Meten met een testcertificaat**: met `ignoreHTTPSErrors` bewaart Chromium niets, en lijkt de tweede keer even traag als de eerste. Gebruik `--ignore-certificate-errors-spki-list`.
- **Op de server: `src/lib/vertalen.js`, nooit `public/js/vertaal.js`.** Dat laatste kent nog geen enkele taal.

## Zaal bij het trainingsmoment (0.111.0)
- **Vraag wat een keuze laat vervallen.** S126 hield de keuze bij een andere zaal. Voor een gezin is een andere zaal net een andere weg, en dus een andere keuze.
- **Een kolom in de sleutel erbij vraagt in SQLite een nieuwe tabel.** De oude blijft staan zolang de vorige versie ze kan lezen; opkuis, inzage, samenvoegen en backup blijven ze intussen kennen.
- **De bond heeft een lijst van alle clubs**: `OrgList?p=1` geeft er 301 met guid, naam, plaats en regio; `p=2` is leeg, zonder `p` volgt 404. Wij dachten tot 0.112.0 dat ze niet bestond. Een naam kan dubbel zijn (*CEP Fleurus*), en een plaats leeg.
- **Het event `toggle` van een `<details>` kan na `input` komen** op een traag toestel: laat het nooit iets sluiten of leegmaken wat de gebruiker intussen vulde (0.112.0, gezien toen het nazicht met vijf tegelijk liep).

## Een rol of een persoon erbij in iets wat geteld wordt (0.113.0)
- **Zet een nieuw soort deelnemer niet in een tabel waar elders op geteld wordt.** Een mentor als derde official had bij het aanvullen, de woensdagregel en het bericht aan de ploegen telkens een plaats ingenomen, zonder fout.
- **Zolang er één club in `src/clubs.js` staat, is elk adres die club.** Koppel een nieuw adres dus pas nadat de club live in de code staat.
- **Een API-antwoord met een veld `status` overschrijft de HTTP-status** in een test die ze samenvoegt: zet `status: res.status` achteraan.
- **Is het laden net te traag, meet dan eerst de vorige versie op dezelfde computer** (`git worktree add`). Bij 0.113.0 zat 0.112.0 er even ver over: de machine was die dag trager. De grens verhoog je daar niet voor.

## De demo: een club die niets naar buiten mag sturen (0.114.0)
- **Geef zo'n club een lijst van wat wél mag, niet van wat niet mag.** `omgevingVan` geeft de demo enkel haar databank, de bestanden en het wachtwoord: een sleutel die later bijkomt, valt vanzelf weg. Wat zonder sleutel naar buiten gaat (de bond), heeft een lijst van geweigerde routes, en een test die in de code zoekt welke route een `fetch` kan bereiken. Die test vond meteen een vergeten route.
- **Wie in de demo de beheerder speelt, kan elk e-mailadres wijzigen.** Alles wat iemand aan een e-mailadres herkent (het platform), moet vanaf dat adres dus dicht.
- **Een knoppenrij verhuizen naar een vak dat je opnieuw vult, wist ze de tweede keer.** `append(null)` schrijft dan het woord *null* op het scherm. Neem het element eerst vast.
- **Cloudflare breekt een taak die te veel rekent af zonder fout.** Een `catch` ziet het niet: kijk een uur later of het resultaat er is, en probeer dan opnieuw (`demoNacht`).
- **Een datum maken met `Intl` is duur**, de allereerste keer ongeveer 10 ms op deze computer; `toISOString` per uur onthouden maakte het vullen drie keer zo snel.
- **Zet wat nog uit staat eens aan in een kopie, en draai alle tests.** Met de demo in `CLUBS` mislukten er 104: tests gebruikten `https://x`, en vanaf twee clubs moet een adres gekend zijn. Gebruik in een test door de Worker `https://localhost`, dat bij de eerste club hoort.
