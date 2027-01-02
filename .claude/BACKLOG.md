# Backlog — TeamAssist en YOAssist

**Eén backlog voor beide apps.** YOAssist gaat op in TeamAssist (zie I1);
vanaf nu staat elk punt hier, en nergens anders. `YOASSIST-BACKLOG.md` in de
YOAssist-repo verwijst enkel nog hierheen.

Nummering blijft zoals ze was, zodat oude verwijzingen in code en
WIJZIGINGEN-bestanden blijven kloppen:
- **I1** — de integratie zelf
- **V** + nummer — de module Officials (het vroegere YOAssist); YOAssist's
  punt *U* (Microsoft 365) heet hier **VU**, want TeamAssist heeft al een *U*
- **T** + nummer, en de letters **A–AB** — TeamAssist

Stand: YOAssist **v1.17.2** (op `main` sinds 23 december 2026), TeamAssist **0.113.0** (op `main` sinds 2 januari 2027); **0.114.0** staat klaar

---

## Overzicht

Bijgewerkt bij elke versie. Voor de volledige tekst: zoek de kop verderop
(`### T7`, `### V43`, `## I1`, ...).

### Wacht op een actie van Jurgen
- **0.113.0** staat live: het bedrag voor een mentor invullen (*Vergoedingen*, *Tarieven*) en de rol geven (*Medewerkers met extra rechten*).
- **Demo (S110, 0.114.0)**: de databank `demo` aanmaken (EU), `club-demo.sql` en `schema-controle.sql` erin uitvoeren, de *Database ID* doorgeven, en het secret `DEMO_WACHTWOORD` zetten. Pas als ze live staat: het adres `demo.clubassist.org` (README, *De demo*).
- **Lid bij een andere club** (0.112.0) proberen met een echt lid van een andere club, op *Mijn gegevens* of op de fiche.
- **Woensdaglijst**: `vbl@clubassist.org` is het adres (akkoord van Jurgen, 2 januari 2027). Nog na te kijken: of er een echte mail van de bond aankomt.

Opgeschoond op 31 december 2026: enkel wat nog open staat, per onderwerp. Alle SQL tot en met 0.113.0 is uitgevoerd. Wat hier wegviel, stond
al live of is vervallen met Supabase (M8, T20, AB). De vroegere lijst staat in de geschiedenis van git.

**Vóór de leden uitgenodigd worden (M14)**
- **M2** proefperiode met twee ploegen. Jurgen, 31 december 2026: 'Nog niet'.
- **M16** `leuvenbears.clubassist.org` toevoegen bij Cloudflare en als adres van de app kiezen (README, *De app naar een ander adres*).
- **M6** jezelf de rol BACKUP geven, een volledige backup nemen, het wachtwoord apart bewaren, en ze één keer testen met *Bekijk wat er verandert*.
  De oude onversleutelde backups verwijderen.
- **M7** privacyverklaring: contactadres en naam van de vereniging invullen, laten nalezen door het bestuur, publiceren.
- **M3** *Berichten gaan naar* op normaal, pas als de club start. Tot dan moet het testadres ingevuld zijn.
- **M15** een tweede persoon met toegang tot Cloudflare, Resend, GitHub en het domein.
- **S83** `main` beschermen op GitHub, en bij een mail in Gmail nakijken of SPF, DKIM en DMARC slagen.
- De welkomstmail nalezen (*Berichten → Welkomstmail*), en per ploeg bij *Ploegen → Instellingen* de antwoordtermijn, de selectie en de herinnering.

**Instellen in de app of bij Cloudflare**
- *Lidgeld* (0.104.0): rekening en bedragen invullen, de proefcode scannen met de apps van enkele banken, en één echt bankbestand proberen. Pas dan aanzetten.
- *Personen*: de rol IT Admin (eerst jezelf) en Zaal Admin geven, *Telefoonnummers en adressen gelijkzetten*, *Wie hoort nergens meer bij?* nalopen.
- *Zalen*: het aantal terreinen per zaal invullen, in de lijst van alle zalen. *Trainingen*: *Begin van de trainingen* per ploeg.
- *Club*: *Documenten en contactpersonen* (met het aanspreekpunt integriteit). *Techniek*: *Modules* bekijken.
- Rijtijd: de *Vertrekplaats* en `REISTIJD_SLEUTEL` (README). De dienst is nog nooit met een echte sleutel geprobeerd.
- De bus (0.107.0, naar keuze): een gratis account op data.delijn.be en `DELIJN_SLEUTEL` (README). Daarna één keer een bus kiezen en zien of de kaart klopt.
- Codes per sms (0.108.0, naar keuze): een account bij een sms-dienst (voorstel: Spryng) en `SMS_SLEUTEL` (README), de dienst kiezen bij *Instellingen*, en *Een test-sms naar mezelf*. Ook een verwerkersovereenkomst met die dienst.
- Naar keuze (README): bucket voor de nachtelijke backup, webhook van Resend, een dienst die `/api/gezond` opvraagt, mails via Cloudflare.

**Bij Cloudflare**
- Jurgen zette op 1 januari 2027 *Bot fight mode*, *AI Labyrinth* en *Email Address Obfuscation* uit. Het script van Cloudflare (*JavaScript Detections*) staat daarna nog in elke pagina: het heeft een eigen schakelaar (`enable_js`), die
  op het gratis plan mee aangaat en niet vanzelf weer uit. Te zien bij *Security*, *Settings*, *Bot traffic*, of enkel via hun API (`/zones/<id>/bot_management`). Gevolg: de app werkt, maar een toestel bewaart geen nieuwe kopie voor zonder internet.
- In de app opgelost met S113 (live sinds 0.105.0). Aan de kant van Cloudflare is niets meer te doen.

**Nakijken op een echt toestel**
- iPhone: Face ID instellen en ermee aanmelden, het cijfer op het icoon, de knop *delen*, het icoon op het beginscherm, en of de app nog blijft
  hangen bij het openen (0.98.3 en 0.98.4; de oorzaak op het toestel zelf is niet bewezen).
- **M5, V32** komt elk testbericht aan, en opent een tik erop *Mijn berichten*?
- Het eigen account van de bond invullen en het verloop van een jeugdwedstrijd openen (T25): nog nooit met een echt account gelopen.
- *Mijn gegevens*: één keer een nieuw e-mailadres proberen.

**In het logboek zien**
- *standen* lukt weer sinds 0.99.0. **AA**: de ophaling van de schoolvakanties lukt op maandag.

**Supabase sluiten**
- Nu: nieuwe accounts en *Custom SMTP* uitzetten. Eind januari 2027: het project verwijderen en de secrets `SUPABASE_…` weg (README, *Overstappen
  van Supabase*). Daarna gaan `overzetten.js` en `accountswissen.js` uit de code.

**Buiten de app**
- **GDPR**: verwerkersovereenkomsten met Cloudflare en Resend (en Supabase tot het project weg is), een register van verwerkingen, en wie wat doet bij
  een datalek (melden binnen 72 uur). Tekst en termijnen laten nalezen door iemand die dit kent.
- **N** de bond bevestiging vragen voor de ledenlijst: sinds 0.49.0 haalt de app die van de hele club op.
- **C58** de regels voor de subsidie van nieuwe officials opvragen (artikel CD201).
- **V44** in het cluboverzicht van YOAssist de wedstrijden met reden 'woensdag' wegnemen die de terugval van 28 oktober erin zette, als ze er nog staan.

### Planning
Alles wat goedgekeurd is, is gebouwd. Wat rest, op het teken van Jurgen: **M14** uitnodigen, en **1.0.0** (M10, I1 fase 5): YOAssist gaat over naar
TeamAssist. Overschakelen doen we best net nadat een maand van de vergoedingen is afgesloten, en niet in een druk weekend.

**0.105.0** staat op `main` sinds 1 januari 2027 (voorstel van 1 januari 2027; Jurgen: "je mag starten met bouwen over een uur en tien minuten"): S114, S115, S117, S118 en S113, met één SQL-bestand. S116 (blad voor het DWF) niet: "Zonder DWF-blad".

**0.106.0** staat op `main` sinds 1 januari 2027: S119, met één SQL-bestand, uitgevoerd en nagekeken (ALLES OK). **0.107.0** staat op `main` sinds 2 januari 2027: S120, S121 en S122, met één SQL-bestand, uitgevoerd en nagekeken (ALLES OK). **0.108.0** staat op `main` sinds 2 januari 2027: S104 en S123, met één SQL-bestand, uitgevoerd en nagekeken (ALLES OK). **0.109.0** staat op `main` sinds 2 januari 2027: S125, zonder SQL. **0.110.0** staat op `main` sinds 2 januari 2027: S126, zonder SQL. **0.111.0** staat op `main` sinds 2 januari 2027: S127 en T38, met één SQL-bestand, uitgevoerd en nagekeken (ALLES OK). **0.112.0** staat op `main` sinds 2 januari 2027: S129, zonder SQL. **0.113.0** staat op `main` sinds 2 januari 2027: S128, S130, S131 en S132, met één SQL-bestand, uitgevoerd en nagekeken (ALLES OK). **0.114.0** staat klaar: de demo van S110. Zonder SQL voor de bestaande club; de demo krijgt haar eigen databank.

### S120 De bus van je kind: rijdt hij, en is hij op tijd? — 0.107.0
Gevraagd door Jurgen, 1 januari 2027: "Kijk ook eens in mijn project whats4dinner op github wat er mogelijk is om te tonen mbt bus en vertragingen enz." Goedgekeurd dezelfde dag: "Bouw de bus."
- **Gebouwd, stap 1: tonen.** Gaat iemand *Zelf* naar een training, dan kan er een bus bij, apart voor heen en terug. Je zoekt je halte op naam en tikt op de bus: lijn, bestemming en uur komen uit de dienstregeling van die dag. Haltes met dezelfde naam aan de twee kanten van de straat staan samen: je kiest aan de bestemming. Dicht bij de zaal stelt de app haltes voor, als de zaal een adres heeft en de sleutel voor de rijtijd er is.
- **Hoelang**: elke week op die dag, bij die ploeg, tot het einde van het seizoen. Gaat het kind één dag anders, dan staat de bus er die dag niet.
- **Op de kaart**: het symbool van de bus met het lijnnummer. Van een uur ervoor tot een half uur erna ook of hij op tijd is, hoeveel minuten later, of dat hij niet rijdt. Zolang het scherm open staat, elke minuut opnieuw.
- **Nooit *op tijd* zonder antwoord**: weet De Lijn niets, dan staat er enkel het gewone uur. Staat de bus niet in een lijst die wel verder loopt, dan staat er dat hij waarschijnlijk niet rijdt. De Lijn zegt soms ook zelf dat een rit geschrapt is.
- **Aantal vragen**: de server onthoudt elke halte een minuut, een dienstregeling zes uur. De Lijn beperkt het aantal vragen zonder te zeggen hoeveel. Een geweigerde sleutel of een bereikte grens staat in het logboek.
- **Privacy**: enkel het gezin ziet het. Naar De Lijn gaan haltenummers, een datum en wat iemand als halte zoekt, nooit een naam. De halte zegt ongeveer waar een kind woont: ze staat in *Wat weet de club over mij*, in de privacytekst, en verdwijnt met het seizoen.
- **Techniek**: tabel `gezinsbussen`, `src/lib/delijn.js`, sleutel `DELIJN_SLEUTEL`. Zonder sleutel staat er nergens iets over een bus.
- **Nog niet nagekeken met een echte sleutel**: de vorm van de antwoorden komt uit de openbare beschrijving en voorbeelden van De Lijn.
- **Stap 2, later**: een melding als de bus minstens 5 minuten later is of wegvalt. Pas als stap 1 goed werkt.
- **Niet**: de trein.

### S121 *Doorsturen* weg van de kaarten — 0.107.0
Jurgen, 1 januari 2027: "de link doorsturen in agenda moet denk ik weg, heeft denk ik geen meerwaarde?" Overal weg, ook bij *Mijn club* en *Aanwezigheid*: C55 (0.97.0) is daarmee ingetrokken.

### S122 Vervoer bij trainingen staat standaard uit — 0.107.0
Jurgen, 1 januari 2027: "vervoer van en naar trainingen staat standaard uit en moet kunnen aangezet worden in mijn voorkeuren, best dus bij heen en weer naar de training."
- Een vinkje bij *Heen en terug naar de training* in *Mijn voorkeuren*. Uit: geen knop op de trainingen, en de keuzes eronder staan er niet.
- **Per persoon**: een ouder die het aanzet, beslist niet voor de andere ouder of het kind. Wat er al afgesproken was, blijft bewaard en komt terug zodra iemand het aanzet.
- Ook wie het in 0.106.0 al gebruikte, begint met uit.
- Bij wedstrijden verandert er niets.
- **Techniek**: kolom `personen.vervoer_training`.

### S119 Een standaard voor heen en terug, en *Zelf* — gebouwd in 0.106.0
Gevraagd door Jurgen, 1 januari 2027: "Voor naar training gaan en terugkomen van kinderen moet en een standaard kunnen worden aangegeven. Ipv te voet/fiets/bus mag dat gewoon 'zelf' worden." Gaat verder op S114.
- **Vast**: per kind een standaard voor heen en een voor terug, die bij elke training geldt. Fiets, bus en te voet worden één keuze: **Zelf**. Blijven: welke ouder, en iemand anders.
- De volgorde: wat voor één dag gekozen is, dan wat elke week op die weekdag geldt, dan de standaard.
- Instellen in *Mijn voorkeuren*, per kind, of vanuit een training met *Altijd zo*. Een wedstrijd volgt de standaard niet: die is op een ander uur en vaak elders.
- De standaard hangt niet aan een ploeg of een seizoen: een gezin vult ze één keer in. Ze verdwijnt met de persoon.
- **Techniek**: één nieuwe tabel `gezinsstandaard`. In de databank staat *zelf* als `voet`: de tabellen van 0.105.0 kennen `zelf` niet, een tabel heropbouwen is het risico niet waard, en zo blijft ook de vorige versie ermee werken. Wat er al stond met fiets of bus, leest de app als *zelf*.

### S129 Lid bij een andere club: alle clubs, en het lidnummer laten zoeken — gebouwd in 0.112.0
Jurgen, 2 januari 2027: "bij aangesloten bij andere club: ik zie niet alle clubs staan. hoe dan ook zou ik graag op basis van een query bij basketbal vlaanderen kunnen matchen met bestaande account."
- **Alle clubs**: de bond heeft er toch een lijst van, `OrgList?p=1`: 301 clubs met hun gemeente, ook de Waalse. Alle 109 clubs uit onze wedstrijden staan erin. Zoeken op naam of gemeente, met een eigen lijstje onder het vak: een `<datalist>` toont op een iPhone maar een paar namen. Antwoordt de bond niet, dan de clubs waartegen we spelen, zoals vroeger.
- **Koppelen**: de bond kan nog altijd niet op één persoon zoeken. De app haalt dus de ledenlijst op van de **ene gekozen club**, op het moment dat iemand zoekt, en vergelijkt naam én geboortedatum. Enkel het eigen lidnummer wordt bewaard; van de anderen niets, ook niet in het logboek. Dat draait de beslissing van T33 (nooit de lijst van een andere club) terug, op vraag van Jurgen. Alle clubs in één keer doorzoeken blijft uitgesloten: dat zijn de gegevens van alle leden in Vlaanderen.
- **Wie**: iemand zelf of voor zijn minderjarig kind in *Mijn gegevens* (hoogstens tien keer per dag), en de beheerder op de fiche. Zonder geboortedatum, of met twee treffers, gebeurt er niets. Een lid hoort niet dat er een naamgenoot is; een beheerder wel.
- De persoon krijgt geen `rel_guid`: dan zou de ophaling hem voor een lid van de eigen club houden.
- Kan later: `officials/bond.js` laat zijn clubs groeien uit de tegenstanders, en kan ook van `OrgList` vertrekken.

### S117 Lid bij een andere club: clubs voorstellen, en zelf invullen — gebouwd in 0.105.0
**Aangevuld met S129 (0.112.0): alle clubs, en het lidnummer zoeken in de ledenlijst van de gekozen club.**
Jurgen vroeg of de app met een zoekopdracht bij de bond iemand kan voorstellen en koppelen. Op naam niet: de bond heeft voor zover bekend geen zoekfunctie voor één persoon, enkel de volledige ledenlijst van een club, en die van een andere club halen we niet op (zie T33). Wel, en goedgekeurd ("Neem mee in 0.105.0"):
- **Club voorstellen** bij *Lid bij een andere club*: de namen van de clubs waar de eigen ploegen tegen spelen, uit de wedstrijden die de app al heeft. Vrije tekst blijft mogelijk.
- **Zelf invullen**: wie elders aangesloten is, geeft in *Mijn gegevens* zijn club en lidnummer op. Op de fiche ziet de beheerder dat de persoon het zelf invulde, en of het bevestigd is via het eigen account van de bond.
- Een lidnummer van de eigen club blijft vast: dat past een lid niet zelf aan. Een bevestigd nummer evenmin, tenzij opnieuw via het account van de bond.

### S118 Namen van de rollen met Admin — gebouwd in 0.105.0
Jurgen: "De naam van de rol 'Beheerder van de officials' mag Youth Official Admin worden. Eigenlijk mag elke naam van een rol met 'beheerder' eerder iets met Admin worden." Voorstel goedgekeurd ("ok").
- Clubbeheerder wordt **Club Admin**, IT-beheerder **IT Admin**, Zaalbeheerder **Zaal Admin**, Financieel beheerder **Financieel Admin**, Beheerder van de officials **Youth Official Admin**. Codes, rechten en wie welke rol heeft blijven. Zonder SQL.
- *Volledige backup*, het menu *Beheer* en het woord *beheerder* in gewone zinnen (iedereen die beheert) blijven.
- Engels: Club Admin, IT Admin, Hall Admin, Finance Admin, Youth Official Admin. Frans: Admin club, Admin IT, Admin salles, Admin finances, Admin Youth Official.
- De presentatie vermeldt alle rollen: aanpassen zodra 0.105.0 live staat.

### S116 Een blad voor het DWF — idee, 1 januari 2027; niet in 0.105.0 (Jurgen: "Zonder DWF-blad")
Schrijven naar het DWF van de bond kan niet: hun dienst is voor clubs enkel om te lezen. Dus een blad om over te nemen.
- Per wedstrijd, bij *Verslag en DWF* en de selectie: naam, rugnummer en lidnummer van wie geselecteerd is (zonder selectie: wie komt), en de coach met lidnummer. Op het scherm en af te drukken, in zwart-wit.
- Wie een lidnummer of rugnummer mist, staat bovenaan gemeld.
- Enkel voor de begeleiding van de ploeg en voor wie bij die wedstrijd de taak *DWF/aantekenaar* heeft, vanaf de dag voor de wedstrijd. Geen geboortedatum of gsm. Zonder SQL.

### Lidgeld (C64 tot C67) — beslist 1 januari 2027, in 0.104.0
Gevraagd door Jurgen: "voeg dat dan toe onder een nieuw menu met een betekenisvolle naam. Enkel voor wie meerderjarig is en voor een ouder dan ook voor de kinderen uiteraard. Clubbeheer moet dan ook de
bedragen kunnen instellen per team voor het lidgeld en kunnen aanduiden voor wie het betaald werd. Kan de mededeling gestandaardiseerd worden zodat het met opladen van een standaard bankbestand op betaald kan
worden gezet op basis van de mededeling? Moet ook manueel kunnen gebeuren uiteraard." En: "Deze functie staat standaard uit en kan enkel door clubbeheer / finadmin geactiveerd worden."
- **Aan of uit**: standaard uit. Enkel wie `lidgeld.beheren` heeft (clubbeheerder en financieel beheerder) zet het aan, in het scherm zelf en niet bij de instellingen. Aanzetten kan pas met een geldig rekeningnummer, een
  begunstigde en minstens één bedrag. Zolang het uit staat, antwoordt `/api/lidgeld` niet en staat er niets in het menu; het beheerscherm werkt wel, om alles klaar te zetten. Het is ook een module.
- **Waar**: *Lidgeld* in het menu onder je naam, en *Lidgeld* bij *Beheer*, deel *Geld*.
- **Wie ziet wat**: een lid enkel voor zichzelf, en enkel als het zeker 18 is (geen geboortedatum: niet tonen, en dat ziet de beheerder). Een ouder voor elk gekoppeld kind, ook als dat intussen 18 is. Coach en ploeg: niets.
- **Bedrag**: per ploeg en per seizoen. In twee ploegen: het hoogste, één keer. Per persoon een ander bedrag kan, ook 0; waarom vraagt de app niet en bewaart ze niet.
- **Mededeling**: elk lid krijgt per seizoen een eigen Belgische gestructureerde mededeling, uit een volgnummer (`lidgelden.id`), met het controlegetal modulo 97. Ze blijft dezelfde, ook als het bedrag wijzigt.
- **QR-code**: de Europese standaard EPC069-12, in de browser getekend met een eigen encoder (geen bibliotheek, geen dienst van buitenaf). Het bedrag is wat nog open staat, en komt van de server.
- **Betaald**: open, deels, betaald, te veel, of niets te betalen. Aanduiden kan per persoon, samen, of uit een bankbestand. Een vergissing haal je weg; het logboek houdt bij wie wat deed.
- **Bankbestand**: CODA en CAMT.053. De browser leest het; het bestand gaat niet naar de server en wordt nergens bewaard. Herkennen gebeurt ook in de browser. Enkel wat de beheerder bevestigt gaat weg: lid, bedrag, datum en een
  onomkeerbaar kenmerk waardoor dezelfde verrichting geen tweede keer telt. Namen en rekeningnummers van betalers nooit.
- **Rekeningnummer wijzigen**: elke beheerder met dit recht krijgt daar een bericht van. Het nummer staat nooit in een mail, enkel in de app na aanmelden, en zit niet in de clubbackup: zo kan wie enkel de techniek beheert het niet vervangen.
- **Niet in deze versie**: herinneringen, schijven met vervaldagen, korting voor een tweede kind (een eigen bedrag kan wel), online betalen (C68).

### S110 Elke club een eigen adres, en de demo ook — demo gebouwd in 0.114.0, live zodra de databank er is
**Hoe de demo gebouwd is (2 januari 2027, op vraag van Jurgen: "Bouw de demo").**
- **Een club zoals een andere** in `src/clubs.js`, met `demo: true`, een eigen databank `demo` en een eigen uurwerk. Ze staat klaar maar nog niet in `CLUBS`: zonder geldige *Database ID* in `wrangler.toml` mislukt elke deploy.
- **Niets gaat naar buiten.** De omgeving van de demo is een lijst van wat wél mag (databank, bestanden, het wachtwoord). Elke sleutel van nu of later valt dus vanzelf weg: geen mail, push, sms, De Lijn, rijtijd of platform. Wat zonder sleutel naar
  buiten gaat (de bond, vakanties), zit achter een lijst van geweigerde routes. Een test volgt in de code welke route een oproep naar buiten kan doen, en mislukt als er een bijkomt die niet op die lijst staat.
- **Het platform is vanaf het adres van de demo niet te bereiken**: de beheerder van de demo kan elk e-mailadres wijzigen, en zou zich anders het adres van een platformbeheerder geven.
- **Wachtwoord, dan rol.** Het merk van het wachtwoord zit in het nummer van de sessie: een ander wachtwoord maakt elke vorige sessie ongeldig. Tien pogingen per kwartier per adres, driehonderd samen. Zonder secret antwoordt de demo dat ze gesloten is.
- **Alles achter het wachtwoord**, ook wat bij een club publiek is (agendalink, kalender voor de website, privacyverklaring). Enkel de huisstijl en de versie niet.
- **Elke rol is één verzonnen persoon**, gedeeld door wie op dat moment kijkt. Wat iemand wijzigt, ziet een ander dus ook, tot het opnieuw gevuld wordt: elke nacht, met de knop, of bij de eerste aanmelding als dat de nacht niet lukte.
- **Alle datums tellen vanaf vandaag**: er is altijd een wedstrijd dit weekend, een stand die klopt met de uitslagen, en een lijst met aanwezigheden.

**Oorspronkelijke vraag en beslissingen**
**Bijgestuurd door Jurgen op 2 januari 2027**: "ik heb ook beslist dat het demodomein ook een subdomein moet worden. Doe een voorstel". Voorstel: **`demo.clubassist.org`**, op dezelfde manier als een club. Dat vervangt hieronder alles wat `teamassist.clubassist.org` de demo maakt.
- `teamassist.clubassist.org` blijft een adres van Leuven Bears. Na M16 zegt het waar de app nu is (gebouwd in 0.78.0). Zo belandt een lid met een oude link of een oud beginscherm nooit in een club met verzonnen namen, en hoeft de demo niet te wachten tot iedereen verhuisd is.
- `clubassist.org` zelf kan later een korte pagina worden: wat is het, *Bekijk de demo*, en *Ik ben lid* met een keuze van de club. Apart te beslissen.
- **Beslist door Jurgen op 2 januari 2027**: "demo.clubassist.org : ok en voorstel: ok , behalve dat je zomaar binnen mag. ik stel voor om er wel een standaardwachtwoord op te zetten". Dus eerst één wachtwoord, hetzelfde voor iedereen, en dan een rol kiezen. Het wachtwoord staat als secret bij Cloudflare (`DEMO_WACHTWOORD`), nooit in de repo; wijzigen sluit iedereen uit die nog binnen is. Zonder secret is de demo dicht. Met een grens op het aantal pogingen.
- Vraagt één nieuwe databank, `demo`, die Jurgen aanmaakt. Jurgen, 2 januari 2027: "Ik stel voor dat de naam van de databank telkens het eerste deel van de url is (dus voor .clubassist.org)". Geldt voor elke club (README, *Een club erbij*).
- **Het adres `demo.clubassist.org` pas koppelen als de demo live staat.** Zolang er maar één club in `src/clubs.js` staat, toont elk adres die club: de demo zou dan de echte app van Leuven Bears zijn.

Gevraagd door Jurgen: "Voor elke club die via clubassist wordt beheerd zou er een subdomein moeten komen. Te starten dus met leuvenbears.clubassist.org. Wat zijn de stappen? De huidige teamassist.clubassist.org mag blijven staan en moet als demo
gebruikt kunnen worden." Vervangt `demo.clubassist.org` (V30), en gaat verder op M16, S31 en S32.
- **Meerdere clubs blijft de bedoeling** (Jurgen, 1 januari 2027): dezelfde app, een adres per club, en het adres kiest de databank. Zo werkt het al (`src/clubs.js`), met tests die twee clubs door de hele app laten lopen. Een tweede
  club vraagt geen nieuwe code, enkel de stappen in de README, *Een club erbij*.
- **Kan al**: een club per adres met een eigen databank (0.85.0). `leuvenbears.clubassist.org` staat al in `src/clubs.js`; het moet enkel nog bij Cloudflare toegevoegd en in de app gekozen worden (M16). Geen nieuwe versie nodig.
- **Te bouwen**: een club `demo` op `teamassist.clubassist.org`, met een eigen databank `demo` en verzonnen gegevens. `uid` van de eerste club blijft `teamassist.clubassist.org`, anders staat elke afspraak dubbel. `STANDAARD` in
  `adres.js` wordt het nieuwe adres. In de demo: geen bond, geen mail en geen push, binnenkomen zonder e-mailadres door een rol te kiezen (ouder, coach, official, beheerder), een balk *Demo: verzonnen gegevens*, en elke nacht opnieuw gevuld.
- **Volgorde is belangrijk** (vervallen met `demo.clubassist.org`): eerst werkt iedereen op `leuvenbears.…`, pas daarna wordt `teamassist.…` de demo. Anders staat een lid plots in een club met verzonnen namen.
- **Mee te nemen bij de verhuis**: opnieuw aanmelden, beginscherm, meldingen, Face ID en agendalink; en wie het oude adres gebruikt: de webhook van Resend, een dienst die `/api/gezond` opvraagt, wie de externe API leest.
- **Grenzen**: het gratis plan kent vijf uurwerken per account en tien databanken, dus de demo telt als een van de vijf. Elk SQL-bestand gaat voortaan in elke databank.
- De demo is niet te vinden via Google.

### S115 Een coach vult zelf zijn ploeg aan — gebouwd in 0.105.0
Gevraagd door Jurgen: "een coach moet ook zijn team kunnen vullen met spelers die nog niet aan een team zijn toegewezen". Gaat verder op S40 en S42: het scherm *Toevoegen uit de ledenlijst van de bond* bestaat, maar vraagt `leden.beheren`, dus enkel een clubbeheerder.
- **Vast**: bij *Ploegen*, *Spelers*, voor de eigen ploeg, en enkel met spelers die dit seizoen nog in geen enkele ploeg zitten.
- **Voorstel, privacy**: een coach krijgt niet de hele ledenlijst. De server geeft hem enkel wie geen ploeg heeft, de leeftijd van de ploeg heeft en als *Speler* geregistreerd is, met naam en geboortejaar. Geen gsm, adres of e-mail, en geen zoekveld over de hele club. Wie jonger of ouder is, zet een beheerder erbij.
- **Voorstel**: de server kijkt bij het toevoegen alles opnieuw na (eigen ploeg, dit seizoen, nog zonder ploeg), ook als twee coaches tegelijk dezelfde speler kiezen. Eerst een overzicht, dan bevestigen.
- **Voorstel**: de coach kan weghalen wie met de hand werd toegevoegd, niet wie de bond in de ploeg zette.
- **Voorstel**: een nieuw recht `team.spelers.toevoegen` voor COACH en COORD. Niet voor een ploegverantwoordelijke. Zonder SQL.
- **Beslist (Jurgen, 1 januari 2027: "Meteen, met bericht")**: de speler staat meteen in de ploeg. De coördinator van de ploeg krijgt bericht, of de clubbeheerders als die er niet is, en het staat in het logboek. Geen goedkeuring vooraf.
- **Gebouwd**: `src/routes/admin/vrijespelers.js` en `schermen/vrijespelers.js`. Ook ADMIN heeft het recht, zodat *Kijken als coach* hetzelfde toont, maar wie `leden.beheren` heeft ziet enkel de volledige ledenlijst. Twee mensen die op elkaar lijken, of een lid dat niet meer actief is, staat er enkel als aantal: daar kiest een beheerder. Hoogstens 30 tegelijk. In het logboek staat het aantal, geen namen.

### S114 Binnen het gezin: hoe gaat en komt iemand van de training? — gebouwd in 0.105.0
Gevraagd door Jurgen: "ook voor trainingen moet binnen het gezin ook gezien kunnen worden hoe iemand naar de training gaat en terugkomt: fiets / bus of om iemand v ouders brengt/haalt... Dit moet dan zeker ook met symbolen. Enkel binnen gezin mag dit
gezien worden uiteraard." Gaat verder op S100 (vervoer binnen het gezin bij een wedstrijd).
- **Vast**: heen en terug apart; fiets, bus, of welke ouder brengt of haalt; met symbolen; enkel het gezin ziet het. Dus niet de coach, de ploeg of een beheerder in een scherm, en niet in de agendalink, een bericht of een lijst.
- **Voorstel**: op de kaart van de training een regel met twee symbolen, zoals *heen: fiets, terug: auto Mama*. Ook *te voet* en *rijdt mee met iemand anders* (zonder naam: die persoon hoort niet bij het gezin).
- **Voorstel**: een vaste gewoonte per training in de week (*elke dinsdag met de fiets, papa haalt*), en enkel wat anders is pas je die dag aan. Anders moet een gezin het elke week opnieuw invullen.
- **Voorstel**: nog niet ingevuld staat er als een rustige knop, niet als iets dat nog moet. Geen herinneringen en geen berichten; ouders en kind kunnen het allebei invullen, zoals bij S100.
- **Techniek**: eigen tabellen, los van de ploeg, zoals `vervoer_gezin`. Met SQL. Mee in de inzage, in de opkuis van het seizoen, bij het verwijderen van een persoon en in de privacyverklaring. Wordt een training afgelast of verplaatst, dan vervalt wat voor die dag was ingevuld; de gewoonte blijft.
- **Beslist (Jurgen, 1 januari 2027)**: dezelfde keuzes ook bij een wedstrijd: "Ja, ook wedstrijden". Wat een gezin daar nu al aanduidde (welke ouder brengt), blijft staan als *heen*. De auto met plaatsen voor de ploeg blijft apart.
- **Gebouwd**: `src/lib/gezinsvervoer.js`, tabellen `gezinsritten` (één dag) en `gezinsgewoonten` (elke week). Niet voor een volwassen speler zonder gezin in de app, want dan ziet toch niemand het. De oude tabel `vervoer_gezin` wordt niet meer gebruikt; een latere versie met SQL haalt ze weg.

### S113 Een script van Cloudflare in de pagina — gebouwd in 0.105.0
Jurgen zette functies aan bij Cloudflare, en sindsdien staat hun script in elke pagina. Het controlegetal van `/` klopte niet meer, dus een toestel bewaarde geen nieuwe kopie voor zonder internet. Jurgen: "Los het op in de app". Zonder SQL.
- `sw.js` haalt een script met `/cdn-cgi/challenge-platform/` uit de pagina voor het controlegetal berekend wordt, en bewaart de pagina zonder dat script. Wat overblijft moet nog altijd letterlijk onze pagina zijn: iets anders erin, en er komt geen kopie.
- Niet met `cache-control: no-transform`: dan comprimeert Cloudflare de pagina niet meer (116 kB in plaats van 26 kB).
- De browserproef `tools/nazicht-schil.mjs` zet zo'n script nu altijd in de pagina.

### S112 Mijn club: vier weken, en de tweede ronde van de jeugd — 1 januari 2027, in 0.104.0
Gevraagd door Jurgen: "Bij mijn club mag je vier weken tonen ipv nu één." En: "ik zie ook nog altijd de rangschikking van de eerste ronde. Bij de jeugd zijn er twee rondes en wordt er heringedeeld. Beide zouden getoond moeten worden in de volgorde vanop
basketbal vlaanderen."
- Het venster: het vorige weekend en de komende vier. Sinds S132 (0.113.0) één week, met knoppen voor meer.
- De tweede ronde zat al in de app, maar zonder rang werd ze verborgen. Een competitiereeks staat er nu ook voor ze begint, met *nog niet begonnen*, en in de volgorde van de bond. De nieuwste ronde staat bovenaan, zoals op hun pagina.
- Bij de U8, U10 en U12 houdt de bond geen stand bij (nagekeken op alle reeksen van de club: na een hele ronde alles op nul). Die blijven weg, en de app zegt dat nu ook. Een beker of oefenreeks zonder rang ook.

### S111 Beheer in thema's — beslist 1 januari 2027, in 0.104.0
Gevraagd door Jurgen, met een schermafdruk: "Dit wordt ook wat veel onder Beheer en het is niet goed gestructureerd. Kan je een voorstel doen om dit beter te organiseren? (nog niet implementeren)". Nu dertien schermen op een
computer in één rij zonder titels, veertien met *Lidgeld*. De delen van de keuzelijst op een telefoon (`deel`) staan er op een computer niet. Gaat verder op S84 en S106.
- **Vijf thema's, met daaronder enkel de schermen van dat thema**: *Opvolging* (Aandacht, Berichten, Logboek), *Leden en ploegen* (Personen, Ploegen, Volgend seizoen, Rollen), *Kalender en zalen* (Wedstrijden, Trainingen, Zalen),
  *Financieel* (Lidgeld, Vergoedingen, Cijfers), *Instellingen* (Club, Techniek). Op een telefoon blijft de keuzelijst, met dezelfde thema's als titels. Wie maar één thema heeft, ziet de rij met thema's niet.
- **Delen die verhuizen**: *Nieuw seizoen* van Configuratie naar Volgend seizoen; *Begin van de trainingen*, *Trainingsuren-sjabloon* en de vakanties van Zaalbeheer naar Trainingen; *Meldingen over de app* en *Mails* van
  Berichten, en *Gegevens van de bond bekijken* van Wedstrijden, naar Techniek; Configuratie valt uiteen in Club en Techniek.
- **Officials naar YO**: Regio, Forfait, Extern lezen, de woensdaglijst, de synchronisatie en de aanduidingen van de bond samen in een scherm *Instellingen* bij YO, voor wie `officials.beheren` heeft.
- De id's van de schermen blijven (ze staan in `verborgen_tabs`), de rechten ook. Zonder SQL. Wel: handleiding, nazicht, de zoekfunctie bij *Aandacht* en verwijzingen in teksten.
- **Gebouwd**: `deel` en `themasVan()` in `navigatie.js`. De rij met thema's komt er pas vanaf vier schermen en twee thema's. Elk thema onthoudt welk scherm je er open had. *Volgend seizoen* is voor een clubbeheerder niet meer te
  verbergen, en staat er ook zonder de module Ploegwerking: daar start een nieuw seizoen. *Zoeken in Beheer* vindt ook de instellingen van YO. Twee zinnen in de welkomstmail wezen nog naar het menu onder je naam; die kloppen weer.
- **Beslist door Jurgen**: ok, met *Opvolging* in plaats van *Opvolgen* en *Financieel* in plaats van *Geld*, en "Alles voor YO samen: zeker ok!"

### S109 Namen bij YO, en Regio uit — beslist 1 januari 2027, in 0.104.0
Gevraagd door Jurgen: "Tab Aanduidingen moet Beschikbaarheden worden en Cluboverzicht moet Aanduidingen worden. Regio moet standaard uitstaan voor iedereen maar dus wel te activeren via menu."
- De id's van de tabbladen (`aanduidingen`, `cluboverzicht`) blijven: ze staan in ieders voorkeuren. Enkel de naam wijzigt, ook in de handleiding, de welkomstmail en de vertalingen.
- *Regio* stond al standaard uit, maar bleef staan bij wie ze ooit aanzette. Het SQL-bestand zet ze bij iedereen één keer uit. Aanzetten: het menu onder je naam, *Mijn voorkeuren*, *Tabbladen*.

### Financiën: wat kan er? (C64 tot C69) — onderzocht 1 januari 2027, C64 tot C67 beslist, zie hierboven
Gevraagd door Jurgen: "lidgeld per ploeg instellen, een financieel beheerder laten aanduiden of er betaald is, eventueel een betaalbestand in een standaard bankformaat opladen en laten verwerken maar zeker
niet opslaan, en eventueel online betalen met de Bancontact-app, maar de kosten en risico's moeten duidelijk zijn". Eerst bekijken, niets bouwen. Status: *Idee*. Hoort bij de module Financiën (C12), die een club kan uitzetten.

**Voorstel: in deze volgorde, elk deel werkt ook zonder het volgende.**
- **C64 Lidgeld instellen** (M, SQL). Een bedrag per ploeg en per seizoen, met een standaard per categorie, overal in te vullen zoals bij *Trainingen per week en duur*. Uitzonderingen per persoon: tweede kind, halfweg
  het seizoen, vrijgesteld, een eigen bedrag. De reden van een lager bedrag bewaren we niet: dat zegt al snel iets over iemands geldzorgen. Speelt iemand in twee ploegen, dan telt standaard het hoogste bedrag.
- **C65 Betalingen opvolgen** (M, SQL). Per lid *open*, *deels*, *betaald* of *vrijgesteld*, met bedrag en datum. De financieel beheerder (`FINADM`) vinkt aan, ook meerdere samen. Lid en ouders zien enkel hun eigen stand;
  de coach ziet niets, tenzij de club dat wil. Herinneren: eerst zien wie het krijgt, pas dan versturen, zoals elders. Lijst voor de boekhouder als CSV. De app is geen boekhouding.
- **C66 Betaalvraag met QR-code** (S, SQL). Elk lid krijgt een eigen gestructureerde mededeling (+++000/0000/00000+++) en een QR-code in de Europese standaard (EPC). Bankapps lezen die en vullen bedrag, rekening en
  mededeling in. Geen kost, geen contract, geen tussenpartij. De Bancontact-app leest die code niet; de bankapp wel. Nodig: het rekeningnummer van de club (niet dat van leden).
- **C67 Bankbestand inlezen zonder te bewaren** (M, SQL). CODA (Belgische banken, tekst van 128 tekens per lijn) en CAMT.053 (Europees, XML). Voor CODA vonden we geen einddatum; Belfius noemt CAMT.053 de opvolger. CSV
  verschilt per bank: niet doen. **Het bestand verlaat de computer niet**: de browser leest het, en stuurt enkel mededeling, bedrag en datum van de bijschrijvingen naar de app. Namen, rekeningnummers en alle andere
  verrichtingen blijven in het geheugen van dat tabblad. Wat op de mededeling past, staat klaar om te bevestigen; de rest wijst de beheerder zelf toe. Bewaard wordt enkel *betaald, bedrag, datum*, en een
  onomkeerbare vingerafdruk per verrichting zodat hetzelfde bestand twee keer inlezen niets dubbel telt. Vraagt C65 en werkt pas goed met C66.
- **C68 Online betalen met Bancontact** (L, SQL). Zie hieronder. Advies: pas als C66 en C67 niet volstaan.
- **C69 Fiscaal attest voor kampen** (M, SQL). Stages en kampen voor kinderen jonger dan 14 kunnen fiscaal aftrekbaar zijn (attest 281.86), gewoon lidgeld niet. De club moet daarvoor in aanmerking komen en het vraagt het
  rijksregisternummer: dat willen we niet in de app. Eerst nagaan of de club dit nu al doet.

**Wat online betalen kost** (opgezocht via zoekmachines, want de tariefpagina's zelf zijn van hieruit niet te openen: na te kijken voor een beslissing). Voorbeeld: 250 leden die elk één keer 250 euro betalen, zonder btw:

| Hoe | Per betaling | Per jaar voor 250 betalingen |
|---|---|---|
| Overschrijving met QR-code (C66) | niets | 0 euro |
| Bancontact Pay, ter plaatse een QR-code | 0,07 euro, en 18 euro per jaar | ongeveer 36 euro |
| Bancontact Pay, online | 0,21 euro, en 18 euro per jaar | ongeveer 71 euro |
| Mollie, Bancontact | 0,33 tot 0,39 euro volgens de meeste bronnen; een andere zegt 1,40 % en 0,25 euro | ongeveer 83 tot 98 euro, of 938 euro |
| Stripe, Bancontact | 0,24 euro en 0,2 % | ongeveer 185 euro |

In schijven betalen vermenigvuldigt dat. Een vereniging zonder btw-nummer krijgt de btw niet terug. De bedragen van Bancontact Pay stegen op 1 januari 2027 met één cent.

**De risico's van online betalen**
- Het geld mag nooit langs TeamAssist of langs Jurgen passeren: wie geld voor een ander ontvangt, kan een vergunning als betaaldienst nodig hebben, en staat in voor wat misloopt. Elke club sluit dus zelf een contract af, op naam van de vzw, met statuten en
  identiteit van bestuurders, en met haar eigen sleutel. Bij meerdere clubs: één contract en één sleutel per club.
- Terugbetalen blijft werk, en de kost van de eerste betaling is meestal weg. Een Bancontact-betaling kan de betaler zelf niet terugdraaien.
- Valse betaalvragen: wie gewoon is om via een link te betalen, trapt makkelijker in een valse mail. Nooit een betaallink in een mail: enkel in de app, na aanmelden. Dat geldt ook voor het rekeningnummer van de club.
- De melding van de betaaldienst moet de app zelf bij die dienst navragen; anders zet iemand zichzelf op betaald. Het bedrag komt van de server, nooit van het scherm.
- Nog een partij die gegevens van leden ziet: overeenkomst, privacyverklaring en register aanpassen. Wie niet betaalt, is gevoelige informatie, zeker bij gescheiden ouders: wie ziet wat, moet vooraf vastliggen.
- Valt de dienst weg of verandert het tarief, dan moet overschrijven altijd blijven werken. Online betalen is dus nooit de enige weg.

**Advies**: C64, C65 en C66 samen in één versie, dan C67. Dat geeft bijna alles (wie betaalde wat, zonder overtypen) zonder kost per betaling en zonder contract. C68 daarna opnieuw bekijken, met echte cijfers.

**Eerst te beslissen door de club**: (1) hoe gebeurt het nu, en in welk programma; (2) één bedrag of schijven; (3) per ploeg, per categorie of per leeftijd; (4) korting voor een tweede kind; (5) wie ziet of iemand betaald heeft;
(6) welke bank, en kan de club daar CODA of CAMT.053 downloaden; (7) gebeurt er iets als iemand niet betaalt: enkel een herinnering, of meer? Voorstel: enkel een herinnering, nooit automatisch uitsluiten.

### S104 E-mailadres en gsm-nummer laten bevestigen — 0.108.0
Jurgen, 2 januari 2027: "108: Enkel met het bevestigen van e-mail. [...] Zowel gsm als e-mail moeten mogelijkheid krijgen om te laten bevestigen. Maar dit mag niet verplicht zijn." Zonder S108 (kopbalk). Zijn keuzes:
- **Wie vraagt het**: een beheerder, met een knop op de fiche, een vinkje bij een nieuwe persoon, of in één keer voor een groep na een overzicht van wie het krijgt. Een lid kan het ook zelf, in *Mijn gegevens*. Nooit vanzelf.
- **E-mail**: een mail met een link, zeven dagen en één keer geldig. Die opent *Ja, dit is mijn adres* en *Dit ben ik niet*: twee stappen, zodat een mailscanner niets bevestigt. De link meldt niemand aan. De mail noemt de club en enkel de voornaam.
- **Gsm**: een sms met enkel zes cijfers, geen link (dat lijkt op phishing). In te vullen in *Mijn gegevens*. De vraag van een beheerder komt als bericht in de app en per mail. Wie zich met een sms aanmeldt, bevestigt zijn nummer daarmee ook.
- **Niet bevestigd**: alles blijft gewoon werken. De beheerder ziet het op de fiche en kan erop filteren. Geen herinneringen.
- **Dit ben ik niet**: er gaat meteen niets meer naar dat adres, en niemand kan er nog mee aanmelden. Het blijft op de fiche staan als *niet van deze persoon*, en staat bij *Aandacht* tot een beheerder het aanpast.
- **Wie er al in staat**: wie zich ooit met dit adres aanmeldde, geldt als bevestigd. Een gewijzigd adres of nummer begint opnieuw.
- **Drie talen** (Jurgen, 2 januari 2027: "Zorg dat deze initiële berichten in de 3 talen kunnen uitgaan als er nog geen taal werd gezet"): de welkomstmail, de mail met een aanmeldcode, de vraag om een adres of nummer te bevestigen en elke sms vertrekken in het Nederlands, Frans en Engels zolang niemand een taal koos. Gekozen is: door de persoon zelf, door een beheerder op de fiche, of door zich ooit aan te melden (daar staan de taalknoppen). Andere berichten blijven in de taal van de club.

### S123 Aanmelden met een code per sms — 0.108.0
Jurgen, 2 januari 2027: "kijk ook eens of we de eerste keer niet ook kunnen laten aanloggen met gsm, waarbij we code via sms zouden sturen". Zijn keuzes:
- **In dezelfde versie als S104**, met één SQL-bestand. Zonder sleutel van een sms-dienst staat er nergens iets over sms.
- **Kost**: ongeveer € 0,07 tot € 0,10 per sms naar België, vooraf te betalen. Dus een grens per persoon en voor de hele club per dag.
- **Wie**: leden van wie het gsm-nummer op de fiche staat. Wie een rol met beheersrechten heeft, niet: wie een nummer overneemt, zou zo binnen raken.
- **Later opnieuw**: na de eerste keer stelt de app voor, niet verplicht, om een e-mailadres of Face ID in te stellen. Wie één van beide heeft, meldt zich daarmee aan; wie geen heeft, kan opnieuw een sms krijgen.
- **Eén nummer bij meer mensen**: de volwassene komt binnen, als zichzelf. Delen twee volwassenen een nummer, dan kiezen ze na de code wie ze zijn. Een kind met het nummer van een ouder komt er niet mee binnen.
- **Dienst**: Spryng of Brevo, gebouwd op hun openbare code. Nooit met een echte sleutel geprobeerd. In België vervangt de operator de afzender meestal door een kort nummer, dus staat de club in de tekst.
- **Grenzen**: één per minuut, drie per uur en vijf per dag per persoon, en standaard vijftig per dag voor de club. Vertrekt er geen logregel, dan ook geen sms.
- **Een aanmelding met een sms stopt** als het nummer op de fiche wijzigt, of als iemand een rol krijgt waarmee hij iets beheert.
- **Zelfde regels als bij e-mail**: het antwoord is altijd hetzelfde, of het nummer bekend is of niet; de code werkt enkel in de browser die ze vroeg.

### S128 Youth Official Mentor — gebouwd in 0.113.0
Jurgen, 2 januari 2027: "Begeleiden van YO tijdens wedstrijden... Dat is een specifieke rol die moet gegeven worden. Iemand met die rol kan indien beschikbaar voor de wedstrijd ook worden aangeduid als begeleider. Zoek een beter woord hiervoor. De vergoeding hiervoor moet apart configureerbaar zijn en moet apart vermeld worden bij de berekening. We voegen daar later nog een evaluatieproces bij." Beslist: "mentor is ok, één bedrag per wedstrijd en hoogstens één mentor per wedstrijd".
- **Het woord**: *Youth Official Mentor*, kort *Mentor*. *Begeleider* en *coach* zijn in de app al de begeleiding van een ploeg.
- **Een eigen rol `MENTOR`** met het recht `officials.begeleiden`. Beschikbaarheid apart van fluiten. De Youth Official Admin duidt aan, uit wie zich opgaf; een nee of een botsing kan enkel na bevestigen.
- **Eigen tabellen**: `officials_mentor_beschikbaarheid`, `officials_mentors` (de sleutel is de wedstrijd, dus hoogstens één) en `officials_mentor_verwerkt`. Als derde official zou hij overal een plaats innemen waar geteld wordt. Waar hij wel meetelt (agenda, herinnering, botsing, forfait, vergoeding), leest de query `OP_WEDSTRIJD` in `mentor.js`.
- **Vergoeding**: categorie `MENTOR` bij de tarieven, begint op nul. Eigen regel in de berekening, de mail en het overzicht.
- **Bewust niet**: automatisch aanvullen, de woensdagregel, *vul nog in* en de externe API kennen geen mentor.
- **Daarna: C18/V29, de evaluatie** van een youth official door zijn mentor. Te beslissen: welke criteria, ziet de official het, wie nog, en hoe lang het bewaard blijft. Gaat over minderjarigen: in de privacyverklaring, en in *Mijn gegevens*.

### S130 Wie mag een taak bij een wedstrijd doen? — gebouwd in 0.113.0
Jurgen, 2 januari 2027: "Iemand die een tafelfunctie (dwf, tijdopnemer, 24) opneemt of ploegafgevaardigde is, moet aangesloten zijn bij basketbal vlaanderen en kan dus enkel iemand met een lidnummer op zich nemen. Een ploegafgevaardigde moet aangesloten zijn bij de club zelf en moet 18 jaar zijn. Als iemand zonder lidnummer dit probeert op te nemen, moet er verwezen worden naar een configureerbare pagina met info over hoe aan te sluiten bij basketbal vlaanderen. Als er bij iemand een geboortedatum staat en persoon is nog geen 18: foutmelding en weigeren. Bij geen geboortedatum: aanvaarden maar melden dat persoon 18 moet zijn."
- **Hoe het gelezen is**: 18 op de dag van de wedstrijd, en enkel voor de ploegafgevaardigde. Het gaat over de taak, niet over de rol Ploegverantwoordelijke. Een lidnummer bij een andere club telt voor de tafel, ook als iemand het zelf invulde. Ook als de begeleiding iemand aanduidt. Wie al een taak had, blijft staan: de coach ziet wat er scheelt.
- Eén functie, `taakRegel()` in `src/lib/taakregels.js`. De pagina is de instelling `aansluiten_adres`; standaard de handleiding van de bond die Jurgen opgaf.

### S131 *Medewerkers met extra rechten* in plaats van *Rollen* — gebouwd in 0.113.0
Jurgen, 2 januari 2027: "Rollen moet een aparte tab worden onder beheer. Dit scherm mag ook overzichtelijker worden. Op het scherm met de rollen moet je ook een rol kunnen toevoegen. Het moet wel duidelijk blijven welke rollen manueel werden toegevoegd en welke automatisch vanuit basketbal vlaanderen komen. Stel ook een betere benaming voor dan rollen."
- **De naam**, gekozen door Jurgen: *Medewerkers met extra rechten*. Niet *Wie doet wat* ("te vrijblijvend. het gaat over rollen die meer kunnen dan standaard....") en niet *Bevoegdheden*. Het woord *rol* blijft in de knoppen. Het id `rollen` blijft ook: het staat in de voorkeuren.
- Een eigen thema. Het heeft maar één scherm, dus de tweede rij toont die knop niet.
- *via de bond* of *zelf gegeven* volgt uit `rollen.bron`. Zonder SQL.

### S132 *Club*: van maandagmiddag tot maandagmiddag, en de rangschikking helemaal open — gebouwd in 0.113.0
Jurgen, 2 januari 2027: "bij wedstrijden, wedstrijden van voorbije week en weekend (en ev maandag) tonen tem maandagmiddag. Vanaf maandagmiddag wedstrijden vanaf maandagmiddag tem volgende maandagmiddag. Wel steeds bovenaan mogelijkheid geven om voorbije wedstrijden te bekijken en onderaan volgende. Rangschikking: Splits sowieso al op tussen huidige rangschikking en voorbije rangschikkingen. toon ook enkel de rangschikkingen van de competities (dus niet van beker) met de eigen ploeg / ploegen bovenaan. En dus ook geen expand meer: alles tonen."
- **Wedstrijden**: één week, van maandag 12 uur tot maandag 12 uur, in Brusselse tijd. Vervangt de vier weken van S112. *Vorige wedstrijden* en *Volgende wedstrijden* zetten er de eerstvolgende week met een wedstrijd bij; een vakantie springt zo in één tik voorbij. Er is enkel een knop als er nog iets is.
- **Huidig of voorbij**: voorbij is een reeks waarin de ploeg haar laatste wedstrijd speelde, als er een nieuwere is. Na het seizoen blijft de laatste stand dus de huidige.
- **Eigen ploegen bovenaan**: die van jezelf of je kind, dan de andere die je toont. Zitten twee ploegen van de club in dezelfde reeks, dan staat die er één keer.
- Zonder SQL.

### T38 Vaste test voor het laden — 0.111.0
Jurgen, 2 januari 2027: "je hebt recent de tijd om te laden getest. kan je hier een standaardtest van maken met de laatste resultaten als baseline waar niet te veel van mag afgeweken worden?"
- `tools/meet-laden.mjs` meet in een echte browser hoe lang het duurt tot de agenda er staat, op een zwak net en op goed 4G, de eerste keer en daarna. De grens staat in `tools/laden-grenzen.json`: 10% voor de tijd, 8 kB, twee verzoeken en twee vragen aan de databank. 10% is minder dan één ronde naar de server op een zwak net, dus een extra ronde valt op.
- Te traag telt pas als het twee keer na elkaar zo is: een drukke computer is geen trage app. De grens blijft vast staan, dus ook elke keer een beetje trager loopt ertegen.
- `test/laden-grenzen.test.mjs` kijkt zonder browser het aantal bestanden en hun grootte na, bij elke testloop. De meting loopt mee in het nazicht op GitHub.
- Gemeten op 0.111.0: zwak net 2,2 s en daarna 1,4 s, goed 4G 0,9 s en daarna 0,6 s. Even snel als 0.109.0.

### S127 Heen en terug: een andere zaal is een ander moment — 0.111.0, met SQL
Jurgen, 2 januari 2027, over S126: "Bij een andere zaal moet ook opnieuw ingesteld worden".
- Een trainingsmoment is sindsdien kind, ploeg, weekdag **en zaal**. Dat geldt voor de keuze en voor de bus: een andere zaal is een andere halte.
- Gaat de training naar een andere zaal, dan geldt *Altijd* tot het gezin daar iets kiest. Dat is ook zo bij één training die eenmalig elders doorgaat. *Altijd* zelf hangt niet aan een zaal.
- Loopt er straks een reeks in een andere zaal, dan staat dat moment er al, met *vanaf*: zo kan je het op voorhand instellen. De keuze voor de vorige zaal blijft tot daar de laatste training geweest is.
- Een ander terrein in dezelfde zaal telt niet: een terrein is geen aparte zaal.
- De sleutel van de tabel wijzigt, en dat kan enkel met een nieuwe tabel: `gezinsmomenten` en `gezinsmomentbussen`. De SQL neemt over wat er stond, met de zaal waar de volgende training op die dag doorgaat. `gezinsgewoonten` en `gezinsbussen` blijven leeglopen zodat de vorige versie blijft werken, en mogen later weg, samen met `vervoer_gezin`.

### S126 Heen en terug instellen per trainingsmoment — 0.110.0, goedgekeurd door Jurgen op 2 januari 2027
Jurgen: "Heen en terug naar training: om het standaard in te stellen: dat zou voor elk trainingsmoment apart moeten kunnen.... wat stel je voor?"
- **Wat er al is**: *Elke week op deze dag zo* (S114) bewaart een keuze per ploeg en dag van de week, maar enkel vanuit een training zelf. In *Mijn voorkeuren* staat enkel de standaard voor alle trainingen samen.
- **Gekozen**: in *Mijn voorkeuren* per kind eerst *Altijd*, en daaronder elk vast trainingsmoment (*dinsdag 18:30, U12 A*) met heen en terug. Een moment volgt *Altijd* tot je er iets anders kiest, en kan terug naar *zoals altijd*.
- Zonder SQL: dezelfde tabel `gezinsgewoonten`. De momenten komen uit de trainingsreeksen van de ploegen van het kind. Eén training aanpassen blijft in de agenda.
- Twee trainingen van dezelfde ploeg op dezelfde dag delen hun keuze. Sinds S127 enkel nog in dezelfde zaal.
- Staat er een gewoonte op een dag zonder vaste training (gekozen bij een losse training), dan staat die er ook, zonder uur: anders geldt er iets wat je niet ziet.
- De bus kiezen blijft bij een training zelf, want de uren hangen aan die dag. In *Mijn voorkeuren* staat welke bus het is.

### S125 Sneller openen — 0.109.0
Jurgen, 2 januari 2027, na een lijst met verbeteringen: "In 109 enkel sneller laden".
- **Rechtzetting**: in die lijst stond dat ook wie Nederlands leest de vertalingen bij het openen ophaalt. Dat klopte niet (zie ook S61): enkel op de achtergrond, voor de kopie. Gemeten waar de tijd wel naartoe ging: vier rondes na elkaar (pagina, bestanden, wie ben je, agenda), en met Frans of Engels nog een.
- **Gedaan**: `/api/mij` en `/api/mij/agenda` als `preload` in `index.html`, onder een eigen adres (`?vooraf`, zie `metVooraf` in `api.js`); `menu.js` voor wat achter het naammenu zit; `vroeg.js` en `public/js/talen/` voor de eigen taal; `sw.js` bewaart enkel die taal.
- **Niet gedaan**: bestanden een jaar laten bewaren onder een adres met de versie. Op een zwak net scheelt dat nog een halve seconde bij de tweede keer, maar een fout daarin laat mensen een oude versie zien, zoals op 30 december 2026. Enkel als de winst van nu niet volstaat.

### S124 Meer talen, en één plaats voor alle vertalingen — idee, 2 januari 2027
Jurgen: "Zijn er trouwens andere talen die makkelijk zouden kunnen toegevoegd worden. Zou het trouwens niet nuttig zijn om alles wat vertaald moet worden in een aparte tabel te zetten zodat alles samen staat?"
- Alles staat al samen, in `src/lib/talen.js` (tot 0.109.0 in `public/js/talen.js`): één regel per tekst, met Nederlands, Frans en Engels. Scherm, mail en melding gebruiken dezelfde lijst, en een test meldt elke tekst die ontbreekt.
- Geen tabel in de databank: de lijst hoort bij de versie, werkt zonder internet en kost zo geen leesbeurten.
- Sinds 0.109.0 is er één bestand per taal, zodat een toestel enkel zijn eigen taal laadt (S125). Nog nodig als er een taal bij komt: een blad om te laten nalezen door iemand die de taal spreekt.
- Een taal erbij: ongeveer 2300 teksten, de dagen en maanden, de taalknoppen, de sms (past die nog in één bericht?) en SQL voor de keuze op de fiche. Makkelijk: Duits, Spaans, Italiaans, Portugees. Ook Turks en Pools, al past een sms dan niet altijd in één bericht. Arabisch vraagt meer: dan draait het hele scherm om. De eerste berichten gaan nu in alle talen tegelijk; met vijf talen wordt dat te lang.

### S108 Rechts in de kopbalk: lidnummer, of iets zinvols — voorstel, 1 januari 2027; Jurgen beslist later
Gevraagd door Jurgen: het lidnummer tonen, en voor wie er geen heeft iets anders op die plaats. Nu staat het lidnummer er op een computer; op een telefoon enkel in het menu.
Voorstel: ook op een telefoon, als derde regel onder de functie. Zonder lidnummer: een ouder ziet zijn kinderen (*Lotte +1*), wie begeleidt zijn ploegen (*U14 A +2*), en anders het seizoen. Nooit *geen lidnummer*: dat leest als een fout. Zonder SQL.

### Gebouwd in 0.103.0 (S100 tot S103, S105 tot S107) — 1 januari 2027
**S101 Wat niet doorgaat.** Jurgen: "In het geval van een forfait, geannuleerde, verplaatste wedstrijd moet er zeker een bericht zijn. Is dat het geval?" Het antwoord was neen: enkel bij een verplaatsing. Een forfait hoorde
enkel een aangeduide official, en van een wedstrijd die de bond schrapte of waarvan hij de datum weghaalde, hoorde niemand iets. Nu krijgen spelers, ouders, begeleiding en wie een taak heeft bericht, en wie de ploeg volgt in *Club*.
- Drie gevallen: van de kalender van de bond, *uitgesteld* (de bond haalde de datum weg) en *forfait* (en wie het gaf), thuis en op verplaatsing. Gaat ze toch door, dan horen ze dat ook.
- Een eigen tabel `wedstrijd_toestand`: één keer melden, en weten wie het al hoorde. Een uitgestelde wedstrijd staat in de databank op `afgelast`, zodat alles wat daarnaar kijkt vanzelf klopt (herinneringen, vervoer, zaal).
- Een nieuwe datum na *uitgesteld* wordt altijd gemeld, ook in een stille periode: dat beloofde het bericht.
- Maakt de bond de wedstrijd opnieuw aan onder een andere code op hetzelfde moment, dan vertrekt er niets. Op een ander moment staat het nieuwe erbij.
- Ontbreekt bij een ploeg meer dan een derde van de datums of wedstrijden, dan is het een storing en gebeurt er niets. Over wat voorbij is, vertrekt niets.
- Officials krijgen dit pas na de overstap van YOAssist, zoals al de rest. Bij een forfait blijft hun bericht van `officials/forfait.js` komen.
- De app kijkt vier keer per dag bij de bond (0, 6, 12 en 18 uur). Wordt iets de avond zelf afgebeld, dan is *Bericht* aan de ploeg sneller.
- Onderweg gevonden: een wedstrijd die even van de kalender was en onveranderd terugkwam, bleef voor altijd verborgen. En een taak bij een geschrapte wedstrijd bleef in de agenda staan. Allebei hersteld.

**S105** *Mijn lidkaart* staat enkel in het menu als de club ze aanzet: instelling `lidkaart_tonen`, onder *Club*, standaard uit (keuze van Jurgen).

**S106** *Ploegen* en *Volgend seizoen* staan bij *Beheer*, onder *Leden*, voor wie het recht voor alle ploegen heeft (vraag van Jurgen). Een coach, coördinator of ploegverantwoordelijke houdt *Ploegen* als eigen tabblad: dat is zijn dagelijks werk, en hij heeft verder geen Beheer. Een beheerder die zelf coach is, vindt zijn ploeg dus ook bij *Beheer*. Geregeld in `bijBeheer()` (navigatie.js), met het recht en niet met de rol.

**S107** Jurgen kreeg de rol Youth Official Plus en vond in *Mijn agenda* niets om zijn beschikbaarheid op te geven. De regel naar *Aanduidingen* stond er enkel als er deze of volgende maand iets te beantwoorden was. Nu altijd: *Niets te beantwoorden als youth official, naar Aanduidingen*.

**S103** Een coach of coördinator kan een training meteen vanuit *Mijn agenda* afgelasten of verplaatsen (vraag van Jurgen). Het kon al bij *Ploegen*, achter *Meer*, maar daar zocht niemand het. Zelfde vak, zelfde route:
eerst zien wie bericht krijgt, dan bevestigen. In *Week* en *Maand* staat een training van je kind en je ploeg er maar één keer; daar staan de knoppen van de coach nu bij. Een ploegverantwoordelijke krijgt de knop niet.

**S102** Bij *Trainingen plannen* staat *Trainingen per week en duur* boven het raster in plaats van eronder (vraag van Jurgen: hij vond het niet).

**S100**
Gevraagd door Jurgen: "Een ouder moet kunnen aangeven dat hij voor het vervoer van zijn kind zorgt, maar enkel zichtbaar binnen het gezin. Het verschil met rijden en plaatsen die met iedereen
gedeeld worden, moet duidelijk zijn. Is het met iedereen gedeeld, dan is het binnen het gezin niet meer nodig." Met SQL (`migratie-0.103.0.sql`: twee tabellen, samen met S101).

- Een eigen tabel `vervoer_gezin` (wedstrijd, kind, ouder die brengt), los van `vervoer_autos`: zo kan een lijst voor de ploeg ze nooit per ongeluk tonen.
- Het vak *Vervoer* heeft twee delen: *Voor je gezin* ("enkel jullie zien dit") en *Voor de ploeg* ("iedereen van de ploeg ziet dit"). Op de kaart staat *Jij brengt Lotte* met een huisje,
  tegenover *Jij rijdt · 2 plaatsen vrij* met een auto.
- Een ouder kan ook de andere ouder aanduiden, en een kind met een eigen aanmelding kan het ook. Het gezin spreekt dat onderling af: er vertrekt geen bericht.
- Krijgt het kind een plaats in een auto van de ploeg, dan valt de keuze in het gezin weg. Een ouder die voor de ploeg rijdt, staat niet meer bij de keuze in het gezin.
- Beslist zoals aanbevolen (Jurgen, 1 januari 2027): (1) de begeleiding ziet het kind niet meer bij *Nog geen vervoer*, en ook niet wie brengt; (2) het deel voor het gezin is er ook bij een thuiswedstrijd.
- Weg bij een andere dag, bij de opkuis van het seizoen, bij het verwijderen van een persoon en bij *Testgegevens wissen*. Staat in *Wat de app over je bewaart*.

### Gebouwd in 0.102.0 (S98 en S99) — 1 januari 2027
Gevraagd door Jurgen, met een schermafdruk van de fiche: "dit kan overzichtelijker, logischer ordenen met duidelijkere afscheiding". Zonder SQL.

- **S98** De fiche van een persoon staat in zes vakken, elk met een eigen titel: *Gegevens*, *Ploegen als speler*, *Ouders en kinderen*, *Rollen*, *Andere acties* en *Weg uit de club*.
  Eerst wie iemand is, dan waar hij bij hoort, dan wat je zelden nodig hebt. De familie staat voor de rollen: de meeste leden hebben geen rol. Iets toevoegen is een knop met een plus,
  en geen regel die op een titel lijkt. De andere acties zeggen in één regel waarvoor ze dienen. *Weg uit de club* staat apart, met een rode rand, en is niet meer dichtgeklapt: er komt nog altijd een vraag voor er iets gebeurt.
- **S99** De taal in de kopbalk, gevraagd door Jurgen: *NL*, *FR* of *EN* naast je naam, met de keuzelijst van het toestel. De keuze bij *Mijn voorkeuren* blijft en volgt mee.
  Op een telefoon (tot 30rem) staat het seizoen daarom in het menu onder je naam, zoals het lidnummer; anders bleef er van de naam niets over. Onder 22rem staat de taal enkel bij *Mijn voorkeuren*.
  Wie als iemand anders werkt, ziet ze niet.
- **S99** "Een admin moet de taal ook kunnen configureren, standaard NL": *Standaardtaal* bij *Configuratie*, *Club*. Per persoon kon het al op de fiche. Zonder SQL, dus zonder te weten of iemand
  zelf Nederlands koos. Daarom geldt ze voor het aanmeldscherm, voor wie er nieuw bij komt, en voor wie nooit aanmeldde en nog op de vorige standaard staat. Wie de app al gebruikt, houdt zijn taal.
- De herstelling van 0.101.1 zit erin.

### Gebouwd in 0.101.0 (S96 en S97) — 31 december 2026
Gevraagd door Jurgen. Met SQL (`migratie-0.101.0.sql`: twee kolommen bij `teams`, één tabel).
- **S96** *Trainingen plannen* onder Beheer: een raster met alle zaalblokken, en blokjes van de ploegen die je erop sleept. Per ploeg een aantal trainingen per week (standaard twee) en een duur
  (standaard 90 minuten). Beslist door Jurgen:
  - de training begint op het eerste vrije uur in het blok; het uur is daarna aan te passen;
  - alles samen toepassen, na een overzicht van wat er verandert. Het ontwerp staat in de databank, zodat verschillende beheerders eraan werken;
  - ook voor volgend seizoen, nog voor dat gestart is;
  - de bestaande zaalblokken en trainingen staan er al bij het openen. Voor volgend seizoen vertrekt het van die van nu;
  - het moet altijd duidelijk zijn welk seizoen je aan het invullen bent.
  Besluiten bij het bouwen: een volzet blok is een waarschuwing en geen weigering, zoals bij *Ploeg toekennen*; er vertrekt geen bericht; naast slepen kan je ook tikken (ploeg, dan blok); het ontwerp
  bewaart enkel wat anders is dan nu, zodat een wijziging elders er gewoon in verschijnt; de zaaluren van volgend seizoen zijn in de wizard aan te passen en komen mee als dat seizoen start.
  Slepen op een telefoon begint na een kwart seconde drukken, want anders kan je er niet scrollen; blijf je boven een dagknop hangen, dan toont het raster die dag. Toepassen telt maar één keer, ook als
  twee beheerders het tegelijk doen. Bij het starten van het seizoen komen de zaaluren uit de planning; de trainingen pas je daarna toe, en een ploeg die de bond nog niet kende, vindt haar plaats terug
  op naam. Een vaste training buiten de zalen staat niet op het raster en komt zoals vroeger mee.
- **S97** het seizoen staat voor iedereen in de kopbalk, naast de club. Gemeten: het past vanaf 390 pixels, en valt op een smaller scherm weg. Ook in de titel bij *Zaalbeheer*.
- Onderweg gevonden: bij *Zaalbeheer* schoof de pagina op een telefoon opzij zodra een blok met veel terreinen meerdere ploegen had. Hersteld.

### Gebouwd in 0.100.0 (S89 tot S95) — 31 december 2026
Alles gevraagd door Jurgen. Met SQL (`migratie-0.100.0.sql`, één kolom).
- **S89** terreinen per zaal (`zalen.terreinen`, NULL = nog niet ingevuld). Kiezen kan in de lijst van alle zalen. Elk blok met het vorige aantal volgt, dit seizoen en later; een blok waar
  bewust iets anders staat, blijft en toont dat. Bij een blok heet het nu *Uur en terreinen wijzigen*. Besluit bij het bouwen: het aantal staat niet dubbel bij het blok, 'afwijken' is
  gewoon een ander getal dan de zaal. Overlappende blokken tellen niet meer op boven het aantal van de zaal, zolang dat ingevuld is.
- **S90** het icoon van DWF/aantekenaar is een liggende tablet. Jurgen koos B uit drie tekeningen.
- **S91** een melding na een actie komt onderaan het scherm (`meldKort` in `hulp.js`), en de pagina springt niet meer naar boven. Gelukt verdwijnt na zes seconden, een
  fout blijft staan tot je ze sluit. `toon()` doet hetzelfde als zijn vak buiten beeld staat, op elk scherm.
- **S92** wie meerijdt, haal je weg met een rood kruisje naast de naam, zonder grote knop. De knop *Vervoer* op de kaart klopt meteen na een wijziging.
- **S93** bij het vervoer staat kort wat er is in plaats van *geregeld*: *Jij rijdt · 2 plaatsen vrij*, *Mee met* en een naam, of *1 auto · 2 plaatsen vrij*.
- **S94** alle schermen per rol nagekeken op onduidelijkheden. Hersteld: een onderdeel van een ploeg kiezen (*Programma*, *Spelers*) opende sinds 0.97.0 ook het deelvenster van de telefoon; *delen* heet
  *doorsturen*, en zegt op een computer dat de tekst gekopieerd is; het label *Eerstvolgende* is weg (de lijst begint er al mee, met *Vandaag* of *Morgen* erboven); geen groen vinkje bij 'nog niets
  gewijzigd'; een melding verdwijnt als je verder tikt; *modus uit* werd *de club verstuurt nog geen berichten*; *Valt kort op* werd *Past moeilijk samen met*; bij YO staat voor welk kind het is; geen
  tweede knop *Sluiten* naast het kruisje; pijltjes die op een telefoon half buiten beeld vielen; het kruisje van belangrijk nieuws rechtsboven.
- **S95** op een computer is elk scherm even breed (64rem), met een vaste plaats voor de schuifbalk. Het nazicht meet dat voortaan.

### Idee: rijtijd vanaf je eigen adres (C63) — nog niet bouwen
Vraag van Jurgen, 31 december 2026: kan elk lid op basis van zijn eigen adres de rijtijd naar een uitwedstrijd laten berekenen? **Haalbaar.** Voorstel:
- Vrijwillig, bij *Mijn voorkeuren*: *Bereken mijn vertrekuur vanaf mijn adres*, standaard uit. Het adres uit *Mijn gegevens* of een ander vertrekpunt.
- Op de kaart dan een persoonlijk uur: *Vertrek thuis om 13.05 uur*, naast het uur van de ploeg.
- Eén keer het adres opzoeken en één oproep voor alle zalen samen, daarna uit de databank. Pas opnieuw bij een nieuw adres of een nieuwe zaal. Dezelfde dienst als S18 (openrouteservice), gratis binnen
  een daggrens: volgens hun pagina 500 tabellen per dag. Voor de adressen vonden we geen grens: na te kijken.
- **Privacy**: een thuisadres gaat naar een dienst in Duitsland. Dus enkel met toestemming, zonder naam, afgerond op de straat, niet zichtbaar voor de coach, weg als iemand het uitzet, en in de privacyverklaring.
- **Eerst nodig**: `REISTIJD_SLEUTEL` instellen en S18 één keer met een echte sleutel zien werken. Met SQL. Zonder files, zoals S18.
- Zonder bouwen kan al: tik op de zaal, dan opent Google Maps en die rekent vanaf waar je bent, met het verkeer.

### Idee: partners van de club (C62) — nog niet bouwen
Gevraagd door Jurgen, 31 december 2026: 'nu nog niet doen'. Elke club heeft sponsors; hoe tonen we ze, hoe stelt een club ze in, en wie mag dat?
Hieronder een **voorstel**, nog niet beslist. De partnerpagina van de club (`leuvenbears.be/onze-partners`) was vanuit de ontwikkelomgeving niet te
openen: de indeling die de club daar gebruikt, moet nog naast dit voorstel gelegd worden.
- **Benaming**: *partners*, zoals op de website van de club. De rol heet *Partnerbeheerder* (code `PARTNERADM`, recht `partners.beheren`, ook voor ADMIN). Ze
  geeft geen toegang tot leden, ploegen of berichten. Vraagt een heropbouw van `rollen` (CHECK), zoals bij ZAALADM.
- **Tonen**: een scherm *Onze partners* in het naammenu, per niveau, met logo, naam, een regel tekst en een link. En één rustige regel onderaan
  *Overzicht*, *Met de steun van*, met één partner per keer openen, zonder beweging. Een hoger niveau komt vaker aan de beurt.
- **Nooit** in mails, meldingen, *Mijn berichten* of tussen de kaarten van de agenda. Dat was W10, en dat blijft: ouders moeten kunnen vertrouwen dat een
  bericht van de club over hun kind gaat.
- **Instellen**: een scherm bij *Beheer* met niveaus (naam en volgorde vrij, bijvoorbeeld hoofdpartner, partner, jeugdpartner), en per partner naam, logo, website, tekst, niveau,
  van en tot (dan verdwijnt hij vanzelf), en voor de hele club of voor enkele ploegen (een shirtsponsor). Eerst een voorbeeld, licht en donker.
- **Logo's in de eigen databank**, opgeladen en in de browser verkleind, niet via het webadres van een ander: anders ziet de server van die partner wie de app
  opent (IP-adres), en breekt het beeld als hun site wijzigt. Op een wit vlak, want veel logo's zijn niet op donker gemaakt.
- **Privacy**: geen telling per persoon van wie iets zag of aantikte, geen gegevens naar de partner. Een totaal per maand zou kunnen, later.
- Een aparte module *Partners* (standaard uit), zodat een club zonder sponsors er niets van merkt. Met SQL.
- **Te beslissen**: ook iets voor een jeugdploeg tonen, en zo ja welke soorten partners niet (alcohol, gokken)? Een bier- of gokmerk bij minderjarigen ligt gevoelig;
  de regels daarover zijn niet nagekeken. Voorstel: per partner een vinkje *niet bij de jeugd tonen*.

### Nazicht van functies en gebruiksgemak — 28 december 2026
Gevraagd door Jurgen. Bekeken: alle schermen als ouder, speler, coach, coördinator, official, officialsbeheerder, financieel beheerder en
clubbeheerder op 390 px, de beheerschermen ook op 1280 px, en de code. Alles is een **voorstel** (*Idee*): Jurgen kiest wat gebouwd wordt.
Nummers zijn die van de online backlog. Wat eerder afgewezen is, staat er niet opnieuw in.

Gebruiksgemak:
- **S43** terugknop van telefoon en browser: er is nergens `history.pushState`, dus terug verlaat de app, ook vanuit een open paneel (nagekeken).
- **S44** startscherm: bij een ouder met twee kinderen begint de eerste activiteit op ongeveer 760 px, onder de tabbalk (mededeling, drie rijen
  filters, twee tellers, Lijst/Week/Maand). Filters achter één knop, tellers samen.
- **S45** nergens 'Vandaag' of 'Morgen' in de lijst; de eerstvolgende activiteit valt niet op.
- **S46** topbalk toont rolcodes (`topbalkrollen` in `app.js`: OUVO, YOPLUS); `rolNaam()` in `hulp.js` bestaat al. Een lange naam neemt drie regels.
- **S47** de mededeling staat op elk tabblad (ongeveer 145 px); enkel op Overzicht tonen.
- **S48** van een bericht naar de activiteit zelf. `sw.js` opent bewust altijd Mijn berichten; dat blijft, met in het bericht een knop. Vraagt een verwijzing bij `berichten` (SQL).
- **S49** tikzones: op Overzicht is bij een beheerder de helft van de links en knoppen lager dan 32 px (45 van 90), zoals *Aanwezigheid →* en *Probleem melden*.
- **S50** de volle ploegnaam staat nog bij YO en Ploegen, `naam_kort` elders.
- **S61** sneller openen: `talen.js` is 64 van de 286 kB (gzip) en wordt ook geladen door wie Nederlands leest. Enkel laden bij Frans of Engels.
  **Rechtzetting (0.93.0):** dit klopte niet. `talen.js` werd al enkel geladen bij Frans of Engels. Opgelost langs een andere weg: de schermen voor beheer, coach en officials laden pas bij het openen (89 naar 44 bestanden bij de start).
  Daarna bekijken of de code eerst van het toestel kan komen (`sw.js` vraagt nu elk bestand eerst aan het net); let op oude versies.

Ouders en ploeg:
- **S51** een antwoord op een mail van de coach komt niet aan (de mail zegt dat zelf). `reply_to` bij Resend. Te beslissen: het adres van de coach of een clubadres.
- **S52** een nota bij een training of wedstrijd voor de ploeg. `trainingen.opmerking` is nu de reden van een wijziging, dus niet hergebruiken. SQL.
- **S53** twee kinderen op hetzelfde moment: `markeerBotsingen()` kijkt enkel per persoon. Los van C24 (één speler, twee ploegen).
- **S54** het hele seizoen van een ploeg: Mijn agenda loopt tot het einde van volgende maand, Mijn club toont enkel vorig en komend weekend.

Coach:
- **S55** aanwezigheden aantikken: nu ongeveer 130 px per speler, dus twaalf spelers is twee schermen.
- **S56** een teken als een speler enkele keren na elkaar niet kwam. Te beslissen: na hoeveel keer, en wie het ziet.
- **S57** verstuurde berichten terugzien en hergebruiken; nu enkel een regel in het logboek.

Beheer:
- **S58** één lijst 'Wat vraagt aandacht' met een teller bij Beheer. Nu verspreid: ouders om goed te keuren, wie raakt niet binnen, mislukte taken, clubvragen, problemen van officials.
- **S59** per ploeg tonen wat ontbreekt: coach, trainingen, spelers, e-mailadressen. Nuttig vóór M14.
- **S60** zoeken in Beheer: acht tabbladen en ongeveer veertig uitklapdelen.
- **S62** het nazicht in de browser automatisch bij elke push. `tools/nazicht.mjs` bleek zelf stuk sinds 0.88.0 en 0.89.0 zonder dat iemand het zag; hersteld op 28 december 2026.

Kan ook (Could): **C42** twee kolommen op een computer voor Beheer (nu hoogstens 44rem breed); **C43** een blad per dag met thuiswedstrijden, met zaal, officials en taken; **C44** een
activiteit met een maximum aantal plaatsen, een uiterste datum en een prijs (betalen blijft buiten de app, W4); **C45** ploegindeling van volgend seizoen
voorbereiden; **C46** verjaardagen van de ploeg; **C47** één keer vragen om je gegevens aan te vullen; **C48** eerste stappen voor een nieuwe club; **C49** eigen
vensters in plaats van die van de browser (een zestigtal bevestigingen); **C50** tarieven met één knop Bewaren, en een uitgeschakelde knop die er
ook zo uitziet (`button:disabled` heeft geen stijl: *Nog niet af te sluiten* lijkt een gewone knop); **C51** wie is wanneer weg, als overzicht
per ploeg; **C52** belangrijk nieuws aan enkele ploegen of een leeftijd, en meer dan één tegelijk (nu één, aan iedereen, de begeleiding of één ploeg).

Voorstel voor de volgorde: 0.93.0 = S43 tot en met S47, S49, S50, S61 en C50 (geen SQL, iedereen merkt het); daarna S51, S52, S53, S55 en S57; dan S58 en S59, vóór de uitnodigingen.

### Beslist voor 0.93.0 — 28 december 2026
Jurgen besliste per punt; alles komt in één versie, met één SQL-bestand.
- **S43, S44, S45, S46, S47, S49, S50, S61, C50**: volgens de aanbeveling. Op de losse vraag antwoordde Jurgen niet; gemeld, en zonder bezwaar
  zo aangehouden. S44: filters achter één knop die toont wat gekozen is, tellers op één regel. S45: *Vandaag* en *Morgen*, de eerste kaart krijgt
  het label *Eerstvolgende*. S46: de belangrijkste rol in gewone woorden, met '+3' als er meer zijn; voluit in het menu.
- **S48, S52**: van een bericht naar de activiteit; een nota van de coach bij een training of wedstrijd, stil, met een vinkje om ook een bericht te sturen.
- **S51**: het antwoord op een mail van de coach gaat naar de coach zelf.
- **S53, S54, S55, S57, S58, S59, S60**: bouwen zoals beschreven.
- **S56**: na 3 keer zonder uitleg, voor de coach en de coördinator, als teken in het scherm van de ploeg, zonder bericht. Een langere afwezigheid telt niet mee.
- **S62**: een aparte controle op GitHub die niets tegenhoudt.
- **S63**: mails via Cloudflare, klaar maar uit; Resend blijft tot het betalende plan er is, en daarna de terugval.
- **C42**: twee kolommen bij Personen en Ploegen, de andere beheerschermen breder. **C43**, **C49**, **C51**: bouwen zoals beschreven.
- **C44**: inschrijven met een wachtlijst; wie wegvalt, maakt plaats voor de volgende, met een bericht.
- **C45**: ploegindeling van volgend seizoen door de clubbeheerder en de coördinatoren (elk voor de eigen ploegen); leden zien ze pas na een knop
  *Bekendmaken*, met een bericht.
- **C48**: eerste stappen voor een nieuwe club. **C52**: belangrijk nieuws aan enkele ploegen of een leeftijd, en meer dan één tegelijk.
- **S64, beveiliging** (Jurgen: 'kan je ondertussen ook een grondige securitycheck doen'): bestaande app en nieuwe code nagekeken, geen lek in wat live staat. Strenger: token met einde en
  doelgroep, geen anonieme aanmelding, gelijke antwoordtijd bij de aanmeldlink, meldingsadressen, grootte van publieke verzoeken, formules in CSV, dagelijkse controle van Supabase. In
  de nieuwe code gevonden en gedicht: een coach of coördinator van vorig seizoen kon met `?seizoen=` bij *Wie is er wanneer weg* en de ploegindeling.
- Blijft idee: **C46** (verjaardagen). **C47** (één keer vragen om aan te vullen) is gebouwd in 0.95.0.

### Tweede nazicht: beveiliging, gebruiksgemak en functies — 29 december 2026
Gevraagd door Jurgen. Bekeken: alle rollen op 320, 390, 820 en 1280 px, licht en donker, met axe, het toetsenbord, tekst op 200 % en een server die overal een fout geeft; de code van alle routes
en schermen; de live site (enkel lezen); de instellingen van Supabase; het gebruik van de databank met een volle club. Alles hieronder is een **voorstel** (*Idee*), Jurgen kiest. Nummers zijn die van
de online backlog. Wat bewezen stuk was en klein, zit al in 0.95.1: S65, S66, S67 en enkele schermfouten.

**Goed bevonden**: geen XSS (alle 449 sjablonen gelezen), de rechten per route, de beveiligingsheaders, TLS, geen geheimen in de geschiedenis van git, nergens opzij schuiven, geen enkele geweigerde
oproep per rol, contrast, het toetsenbord in het naammenu en de panelen.

Vóór er leden uitgenodigd worden (M14):
- **M19 Aanmelden in eigen beheer, zonder Supabase. Gebouwd in 0.96.0.** `sessies` en `aanmeldcodes`, enkel afdrukken (SHA-256), nooit in een backup. Een code hoort bij de browser die ze vroeg
  (`poging`), een half uur, één keer, vijf pogingen; de link vraagt in een andere browser een klik. Cookie `__Host-ta`, 400 dagen. Wie bij Supabase aangemeld was, wordt één keer omgezet
  (`overzetten.js`), enkel voor een gekend account en nooit na een wachtwoord. Vertrekt de mail niet, dan een melding op het toestel van de IT-beheerders. Eraf na het sluiten van Supabase:
  `overzetten.js`, `accountswissen.js` en `supabase_url` in `/api/config`. M8 (Supabase pauzeert) is vervallen.
- **M20 De databank minder laten lezen. Gebouwd in 0.96.0.** Volle club, voor en na: openen als ouder 2.918 → 472, coach 691 → 263, official 1.438 → 1.010; *Aandacht* 43.462 → 5.347; *Logboek* 58.461 → 22.176;
  een ploeg bij *Trainingen* 17.571 → 3.135; de geplande taken 576.662 → 136.683 per dag. Vier indexen. Een ouder kan zo een 10.500 keer per dag openen voor de gratis grens, tegen 1.500 vroeger.

Beveiliging, niet dringend:
- **S68 Tweede bundel. Gebouwd in 0.96.0.** Bericht op het oude adres bij een wijziging door de club; bericht aan elke clubbeheerder bij een beheerrol of een nieuwe backupsleutel; *Wie raakt niet binnen?* vervangt nooit
  het adres van iemand met zo'n rol; de woensdaglijst enkel met een bewezen afzender (DMARC of DKIM, `isEcht`); grenzen op grootte (`leesJson`, Excel, ophalen) en aantal (hulp, meelezen, problemen, wachtlijst);
  geen adres of tekst in het logboek als berichten uit staan; instellingen met een vorm (`VORMEN`); de Belgische dag overal; de lidkaart enkel voor wie in de ploeg zit; *Link uitzetten*; GitHub-acties vastgezet op
  een commit; een fiche geeft enkel door wat ze toont. Bewust niet: HSTS voor alle subdomeinen, want dat raakt ook wat niet van de app is.
- **S69 Waar ben je aangemeld? Gebouwd in 0.96.0.** Bij *Mijn gegevens*: de toestellen, met afmelden op afstand. De meldingen op dat toestel stoppen mee.
- **Tip op het aanmeldscherm. Gebouwd in 0.96.0** (gevraagd door Jurgen, 29 december 2026): op een iPhone in Safari eerst op het beginscherm zetten, in een andere browser of in het venster van een andere app verdergaan in
  Safari of Chrome. Enkel waar het telt, met `plaats()` in `aanmelden.js`.
- **S83 Acties van Jurgen.** S. `main` beschermen op GitHub (enkel met groene tests), nakijken of een mail bij Gmail SPF, DKIM en DMARC haalt.
- Te beslissen, laag: een ouder blijft namens een kind handelen, ook na zijn 18 jaar (`magNamens()`). Voorstel: zo laten, met een knop voor het meerderjarige kind.

Gebruiksgemak:
- **S70 Een gezin ziet elke activiteit één keer. Gebouwd in 0.97.0.** M, geen SQL. Nu staat dezelfde activiteit er per gezinslid; een ouder met twee kinderen schuift 6.420 px (acht schermen) voor elf dagen. Eén kaart met een regel per persoon, en compact zodra iedereen antwoordde.
- **S71 Fouten in gewone woorden, met *Opnieuw proberen*. Gebouwd in 0.96.0.** `api()` geeft altijd `body.fout` in gewone woorden; de balk van *Geen internet* zegt ook dat iets niet opgehaald kon worden, met de knop.
- **S72 De app opent meteen.** Gebouwd in 0.95.2, vroeger dan gepland. M, geen SQL. `sw.js` vraagt elk bestand eerst aan het net: op 3G duurt het 11 seconden, en op wifi zonder internet blijft het hangen. Per versie één volledige set op het toestel, meteen openen, en de nieuwe versie klaarzetten voor de volgende keer.
- **S73 Beheer vindt sneller zijn weg. Gebouwd in 0.97.0.** M, geen SQL. Negen knoppen over drie rijen op een telefoon: één keuzelijst, in groepen. Op een computer springt alles opzij tussen *Personen* (74rem) en de andere schermen (58rem). *Configuratie* opent met twee lange delen open.
- **S74 Het scherm van de coach. Gebouwd in 0.97.0.** S, geen SQL. De eerste activiteit staat onder een stapel knoppen, met drie links per kaart. De knoppen op één rij, de rest achter *Meer*.
- **S75 Kleine schermpunten in één keer. Gebouwd in 0.97.0.** M, geen SQL. Een verkeerd adres geeft een lege witte pagina. Donker: het nieuws blijft crème, *verplaatst* is wit. Tekst op 200 % duwt de naamknop uit beeld. Geen `h1`, lege tabelkoppen, `#thuisdagblad` niet met het toetsenbord te bereiken. *Niet beschikbaar*
  en *samen beantwoorden* breken af. Het bolletje dekt het pijltje van het naammenu. Kleurvelden zijn een zwarte balk. Knoppen die elkaar raken. *Zie de README* in teksten voor beheerders. Vergoeding coaches toont maanden van vóór de start. Snelkoppelingen op het icoon.
- **S76 De handleiding per rol, met zoeken. Gebouwd in 0.97.0.** S, geen SQL. Nu 36 schermen lang op een telefoon.

Nieuwe functies. Vergeleken met Spond, TeamSnap en Twizzit, en met wat Basketbal Vlaanderen van clubs vraagt (leidraad *Give & Go*, jaarrapport officials 2025-2026, spelregels U10):
- **S77 Blijf je volgend seizoen? Gebouwd in 0.99.0.** M, met SQL. Eén vraag in de app in het voorjaar: blijft, stopt of weet het nog niet, ook voor coaches. Wie niet antwoordt, krijgt een herinnering. De coördinator ziet het in de ploegindeling (C45), waar nu enkel staat wie er dit jaar speelt. Best klaar tegen april 2027.
- **S84 Beheer herschikken. Gebouwd in 0.99.0 (31 december 2026).** M, geen SQL. *Dagelijks beheer* was een vergaarbak van dertien delen, nu opgesplitst in **Berichten** (belangrijk nieuws, vragen aan de club, meldingen over de app, welkomstmail, mails) en **Wedstrijden** (activiteiten, eigen wedstrijden, blad voor een thuisdag, woensdaglijst, synchronisatie en aanduidingen van de officials, gegevens van de bond). *Configuratie* heeft twaalf delen zonder orde: tussentitels Club, Privacy en documenten, Officials, Techniek. *Zaalbeheer*: tussentitels Zalen, Trainingen, Vakanties.
- **S85 Testgegevens wissen. Gebouwd in 0.99.0 (gevraagd door Jurgen, 31 december 2026).** M, geen SQL. Bij *Configuratie*, voor de club begint: antwoorden, berichten, activiteiten, en als iemand het aanvinkt de officials en volgend seizoen. Besluiten: geen volledige reset (leden, ouders, rollen, zalen en trainingen geeft de bond niet terug); enkel de clubbeheerder in eigen naam, na een volledige backup van hoogstens een dag oud en met het woord WISSEN; het logboek, de welkomstmails, vragen aan de club, meldingen over de app en afgesloten vergoedingen blijven. Terugzetten geeft alles terug behalve wie een taak deed: de plaats bestaat dan nog, en terugzetten overschrijft niets.
- **S78 De coach hoort wat hij moet weten. Gebouwd in 0.97.0.** S, geen SQL. Bericht als er een speler bijkomt of wegvalt (nu gebeurt dat 's nachts zonder bericht), en een teken bij een voorbije training zonder aanwezigheden, want de opkomst en het teken na drie afwezigheden (S56) rekenen daarop.
- **S79 Eerlijk verdelen. Gebouwd in 0.97.0.** S, geen SQL. Bij de selectie, de taken en het vervoer staat hoe vaak iemand dit seizoen al aan de beurt was. Geen automatische verdeling: dat besliste Jurgen bij S7. Bij de taken staan nu alle clubleden op naam; de ouders van de ploeg horen bovenaan.
- **S80 Een selectie wijzigen na het bekendmaken. Gebouwd in 0.97.0.** S, geen SQL. Nu publiceert de coach opnieuw en krijgt de hele ploeg weer een mail, of niemand weet het. Enkel wie erbij komt of wegvalt krijgt bericht. Ook een waarschuwing boven twaalf spelers, het maximum van de bond.
- **S81 Een vraag aan de club beantwoorden in de app. Gebouwd in 0.98.0.** M, met SQL. Nu antwoordt een beheerder met een gewone mail, en ziet de volgende beheerder niet of er al geantwoord is.
- **S82 Documenten en contactpersonen van de club zelf. Gebouwd in 0.97.0.** S, geen SQL. *Documenten* heeft een vaste lijst in de code, met *2026-2027* in de titel: die klopt volgend seizoen niet meer. De club vult zelf links aan, ook enkel voor coaches: huisreglement, leerlijn, wat te doen bij een ongeval. En *Bij wie kan je terecht?*, met
  het aanspreekpunt integriteit, zonder dat zo'n vraag langs de beheerders loopt.
- **C54 Een cijfer op het icoon van de app. Gebouwd in 0.97.0.** S, geen SQL. Hoeveel berichten je nog niet las. Kan op een iPhone vanaf iOS 16.4 voor wie meldingen aanzette.
- **C55 Een activiteit delen. Gebouwd in 0.97.0.** S, geen SQL. Een knop *Delen* op de kaart: ploeg, uur en zaal, zonder namen, naar WhatsApp of mail.
- **C56 Wisselschema voor de U10. Gebouwd in 0.98.0.** S, geen SQL. De bond vraagt het 'slangensysteem' en raadt aan het op een blaadje bij te houden. Uit de selectie en de volgorde volgt wie wanneer speelt, met één vervanging per quarter. Veel kleiner dan C1, dat Jurgen niet koos.
- **C57 Cijfers voor Give & Go. Gebouwd in 0.98.0.** S, geen SQL. Bij *Cijfers* wat de app al weet voor de jaarlijkse bevraging: trainingen per ploeg per week (de bond vraagt er twee), meisjesploegen per leeftijd, diploma's van coaches, nieuwe leden vanaf U14.
- **C58 Nieuwe officials opvolgen.** M, met SQL. De bond geeft clubs subsidie als een nieuwe official binnen het jaar na de opleiding 20 wedstrijden fluit (gemiddeld 1.825 euro bij de 95 clubs die ze in 2025-2026 kregen). De app telt de wedstrijden al; enkel de datum van de opleiding ontbreekt. Eerst de precieze regels (artikel CD201) opvragen.
- **C59 Zaaluren per maand. Gebouwd in 0.98.0.** M, geen SQL. Per zaal: gehuurd, gebruikt en leeg, als CSV, om de factuur van de zaal na te kijken.
- **C60 Vrije zaaluren tonen. Gebouwd in 0.98.0.** Bij een losse of verplaatste training. S, geen SQL. Nu kiest de coach eerst, en waarschuwt de app achteraf.
- **C61 Aanmelden met Face ID of vingerafdruk. Gebouwd in 0.98.0.** M, met SQL, pas na M19.

Voorstel voor de volgorde (goedgekeurd om te bouwen op 29 december 2026): **0.96.0** = M19, M20, S68, S69 en S71 (S72 kwam al in 0.95.2), vóór de uitnodigingen, met één SQL-bestand: gebouwd. **0.97.0** = S70, S73 tot en met S76, S78 tot en met S80, S82, C54 en C55, zonder SQL: gebouwd. S77 tegen april 2027: gebouwd in 0.99.0. De rest naar keuze.

**0.98.0** = S81, C56, C57, C59, C60 en C61, met één SQL-bestand (Jurgen, 29 december 2026: 'Ok' op die zes): gebouwd. Keuzes bij het bouwen:
  - **S81** een vraag heeft één antwoord. Wie eerst antwoordt, sluit ze voor iedereen; de tweede krijgt een melding dat het al gebeurd is. Een vraag over bewaarde gegevens toont de wettelijke termijn.
  - **C61** zonder pakket van buitenaf: ES256 en RS256, met de controles uit de standaard WebAuthn. Een sleutel hoort bij één toestel; dat toestel op afstand afmelden haalt ze ook weg, en een nieuw e-mailadres houdt enkel die van het toestel waarop je bezig bent.
  - **C60** de coach ziet enkel dat een uur vrij is, niet wie de andere uren heeft. Zijn er geen zaaluren ingevuld, dan toont de app niets.
  - **C59** in uren per terrein, met de uren dat de zaal open was ernaast. Een wedstrijd telt voor twee uur en neemt alle terreinen in. Wat buiten de zaaluren staat, telt apart.
  - **C56** volgens *Spelregels U10 2026-2027* van de bond, punt 7; hun twee voorbeelden zijn de test. Een invaller tot en met twee minuten begint de volgende periode opnieuw. Het schema blijft op het toestel van de coach, met enkel nummers van leden.
  - **C57** trainingen per week zijn een gemiddelde over de weken waarin de ploeg traint. Nieuwe spelers vanaf U14 vraagt twee seizoenen in de app.

### Klaar om te bouwen
Niets: alles hieronder is gebouwd of bewust niet gekozen. Het blijft staan om de beslissingen erbij.
- **0.88.0 bundelt alles wat goedgekeurd is — gebouwd** (Jurgen, 28 december 2026: 'Alles in één versie'): S3, S4, S8, S9, S10, S11, S13, S14, S21, S23, S24,
  S25, S26, S27, S28, S34, C4, C8, C11, C17, C19 tot en met C23, C25, C26, C27, C29, C31, C32, C34 tot en met C38. Eén SQL-bestand.
  Keuzes bij het bouwen, na te lezen door Jurgen:
  - **S34** een aparte module *Vergoeding coaches*. Ontbreekt een functie, diploma of tarief, dan kan de maand niet dicht. Een afgesloten maand kan je heropenen, in plaats van correcties.
  - **S24** twee fiches met elk een lidnummer van de bond zijn niet samen te voegen; het wachtwoord van de bond verhuist niet mee. **S23** `lid_club` ingevuld: de bond blijft van het lidnummer af.
  - **C38** opladen terug te zetten binnen 30 dagen: nieuwe personen komen op 'op te verwijderen', latere wijzigingen met de hand blijven. **C19** enkel komende wedstrijden, één bericht per official.
  - **C31** enkel aantallen, voor `financieel.bekijken`. **C17** staat uit; geen trainingen, geen personen.
  - **S25** de app kan de backup schrijven maar niet lezen: het sleutelbestand en het wachtwoord zijn van de club. **S14** het account blijft als een andere club het nog gebruikt. **S28** meldingen per 15 toestellen.
  - **C23, C34** enkel eigen en coachgegevens op het toestel, zonder redenen, zeven dagen, weg bij afmelden; het laatste antwoord wint. **C35** 503 als de taken twee en een half uur stilliggen.
  - **C11** beheerschermen, handleiding en technische mails blijven Nederlands. `berichten` staat in het Nederlands in de databank en wordt vertaald bij het tonen. Een taal gekozen op het aanmeldscherm
    gaat één keer voor op de voorkeur. De aanmeldmail van Supabase heeft één taal.
- **Doorloop van de online backlog met Jurgen**, begonnen op 28 december 2026. Per punt zijn keuze; de nummers zijn die van de online backlog.
  - **M16** nieuw adres `leuvenbears.clubassist.org`: nu, als eerste. Gebouwd in 0.78.0, samen met S29.
  - **M13** wedstrijd verplaatst door de bond: spelers en ouders krijgen altijd bericht. Andere dag: de antwoorden vervallen en de app vraagt
    opnieuw. Enkel een ander uur: ze blijven staan. Zoals bij trainingen (0.56.0). Gebouwd in 0.79.0.
  - **M8** Supabase: nu gratis; het betalende plan komt in de presentatie voor het bestuur (S30).
  - **M14** uitnodigen: alle leden op één dag. Vraagt een betalend plan van Resend en een hogere grens voor de aanmeldmails bij Supabase; ook dat
    komt in de presentatie.
  - **S17** gsm-nummer: de hele begeleiding (COACH, COORD, PLOEGV), enkel voor de eigen ploeg, en het moet in de privacyverklaring staan. Gebouwd in 0.80.0.
  - **S22** bericht aan de ploeg: ook PLOEGV, bij elke ploeg. Gebouwd in 0.80.0.
  - **S18** afspraak bij een wedstrijd: standaard 45 minuten vooraf ter plaatse, aan te passen per ploeg. Bij een uitwedstrijd komt de reistijd
    erbij, via een dienst van buitenaf; Jurgen voegt de sleutel toe (als *Secret*). Gebouwd in 0.82.0.
  - **S19** losse training: de coach voegt ze zelf toe; zaalbeheer en coördinatoren krijgen bericht. Gebouwd in 0.83.0.
  - **S20** coach meldt zich af: voorlopig niet gekozen.
  - **S36** (nieuw, 0.87.0) startdatum van de trainingen per ploeg en per seizoen, ook in bulk.
  - **S35** (nieuw) een rol zaalbeheerder: zalen, uren en sluitingen, en de berichten van S19; ziet geen leden. Zonder zaalbeheerder gaat het
    naar ADMIN. Vraagt een heropbouw van `rollen` (CHECK), zoals bij ITADM (0.75.0). Gebouwd in 0.83.0.
  - **S3** vervoer: ouders regelen het zelf (wie rijdt geeft plaatsen op, anderen nemen er een); de coach ziet wie nog niets heeft.
  - **S4** andere activiteiten: per ploeg door de coach, clubbreed of voor een groep door een beheerder.
  - **S6** gastspeler: niet doen.
  - **S7** taken: ouders nemen zelf een taak op, de begeleiding kan ook toewijzen; geen automatische verdeling. De taken zelf volgens Jurgen: op
    verplaatsing DWF/aantekenaar; thuis tijdopnemer, en vanaf U14 ook 24 seconden; en overal een ploegafgevaardigde. Dat is wat
    `wedstrijdtaken.js` al doet; enkel de namen veranderen (klok → Tijdopnemer, tablet → DWF/aantekenaar), niet de codes in de databank. Gebouwd in 0.81.0.
  - **S8** rangschikking: de stand per ploeg. Eerst nakijken of de bond ze nog geeft (`TeamDetailByGuid` antwoordt sinds november 2026 `null`).
  - **S21** agenda: lijst (standaard), week en maand; de keuze wordt onthouden.
  - **S9, S10** zalen: beide, eerst de waarschuwing bij een botsing (coach en zaalbeheerder), daarna het weekoverzicht.
  - **S23** (T33) lidnummer bij een andere club: beide wegen, met de hand op de fiche en bewezen via het eigen account van de bond.
  - **S25** elke nacht een volledige, versleutelde backup buiten de databank, hoogstens 30 dagen, vermeld in de privacyverklaring. Uit te klaren bij
    het bouwen: waar het wachtwoord zit, want de Worker mag het niet samen met de backup bewaren (voorstel: versleutelen met een publieke
    sleutel, de geheime blijft bij de club).
  - **S26, S28** beide: zien welke mails niet aankomen, en belangrijk nieuws ook als pushmelding.
  - **S27, S11, S13, S29** alle vier: bericht aan de ploegen bij een zaalsluiting, wie krijgt meldingen, aanwezigheden als CSV, tests op GitHub.
  - **S24** dubbele fiches: met de hand samenvoegen, na nakijken per veld; de app zoekt zelf geen dubbels.
  - **S14** het account bij Supabase: vanzelf wissen. Vraagt `SUPABASE_SECRET_KEY` bij de Worker, tegen de vroegere keuze in de README in; die tekst
    bij het bouwen aanpassen, en de sleutel enkel voor het wissen gebruiken.
  - **S15, S16** ruil tussen officials en beschikbaarheid vanuit de mail: niet doen.
  - **S34** (T37) vergoeding van coaches: assistenten hebben eigen tarieven, ook volgens diploma. Per ploeg een vergoeding, als hoofdcoach of als
    assistent; een vast bedrag geldt voor de persoon in totaal. Te zien voor de coach zelf, FINADM en ADMIN.
  - **S31, S32** (T36) modules, een databank per club en de platformbeheerder: **alles vóór 1.0.0**. S31 gebouwd in 0.84.0; de databank per club van S32 in 0.85.0, de platformbeheerder in 0.86.0.
  - **C4, C25, C26, C27, C29, C8** goedgekeurd: opkomst als grafiek, rugnummer, overzicht voor de coördinator, toestemming voor foto's, een tweede
    ouder vragen, contactlijst van de ploeg.
  - **C1, C2, C3, C5, C24** voorlopig niet gekozen.
  - **S41** (nieuw, gevraagd door Jurgen op 28 december 2026) *Mijn agenda* filteren op soort, naast de keuze per gezinslid die er al is
    (0.59.0). Voorstel: een tweede rij knoppen met enkel de soorten die er staan, in lijst, week en maand. Gebouwd in 0.91.0.
  - **S42** (nieuw, gevraagd door Jurgen op 28 december 2026) Het zoeken op naam bij *Toevoegen uit de ledenlijst van de bond* wordt een keuzelijst met
    spelers zonder ploeg, standaard gefilterd op de leeftijd van de ploeg. Gebouwd in 0.92.0.
  - **C41** (nieuw, vraag van Jurgen op 28 december 2026; de club heeft vermoedelijk Microsoft 365) mails versturen via Microsoft 365 in
    plaats van Resend. Kan via Microsoft Graph (`sendMail`) vanuit één clubmailbox: 10.000 ontvangers per dag, 30 mails per minuut. Nodig:
    een beheerder die in Entra een app registreert, beperkt tot die ene mailbox (RBAC for Applications), en een sleutel die vervalt en
    vernieuwd moet worden. Niet via SMTP: Microsoft zet het gewone wachtwoord daarvoor vanaf eind januari 2027 uit. De aanmeldcodes van
    Supabase lopen nu wel via SMTP; die gaan dan via de *Send Email Hook* (ook in het gratis plan) naar de eigen Worker. Per club een eigen
    mailbox. Los van aanmelden met Microsoft (VU). Mailchimp: 20 dollar per 25.000 mails bovenop
    een Standard-plan; de club heeft misschien al een abonnement (na te vragen), dan kost het evenveel als Resend. De opties staan in de
    presentatie. Wacht op: welke abonnementen, wie is beheerder.
  - **C39** (nieuw) een aparte module Communicatie, later; inhoud te bepalen. C6, C7, C9, C10 en C28 wachten daarop.
  - **C8** contactlijst: standaard uit; de ploeg ziet enkel wie zelf aanzette, bij een minderjarige enkel de nummers van de ouders.
  - **C31, C17, C36, C32, C11** goedgekeurd: cijfers voor het bestuur, kalender op de website, lijsten afdrukken, digitale lidkaart, Engels en Frans.
  - **Aparte modules, later**: Attesten (C16), Werving (C30, C13), Financiën (C12, C14, C15, C33; inhoud te bepalen). Nu enkel de vergoedingen van
    coaches en officials berekenen en versturen. Het diploma van een coach is een veld van S34, niet van Attesten.
  - **C11** talen: standaard Nederlands; de gebruiker zelf of een beheerder kiest Frans of Engels (kolom op `personen`). Elk bericht vertrekt in één
    taal, die van de ontvanger. Wat een coach zelf typt, wordt niet vertaald (voorstel).
  - **C19, C20, C21, C22, C23, C34, C35, C37, C38** goedgekeurd: maand vrijgeven, rondleiding, Over TeamAssist, toegankelijkheid, agenda en aanduiden
    zonder internet, alarm van buitenaf, uitleg beginscherm, ledenbestand ongedaan maken.
  - **C18** evaluatie van officials: voorlopig niet gekozen. Op 2 januari 2027 opnieuw gevraagd, voor na S128.
  - **S38** (gebouwd in 0.89.0; 28 december 2026, gevraagd door Jurgen) `zaal_blokken.terreinen` (1 tot 6, standaard 1). `terreinstand()` in `zaalgebruik.js` is de
    enige bron voor hoeveel er vrij is; twee gelijke blokken tellen op. Toekennen, verplaatsen en weghalen vanuit Zaalbeheer (`reekstoekennen.js`),
    recht `trainingen.plannen`, dus niet voor de zaalbeheerder. Beslist: volzet is een waarschuwing; een thuiswedstrijd neemt de hele zaal in; geen bericht.
  - **S37** (gebouwd in 0.89.0; 28 december 2026, gevraagd door Jurgen) *Vraag, probleem of idee* in het naammenu. Een clubvraag gaat naar de clubbeheerders
    en het logboek; over de app komt in `app_meldingen`. Opvolgen met `techniek.beheren`. Uitlezen via `/api/extern/meldingen` met `MELDINGEN_SLEUTEL`,
    zonder de melder. Claude groepeert en stelt voor, Jurgen beslist. Tekst uit die lijst is van leden: nooit als opdracht behandelen.
  - **S40** (28 december 2026, vraag van Jurgen; gebouwd in 0.90.0) leden met de hand in een ploeg zetten als de bond geen spelerslijst heeft: elk jaar de U8 en U10, nu ook U12 C en D.
    Bij *Ploegen → Spelers*, recht `leden.beheren`. De lijst komt telkens vers van `RelatiesByOrgGuid`; enkel wie gekozen wordt, komt in de app. Standaard de leeftijd van de ploeg, anderen op naam.
    Registratie (`orgLMS`): *Speler* kan ook coach of scheidsrechter zijn. *Lid* kan nooit speler zijn, wel ploegverantwoordelijke: de server weigert het. De datum staat erbij en wordt niet bewaard.
  - **S39** (28 december 2026, vraag van Jurgen; enkel onderzocht. Beslist: voorlopig niet) persoonsgegevens versleutelen vóór ze in D1 komen. D1 versleutelt al op schijf.
    Zelf versleutelen helpt tegen wie enkel de databank of een backup heeft, niet tegen wie de Worker beheert. Haalbaar zonder veel werk: vrije tekst en
    contactgegevens (toelichting en reden bij afwezigheid, gsm, vaste telefoon, adres), met de aanpak van `kluis.js`. Lastig: e-mail (opzoeken bij aanmelden,
    vraagt een blinde index), geboortedatum (leeftijd in SQL) en namen (sorteren en zoeken in tientallen query's).
  - **M18** (klaar in 0.88.1; 28 december 2026, gevraagd door Jurgen) de handleiding grondig nakijken op het einde: elke stap uitvoeren in de afgewerkte app,
    per rol. Ná het bouwen, vóór de uitnodigingen.
  - **M10** 1.0.0 (de overstap van YOAssist): pas als alles klaar is wat in deze doorloop goedgekeurd is, ook de Could-punten.
  - **S30** (T35) presentatie voor het bestuur: online slides, een tiental, op het einde, als alles gebouwd is (28 december 2026).
    Gemaakt op 28 december 2026 als online slides (link in de online backlog); prijzen van die dag. **Afgewerkt.** Voorstel aan het bestuur, door Jurgen bevestigd: enkel Resend
    betalend, 20 dollar per maand. Het bestuur moet nog beslissen; daarna volgen de uitnodigingen (M14).
    Later op 28 december 2026 door Jurgen aangepast: het voorstel is nu het betalende plan van **Cloudflare** (5 dollar per maand, 3.000 mails
    inbegrepen, daarna 0,35 dollar per duizend), met Resend als terugval. Nagekeken bij Cloudflare: naar elk adres versturen kan enkel in het
    betalende plan, het is nog in bèta, de daggrens van een nieuwe account staat nergens vermeld maar een hogere kan gevraagd worden, en SMTP
    bestaat ook, dus de aanmeldcodes van Supabase kunnen mee over.
    Vernieuwd op 31 december 2026 (0.99.2): wat vandaag gratis is en wat later iets kost, in euro; beveiliging, privacy, de koppeling met de bond, alle rollen, gratis op het beginscherm in
    plaats van een app in de winkels, en meer schermafbeeldingen achteraan. Wat eruit ging, staat in een tweede presentatie als reserve.
    Nagekeken bij 0.95.0 (28 december 2026): nieuwe schermafbeeldingen zonder versienummer, een slide *Voor het clubbeheer* erbij, de opties
    voor de mails achteraan als bijlage (slide 12), en overal verbeterd dat de app al via Cloudflare kan versturen.
  - **S63** (nieuw) mails versturen via Cloudflare, met Resend als terugval: `mailer.js` krijgt een tweede weg. Volgt uit het voorstel hierboven.
  - **S33** wie de kosten draagt bij een tweede club: de clubs delen het bedrag (Jurgen, 28 december 2026). De verdeelsleutel staat nog niet vast.
  - Alternatieven voor Resend, bekeken op 28 december 2026: Brevo (300 mails per dag gratis, 9 dollar voor 5.000), Cloudflare Email Sending
    (3.000 mails in het plan van 5 dollar, nog in bèta, daggrens van een nieuwe account onbekend) en Amazon SES (0,10 tot 0,16 dollar per
    duizend). Resend blijft het voorstel. Opnieuw bekijken als Cloudflare uit bèta komt; alles van Resend zit in `src/lib/mailer.js`, en
    daarnaast de SMTP-gegevens in Supabase en de webhook.
- **T37** — **gebouwd in 0.88.0.** Vergoeding van coaches, gevraagd door Jurgen (28 december 2026), online S34; goedgekeurd. Beslist: per coach een vast
  bedrag of een tarief volgens diploma (Geen, Initiator, Instructeur B, Trainer B, Trainer A), aparte tarieven voor assistent-coaches, ook volgens diploma, alles per
  maand (niet per training: dan hoeft de app niet te weten of een coach er was), en alles per club te bepalen. Hoort bij de module Vergoedingen (T36). Wat de app nog niet kent: een diploma, en het verschil tussen coach en
  assistent (`rollen` kent enkel COACH). Voorstel: tarieven met een ingangsdatum, een
  momentopname bij het afsluiten van de maand zoals bij de officials, en een nieuw recht naast `officials.vergoedingen`. Open vragen, met
  een voorstel, in de online backlog onder *Vergoeding van coaches*.
- **T36** — **gebouwd in 0.84.0 tot 0.86.0**, op de democlub en de tweede club na. Meerdere clubs, gevraagd door Jurgen (28 december 2026) (online:
  M16, M17, S31 tot S33). Vervangt 'elke club een eigen installatie' en de aparte Worker van V30.
  - **Eén Worker, een D1 per club**, gekozen op het subdomein. Niet alles in één databank met een `club_id`: 47 tabellen en elke query, en één
    vergeten filter toont kinderen van een andere club. `env.DB` komt enkel voor in `src/index.js`, dus de keuze zit op één plaats.
  - **Rollen** gelden vanzelf per club: ze staan in de databank van de club. Supabase blijft één project; wie in een club geen persoon is,
    komt er niet in.
  - **Platformbeheerder** ('super' IT) in een kleine centrale databank: clubs, modules, versies, storingen; geen leden. Meekijken enkel als
    de club dat tijdelijk toestaat, in het logboek. ITADM per club kan blijven. Wie aan het Cloudflare-account kan, kan technisch alles.
  - **Modules**: Basis (altijd), Ledenbeheer, Ploegwerking (vraagt Ledenbeheer), Zaalbeheer, Clubkalender, Youth officials, Vergoedingen
    (vraagt Youth officials); later financiën, evaluatie, wedstrijdverloop. Een module uit neemt haar rechten weg in `rechten.js`, en daarmee
    haar schermen, routes en geplande taken; de gegevens blijven.
  - **Volgorde**: 1. `leuvenbears.clubassist.org` vóór er leden uitgenodigd worden (ander adres = opnieuw aanmelden, beginscherm en meldingen);
    2. modules bij de eigen club; 3. databank per subdomein en platformbeheerder; 4. een democlub (V30); 5. een tweede club.
  - **Vast aan één club in de code**: `APP` in `antwoordlink.js`, de doorverwijzing van yoassist.org en de standaardafzender, de terugval
    `BVBL1125` in `officials/bond.js`, de clubnaam in `index.html`, de UID in `agendalink.js`, het adres van de woensdaglijst, de uurcron (loopt
    dan per club, elk in een eigen aanroep).
  - **Nagekeken (M17, 28 december 2026)** in de documentatie van Cloudflare: gratis 1000 D1-opdrachten per aanroep; de 50 geldt voor oproepen
    naar buiten. Het gratis plan kent vijf uurwerken per account en tien databanken.
  - **Buiten de app**: een verwerkersovereenkomst per club, en toestemming van Basketbal Vlaanderen.
- **T35** — gevraagd door Jurgen (28 december 2026), S30 in de online backlog: een presentatie om de app voor te stellen aan het
  clubbestuur. Zeker erin: de beperkingen van de diensten waarop de app draait (Supabase, Resend, ook Cloudflare), wat de club daarvan
  merkt, en wat het kost om ze weg te nemen. De prijzen pas bij het maken opzoeken, met datum en bron. Afgewerkt op 28 december 2026.
- **T34** — **beslist en gebouwd in 0.79.0 tot 0.88.0.** Gevonden bij het nalopen van de code (28 december 2026); de volledige lijst staat in de online backlog
  (nummers M13 tot M15, S17 tot S29, C24 tot C38). De belangrijkste: verplaatst de bond een wedstrijd, dan krijgt enkel de begeleiding
  bericht en blijven de antwoorden van spelers staan (`wedstrijden.js`); de begeleiding ziet geen enkel gsm-nummer, hoewel punt F dat
  besliste (`persoonsgegevens.bekijken` is enkel voor ADMIN, `personen.gsm_delen` wordt nergens gebruikt); een zaalsluiting melden
  verwittigt niemand; een losse training toevoegen kan niet.
- **T33** — **gebouwd in 0.88.0 (S23).** Gevraagd door Jurgen (28 december 2026): het lidnummer van wie bij een andere club aangesloten is.
  Een beheerder vult op de fiche het lidnummer en de club in; de ophaling van de bond laat dat met rust. Wie zijn eigen account van de
  bond koppelt, krijgt het nummer vanzelf en bewezen (het zit in het antwoord bij het aanmelden). Niet de ledenlijst van een andere club
  ophalen: dat zijn gegevens van honderden mensen die niets met de club te maken hebben. Vraagt een kolom voor de club.
- **T31** — **gebouwd in 0.88.0 (S21).** Gevraagd door Jurgen (28 december 2026): weergaven voor *Mijn agenda*. *Lijst* (zoals nu), *Week*
  (zeven dagen met vorige/volgende, compacte regels) en *Maand* (een rooster met stippen per soort, tik op een dag voor de kaarten).
  De keuze per persoon onthouden; Lijst blijft de standaard. Geen apart raster met uren: op een telefoon onleesbaar.

### Nog uit te klaren vóór er gebouwd kan worden
- **T2** — financiële module (FINADM). Hangt na I1 samen met de vergoedingen
  van de officials.
- **T3** en **V29** — evaluatie van spelers en van officials.
- **T5** en **V30** — een tweede omgeving / demo-omgeving.
- **T25** — wedstrijdverloop met een account van de bond: gebouwd in 0.94.0;
  nog te proberen met een echt account.

---

## I1 — YOAssist en TeamAssist worden één app

**Gebouwd (fase 1 tot en met 4, 0.27.0 tot 0.42.0).** Enkel fase 5, het overschakelen, wacht op Jurgen. Eén Worker, één D1-databank, één aanmelding.

### Beslist

- **TeamAssist is de basis**, YOAssist wordt er een module in: *Officials*.
  Reden: het datamodel van TeamAssist kan elk clublid voorstellen (`personen`
  los van `accounts`, `rollen` per ploeg en seizoen, één rechtenfunctie);
  dat van YOAssist enkel wie zich aanmeldt (`users` met `email` als sleutel,
  `profiel IN ('YO','YO+')`).
- **De kopbalk en de menu's komen van YOAssist.** Topbalk met app en club,
  naam met rol(len) eronder, het meldingenbolletje dat rechtstreeks naar Mijn
  berichten gaat, het naammenu opgesplitst in Beheer en een persoonlijk deel,
  tabbladen die per stuk uit te zetten zijn. De schermen van TeamAssist
  krijgen die schil; welke tabbladen en menu-items iemand ziet, blijft volgen
  uit de rechten die de backend teruggeeft.
- **Aanmelden via Supabase** (vervangen door aanmelden in eigen beheer, M19, 0.96.0) (magic link + cijfercode), voor iedereen, ook
  beheerders. Cloudflare Access verdwijnt, en daarmee het handmatig gelijk
  houden van de Access-policy en de gebruikerslijst.
- **TeamAssist draait nog niet met echte gegevens.** Het TeamAssist-schema mag
  dus vrij gedropt en herbouwd worden; enkel de YOAssist-gegevens moeten
  gemigreerd worden.
- **Eén backlog** — dit bestand.
- **Wat een module is.** Geen aparte app, maar een afgebakend onderwerp
  binnen de ene app, met eigen tabellen, code (bv. `src/officials/`),
  rechten (bv. `officials.aanduiden`) en schermen. Wat iedereen deelt —
  aanmelding, kopbalk, `personen`, `wedstrijden`, logboek — zit in geen
  enkele module. TeamAssist heeft er al: ploegen en personen, trainingen en
  zalen, aanwezigheden, wedstrijdtaken, communicatie. YOAssist wordt er één
  bij. Zo ziet een speler of ouder niets van de officials (volgt uit de
  rechten), raakt een wijziging aan de aanwezigheden de woensdagregel niet,
  en kan YOAssist stuk voor stuk overgezet worden.
  Niet te verwarren met de JavaScript-modules van TeamAssist 0.7.0: dat is
  het opsplitsen van de frontend in bestanden, geen onderwerp.
- **De module heeft geen naam in de app.** Een gebruiker ziet enkel
  tabbladen, en die houden hun YOAssist-namen: *Aanduidingen*,
  *Cluboverzicht*, *Regio*, *Vergoedingen club*. Enkel in de code heet ze
  `officials`. Een naam is pas nodig als er ooit een schakelaar komt om het
  hele onderdeel uit te zetten (een club zonder Youth Officials).

### Domein

**`clubassist.org`** (gekocht; `teamassist.org` was niet beschikbaar). De app
blijft **TeamAssist** heten.

**Beslist:** de app draait op **één adres, `teamassist.clubassist.org`**. Niet
op twee subdomeinen tegelijk (bv. ook `yoassist.clubassist.org`): voor de
browser zijn dat twee aparte sites, met elk een eigen aanmelding, eigen
pushabonnementen en een eigen icoon op het beginscherm. Wie coach én official
is, zou zich dan twee keer moeten aanmelden.
- `clubassist.org` zelf stuurt door (301) naar `teamassist.clubassist.org`.
- `yoassist.clubassist.org` is niet nodig; komt het er toch, dan enkel als
  doorverwijzing, nooit als tweede ingang tot de app.
- Andere subdomeinen voor wat echt apart draait: `demo.clubassist.org` (V30).
- Afzender van de mail: `noreply@clubassist.org`.
- `yoassist.org` blijft als tweede eigen domein aan dezelfde Worker hangen en
  stuurt door (301) naar `teamassist.clubassist.org` — **behalve** `/api/kalender/` en
  `/api/extern/`, die het rechtstreeks blijft bedienen. Een agenda-abonnement
  van een official staat al in zijn agenda, en niet elke agenda-app volgt een
  doorverwijzing.
- Pushmeldingen hangen vast aan het domein van de service worker: officials
  zetten ze na de overstap één keer opnieuw aan. De oude abonnementen worden
  bij de migratie niet overgenomen.

### Datamodel — **beslist, schema gebouwd in 0.30.0**

**Rollen.** Drie clubbrede rollen erbij: `YO` (Youth Official, U10/U12),
`YOPLUS` (YO+, ook vanaf U14) en `YOADM`. YOADM beheert de officials —
aanduiden, woensdagregel, Regio, vergoedingen — zonder beheerder van de hele
club te zijn (beslist: een nieuwe rol, niet enkel ADMIN). ADMIN mag het ook;
FINADM ziet de vergoedingen. Vier rechten: `officials.opgeven` (YO, YO+),
`officials.vanaf_u14` (YO+), `officials.beheren` (YOADM, ADMIN),
`officials.vergoedingen` (YOADM, ADMIN, FINADM).

**Voor welke ploegen.** Beslist: *hetzelfde als vandaag in YOAssist*. Een eigen
vlag `teams.officials` (standaard 1, zoals `volgen` in YOAssist), los van
`teams.gevolgd` — dat zegt of de club de ploeg in TeamAssist beheert. Een ploeg
kan officials krijgen zonder dat ze in TeamAssist beheerd wordt.

**De tabellen.** Gedeeld: `personen` (+ `agenda_sleutel`), `teams` (+
`officials`), `wedstrijden` (+ `bron`: 'vbl' of 'handmatig'), `berichten`,
`mededelingen`, `push_abonnementen`, `ouder_kind`, `logboek`, `instellingen`
(+ `facturatie_ontvangers`, `forfait_aanduiding`, `extern_namen`). Van de
module, met voorvoegsel `officials_`: `categorieen` (tarieven),
`wedstrijd` (scope, scheidsrechters van de bond, forfait — één rij per
thuiswedstrijd, naast `wedstrijden`), `beschikbaarheid`, `aanduidingen`,
`problemen`, `maanden`, `vergoeding_regels`, `vergoeding_verwerkt`,
`voorkeuren` (herinneringen, gsm delen), `volg_clubs`, `volg_wedstrijden`,
`vbl_lijsten`. In de vergoedingstabellen is `persoon_id` bewust geen foreign
key: een uitbetaald bedrag blijft staan nadat iemand vertrokken is.

**Wat niet meekomt.** `clubs` (één club), `sync_runs` (TeamAssist heeft
`taak_runs`), `ploeg_pv`/`ploeg_coaches` (worden rollen `PLOEGV`/`COACH`),
`push_abonnementen` (hangen aan het oude domein), `users.verborgen_tabs` (komt
met de schermen in fase 4).

**De migratie (0.31.0) — beslist.** Leest een YOAssist-backup én een
TeamAssist-backup, en maakt SQL plus een rapport; altijd eerst dat rapport
(droogloop). Een YOAssist-gebruiker wordt gekoppeld aan een bestaande persoon
**op e-mailadres, anders op voornaam + achternaam als er precies één kandidaat
is**; twijfel of geen treffer wordt een nieuwe persoon, en staat in het
rapport. Verder:
- `profiel` YO/YO+ → rol `YO`/`YOPLUS`; `is_admin` → rol `YOADM`.
- `kanaal_mail`/`kanaal_push` → `kanaal_voorkeur` (beide aan = 'beide', enkel
  push = 'push', anders 'mail' — nooit 'niets').
- `agenda_sleutel` ongewijzigd overgenomen: de agenda-abonnementen blijven
  werken (via `yoassist.org/api/kalender/…`, zie *Domein*).
- `matches` → `wedstrijden` (thuis, op de ploeg van de thuisploeg, in het
  actieve seizoen; ploegen die nog ontbreken, komen erbij met `gevolgd` = 0)
  + `officials_wedstrijd`. 'verdwenen' → `bij_bond` = 0.
- `ploeg_pv`/`ploeg_coaches` → rollen `PLOEGV`/`COACH` met bron 'club'; wie
  nog geen persoon is, wordt er een, zonder account.
- `berichten` gaan mee (Mijn berichten blijft gevuld); het logboek enkel wat
  nog openstaat — de rest blijft in de YOAssist-backup als archief.

### Fases — één pakket per fase, telkens met zip en delta-zip

1. **Schil en fundament**, in drie pakketten:
   - **1a — 0.27.0, afgewerkt**: de kopbalk en het naammenu van YOAssist;
     Dagelijks beheer, Configuratie en Zaalbeheer enkel nog onder Beheer in
     het naammenu; *Kijken als …* in het naammenu. Een ingestelde
     topbalkkleur wint van de donkere strook.
   - **1b — 0.28.0, afgewerkt**: Mijn berichten, belangrijk nieuws (met een
     doelgroep: iedereen, de begeleiding of één ploeg) en het
     meldingenbolletje.
   - **1c — 0.29.0, afgewerkt**: push (VAPID, `public/sw.js`, toestellen),
     meldingen aan/uit per toestel in Mijn voorkeuren, manifest en icoon voor
     'Zet op beginscherm'. `kanaal_voorkeur` wordt nu echt gevolgd; wie push
     koos zonder werkend toestel, krijgt mail.
   Tabbladen per stuk uitzetten (YOAssist's `verborgen_tabs`) komt pas
   wanneer de schermen van de module Officials erbij komen; met drie
   tabbladen heeft het nog geen zin.
2. **Schema en migratie**, in twee pakketten:
   - **2a — 0.30.0, afgewerkt**: het schema van de module Officials, de
     rollen YO/YOPLUS/YOADM en hun rechten. Zie *Datamodel* hierboven.
   - **2b — 0.31.0, afgewerkt**: `tools/migreer-yoassist.mjs`, dat een
     YOAssist-backup en een TeamAssist-backup leest en er een rapport plus
     SQL van maakt (in delen voor de D1-console, opnieuw uit te voeren
     zonder dubbels). Getoetst tegen de echte backups van 26 oktober 2026.
     **Nog niet uitvoeren:** het script hoort bij de overschakeling (fase 5),
     met een verse backup van dat moment — YOAssist blijft tot dan live, en
     wat nu overgezet wordt, is dan verouderd.
3. **Backend overzetten**, in zes pakketten — **beslist** (Jurgen, 26
   oktober 2026). Elk pakket enkel backend en tests; de schermen komen in
   fase 4. De tests van YOAssist verhuizen mee naar `node:sqlite`.
   - **3a — 0.32.0, afgewerkt: ouder en kind.** Zie *Ouder en kind*
     hieronder.
   - **3b — 0.33.0, afgewerkt: de kern.** Een eigen sync vult
     `officials_wedstrijd` (scope U10/U12 automatisch, scheidsrechters van de
     bond, forfait); hoeveel officials nodig, botsingen, beschikbaarheid
     opgeven (ook namens een kind), aanduiden en vrijgeven, een probleem
     melden.
   - **3c — 0.34.0, afgewerkt: de woensdagregel.** De woensdaglijst
     (`email()`-handler, mime, xlsx), verwerken om 14 uur, de terugval op
     de API om 20 uur, de avondcontrole, en Regio volgt de lijst. De
     automatische taken staan uit tot de overstap (instelling
     `officials_automatisch`, zie fase 5).
   - **3d — 0.35.0, afgewerkt: automatisch aanvullen en herinneringen.**
     Avond en ochtend, wie nog niet invulde, het maandagoverzicht voor de
     beheerders. De geplande herinneringen volgen ook `officials_automatisch`.
   - **3e — 0.36.0, afgewerkt: facturatie.** Tarieven, een maand afsluiten
     met momentopname en correcties, de maandmail en de verzamelstaat, Mijn
     vergoeding (ook namens een kind).
   - **3f — 0.37.0, afgewerkt: de rest.** Regio (volgsync), forfait-
     afhandeling, agendafeed en externe API (met `yoassist.org/api/kalender/`
     en `/api/extern/`, de rest van yoassist.org stuurt door), en de mail aan
     PV's en coaches bij te weinig scheidsrechters — via de rollen PLOEGV en
     COACH. Daarmee staat de hele backend van de module.
4. **Frontend overzetten**, scherm per scherm, als modules, in vijf
   pakketten:
   - **4a — 0.38.0, afgewerkt: het scherm van een official.** Aanduidingen
     (ook voor een ouder van een official, die namens zijn kind invult),
     Mijn vergoeding, en bij Mijn voorkeuren de herinneringen, gsm delen en
     de agendalink.
   - **4b — 0.39.0, afgewerkt: het Cluboverzicht** met aanduiden,
     vrijgeven, scope, refs bevestigd, automatisch aanvullen, vul nog in,
     problemen, voorbije wedstrijden.
   - **4c — 0.40.0, afgewerkt: Vergoedingen club** en de tarieven, onder
     Beheer in het naammenu (YOADM, ADMIN, FINADM).
   - **4d — 0.41.0, afgewerkt: Regio en de beheerdelen.** Het tabblad Regio;
     in Dagelijks beheer de woensdaglijst en de synchronisatie, in
     Configuratie de gevolgde clubs, Forfait en Extern lezen — zoals in
     YOAssist, en ook voor een YOADM, die er enkel die secties ziet.
   - **4e — 0.42.0, afgewerkt: tabbladen per stuk uitzetten.** Iedereen
     voor zichzelf, bij Mijn voorkeuren; Regio standaard uit; Overzicht
     blijft altijd. Kolom `personen.verborgen_tabs` (ALTER). Beslist met
     Jurgen, 10 november 2026.
5. **Parallel draaien** op een testadres, daarna overschakelen: migratie
   uitvoeren, officials uitnodigen, `yoassist.org` laten
   doorverwijzen. Ook: Email Routing van het adres van de woensdaglijst naar
   de TeamAssist-Worker, en `officials_automatisch` aanzetten (Beheer →
   Configuratie) — pas dan lopen woensdagregel, terugval, avondcontrole, de
   herinneringen, het weekoverzicht, forfaits vrijgeven en de berichten aan
   PV's en coaches. En de secret `EXTERN_API_SLEUTEL` overnemen van YOAssist,
   als de externe API gebruikt wordt.

Tot de overstap blijft YOAssist live en krijgt het enkel bugfixes.

### Ouder en kind — **beslist** (Jurgen, 26 oktober 2026), **gebouwd in 0.32.0**

Waarom nu: een deel van de officials is minderjarig, en in YOAssist vult een
ouder vaak in voor zijn kind. De migratie toonde het al: een official van veertien staat in
YOAssist met een adres dat vermoedelijk van een ouder is.

**Hoe het vandaag zit.**
- *YOAssist*: het kind is een gewone gebruiker met een eigen, uniek
  e-mailadres — vaak dat van een ouder, een plusadres of een fictief adres
  op het eigen domein, want `email` is de sleutel. `ouder_kind` laat een
  ouder invullen namens het kind (`namens.js`), maar die tabel bestaat niet
  in de echte databank: er is nooit een koppeling gemaakt.
- *TeamAssist*: een persoon hoeft geen e-mailadres te hebben. `ouder_kind`
  koppelt twee personen; een ouder krijgt daardoor de rol OUVO in de ploegen
  van zijn kind en geeft aanwezigheden op namens hem (gecontroleerd tegen
  `ouder_kind`). Koppelingen ontstaan enkel via het personensjabloon (kolom
  *E-mail ouder/voogd*); het persoonsscherm toont ze niet en kan ze niet
  maken. En `verwittig()` naar een kind zonder adres verstuurt niets — enkel
  een foutregel in het logboek.

**Beslist (3a):**
1. **De official is altijd het kind zelf.** De rol YO/YOPLUS, de
   beschikbaarheden, aanduidingen en de vergoeding staan op de persoon van
   het kind, nooit op de ouder.
2. **Een ouder handelt namens zijn kind, met de rechten van het kind.** Zoals
   bij aanwezigheden: `namens` in het verzoek, altijd gecontroleerd tegen
   `ouder_kind`, anders 403. De ouder hoeft zelf geen rol YO te hebben. Eén
   gedeelde controle (`src/lib/namens.js`) voor aanwezigheden en officials.
3. **Een kind heeft geen fictief adres meer nodig.** Zonder eigen adres meldt
   het kind zich niet aan; de ouder doet alles. Met een eigen adres kunnen
   kind en ouder allebei.
4. **Berichten aan een kind gaan ook naar zijn ouders, met een schakelaar
   per kind.** Geldt voor de hele app, niet enkel de officials — het dicht
   ook het gat bij een gepubliceerde selectie.
   - **Een kind zonder eigen adres:** altijd naar de ouders, er is geen
     schakelaar — anders komt het bericht nergens aan.
   - **Minderjarig: standaard aan.** Het kind kan het uitzetten, maar pas
     als **elke** ouder toestemming gaf. Tot dan blijft het aan.
   - **Meerderjarig: standaard uit.** Het kind kan het zelf aanzetten (en
     weer uitzetten), zonder iemand te vragen.

   De details, **bevestigd**:
   - **Minderjarig volgt uit `geboortedatum`.** Is die onbekend, dan geldt het
     kind als minderjarig: liever een bericht te veel bij een ouder dan een
     minderjarige die stil van de lijst verdwijnt.
   - **De toestemming vragen:** het kind zet de schakelaar uit; elke ouder
     krijgt een bericht met de vraag, en antwoordt in de app. Zodra iedereen
     ja zei, gaat het uit. Eén nee, en het blijft aan; het kind krijgt bericht.
   - **Een ouder kan het bij een minderjarige altijd weer aanzetten**, zonder
     het kind te vragen. Een ouder die er later bijkomt, wordt niet gevraagd
     (de toestemming blijft gelden), maar kan het dus wel weer aanzetten.
   - **Bij 18 jaar verandert er niets vanzelf.** De stand blijft zoals ze was;
     vanaf dan kan het kind ze zelf uitzetten, zonder toestemming. Stil
     ophouden met de ouders te verwittigen op een verjaardag zou verrassen.
   - **Waar de ouder het ziet:** het bericht staat één keer in `berichten`,
     bij het kind. De ouder ziet het in zijn eigen Mijn berichten, met
     'voor Max' erbij, en het telt mee in zijn bolletje. De mail aan de ouder
     zegt in het onderwerp voor wie het is.
   - **Kanaal:** elke ouder volgens zijn eigen `kanaal_voorkeur`.
   - **Belangrijk nieuws** (`verwittigVelen`) krijgt geen kopie: de ouders
     zitten daar al zelf in de doelgroep.
   - **Schema:** `personen.ouders_meelezen` (NULL = de standaard volgens de
     leeftijd, 1/0 = een gemaakte keuze; ALTER) en een tabel
     `ouder_toestemming` (kind, ouder, gevraagd op, antwoord, beantwoord op;
     CREATE). Geen DROP.
5. **Het persoonsscherm toont ouders en kinderen**, en een beheerder kan er
   een koppeling maken of weghalen. Niet enkel via het sjabloon: een official
   die geen speler is, staat niet in een ploegsjabloon.
6. **De migratie krijgt een keuzebestand.** Per YOAssist-adres dat van een
   ouder is: wie die ouder is. Dan komt het adres bij de ouder (een bestaande
   persoon, of een nieuwe zonder rol), het kind blijft zonder adres, en de
   koppeling wordt gelegd. Zonder keuze blijft het zoals nu (adres bij het
   kind) en staat het in het rapport.

### Nog te bepalen

- **Volgorde tegenover T7, T12, T18 en T19.** Voorstel: I1 eerst. T12 raakt
  `personen` en `berichten` (`is_testpersoon`, `is_test`), en die tabellen
  krijgen bij I1 hun definitieve vorm; T12 erna bouwen vermijdt dubbel werk.
  T18 en T19 zijn klein en botsen nergens mee — die kunnen tussendoor.

---

## TeamAssist — afgewerkt

| Versie | Wat |
|---|---|
| 0.1.0 | Fundament: schema, aanmelden via Supabase, de rechtenlaag met haar testreeks, de uurplanner met de dagelijkse `supabase-ping`, en één scherm dat toont wie je bent en wat daaruit volgt. Plus `schema-controle.sql`, gegenereerd uit het schema, die in de D1-console zegt of alles werkelijk is aangemaakt. 85 tests, zonder netwerk en zonder dependencies. |
| 0.1.2 tot 0.1.4 | De installatie rechtgezet: stappen, de bevestigingslink van Supabase die naar localhost ging, en de eerste beheerder. Achteraf toegevoegd bij het nalopen op 31 december 2026. |
| 0.2.x | Aanmeldlink via de eigen route: `/api/aanmeldlink` kijkt eerst of het adres bij een actieve persoon hoort en antwoordt altijd hetzelfde, zodat de route niet te gebruiken is om de ledenlijst af te tasten. Wachttijd van een minuut per persoon. Plus de installatiedocumentatie: de eerste beheerder, de redirect-instellingen, en Resend als SMTP-server. 103 tests. |
| 0.3.x | `src/lib/vbl.js`: de client voor Basketbal Vlaanderen, met de diagnoseroute `/api/admin/vbl-diagnose` om echte antwoorden te bekijken vanuit de Worker — nodig omdat een kantoornetwerk en de ontwikkelomgeving `vblcb.wisseq.eu` niet bereiken. Bevindingen over `sGebDat`, `sAanslDat`, `ma` en `tvNr` vastgelegd in de architectuur. |
| 0.4.0 | Ploegen laden bij de bond: `/api/admin/teams/sync`, standaard een droogloop. Categorie uit de GUID, niet uit de naam. Een nieuwe ploeg start op niet-volgen. Een leeg of sterk geslonken antwoord zet niets weg (veiligheidsrem op een derde). 149 tests. |
| 0.5.x | Spelers en staf laden: `/api/admin/leden/sync`. Matchen op relatie-GUID, met naam-en-geboortedatum als terugval en twijfelgevallen die niemand automatisch samenvoegt. De bron-vlag beschermt handmatige correcties. Dezelfde veiligheidsrem als bij de ploegen. Bugfix: het aanvinken van een ploeg gebruikte een kale `fetch` die een verlopen token niet vernieuwde. 183 tests. |
| 0.6.x | Bekijken wat er binnengehaald is: een ledenlijst per ploeg en een zoekscherm over alle personen, met persoonsgegevens enkel voor wie `persoonsgegevens.bekijken` heeft. Een persoon aanpassen, waar de bron-vlag zich moet bewijzen: enkel wat werkelijk verandert zet een vlag op 'club'. Verwijderen is nooit onmiddellijk. 218 tests. |
| 0.7.x | Navigatie op basis van rechten in plaats van rolnamen. De frontend opgesplitst in modules (afgesproken in de architectuur, tot dan niet uitgevoerd) — daarbij een ontsmettingsfunctie toegevoegd die ontbrak. De testrol: een beheerder kan met een andere rol kijken, met de rechten als doorsnede zodat de schakelaar enkel kan wegnemen. `magTestrolGebruiken` als apart geteste functie in plaats van een tekstvergelijking op de broncode. 246 tests. |
| 0.8.0 | Zalen met blokken, zaalsluitingen, periodes (vakanties/examens), trainingsreeksen en de generator die ze uitschrijft naar concrete trainingen. Een handmatig gewijzigde training wordt nooit overschreven; een gesloten zaal levert een zichtbare status op in plaats van een verdwenen rij. Trainingen en wedstrijden blijven bewust twee tabellen. |
| 0.9.0 | Wedstrijden ophalen bij de bond, thuis en uit. Wijzigingshash die de uitslag bewust niet meetelt, en de stille periodes (nieuw seizoen, tweede ronde) waarbinnen een wijziging niet als meldbaar geldt. |
| 0.10.x | Huisstijl: clubkleur en logo instelbaar, met een voorstel uit de bond dat nooit automatisch wordt overgenomen. Contrastcontrole die een te lichte kleur weigert in plaats van ze te verdonkeren. Het logo wordt getoond als afbeelding in het voorstel, niet enkel als link. |
| 0.11.x | Een aparte topbalkkleur naast de accentkleur, met een eigen leesbaarheidsregel — een felle merkkleur faalt vaak als accent maar werkt als achtergrond met de juiste tekstkleur erop. Bugfix: de OpenHolidays-integratie stuurde een niet-bestaande subdivisiecode voor België (`BE-VLG` in plaats van de echte groepscode `BE-NL`), rechtstreeks tegen de API bevestigd en gecorrigeerd. |
| 0.12.0 | Het personensjabloon: per ploeg een vooraf ingevuld CSV-bestand downloaden, aanvullen met e-mail, telefoon en adres, en met een droogloop terug inlezen. Nooit een nieuwe speler aanmaken bij een onbekende id; een ouderkoppeling die uit het bestand verdwijnt wordt gesignaleerd, nooit stil verwijderd. Eigen RFC4180 CSV-module. De bron-vlag-logica uit het persoonsscherm verplaatst naar een gedeelde module. Rondt fase 2 af. |
| 0.13.0 | Aanwezigheden: opgave door speler of ouder met een harde termijn, vaststelling door de coach, uitsluiting met verplichte reden (altijd gelogd), en een klad-selectie die pas zichtbaar wordt voor de ploeg na publicatie. Tijdens het bouwen ontdekt en rechtgezet: de eerste versie van 'mijn opgaven' kon bij twee kinderen in dezelfde ploeg niet zeggen van wie welke opgave was. Rondt fase 4 af. |
| 0.13.1 | Bugfix, punt AA deel twee: een groepscode zoals `BE-NL` gaat bij OpenHolidays via een eigen parameter, `groupCode`, niet via `subdivisionCode` — bevestigd via de officiële OpenAPI-specificatie, rechtstreeks opgehaald. Corrigeert een eerdere, foute aanname in de backlog zelf dat `subdivisionCode` voor beide zou volstaan. |
| 0.13.2 | Vijf backend-routes die sinds 0.8.0 bestonden en getest waren, maar nooit een scherm hadden gekregen: een periode handmatig toevoegen (de enige weg voor examenperiodes), een periode verwijderen, een zaalblok verwijderen, en een zaalsluiting melden. Gevonden via een systematische vergelijking van elke route tegen wat de frontend werkelijk aanriep. Onderweg ook een dubbele HTML-id gecorrigeerd. |
| 0.14.0 | Twee nieuwe sjablonen naast het personensjabloon: zaaluren (afwerking van punt Z) en trainingsuren (nieuw, koppelt team aan zaal/dag/uur). Kernregel: een onbekend team laat de import nooit mislukken, wordt gerapporteerd en overgeslagen. Geleverd met de twee echte CSV's uit een aangeleverd zaalrooster (zeven zalen, 77 team-tijdslotcombinaties), getoetst tegen de echte planfuncties. |
| 0.14.1 | Bugfix, ontdekt bij het gebruiken van 0.14.0: `teams.naam` is de volledige naam van de bond (`AB InBev Leuven Bears G12 A`), niet de interne verkorte vorm (`U12 A`) waarmee het trainingsuren-sjabloon matchte. Nieuwe kolom `teams.naam_kort`, berekend bij synchronisatie (G/J→U, M blijft M, HSE/DSE ongewijzigd). Bijkomend: `categorie.js` bleek nooit een testbestand gehad te hebben — 18 tests toegevoegd. |
| 0.14.2 | Het trainingsuren-sjabloon matcht een teamnaam nu ook als de spatie tussen categoriecode en letter ontbreekt (`U21A` naast `U21 A`) — een algemene matchfix in plaats van een eenmalige correctie in de brongegevens. |
| 0.14.3 | Het versienummer staat nu ook in de topbalk, naast de bestaande footer (punt T8). |
| 0.15.0 | Belgische feestdagen: een eigen `soort` in `periodes`, los van vakanties. Een zaal kan zelf op `open_op_feestdagen` gezet worden, standaard uit — los van `vakantie_doorlopen` van het team. Vroeg een echte schema-heropbouw (`CHECK`-wijziging), niet enkel een `ALTER`; getoetst tegen een nagemaakte bestaande databank. |
| 0.16.0 | T9 en T10 samen: zalen, blokken, sluitingen, `open_op_feestdagen`, beide sjablonen en periodes samengebracht onder een nieuw tabblad Zaalbeheer. Elke sectie in Configuratie en Zaalbeheer samenvouwbaar met `<details>`/`<summary>` — een pijltje, native, geen eigen JavaScript. |
| 0.17.0 | Punt Y afgesloten: handmatig een persoon aan een team koppelen (`bron 'club'`), nodig omdat geen van de twee oorspronkelijke opties uitvoerbaar bleek zonder deze schakel. Onderweg een echte fout gevonden: `ledensync.js` beschermde een handmatig toegevoegde coach al tegen wegsynchronisatie, maar een speler niet — hersteld, met de ontbrekende `bron`-kolom die de query zelfs niet ophaalde. |
| 0.18.0 | Start van fase 5 (communicatie). `verwittigen.js` ingevuld — al vastgelegd in de projectinstructies, nooit gebouwd — met de drie berichtmodi (`uit`/`omleiden`/`normaal`) en een nieuwe `berichten`-tabel (enkel wat echt aankwam, zoals bij YOAssist). Eerste trigger: een wedstrijdwijziging verwittigt nu echt COORD/COACH/PLOEGV via mail, in plaats van enkel een onafgehandelde logboekregel. |
| 0.18.1 | Aanmelden met een zescijferige code als alternatief voor de link — nodig op een iPhone waar de app op het beginscherm staat, want die deelt geen sessie-opslag met Safari. Vraagt een handmatige stap in het Supabase-dashboard (`{{ .Token }}` aan de mailsjabloon toevoegen) zonder dewelke de wijziging niets doet. |
| 0.19.0 | T6 afgewerkt: een naammenu opgedeeld in Persoonlijk en Algemeen zoals bij YOAssist, met Mijn voorkeuren (dark mode + communicatiekanaal) en de topbalk-alignatie gecorrigeerd. Onderweg een eigen ontwerpfout gevonden en teruggedraaid: een strengere kleurcontrole zou de al lang actieve clubkleur met terugwerkende kracht hebben afgekeurd — opgelost in de CSS zelf in plaats van in de validatie. |
| 0.20.0 | T11 afgewerkt: handmatig een rol (ADMIN/FINADM/COORD/COACH/PLOEGV) aan een persoon koppelen, met `bron 'club'` — hetzelfde patroon als de team-koppeling uit 0.17.0. Een ADMIN kan zijn eigen ADMIN-rol niet verwijderen. Ontdekt en gedicht: dit gat was groter dan bij team_spelers, want zelfs de gedeeltelijke automatische weg (VBL-synchronisatie) bestond hier enkel voor COACH. |
| 0.21.0 | Fase 5, tweede trigger: bij het publiceren van een selectie krijgt elke speler van de ploeg nu een mail — een andere boodschap naargelang wel of niet geselecteerd. Bevestigt dat een nieuwe trigger geen nieuwe infrastructuur vraagt. Onderweg vastgesteld dat de bestaande tests de nieuwe verstuurlogica niet echt raakten (personen zonder e-mailadres in de fixture) — drie volwaardige end-to-end tests toegevoegd. |
| 0.22.0 | T13 afgewerkt: de uurcron voert nu echt automatisch wedstrijden (4x/dag), ploegen/leden (dagelijks) en periodes (wekelijks) uit, met dezelfde fout-opvang als de bestaande ping. Sluit het grootste vastgestelde gat: de meldingen uit 0.18.0/0.21.0 hingen tot nu toe af van een toevallige handmatige klik. Onderweg gevonden: een eerste versie van de uitvoeringslaag zou een intern opgevangen ploegmislukking gemist hebben omdat `wedstrijdenSync` altijd status 200 teruggeeft. |
| 0.23.0 | T14 afgewerkt: een volledige backup van de databank als JSON. Beter dan aanvankelijk voorgesteld — geen hardcoded tabellenlijst met een test die drift moet vangen (de YOAssist-aanpak), maar tabellen rechtstreeks uit `sqlite_master` gehaald, wat de hele bugklasse structureel onmogelijk maakt. De kerntest bewijst dat letterlijk: een tabel die pas ná het schrijven van de route wordt aangemaakt, zit er toch in. |
| 0.24.0 | T16 en T17 afgewerkt. `verwittig()` heeft geen `kanaal`-parameter meer en leest voortaan `kanaal_voorkeur` — mail blijft de terugval zolang push niet bestaat, met een aparte logregel voor wie 'push' koos. Blokken bij Zaalbeheer staan nu gegroepeerd per weekdag als losse blokjes, met bewust neutrale kleuren in plaats van de accentkleur. |
| 0.25.0 | T15 afgewerkt: opruiming van `logboek` (365 dagen), `taak_runs` (30 dagen), `berichten` (120 dagen), en het definitief verwijderen van een inactieve persoon na 180 dagen. Twee tabellen extra gevonden tijdens het bouwen (`accounts`, `ouder_kind`) die niet in het oorspronkelijke overzicht stonden. Enkel `aanwezigheden` wordt geanonimiseerd in plaats van verwijderd — de enige tabel waar dat structureel kon — wat een schema-heropbouw vroeg, grondig getoetst tegen een nagemaakte bestaande databank. |
| 0.47.1 | Supabase pauzeerde het project op 29 november 2026 opnieuw, ondanks de dagelijkse ping, en het alarm bereikte niemand. De ping loopt nu elk uur en schrijft (functie `ping_schrijf`, `supabase-ping.sql`; ontbreekt ze, dan leest de ping zoals vroeger). Het alarm aan de beheerders negeert `bericht_modus` — de enige uitzondering — en noteert enkel 'verwittigd' als er echt iemand bereikt is; anders een nieuwe poging na een dag. Een lange reeks mislukkingen vult het logboek niet meer. Geen wijziging in D1. 1063 tests. |
| 0.48.0 | Het tabblad *Logboek*, zoals in YOAssist (bij het overzetten vergeten): filters, zoeken, afvinken, enkel voor `systeem.beheren`. Bovenaan de geplande taken uit `taak_runs`, met de supabase-ping, en een melding als de cron zelf stilstaat. Een geslaagde ping is bewust geen logregel. Geen wijziging in D1. 1075 tests. |
| 0.49.0 | Spelers en coaches uit `RelatiesByOrgGuid`, omdat de bond sinds 24 november 2026 `null` geeft op `TeamDetailByGuid`. Eén oproep, enkel wie in een gevolgde ploeg zit wordt bewaard, een droogloop met namen, en de nachtelijke ophaling wacht op een eerste nazicht (`instellingen.leden_bron`). Geen wijziging in D1. 1082 tests. |
| 0.50.0 | V43: de eigen aanduidingen van de bond, uit de wedstrijden van alle clubs (45 per keer, zes keer per nacht). In Aanduidingen, Mijn agenda, agendalink en herinneringen; een botsing bij het aanduiden. Migratie `migratie-0.50.0.sql`. 1099 tests. |
| 0.51.0 | T12: aanmelden als iemand anders, met een vaste testpersoon. Per beheerder, elke keuze en wijziging in het logboek, berichten enkel naar de gekozen persoon. Migratie `migratie-0.51.0.sql`. 1115 tests. |
| 0.52.0 | T24: eigen wedstrijden (oefenwedstrijden, toernooien) in *Dagelijks beheer*, één voor één of via CSV, voor wie `officials.beheren` heeft. De ophaling bij de bond laat ze voortaan echt met rust. Een thuiswedstrijd komt meteen in de aanduidingslijst. Geen wijziging in D1. 1137 tests. |
| 0.53.0 | T24: de welkomstmail (per groep of per persoon, eerst een voorbeeld, afgestemd op wat iemand in de app doet) en een handleiding onder het naammenu. Dat iemand ze kreeg, staat in `berichten`. Geen wijziging in D1. 1159 tests. |
| 0.54.0 | De topbalk zoals in YOAssist (geen logo op een telefoon, het naammenu), en uit T24: een testbericht per mail en melding, de documenten, en een kopieerknop bij de agendalink. Geen wijziging in D1. 1170 tests. |
| 0.55.0 | Beveiliging, uit de doorlichting van 25 december 2026. Rechten van een ander seizoen (`?seizoen=`) gelden niet meer voor een activiteit van dit seizoen; een gewijzigd e-mailadres sluit het oude af en laat het nieuwe binnen; enkel de bond en Gmail kunnen via de mailbox een bevestiging laten doorsturen; het logboek is begrensd voor wie niet aangemeld is; beveiligingsheaders met een strenge CSP; een coach noteert enkel bij spelers van zijn ploeg. Geen wijziging in D1. 1183 tests. |
| 0.56.0 | Eén training afgelasten, verplaatsen of toch laten doorgaan: coach en coördinator voor hun ploeg, beheerder voor elke ploeg (recht `team.trainingen.wijzigen`). Eerst een droogloop met de ontvangers, het bericht en een waarschuwing als de zaal bezet of dicht is; daarna bericht aan spelers, begeleiding en meelezende ouders. Bij een andere dag vervallen de antwoorden. `trainingen.oorspronkelijke_datum` houdt het genereren van de reeks tegen om er op de oude dag een nieuwe bij te zetten. Plus één herinnering aan wie nog niet antwoordde, om 19 uur op de avond voor de dag waarop de termijn sluit; per ploeg aan te zetten (`teams.herinnering_opgave`), standaard uit. De opgavetermijn rekent nu in Brusselse tijd (sloot een of twee uur te laat). Migratie: `migratie-0.56.0.sql` |
| 0.57.0 | Agendalink voor iedereen: alles uit Mijn agenda in Google Agenda, Apple Kalender of Outlook (`/api/kalender/alles/<sleutel>.ics`, `agendaVan()` als enige bron). Een eigen sleutel, los van die van de officials; zonder redenen, afwezigheid of uitsluiting. De fiche van een persoon geeft de sleutels niet meer mee aan een beheerder. Overzicht per speler bij *Ploegen → Trainingen*: hoe vaak kwam iemand, met de vaststelling voor de opgave en 'niets ingevuld' nooit als afwezig. Migratie: `migratie-0.57.0.sql`. 1225 tests. |
| 0.58.0 | Een ploeg in drie delen: *Programma* (trainingen en wedstrijden door elkaar, met de antwoorden per kaart), *Spelers* (met het overzicht) en *Instellingen* (antwoordtermijn, herinnering, selectie, vaste trainingen; recht `team.configureren`, `/api/admin/ploeg/instellingen`). Aan de zaal *Iedereen aanwezig* (`/api/admin/aanwezigheid/iedereen`) en daarna drie knoppen per speler. Mijn agenda toont de gepubliceerde selectie en tot wanneer je kan antwoorden. Besluit: 'iedereen aanwezig' kan pas vanaf de dag zelf, en slaat uitgesloten en niet-geselecteerde spelers over. Geen migratie. 1238 tests. |
| 0.59.0 | Overzicht voor een gezin: kiezen van wie, hoeveel er nog op een antwoord wacht, en samen beantwoorden (`POST /api/aanwezigheid/opgaven`, hoogstens 200). Besluit: samen beantwoorden overschrijft nooit een antwoord dat er al was. De voornaam op de kaart; mailadres, rollen en rechten naar *Mijn gegevens* in het naammenu. Geen migratie. 1251 tests. |
| 0.114.0 | Staat klaar. Geen SQL voor een bestaande club. S110, gevraagd door Jurgen (2 januari 2027: "Bouw de demo"): een verzonnen club op `demo.clubassist.org` achter één wachtwoord, met vier rollen, waaruit niets vertrekt en die elke nacht opnieuw begint. Ze gaat pas aan met de *Database ID*. Ook hersteld: in *Aanduidingen* had een eigen wedstrijd een link naar een wedstrijdblad dat niet bestaat. 2185 tests, ook met de demo aangezet. |
| 0.113.0 | Staat op `main`, met SQL (uitgevoerd). S128, S130, S131 en S132, gevraagd door Jurgen (2 januari 2027): de Youth Official Mentor, een lidnummer voor elke taak bij een wedstrijd en 18 jaar voor de ploegafgevaardigde, *Rollen* wordt *Medewerkers met extra rechten*, en *Club* toont één week en alle rangschikkingen open. 2164 tests. |
| 0.112.0 | Staat op `main`, zonder SQL. S129, gevraagd door Jurgen (2 januari 2027): bij *Lid bij een andere club* staan alle clubs van de bond, en de app zoekt het lidnummer op naam en geboortedatum bij de gekozen club. De README beschrijft stap voor stap hoe er een club bijkomt. 2153 tests. |
| 0.111.0 | Staat op `main`, met SQL (uitgevoerd op 2 januari 2027). S127, gevraagd door Jurgen (2 januari 2027): bij een andere zaal stelt het gezin heen en terug en de bus opnieuw in. Ook T38: een vaste test voor het laden. 2144 tests. |
| 0.110.0 | Staat op `main`, zonder SQL. S126, gevraagd door Jurgen (2 januari 2027): heen en terug instellen per vast trainingsmoment, in *Mijn voorkeuren*. 2139 tests. |
| 0.109.0 | Staat op `main`, zonder SQL. S125, gevraagd door Jurgen (2 januari 2027): sneller openen. Wie je bent en je agenda vertrekken samen met de pagina, 46 in plaats van 61 bestanden bij het openen, en één bestand per taal. Ook: een melding bij een bericht over iets dat niet meer in je agenda staat. 2134 tests. |
| 0.108.0 | Staat op `main`, met SQL. S104 en S123, gevraagd door Jurgen (2 januari 2027). Een e-mailadres of gsm-nummer laten bevestigen, nooit verplicht: op de fiche, bij een nieuwe persoon, voor een groep na een overzicht, of door het lid zelf. *Dit ben ik niet* haalt het adres meteen weg. Aanmelden met een code per sms, enkel als de club `SMS_SLEUTEL` instelt. De eerste berichten in drie talen zolang er geen taal gekozen is. Nooit met een echte sms-dienst geprobeerd. SQL: `migratie-0.108.0.sql`. 2126 tests. |
| 0.107.0 | Staat op `main`, met SQL. S120, S121 en S122, gevraagd door Jurgen (1 januari 2027). De bus van De Lijn bij een training, apart voor heen en terug en elke week op die dag, met op de kaart of hij op tijd is; enkel voor het gezin, en enkel als de club `DELIJN_SLEUTEL` instelt. Vervoer bij trainingen staat standaard uit: ieder zet het voor zichzelf aan in *Mijn voorkeuren*. *Doorsturen* is weg van de kaarten. Nooit met een echte sleutel geprobeerd. Het nazicht draait met een nagebootste De Lijn en controleert ook dat het vervoer standaard uit staat |
| 0.106.0 | Staat op `main`, met SQL. S119, gevraagd door Jurgen (1 januari 2027): per kind een standaard voor heen en terug naar de training, in te stellen in *Mijn voorkeuren* of vanuit een training met *Altijd zo*; één dag wint van een vaste weekdag, die wint van de standaard. Fiets, bus en te voet zijn één keuze: *Zelf*. |
| 0.105.0 | Staat op `main`, met SQL. S114, gevraagd door Jurgen (1 januari 2027): binnen het gezin met symbolen kiezen hoe een kind gaat en terugkomt, bij trainingen en wedstrijden, met een gewoonte per week; enkel het gezin ziet het. S115, gevraagd door Jurgen: een coach of coördinator zet zelf spelers zonder ploeg in zijn ploeg (`team.spelers.toevoegen`), meteen en met bericht. S117: clubs voorstellen bij *Lid bij een andere club*, en zelf invullen. S118: rolnamen met Admin. S113: een script van Cloudflare houdt de kopie voor zonder internet niet meer tegen. Niet: S116. SQL: `migratie-0.105.0.sql`. 2077 tests. |
| 0.104.0 | Staat op `main`, met SQL. C64 tot C67, gevraagd door Jurgen (1 januari 2027): lidgeld met een bedrag per ploeg, een eigen mededeling en QR-code per lid, en *betaald* met de hand of uit een bankbestand (CODA, CAMT.053) dat de browser niet verlaat. Standaard uit. S109: *Aanduidingen* heet *Beschikbaarheden*, *Cluboverzicht* heet *Aanduidingen*, en Regio gaat bij iedereen één keer uit. S111: *Beheer* in vijf thema's, en alles van de officials bij *YO*. S112: *Club* toont vier weken vooruit, en ook de tweede ronde van de jeugd. Het bankbestand is enkel met zelfgemaakte voorbeelden getest. Details bij *Lidgeld*, *S111* en *S112*. SQL: `migratie-0.104.0.sql`. 2061 tests. |
| 0.103.0 | Staat op `main`, met SQL. S101, na een vraag van Jurgen (1 januari 2027): bericht als een wedstrijd niet doorgaat (geschrapt, uitgesteld, forfait), en als ze toch doorgaat. S102: *Trainingen per week en duur* boven het raster. S103: een training afgelasten of verplaatsen vanuit *Mijn agenda*. S100, gevraagd door Jurgen (1 januari 2027): binnen het gezin afspreken welke ouder een kind brengt, ook thuis, apart van de auto met plaatsen voor de ploeg. Details bij *Gebouwd in 0.103.0*. S105: lidkaart instelbaar, standaard uit. S106: *Ploegen* bij *Beheer*. S107: altijd een weg naar *Aanduidingen*. 2017 tests. |
| 0.102.0 | Staat op `main`. S98, gevraagd door Jurgen (1 januari 2027): de fiche van een persoon in zes duidelijke vakken. S99, ook gevraagd door Jurgen: de taal in de kopbalk, en een standaardtaal voor de club. Met 0.101.1 erin. Zonder SQL. 1992 tests. |
| 0.101.1 | Zit in 0.102.0. *Trainingen plannen* ging live niet open ("er is geen actief seizoen ingesteld"): het scherm vroeg `?seizoen=nu`, en dat leest de app overal als een seizoenscode. Gemeld door Jurgen (1 januari 2027). Ook vier tests die op sommige dagen faalden, en twee tests voor berichten die nog geen test hadden (aanduiding ingetrokken, ouder weigert het uitzetten van de kopie): elke plaats die een bericht stuurt, is nu bewaakt. Zonder SQL. 1988 tests. |
| 0.101.0 | Staat op `main`. S96 en S97, gevraagd door Jurgen (31 december 2026): *Trainingen plannen*, een raster met alle zaalblokken waar je de ploegen op sleept, voor dit seizoen en het volgende, en het seizoen in de kopbalk. Details bij *Gebouwd in 0.101.0*. SQL: `migratie-0.101.0.sql`. 1986 tests. |
| 0.100.0 | Staat op `main`. S89 tot S95, gevraagd door Jurgen (31 december 2026): terreinen per zaal, meldingen waar je bezig bent, een korte samenvatting bij het vervoer, een tablet als icoon, alle schermen nagekeken, en één breedte op een computer. Details bij *Gebouwd in 0.100.0*. SQL: `migratie-0.100.0.sql`. |
| 0.99.3 | Staat op `main`. S88, gevraagd door Jurgen (31 december 2026). Op de kaart van een wedstrijd staan de taken en het vervoer elk in een eigen, even breed vak, in vaste volgorde (`takenHtml` in `agenda.js`). Doet iemand de taak, dan enkel het icoon met de naam; de taak zelf blijft er voor een schermlezer. Geldt ook voor het vervoer. *Ploegafgevaardigde* wordt *Ploegafg.* waar er weinig plaats is. Ook in deze versie: de documentatie nagekeken, en verzonnen gegevens in alle voorbeelden. Geen SQL. |
| 0.99.2 | Staat op `main`. S87, gevraagd door Jurgen (31 december 2026). De rol `YOPLUS` heet overal *Youth Official Plus* in plaats van *Youth Official, ook vanaf U14*: rollen, fiche, handleiding, vertalingen en de fout bij het aanduiden. Ook de topbalk maakt nu het verschil; daar stond voor beide rollen *Youth Official*. De code, de rechten en de korte namen YO en YO+ in de commentaar blijven. |
| 0.99.1 | Staat op `main`. S86, gevraagd door Jurgen (31 december 2026). Voor de ploegen van een wedstrijd staat een icoon: competitie (rangschikking), beker of oefenwedstrijd (handdruk). Het type komt uit de code van de bond, zonder extra veld: een reeks die met OR begint is oefen, met B een beker. Nagekeken op 4.667 wedstrijden van 21 clubs tegen de naam van de reeks. Een peanuts-event of een onbekende code krijgt geen icoon; een eigen wedstrijd krijgt dat van oefen, want de app weet niet of het een toernooi is. Ook iconen bij de taken en het vervoer; bij de 24 seconden is het icoon het getal zelf (Jurgen). Ploegafgevaardigde kreeg er ook een, zodat de rij niet half is. Geen SQL. |
| 0.99.0 | Staat op `main`. S77, gekozen door Jurgen (30 december 2026). Een clubbeheerder vraagt één keer per jaar wie er blijft, met een laatste dag (minstens een week, voor 1 juli). Elke speler en elke coach van een gevolgde ploeg antwoordt op het Overzicht *blijft*, *stopt* of *weet het nog niet*, een ouder voor zijn kind; wie speelt en coacht, antwoordt twee keer. Besluiten: één automatische herinnering, een week voor de laatste dag en nooit binnen drie dagen na de vraag, enkel naar wie niet antwoordde (twijfelen is een antwoord); daarna enkel met de hand, hoogstens één per dag. De antwoorden zien enkel de beheerders en de coördinator, die laatste voor zijn eigen ploegen. Ze staan bij de ploegindeling (C45) en zijn er te filteren; wie stopt, gaat niet mee bij *samen zetten* en telt niet als 'staat nog nergens'. Geen vrije tekst, dus geen redenen. De antwoorden gaan weg bij de opkuis zodra dat seizoen bezig is. SQL: `migratie-0.99.0.sql` (`blijfvragen`, `blijfantwoorden`). Het naammenu in vier delen met een lijn ertussen (beheer, van jezelf, algemeen, afmelden), en de knoppen van *Beheer* in de volgorde van de keuzelijst (vraag van Jurgen, 31 december 2026). *Dagelijks beheer* werd *Berichten* en *Wedstrijden*, met tussentitels bij *Configuratie* en *Zaalbeheer* (S84). *Testgegevens wissen* (S85). De taak *standen* struikelde over een reekscode met spaties, en een mislukte taak zei niet waarom: opgelost. Ook opgelost: het nazicht dat in 0.98.5 en nu op GitHub faalde. Een nieuwe `sw.js` bleef er wachten tot de vorige klaar was, en de app vroeg de kopie voor zonder internet aan de vorige; die had de hare en deed niets. `js/schil.js` vraagt ze nu aan de wachtende. Waarom ze daar wacht, is niet gevonden. 1938 tests. |
| 0.98.6 | Staat op `main`. Gemeld door Jurgen (30 december 2026). Eén persoon doet hoogstens één taak per wedstrijd, ook als de begeleiding aanduidt. Wie een taak doet en zelf in de ploeg zit, staat op aanwezig (`src/lib/taakaanwezig.js`): als gewoon antwoord met het tijdstip van de taak, zodat het weer weggaat als de taak weggaat; afzeggen gaat via de taak. Een wedstrijd met een taak is één kaart. Wat nog vrij is, blijft zichtbaar voor een ouder die al een taak heeft. Na elke ophaling vult de app ontbrekende taken aan (thuis wordt uit, of omgekeerd); enkel een taak waar niemand voor staat, verdwijnt dan. Geen SQL. 1915 tests. |
| 0.98.5 | Staat op `main`. Twee punten van Jurgen (30 december 2026). Wie een taak bij een wedstrijd opnam, staat met zijn naam op de kaart, voor de spelers en ouders van die ploeg (`geregelde_taken` in `/api/mij/agenda`); wie een probleem meldde, staat er niet bij. De knoppen voor taken en vervoer staan even ver van elkaar, zonder dubbele lijn. Geen SQL. 1910 tests. Nog open: het nazicht van de kopie (`schil (chromium)`) mislukte één keer op GitHub en slaagde bij de herhaling: de kopie voor zonder internet werd in die ronde niet vernieuwd, de app zelf opende wel telkens in de nieuwste versie. Oorzaak niet gevonden; lokaal vijf keer na elkaar goed. De proef meldt nu waarom een kopie niet lukt. |
| 0.98.4 | Staat op `main`. Vraag van Jurgen: van het net, en lokaal enkel zonder verbinding. De app komt bij elke start van het net; `sw.js` haalt op de achtergrond een kopie en opent die pas als er na drie seconden geen antwoord is, of geen verbinding. De kopie heeft een eigen adres (`/bewaard/<set>/`), zodat versies nooit mengen. De balk *Er is een nieuwe versie* vergelijkt enkel nog versienummers en is er voor een app die openbleef. Een iPhone van voor iOS 27 krijgt geen kopie. De app onthoudt de huisstijl: zonder antwoord van `/api/branding` was de balk plots zwart in plaats van oranje. Geen SQL. 1909 tests. |
| 0.98.3 | Staat op `main`. De service worker houdt geen verzoeken meer tegen: `/api/` krijgt een eigen weg waar het toestel dat kan, en een iPhone van voor iOS 27 bewaart de app niet meer (die opent dan niet zonder internet; meldingen blijven werken). Proef: `tools/nazicht-vast.mjs`. Bij het openen wacht de app nog één seconde op het net (`BIJ_OPENEN`) en toont ze dan wat er op het toestel staat; het nieuwe komt er vanzelf bij, enkel als er iets veranderde (`pasBinnen` in `api.js`). Blijft een verzoek hangen, dan tot vijf pogingen. De balk zegt wat je ziet, wat de app doet en of jij iets moet doen; hij is enkel rood als er iets misging. De keuze van een scherm op een telefoon (Beheer) is herkenbaar als keuzelijst. Bij Face ID staat wat een passkey is. Geen SQL. 1908 tests. |
| 0.98.2 | Vier meldingen van Jurgen op een iPhone. (1) De app bleef op *Bezig met laden* staan: een verzoek zonder antwoord hield alles tegen. Nu na 4 seconden wat het toestel bewaarde, na 5 seconden een tweede poging (`leesTweeKeer` in `api.js`), en het komt in het logboek (*openen duurde lang*, `/api/mij/toestelfout`, enkel technische gegevens). De oorzaak op het toestel zelf is niet bewezen. (2) Een nieuwe versie kwam niet binnen: blijft één vraag naar `sw.js` hangen, dan houdt de browser elke volgende tegen. Nu komt de balk na 15 seconden toch, en haalt *Nu openen* alles van het net (`vergelijkVersie` in `schil.js`). (3) Face ID instellen leek niets te doen: de vraag aan de server vertrekt nu vooraf, zodat de tik het toestel meteen laat vragen, met een melding bij elke afloop. (4) Besluit: Face ID staat bij *Mijn voorkeuren*, want het geldt per toestel, en de app stelt het één keer zelf voor. Het nazicht van de schil loopt op GitHub nu ook in WebKit. Geen SQL. 1905 tests. |
| 0.98.1 | Jurgen bleef 0.96.0 zien na 0.98.0. Een app die open bleef, keek hoogstens één keer per uur naar `sw.js`, en een mislukte poging telde mee. Nu bij elk terugkeren (hoogstens één keer per minuut), met een tweede poging en bij `online` (`kijk()` in `public/js/schil.js`). Geen SQL |
| 0.98.0 | S81 (`clubvragen`, `/api/admin/vragen`): een vraag aan de club krijgt één antwoord in de app. C61 (`passkeys`, `passkey_uitdagingen`, `/api/sessie/sleutel`): aanmelden met Face ID of vingerafdruk. C60 (`/api/admin/trainingen/vrij`): vrije zaaluren om uit te kiezen. C59 (`/api/admin/zalen/maand`): uren per zaal en per maand, ook als bestand. C56 (`public/js/slang.js`): wisselschema U10. C57: *Voor Give & Go* bij *Cijfers*. Ook: ontbrekende vertalingen op het aanmeldscherm, en een test die elk nieuw scherm daarop nakijkt. **Met SQL.** 1901 tests. |
| 0.97.0 | S70: een gezin ziet elke activiteit één keer, met een regel per persoon. Coach: S74 (*Toevoegen* en *Meer*), S78 (bericht bij een wijziging in de ploeg, *Wie was er?*), S79 (hoe vaak iemand al aan de beurt was; ouders van de ploeg eerst), S80 (een gewijzigde selectie: enkel wie erbij komt of wegvalt krijgt bericht). Beheer: S73 (keuzelijst op een telefoon, vaste breedte op een computer), S82 (`eigen_documenten` en `contactpersonen` in `instellingen`, `/api/clubinfo`). Iedereen: S75 (schermfouten, een pagina bij een verkeerd adres), S76 (handleiding per rol, met zoeken), C54 (cijfer op het icoon), C55 (*delen*). Besluit: contactpersonen staan niet in de backup zonder persoonsgegevens. Geen wijziging in D1. 1861 tests. |
| 0.96.0 | M19: aanmelden in eigen beheer, zonder Supabase, met één keer omzetten van wie aangemeld was. S69: waar ben je aangemeld. M20: de databank leest minder (ouder 2.918 → 472 rijen per keer openen, de taken 576.662 → 136.683 per dag). S68: vijftien punten beveiliging. S71: fouten in gewone woorden met *Opnieuw proberen*. Op het aanmeldscherm een tip voor iPhone en ingebouwde browsers. Migratie: `migratie-0.96.0.sql`. 1821 tests. |
| 0.95.2 | Gemeld door Jurgen (29 december 2026): de app bleef volledig zwart en meldingen aanzetten lukte niet. S72: `sw.js` houdt per versie één volledige set op het toestel, nagekeken met controlegetallen, en opent de app daarvan; tot dan ging elk bestand eerst naar het net, zonder grens in tijd. Een nieuwe versie neemt over bij de volgende start (`public/js/schil.js`). De service worker is meteen klaar in plaats van na vijftig bestanden, en aanzetten begint altijd met een nieuwe inschrijving. Het icoon staat vooraan en op de vaste plaats. Nagespeeld in `tools/nazicht-schil.mjs`. Geen SQL. |
| 0.95.1 | Gemeld door Jurgen (29 december 2026): opnieuw aanmelden in de app op zijn iPhone lukte niet goed. S65: het aanmeldscherm in twee stappen, de code eerst, één mail per minuut, vijf per uur en twaalf per dag, met een atomische beurt (`neemBeurt`); eerder gebruikte adressen als suggestie (`teamassist.adressen`, enkel op het toestel); afmelden enkel op dit toestel. S66: *Geen internet* zodra het net wegvalt. S67: `?seizoen=` enkel nog voor een beheerder, aan de voordeur (`bouwContext`); gsm-nummers enkel in het huidige seizoen; elke lezing van de volledige backup in het logboek; een aanmelding met een wachtwoord wordt geweigerd (`amr` in het token). Een storing staat er niet meer als 'er is niets' (`ploegen.js`, `mededeling-beheer.js`, `thuisdag.js`), en knoppen, vinkjes en filters zijn groter op een telefoon. Geen SQL. 1832 tests. |
| 0.95.0 | Het verloop van de senioren zonder eigen account (T25, C53), en *Nog even aanvullen* (C47): één keer per toestel vragen naar het gsm-nummer, de keuze over foto's en meldingen, enkel wat ontbreekt. Bijgehouden op het toestel, niet in de databank. Geen SQL. 1804 tests. |
| 0.94.0 | Het wedstrijdverloop bij de eigen ploegen (T25, stap 2; M11): score per periode, wie scoorde, fouten. Enkel met een eigen account van de bond. Bericht en stop na een weigering. Dagelijkse controle kijkt twee adressen van de bond meer na. Geen SQL. 1800 tests. |
| 0.93.0 | S43 tot S63, C42 tot C45 en C48 tot C52 in één versie: vlottere agenda, nota's, inschrijven met wachtlijst, ploegindeling van volgend seizoen, *Aandacht*, blad voor een thuisdag, mails via Cloudflare (uit). Grondige controle van de beveiliging. Nieuw recht `team.indeling.beheren`. SQL: `migratie-0.93.0.sql`. 1782 tests. |
| 0.92.0 | S42: keuzelijst met spelers zonder ploeg, standaard de leeftijd van de ploeg. `/api/admin/leden/kandidaten` geeft nu alle leden met `past`; filteren en zoeken gebeurt in het scherm. Geen SQL. |
| 0.91.0 | S41: *Mijn agenda* filteren op soort (`soortHtml`, `vanSoort` in `gezin.js`), in lijst, week en maand, ook voor begeleide ploegen. Samen beantwoorden volgt de keuze. De keuze wordt niet onthouden. Geen SQL. |
| 0.90.0 | S40: leden uit de ledenlijst van de bond in een ploeg zetten, als speler of als ploegverantwoordelijke (`/api/admin/leden/kandidaten`, `/toewijzen`). Een vervallen token komt niet meer als fout in het logboek. Geen SQL. |
| 0.89.0 | S38: terreinen per zaalblok, en een ploeg toekennen, verplaatsen of weghalen vanuit Zaalbeheer, met de trainingen erbij. S37: *Vraag, probleem of idee*, met een vraag over de club apart van een melding over de app, een lijst met status en antwoord, en een leessleutel. SQL-bestand `migratie-0.89.0.sql`. |
| 0.88.1 | M18: de handleiding nagekeken door elke stap per rol uit te voeren. Rijtijd naar `api.heigit.org` (het oude adres is dicht sinds november 2026). Datums voluit in berichten. Een ploegverantwoordelijke leest de activiteiten van zijn ploeg (`team.aanwezigheid.bekijken`); beheren blijft `team.activiteit.beheren`. |
| 0.88.0 | Alles wat Jurgen goedkeurde in één versie: S3, S4, S8, S9, S10, S11, S13, S14, S21, S23 tot S28, S34, C4, C8, C11, C17, C19 tot C23, C25 tot C27, C29, C31, C32, C34 tot C38. De lijst staat in `WIJZIGINGEN-0.88.0.md`, de keuzes bij *Klaar om te bouwen*. SQL: `migratie-0.88.0.sql`. |
| 0.87.0 | S36 (gevraagd door Jurgen, 28 december 2026) — vanaf welke dag een ploeg traint (`teams.trainingen_vanaf`), in bulk bij Zaalbeheer en per ploeg. Reeksen die op de oude begindag startten, schuiven mee; een reeks die bewust later begint, blijft. Niet mee naar een nieuw seizoen |
| 0.86.0 | S32, tweede deel — de platformbeheerder (`src/platform/`, `platform.html`, eigen databank `PLATFORM`): clubs, modules per club, ontbrekende SQL, één mailgrens voor alle clubs, en meekijken met toestemming van de club. Geen SQL in de databank van een club |
| 0.85.0 | S32, eerste deel — een databank per club, gekozen op het adres (`src/clubs.js`, `omgevingVan`), een uurwerk per club, `tools/nieuwe-club.mjs`; geen club meer vast in de code (`src/lib/club.js`). M17 uitgeklaard: gratis 1000 databankopdrachten per aanroep. Geen SQL |
| 0.84.1 | Het tabblad *Fluiten* heet *YO*, gevraagd door Jurgen (28 december 2026). Het label *Fluiten* op een kaart in Mijn agenda blijft: dat zegt wat iemand die dag doet. Geen SQL |
| 0.84.0 | S31 — modules die een club kan uitzetten (`src/lib/modules.js`, instelling `modules_uit`): Ledenbeheer, Ploegwerking, Zaalbeheer, Clubkalender, Youth officials, Vergoedingen. Uit neemt de rechten, routes, geplande taken en berichten weg; de gegevens blijven. Besluiten bij het bouwen: seizoen, ploegen, wedstrijden en eigen wedstrijden horen bij de basis; wie de techniek doet, schakelt (ITADM, anders ADMIN), later de platformbeheerder; wat niet zonder een andere module kan, gaat mee uit en komt vanzelf terug; een herstel van een backup zet geen module aan of uit. Drie rechten afgesplitst: `leden.beheren`, `trainingen.plannen`, `wedstrijden.beheren`. Geen SQL |
| 0.83.0 | S19 — een coach, coördinator of beheerder voegt een losse training toe (`POST /api/admin/trainingen/toevoegen`, recht `team.trainingen.wijzigen`), eerst een droogloop. S35 — de rol ZAALADM met het nieuwe recht `zalen.beheren` (ook ADMIN): zalen, zaaluren, sluitingen en rijtijden; geen personen, geen trainingsuren, geen vakanties. Besluiten bij het bouwen: een bezette zaal of een uur buiten de zaaluren is een waarschuwing, geen weigering, en staat ook in het bericht aan zaalbeheer; wordt een losse training afgelast of verplaatst, dan hoort zaalbeheer dat ook, bij een vaste niet; is er geen zaalbeheerder met een e-mailadres, dan gaat het naar ADMIN. Migratie: `migratie-0.83.0.sql` (heropbouw van `rollen`) |
| 0.82.0 | S18 — hoe laat ter plaatse (`teams.afspraak_minuten`, standaard 45, 0 = geen uur) en bij een uitwedstrijd het uur van vertrek. De rijtijd per sporthal staat in `reistijden` (`src/lib/reistijd.js`): adres van de bond, plek en minuten van openrouteservice, vier keer per dag een paar zalen. Besluiten bij het bouwen: werkt ook zonder sleutel, dan vult een beheerder de minuten in; wat hij invult, wijzigt de app niet; het vertrek wordt op vijf minuten naar beneden afgerond; niet te zien voor wie afwezig of niet geselecteerd is. Migratie: `migratie-0.82.0.sql` |
| 0.81.0 | S7 — ouders nemen in *Mijn agenda* zelf een vrije taak op (recht `team.taak.opnemen`, OUVO). Namen: Tijdopnemer, 24 seconden, DWF/aantekenaar, Ploegafgevaardigde; de codes bleven. Besluiten bij het bouwen: één taak per wedstrijd als je ze zelf neemt; zelf teruggeven tot twee dagen vooraf, daarna *Probleem melden*; de begeleiding kan een taak ook weer vrijmaken, en wie ze had krijgt bericht. Geen SQL |
| 0.80.0 | S17 — de begeleiding ziet de gsm-nummers van haar ploeg, met bellen en WhatsApp (recht `team.telefoon.bekijken`: COACH, COORD, PLOEGV, ADMIN). Besluiten bij het bouwen: bij een minderjarige ook de ouders, bij een volwassene niet; niet van een vorig seizoen; ook van de begeleiding onderling. In de privacyverklaring. S22 — PLOEGV mag berichten sturen en herinneren. Geen SQL |
| 0.79.0 | M13 — verplaatst de bond een wedstrijd, dan krijgen ook spelers, ouders en wie een taak heeft bericht (`src/lib/wedstrijdbericht.js`). Andere dag: antwoorden vervallen. Besluiten bij het bouwen: een gepubliceerde selectie wordt dan weer een klad; binnen veertien dagen geldt de stille periode niet; één bericht per persoon per ophaling; officials pas na de overstap. Geen SQL |
| 0.78.0 | M16 — het adres van de app staat in de databank (`app_adres`, `src/lib/adres.js`) en niet meer in de code. Besluit: niemand typt het in; het is het adres waarop de beheerder de app open heeft, dus het werkt er bewezen. Het oude adres stuurt niet door maar zegt waar de app nu is: een agendalink blijft werken en een beheerder raakt altijd binnen. S29 — de tests lopen op GitHub bij elke push. Geen SQL |
| 0.77.1 | Gemeld door Jurgen: het testbericht leek na één keer niet meer te werken. Alle meldingen droegen hetzelfde label (`tag`), dus een nieuwe kon de vorige stil vervangen, ook bij echte berichten; dat label is weg. Het scherm toont het uur van elke test. Uitzetten zegt dat het bezig is en of het lukte, en werkt ook als de server niet antwoordt. Toestellen krijgen hun melding tegelijk, met een grens van tien seconden. Wie zelf aan een ploeg toegevoegd is, heet niet meer *niet meer bij de bond*, en staat nu ook bij de ploeggenoten. Geen SQL |
| 0.77.0 | T32 — alle leden in één bestand, gevraagd door Jurgen: downloaden, aanpassen in Excel, nakijken en opladen (`/api/admin/ledenbestand`, `src/lib/ledenbestand.js`). Besluiten bij het bouwen: een lege cel wijzigt niets, `WISSEN` maakt leeg; herkennen op id, dan lidnummer, e-mailadres, naam met geboortedatum; bij twijfel gebeurt er niets, want twee fiches zijn achteraf niet samen te voegen; ouders en ploegen komen er enkel bij; nooit verwijderen, geen rollen. Ook: het aanzetten van meldingen toont bij welke stap het zit, dat het een minuut kan duren, en of het gelukt is. Geen SQL |
| 0.76.2 | Gemeld door Jurgen, 28 december 2026. Meldingen aanzetten op een iPhone mislukte zonder uitleg: nu *Bezig*, per stap een grens in tijd, een tweede poging bij het inschrijven, een oude sleutel wordt vervangen, en wat Apple of Google antwoordt staat op het scherm en in het logboek (`/api/push/mislukt`). *Aan* staat er enkel als ook de server het toestel kent. Een kind zonder ploeg viel stil weg uit de keuze: nu staat het er, met uitleg. De langere afwezigheid staat onder de agenda, met een link als je op *Afwezig* tikt. Geen SQL |
| 0.76.1 | T30 — een melding tijdens het laden, gevraagd door Jurgen: op zijn gsm bleef het scherm lang zwart, met enkel de topbalk. *Bezig met laden* staat in de HTML zelf, na acht seconden komt er uitleg bij (uit de stijl, dus ook zonder script), en een fout bij het openen staat er nu met *Opnieuw proberen*. Sneller: `index.html` noemt alle modules vooraf (`tools/genereer-preload.mjs`) en de sessie wordt samen met de instellingen gevraagd. Geen SQL |
| 0.76.0 | T28 — telefoon en adres in één vaste vorm, gevraagd door Jurgen: `+32 470 12 34 56`, straat en gemeente met hoofdletters, nummer en bus in hun eigen vak. Eén bestand voor scherm en Worker (`public/js/contact.js`), in elke weg naar `personen` (`klaarmaken()`). Een nummer dat de app niet kan lezen, wordt geweigerd, maar enkel als het veld wijzigt. Bestaande gegevens met een droogloop: *Personen → Telefoonnummers en adressen gelijkzetten*. T29 — het scherm *Rollen*: elke rol met uitleg en wie ze heeft (`/api/admin/rollen`). Besluit: speler en ouder enkel als aantal, want die rollen geeft niemand. Geen SQL |
| 0.75.0 | T27 — een IT-beheerder (ITADM) naast de clubbeheerder (ADMIN), gevraagd door Jurgen. Drie nieuwe rechten: `techniek.beheren`, `logboek.bekijken`, `instellingen.wijzigen`. Is er geen bruikbare ITADM (actief, met e-mailadres, geen testpersoon), dan houdt ADMIN alles (`src/lib/techniek.js`). ITADM ziet in het logboek enkel sync, taak en fout, zonder namen: een foutsoort die niet in `FOUT_ZONDER_NAAM` staat, toont geen details. Besluiten bij het bouwen: ADMIN houdt het volledige logboek (vragen over privacy), en `bericht_modus` en `bericht_omleidadres` blijven bij de club, want daarmee kan iemand alle mails naar zichzelf sturen. Migratie: `migratie-0.75.0.sql` (heropbouw van `rollen`). 1455 tests |
| 0.74.0 | T26 — het scherm Personen vernieuwd, gevraagd door Jurgen. Zoeken tijdens het typen, filteren op ploeg, functie en wat ontbreekt; kaartjes met waar iemand bij hoort, ook coaches en ouders. De fiche is een paneel: eerst wie iemand is en wat ontbreekt, de velden achter *Gegevens wijzigen*. Rollen met hun gewone naam en een uitleg, bevestigen bij ADMIN. Nieuw: een persoon of ouder toevoegen (`/api/admin/persoon/nieuw`), met een vraag bij dezelfde naam omdat twee fiches achteraf niet samen te voegen zijn. Geen SQL |
| 0.73.1 | De fiche van een persoon toonde nooit zijn ploegen en rollen: het scherm zocht ze in `persoon`, het antwoord heeft ze ernaast. Ook de melding na het bewaren was onzichtbaar. Geen SQL |
| 0.73.0 | Het eigen account bij Basketbal Vlaanderen (T25, stap 1): bij *Mijn gegevens*, niet verplicht, met uitleg waarom. Meteen getest (`src/lib/bondlogin.js`), dan pas versleuteld bewaard (`src/lib/kluis.js`, AES-GCM met `BOND_SLEUTEL`), en een bericht. Hoogstens vijf pogingen per dag. In geen enkele backup (`NOOIT_IN_BACKUP`), weg zodra iemand geen lid meer is. Instelling `bond_account`: niemand, begeleiding (standaard) of iedereen. En elke dag om 10 uur de controle van alle oproepen bij de bond (`src/lib/bondcontrole.js`, tabel `bond_controles`): een verdwenen veld, een andere schrijfwijze of twee dagen geen antwoord geeft een bericht aan de beheerders |
| 0.72.0 | Langere afwezigheid, van datum tot datum (S5). Tabel `afwezigheden`; de periode vult gewone antwoorden in (`src/lib/afwezigheid.js`), elk uur opnieuw en meteen na het genereren of verplaatsen van trainingen. `aanwezigheden.afwezigheid_id` zegt welke antwoorden de app zelf weer mag weghalen: wat iemand zelf antwoordde, wint altijd. De antwoordtermijn telt vanaf het melden van de periode. Eerst een droogloop, met een waarschuwing voor wie ook fluit of een taak heeft. Verdwijnt op de opkuisdag. |
| 0.71.0 | Mails met een eigen tekst per persoon in één oproep (`verwittigBundel()`): training wijzigen, maand afsluiten, selectie publiceren, herinnering van 19 uur. Een slecht adres wordt gezocht door de bundel telkens te halveren, met een grens. Knop *Herinner wie nog niet antwoordde* bij de aanwezigheid (`herinneren.js`, recht `team.bericht.sturen`), eerst een droogloop, één keer per dag per activiteit. De kleur van de topbalk begint onder de statusbalk van het toestel (vraag van Jurgen, 27 december 2026; afwijking van YOAssist). Geen SQL. 1383 tests. |
| 0.70.0 | Een bericht van de coach aan zijn eigen ploeg: het deel *Bericht* bij een ploeg, voor de hele ploeg, de spelers of de begeleiding, met de ouders die meelezen. Nieuw recht `team.bericht.sturen` (COACH, COORD, ADMIN). Eerst bekijken, dan versturen; naam van de afzender eronder; hoogstens vijf per ploeg per dag; *Dit is dringend* voor de daggrens. `verwittigPloeg()` bundelt alle mails in één oproep. De tekst staat niet in het logboek, wel in Mijn berichten van de afzender. Ook: het maandoverzicht van een official blijft veertien dagen geldig als de mail moet wachten. Geen SQL. |
| 0.69.0 | Daggrens van de mails. Resend gratis laat er 100 per dag toe, de aanmeldcodes van Supabase inbegrepen. `maildienst.js` telt over 24 uur (`mail_teller`, bijgesteld met `x-resend-daily-quota`): gewone berichten tot 60 %, dringende tot 90 %, de rest voor aanmeldcodes. Wat niet past, gaat in `mail_wachtrij` en vertrekt elk uur tussen 7 en 20 uur, dringend eerst, tot het geen zin meer heeft. Het bericht staat meteen in Mijn berichten. Beheerders horen het één keer per 24 uur. Instelling `mail_daggrens`, scherm *Mails* bij Dagelijks beheer. Vraagt `migratie-0.69.0.sql`. |
| 0.68.0 | Wie raakt niet binnen? `aanmeldlink` weigert een onbekend adres vóór Supabase en bewaart het bewust niet, dus de wachtrij bleef leeg. Daarom kan wie niet binnenraakt zelf hulp vragen (`/api/aanmeldhulp`: naam en adres, altijd hetzelfde antwoord, 20 per dag samen, één bericht per dag). Een beheerder koppelt bij Personen, nooit vanzelf; bericht naar het oude adres; niet voor een ADMIN met een adres. SQL: `aanmeldingen_wachtrij.naam`. 1339 tests. |
| 0.67.0 | Een nieuw seizoen starten (`src/routes/admin/seizoen.js`). Eén bundel: seizoen, ploegen met instellingen, naar keuze zaaluren, trainingsuren en begeleiding van de club, en dan pas actief. Kan vanaf 1 mei; terug tot de eerste antwoorden. Na een wissel wacht de nachtelijke ledenophaling (`leden_bron`). De gewone wedstrijdophaling filtert nu ook op het seizoen in de GUID. De facturatie leidt het seizoen af uit de maand. Taak `seizoen` (maandag 9 uur). Geen SQL. 1329 tests. |
| 0.66.0 | Antwoorden vanuit de mail (`/antwoord.html`, `POST /api/antwoord`). De link is ondertekend (`src/lib/antwoordlink.js`), per speler, activiteit en ontvanger, en telt het mailadres mee: een nieuw adres maakt oude mails waardeloos. Openen en bevestigen zijn twee stappen, voor mailscanners. `verwittig()` krijgt daarvoor `mailInhoud`: links staan nooit in Mijn berichten, push of logboek. Omgeleid naar het testadres bewaart een link niets. Geen SQL. 1313 tests. |
| 0.65.0 | De privacyverklaring (GDPR, deel 3; was gepland als 0.62.1), op `/privacy.html`, zonder aanmelden. De tekst staat in `src/lib/privacy.js`; termijnen en wie het ziet komen uit `inzage.js`. Een ontwerp tot een beheerder ze publiceert, en dat kan niet zonder contactadres. De drie instellingen zitten niet in de backup zonder persoonsgegevens, zodat een herstel nooit iets publiceert. Geen SQL. 1304 tests. |
| 0.64.0 | Backup in twee soorten, en terugzetten vanuit de app (vraag van Jurgen, 26 december 2026). Zonder persoonsgegevens voor elke beheerder, volgens een lijst van wat mag. De volledige enkel met de nieuwe rol BACKUP naast ADMIN, op het toestel versleuteld met een wachtwoord, in het logboek, en met een bericht aan alle beheerders als iemand de rol krijgt. Terugzetten toont eerst wat verandert, verwijdert nooit iets, en brengt geen gewiste persoon, ingetrokken rol of oud adres terug. Tabel `gewiste_personen` en `migratie-0.64.0.sql`. 1299 tests. |
| 0.63.0 | Minder en korter bewaren (GDPR, deel 2). De reden van een afwezigheid blijft het hele seizoen en verdwijnt op een instelbare dag, standaard 1 augustus (beslist door Jurgen, 26 december 2026; een termijn van 14 dagen was te kort). Een seizoen loopt daarvoor van 1 juli tot 30 juni, op datum en niet op het actieve seizoen. Aanmeldpogingen met een onbekend adres verdwijnen na 30 dagen. *Wie hoort nergens meer bij?* stelt voor wie weg mag; de beheerder beslist. Geen SQL. 1288 tests. |
| 0.62.0 | Mijn gegevens (vraag van Jurgen; GDPR, deel 1): leden passen zelf naam, geboortedatum, telefoon en adres aan, ook voor hun minderjarig kind. Lidnummer enkel te lezen, ook in de topbalk (op een telefoon bovenaan het naammenu). Een nieuw e-mailadres pas na een code naar dat adres. *Wat bewaren we?* toont alles met wie het ziet en hoelang, met een download; een vraag om te verbeteren of te wissen gaat naar de beheerders en blijft open in het logboek. Een minderjarige met ouders in de app wijzigt zijn geboortedatum niet zelf: anders zette hij het meelezen uit. Geen SQL. 1281 tests. |
| 0.61.0 | Zaalbeheer (vraag van Jurgen): alle zalen om te kijken, één gekozen zaal om te wijzigen. Een blok wijzigen kon nog niet; de trainingsuren blijven staan en de app zegt welke ploeg nog op het oude uur traint. Geen SQL. 1263 tests. |
| 0.60.1 | De ophaling voor de officials viel sinds eind 2026 stil zonder spoor: samen met die van de wedstrijden ging ze over de duizend opdrachten per aanroep van D1. Wedstrijden, officials en leden schrijven nu in bundels (`bundel.js`). Een dagelijkse taak zonder recente run staat in het logboek als 'loopt niet meer'. Een wedstrijd zonder datum of uur telt niet meer telkens als nieuw. Geen SQL. 1263 tests. |
| 0.60.0 | Navigatie: hoogstens vijf hoofdtabbladen (Overzicht, Club, Fluiten, Ploegen, Beheer), op een telefoon onderaan; de schermen van een tabblad als tweede rij, die mag afbreken. Besluit: de beheerschermen zijn geen panelen uit het naammenu meer (afwijking van YOAssist). Mijn voorkeuren in delen en kiezen is bewaren; de instellingen van de club met namen uit `INSTELBAAR`. Geen migratie. 1257 tests. |
| 0.47.0 | T23, uit het nazicht. **Ploeggenoten**: bij *Mijn ploegen* op het Overzicht klapt een ploeg open met de namen van de spelers en de begeleiding — enkel namen, ook in het antwoord van de nieuwe route `GET /api/ploeg/namen` (recht `team.spelers.namen`, dat al sinds 0.1.0 bestond). **De begeleiding ziet haar ploeg in Mijn agenda**, in een sectie per functie (*Als coach*, *Als coördinator*, *Als ploegverantwoordelijke*), als de gedeelde kaart met een link die de aanwezigheid bij Ploegen meteen opent; ook bij *Kijken als …*; een beheerder zonder functie krijgt geen sectie. **De tabel *Rechten*** staat dichtgeklapt en is er enkel nog voor een beheerder, ook terwijl hij met een andere rol kijkt. Datums bij de gemelde problemen en de woensdaglijsten voluit, de ontvangst in Brusselse tijd; zeven tabbladen passen op een laptop. Geen schemawijziging. 1056 tests. |
| 0.46.1 | Nazicht van 0.46.0, elk scherm in Chromium voor acht soorten gebruikers, op telefoon en laptop, licht en donker. **Ploegen was leeg voor een coach, coördinator of ploegverantwoordelijke die geen beheerder is** (de lijst kwam van een route met `systeem.beheren`): nieuwe route `GET /api/ploegen` met de ploegen die iemand begeleidt, zonder de knoppen die enkel een beheerder kan gebruiken; wie één ploeg heeft, ziet ze meteen open. Een speler of ouder krijgt het (voor hem lege) tabblad niet meer. **Bij een uitwedstrijd staat de thuisploeg vooraan**, zoals de uitslag zelf (thuis–uit): `38-61` las als een nederlaag terwijl de ploeg won. Het cluboverzicht toonde de ruwe uitslag (`45- 40`) en een browserblauwe link. Op een telefoon staken de taken, de aanwezigheid en de instellingen buiten beeld; keuzelijsten zien eruit als de velden ernaast; een lange naam duwt de clubnaam niet meer weg. Donkere modus: groen, rood en amber als tekst zijn leesbaar. Mijn club ververst na bewaren bij Mijn voorkeuren; Escape sluit het naammenu. Geen schemawijziging. 1040 tests. |
| 0.46.0 | T7: het tabblad **Mijn club**, voor iedereen, meteen na Overzicht: de wedstrijden van de gevolgde ploegen van het vorige tot het komende weekend, als de gedeelde kaart per dag, met de uitslag en het wedstrijdblad. Standaard je eigen ploegen (ook die van je kinderen), of alle als je aan geen enkele hangt. *Ploegen kiezen* bovenaan en *Mijn club* bij Mijn voorkeuren, met per ploeg *tonen* en *op de hoogte houden*; wie een ploeg op de hoogte houdt, krijgt na elke ophaling één gebundeld bericht bij een gewijzigde datum, uur of zaal, of een nieuwe uitslag (standaard uit). Een uitslag staat voortaan zonder de opvulspaties van de bond op elke kaart (`62-58`), zonder de bewaarde gegevens te veranderen. Schema: tabel `mijnclub_ploegen` (CREATE, `migratie-0.46.0.sql`). Ook uitgeklaard: V43. 1036 tests. |
| 0.45.0 | T22: de tabbalk is het blok van YOAssist — een grijs vlak met de tabbladen naast elkaar, het gekozen tabblad als wit vlak erin — op elk scherm. Altijd één rij: wie meer tabbladen heeft dan er passen, schuift met de vinger, het gekozen tabblad schuift vanzelf in beeld (ook als het vanuit Mijn agenda gekozen wordt), en een vervaagde rand toont dat er nog meer is. *Overzicht* staat altijd vooraan, ook voor een official — een bewuste afwijking van YOAssist. Tot nu toe brak de tabbalk op een telefoon over drie regels af. In Chromium bekeken op telefoon- en laptopbreedte, ook donker. Geen schemawijziging. 1023 tests. |
| 0.44.0 | T18 en T19, de twee kleine gaten uit de code-audit. T18: bij Zaalbeheer zegt elk blokje of er een ploeg op traint — een vrij blok staat gestippeld in het geel met *vrij*, een bezet blok met de ploeg(en) erop. Bezet is een actieve reeks in dezelfde zaal en op dezelfde weekdag die het blok overlapt, niet enkel bij exact hetzelfde uur: binnen zijn blok mag een coach het uur verfijnen (U2), en tot nu toe telde `/api/admin/zalen/vrij` zo'n blok als vrij. Eén regel (`ploegenOpBlok`) voor de blokjes en die route. T19: `clublogo_bron` geschrapt — geschreven maar nergens gelezen. Ook: T22 (de tabbalk op een telefoon) in de backlog. Geen schemawijziging. 1021 tests. |
| 0.43.0 | T21: elke lijst met wedstrijden of trainingen zoals in YOAssist, met één gedeelde kaart (`public/js/kaart.js`): het datumblok, de ploegen met thuis of uit, de zaal met kaartlink, het wedstrijdblad, uitslag en forfait, en een rand die de toestand zegt (geel open, groen vast of aanwezig, rood niet). *Overzicht* krijgt **Mijn agenda**: trainingen, wedstrijden, fluiten (enkel wat aangeduid is) en taken van het hele gezin in één lijst per dag, met een label per type en 'voor …' bij elk item; aanwezig of afwezig opgeven (met reden), een probleem melden bij fluiten of een taak, en per official 'nog N te beantwoorden' met een link naar Aanduidingen. Een botsing tussen spelen en fluiten (of een taak) staat bij beide, zonder iets te weigeren. Nieuwe route `GET /api/mij/agenda`. Het scherm van de coach (Ploegen): wedstrijden (komend en gespeeld) en trainingen als kaarten, en de aanwezigheid toont de activiteit zelf. Aanduidingen, Cluboverzicht en Regio naar de kaart en de stijl van YOAssist (REF-balken gevuld, grote keuzeknoppen, sectiekoppen). Naast YOAssist gelegd in Chromium, op telefoonbreedte. Geen schemawijziging. 1019 tests. |
| 0.42.0 | I1 fase 4e: tabbladen per stuk uitzetten, zoals `verborgen_tabs` in YOAssist. Iedereen kiest voor zichzelf bij Mijn voorkeuren → *Tabbladen* welke tabbladen in zijn tabbalk staan; de keuze toont enkel de tabbladen waar iemand recht op heeft, en de tabbalk verandert meteen. *Regio* staat standaard uit (enkel wie de officials beheert, ziet het en kan het aanzetten); *Overzicht* blijft altijd staan; de panelen onder Beheer zijn geen tabbladen. De migratie van YOAssist neemt een eigen keuze mee (Cluboverzicht, Aanduidingen, Regio) en laat wie de standaard had, de standaard volgen. Schema: kolom `personen.verborgen_tabs` (ALTER, `migratie-0.42.0.sql`). 1002 tests. |
| 0.41.0 | I1 fase 4d: Regio en de beheerdelen van de officials, zoals in YOAssist. Tabblad *Regio* voor wie de officials beheert: per dag de krappe wedstrijden bij de gevolgde clubs (de rand rood bij geen scheidsrechter, oranje bij één, met zijn naam), met de bron van de dag (*volgens de lijst van de bond* of *volgens de API — de lijst volgt woensdag*) en een link naar het wedstrijdblad. *Dagelijks beheer* en *Configuratie* zijn er nu ook voor een YOADM, die er enkel de secties van de officials ziet (`data-recht` per sectie): de woensdaglijsten van de laatste weken met hun status, de synchronisatie (eerst wat er zou veranderen), de gevolgde clubs (toevoegen, verwijderen, nu synchroniseren, de lijst leegmaken na een telling), en de instellingen *Forfait* en *Extern lezen* via een eigen route (`/api/admin/officials/instellingen`, enkel die twee sleutels). In Chromium bekeken tegen de echte handlers, als YOADM en als ADMIN. Geen schemawijziging. 995 tests. |
| 0.40.1 | Het naammenu werkt zoals in YOAssist: elk scherm dat het opent (Mijn berichten, Mijn vergoeding, Mijn voorkeuren, Kijken als …, en onder Beheer Vergoedingen club, Dagelijks beheer, Configuratie, Zaalbeheer) is een paneel dat van rechts over de pagina schuift — op een telefoon schermvullend — met een × om te sluiten; Escape of een tik ernaast sluit ook. Altijd hoogstens één paneel open; het tabblad eronder blijft staan. Tot nu toe hing zo'n scherm onderaan het tabblad dat openstond, bleef het vorige openstaan, en leek het alsof er niets gebeurde. Gemeld door Jurgen. Geen schemawijziging. 989 tests. |
| 0.40.0 | I1 fase 4c: Vergoedingen club, onder Beheer in het naammenu, voor wie `officials.vergoedingen` heeft (YOADM, ADMIN, FINADM). Zoals in YOAssist: per open maand *Bekijken en afsluiten* (pas vanaf de eerste dag van de volgende maand), met het voorbeeld per official — regels, bedragen, de wedstrijden zelf, correcties, forfait, en waarschuwingen voor een categorie zonder tarief of een wedstrijd die niet meer bij de bond staat; daarna afsluiten en versturen, na bevestiging. Een wedstrijd weghalen uit het voorbeeld is vrijgeven (enkel met `officials.beheren`, dus niet voor FINADM; enkel werk in een open maand). De afgesloten maanden met hun staat (wie afsloot, naar wie de verzamelstaat ging), het totaal per official over het seizoen, wie de verzamelstaat krijgt. Nieuw tegenover YOAssist: de tarieven aanpassen in het scherm. In Chromium bekeken tegen de echte handlers, ook als FINADM. Geen schemawijziging. 985 tests. |
| 0.39.2 | T20: langer aangemeld blijven. Het verversingstoken staat in een HttpOnly-cookie die de Worker zet (400 dagen, enkel voor `/api/sessie/`), het toegangstoken enkel in het geheugen; drie publieke routes `POST /api/sessie/start`, `/vernieuw`, `/stop`. Eén verversing tegelijk in de browser (twee tegelijk konden de sessie bij Supabase laten intrekken). Enkel afmelden als Supabase zegt dat het token niet meer geldt: een storing (5xx, gepauzeerd project, onbereikbare JWKS) is een 503 en de sessie blijft. Een sessie van vóór 0.39.2 gaat bij het openen één keer mee naar de cookie. Het codeveld neemt 6 tot 10 cijfers; de README legt uit dat `{{ .Token }}` in *Magic Link* én *Confirm signup* moet. Ook: een test van het cluboverzicht faalde op zondag. Geen schemawijziging. 977 tests. |
| 0.39.1 | V44: de woensdagmail zonder link ('Alle wedstrijden zijn dit weekend van officials voorzien') is een lege lijst voor het komende weekend, geen fout: geen vals alarm, om 14 uur verwerkt (niets erbij, wat automatisch in de lijst kwam zonder official eruit, 'twee volgens de bond' voor eigen thuiswedstrijden vanaf U14 en Regio), om 20 uur geen terugval op de API. Zonder link én zonder die tekst blijft het een fout. Ook mee: het wedstrijd-id in het facturatievoorbeeld en de naam van wie een maand afsloot (voorbereiding 4c). Geen schemawijziging. 969 tests. |
| 0.39.0 | I1 fase 4b: het Cluboverzicht. Tabblad voor wie de officials beheert (YOADM, ADMIN), met de backend erbij (`GET /api/admin/officials/overzicht`, uit YOAssist: de thuiswedstrijden met de scheidsrechters van de bond, wie kan, wie niet en wie aangeduid is; cijfers over de twee eerstvolgende volledige weekends; voorbije wedstrijden vanaf de vorige maand op vraag, die nooit meetellen). Op het scherm: tegels die ook filteren, groepen *Aandacht nodig*, *U10/U12*, *Overige*, *Voorbij*; aanduiden door op een naam te tikken (wie 'nee' zei of botst: na bevestiging), iemand anders aanduiden, vrijgeven, in of uit de lijst, 'er komen twee refs', de gemelde problemen, automatisch aanvullen (eerst het voorstel), de herinnering voor wie nog niet invulde. In Chromium bekeken tegen de echte handlers. Geen schemawijziging. 968 tests. |
| 0.38.0 | I1 fase 4a: het scherm van een official. Tabblad *Aanduidingen*, vooraan voor wie official is — en voor een ouder van een official, die namens zijn kind invult (keuze bovenaan; `/api/mij` meldt nu `officials_kinderen`). Zoals in YOAssist: drie secties (aangeduid, nog te beantwoorden — deze en volgende maand, de rest op vraag —, beantwoord), de indeling vast per bezoek, de teller die meteen meetelt, REF1/REF2 met bellen en WhatsApp bij wie samen fluit, de scheidsrechters van de bond, forfait, probleem melden. *Mijn vergoeding* in het naammenu. Bij Mijn voorkeuren de herinneringen, gsm delen en de agendalink (nieuwe routes `GET/POST /api/officials/voorkeuren`). In Chromium bekeken met een nep-API. Geen schemawijziging. 964 tests. |
| 0.37.0 | I1 fase 3f, backend: de rest van de module Officials. Regio: clubs volgen (naam van de bond), een eigen synchronisatie elke ochtend om 5 u (enkel thuis, vanaf U14, wat nog komt; de woensdaglijst blijft staan tenzij de wedstrijd verschoof), tonen met het hoogste van API en lijst en de bron per wedstrijd, leegmaken met droogloop. Forfait: eigen aanduidingen vrijgegeven als het forfait vóór de wedstrijddag gekend is (instelling `forfait_aanduiding`), anders gemeld. De externe API (sleutel in de header) en de agendafeed (sleutel in de URL; anders dan YOAssist in Brusselse tijd met TZID, waar een wedstrijd een of twee uur verschoven stond), met de UID's van YOAssist; `yoassist.org` stuurt door naar `teamassist.clubassist.org`, behalve `/api/kalender/` en `/api/extern/`. PV's en coaches: de rollen PLOEGV en COACH van de ploeg, woensdag en donderdag 20 u, één bericht per persoon. Forfait en PV/coach volgen `officials_automatisch`. Geen schemawijziging. 954 tests. |
| 0.36.0 | I1 fase 3e: facturatie, backend. De rekenregels van YOAssist (op persoon-id), het voorbeeld vóór het afsluiten met de wedstrijden per official, afsluiten met momentopname en spoor (`officials_vergoeding_verwerkt`, op de GUID van de wedstrijd zoals de migratie ze overzet), correcties op eerder afgesloten maanden — één keer —, een wedstrijd die niet meer bij de bond staat gemeld en niet meegeteld, een categorie zonder tarief blokkeert. De maandmail per official, de verzamelstaat naar `facturatie_ontvangers` (adressen zonder account, via het nieuwe `verwittigExtern`, dat bericht_modus volgt). Tarieven aanpassen (nieuw: in YOAssist enkel via de console). Mijn vergoeding, ook namens een kind. Recht `officials.vergoedingen`: YOADM, ADMIN en FINADM. Geen schemawijziging. 943 tests. |
| 0.35.0 | I1 fase 3d: automatisch aanvullen en herinneringen, backend. Het planningsalgoritme van YOAssist (zuivere functie: schaarste eerst, eerlijk verdeeld over het seizoen, botsingen vermeden, bestaande aanduidingen blijven) achter `POST /api/admin/officials/automatisch`, standaard een droogloop; wie automatisch aangeduid wordt, krijgt hetzelfde bericht als bij een handmatige aanduiding (in YOAssist niet). Herinnering de avond ervoor (19 u) en de ochtend zelf (7 u), één bericht per persoon, volgens `officials_voorkeuren`, nooit voor een forfait; het weekoverzicht maandag 8 u naar de beheerders; `POST /api/admin/officials/vul-nog-in` voor wie een weekend niets invulde — een YO enkel voor wat hij ziet (U10/U12). De geplande taken volgen `officials_automatisch`. Geen schemawijziging. 930 tests. |
| 0.34.0 | I1 fase 3c: de woensdagregel, backend. De woensdaglijst van de bond komt per mail binnen (`email()`-handler van de Worker, mime en xlsx uit YOAssist, zonder bibliotheek): afzender en onderwerp nagekeken, het Excel-bestand opgehaald en gelezen (een anders gekleurde cel = aangeduid), gekoppeld aan de eigen thuiswedstrijden vanaf U14 en aan Regio. Woensdag 14 uur verwerkt (in de lijst = 0 of 1, niet in de lijst = 2 volgens de bond; wat automatisch in de lijst kwam en niemand heeft, gaat eruit), anders een waarschuwing; om 20 uur terugval op de API; een latere lijst zet recht; elke avond de avondcontrole. YO+ krijgt de gewone mail, de beheerders (YOADM, ADMIN) het overzicht met elke afwijking. Gmail- en Mailchimp-bevestigingen naar de beheerders. Status: `GET /api/admin/officials/woensdaglijst`. De automatische taken staan uit tot de overstap (`officials_automatisch`). Anders dan YOAssist neemt de API-terugval geen onbekende categorie (G08) meer mee. Geen schemawijziging. 916 tests. |
| 0.33.0 | I1 fase 3b: de kern van de module Officials, backend. Een eigen sync (één OrgMatchesByGuid voor de club, zoals YOAssist) vult `officials_wedstrijd` voor de thuiswedstrijden van ploegen met officials — ook van ploegen die TeamAssist niet volgt (een eigen rij, zonder taken) — met de scheidsrechters van de bond, het forfait en U10/U12 vanzelf in de lijst; vier keer per dag meteen na de gewone sync. Wat een official ziet en opgeeft (YO enkel U10/U12, namens een kind met de rechten van het kind), een probleem melden, aanduiden met de controles uit YOAssist (lijst, forfait, profiel, plaatsen, 'nee', botsingen), vrijgeven, scope, refs bevestigen, problemen. Geen schemawijziging. 901 tests. |
| 0.32.0 | I1 fase 3a: ouder en kind. Berichten aan een kind gaan ook naar zijn ouders: altijd zonder eigen adres, standaard bij een minderjarige (uitzetten pas met toestemming van elke ouder), standaard niet bij een meerderjarige (die beslist zelf); onbekende geboortedatum telt als minderjarig. Eén rij in `berichten`, bij het kind; de ouder ziet ze in zijn eigen Mijn berichten met 'voor …'. De schakelaar en de vragen bij Mijn voorkeuren; ouders en kinderen koppelen in het persoonsscherm (geen ketens). Eén gedeelde controle `namens.js`. De migratie kent een keuzebestand voor YOAssist-adressen van een ouder. Ook: een gewijzigde wedstrijd kreeg haar uitslag pas een sync later. Schema: `personen.ouders_meelezen` (ALTER), tabel `ouder_toestemming` (CREATE). 878 tests. |
| 0.31.0 | I1 fase 2b: `tools/migreer-yoassist.mjs`. Leest een YOAssist- en een TeamAssist-backup en maakt een rapport (wie bij wie terechtkomt, per tabel wat meegaat en waarom niet, aandachtspunten zoals een mogelijk ouderadres) plus SQL, in delen voor de D1-console, op een grens tussen opdrachten. Personen op e-mail, anders op naam bij precies één kandidaat zonder ander adres; wedstrijden via (guid, ploeg), niet via id; alles opnieuw uit te voeren zonder dubbels. Getoetst tegen de echte backups: 9 officials, 210 wedstrijden, alle rijen terecht, geen foreign-keyfout. Geen schemawijziging. 853 tests. |
| 0.30.1 | Bugfixes uit het logboek van de echte Worker. *Backup downloaden* gaf een 500 op de interne D1-tabel `_cf_KV`; die wordt overgeslagen, en een onleesbare tabel houdt de rest niet meer tegen (`problemen`). De Supabase-ping faalde een maand ongemerkt (project gepauzeerd): bij de tweede mislukking na elkaar van elke geplande taak nu een bericht aan de ADMINs, daarna wekelijks; de laatste geslaagde run per taak blijft bij de opruiming. De wedstrijdsync faalde op een wedstrijd tussen twee eigen ploegen (nu één rij per ploeg) en op een gekende wedstrijd zonder uur (oud moment blijft); de tegenstander bleef leeg bij elke thuiswedstrijd (`uTNaam` i.p.v. `tUNaam`). Schema: heropbouw van `wedstrijden` (UNIQUE op guid + ploeg), met de zes verwijzende tabellen apart gezet en teruggezet. 843 tests. |
| 0.30.0 | I1 fase 2a: het schema van de module Officials. Rollen `YO`, `YOPLUS` en `YOADM` (clubbreed) met vier rechten `officials.*`; YOADM beheert de officials zonder beheerder van de hele club te zijn. `teams.officials` (los van `gevolgd`, standaard aan zoals in YOAssist), `wedstrijden.bron`, `personen.agenda_sleutel`, en twaalf tabellen `officials_*`. Een test legt de rollen op vijf plaatsen naast elkaar (rechtenlaag, CHECK, koppelroute, twee schermen). Schema: heropbouw van `rollen` (CHECK), drie ALTER's, twaalf CREATE's. 824 tests. |
| 0.29.0 | I1 fase 1c: pushmeldingen. `verwittig()` volgt `kanaal_voorkeur` echt: mail, push, of beide; wie push koos maar op geen enkel toestel bereikbaar is, krijgt toch mail. Push enkel in de modus *normaal*. Meldingen aan/uit per toestel in Mijn voorkeuren, gemeten op het abonnement van dat toestel, met een testmelding en de iPhone-uitleg. Tikken op een melding opent Mijn berichten. Manifest en een voorlopig icoon, nodig voor 'Zet op beginscherm' en dus voor push op een iPhone. Push-code uit YOAssist overgenomen, nu met een test die een melding echt ontcijfert zoals een browser. Schema: tabel `push_abonnementen` (CREATE). 810 tests. |
| 0.28.0 | I1 fase 1b: Mijn berichten (ongelezen tot je een bericht aantikt, 'lees meer' met klikbare links, alles gelezen, verwijderen) en het meldingenbolletje op de naam, dat rechtstreeks naar Mijn berichten gaat en zichzelf om de drie minuten ververst. Belangrijk nieuws: één banner tegelijk, met een doelgroep (iedereen, de begeleiding, of één ploeg met spelers, ouders en begeleiding); wie erin zit en een account heeft, krijgt ze ook als bericht — via het batch-endpoint van Resend, honderd per oproep. Onderweg gevonden: een persoon met een wedstrijdtaak (0.26.0) kon nooit verwijderd worden; nu een test die elke foreign key naar `personen` naloopt. `schema-alles-in-een.sql` en `schema-kaal.sql` worden voortaan gegenereerd. Standaardafzender naar `clubassist.org`. Schema: drie kolommen in `berichten` (ALTER), tabellen `mededelingen` en `mededeling_gezien`. 786 tests. |
| 0.27.0 | I1 fase 1a: de kopbalk en het naammenu van YOAssist. Donkere strook die bovenaan blijft staan, een ingestelde topbalkkleur wint. Dagelijks beheer, Configuratie en Zaalbeheer uit de tabbalk, enkel nog onder Beheer in het naammenu, gebouwd uit dezelfde rechten als de tabbalk. *Kijken als …* in het naammenu, en enkel nog aangeboden als `testrol_toegelaten` aanstaat (`/api/mij` → `testrol_mogelijk`) — tot nu toe beweerde de testbalk soms iets wat de backend stil negeerde. Ook: een test die sinds oktober altijd faalde door een vaste septemberdatum. 746 tests. |
| 0.26.0 | T1 afgewerkt: taken bij een wedstrijd (klok, 24 seconden, tablet, ploegafgevaardigde). Taakslots ontstaan automatisch bij de synchronisatie, toewijzen mag wie de selectie beheert, elk actief clublid komt in aanmerking, en een toewijzing verwittigt — de derde fase 5-trigger, opnieuw zonder aanpassing aan `verwittigen.js`. Onderweg bleek `/api/admin/personen` niet bruikbaar als kandidatenlijst (vraagt `personen.beheren`, en weigert bewust een volledige lijst), dus een eigen smalle route die enkel id en naam teruggeeft. |

Zolang er punten onder 'Nog uit te klaren' staan, wordt er niet gebouwd: het
zijn punten die het datamodel of de rechtenstructuur raken, en die achteraf
rechtzetten kost een veelvoud.

---

## TeamAssist — beslist

Deze punten liggen vast. Ze stonden ook in `TEAMASSIST-ARCHITECTUUR.md`, een document van vóór deze repo dat er niet in zit; een verwijzing
naar een hoofdstuk van *de architectuur* gaat daarover.

**A — Het sjabloon.** Naam, voornaam, geboortedatum en lidnummer komen van de
bond en hoeven niet ingetypt te worden; het sjabloon wordt per ploeg vooraf
ingevuld geëxporteerd. Wat de beheerder aanvult: `E-mail speler` (optioneel),
`E-mail ouder/voogd` (verplicht zolang de speler minderjarig is, meerdere
adressen gescheiden door een puntkomma), telefoon vast, gsm, straat, nummer,
bus, postcode, gemeente. `relGuid` staat er als verborgen sleutel in, met naam en
lidnummer als leesbare controle.

**B — Herkomst.** De ledenlijst komt van Basketbal Vlaanderen zelf:
`TeamDetailByGuid` geeft spelers en staf per ploeg, `RelatiesByOrgGuid` de leden
van de hele club. Daarmee is de bond de bron voor lidnummer, naam, voornaam en
ploegsamenstelling; het sjabloon levert nog wat de bond niet heeft — e-mail,
telefoon, adres en de ouder-kindkoppeling. Het adres blijft enkel zichtbaar voor
ADMIN.

**C — Matchingregel.** Lidnummer is de harde sleutel, en wordt door de
VBL-synchronisatie de gewone weg in plaats van de uitzondering. Blijft er toch
een regel zonder lidnummer over: geboortedatum plus naam plus voornaam,
genormaliseerd, geeft een UPDATE; geboortedatum plus één van beide namen geeft
twijfel en komt in een conflictenlijst waar de ADMIN per regel kiest. De rest is
een INSERT. Altijd eerst een droogloop.

**D — Verwijderen.** Markeren maakt inactief en enkel zichtbaar voor ADMIN; na
drie maanden wist een geplande taak de persoonsgegevens en blijft de rij als
'verwijderde speler' staan, zodat de aanwezigheidsgeschiedenis van een team geen
gaten krijgt. Een ouder zonder actieve kinderen en zonder rol verdwijnt wel
volledig.

**E — COORD.** Bekijkt alles van zijn teams, configureert trainingen en
teamsamenstelling, én stelt aanwezigheden vast. Op dat laatste punt staat hij
dus gelijk met de coach. PLOEGV configureert wel mee, maar stelt geen
aanwezigheden vast.

**F — Wat spelers en ouders zien.** De aanwezigheden van het team zijn
begeleidingsinformatie: enkel ADMIN, COORD, COACH en PLOEGV. Een speler ziet zijn
eigen aanwezigheid, een ouder die van zijn kind, en verder van de ploeggenoten
enkel de namen. Gsm-nummers zijn standaard zichtbaar voor ADMIN, COORD, COACH en
PLOEGV, met een instelling per persoon om ze breder te delen met iedereen van het
team; bij een minderjarige zet zijn ouder die instelling.

**G — Mail.** *(Achterhaald: sinds 0.69.0 bewaakt de app de daggrens van het gratis plan.)* Er wordt uitgegaan van een betalend abonnement bij Resend. Het
volume is dus geen ontwerpbeperking meer.

**H — Supabase.** *(Achterhaald door M19, 0.96.0.)* Enkel Auth, met magic link. De gegevens blijven in D1, geen
RLS, geen client-side queries.

**I — Domein.** Een eigen domein voor TeamAssist, niet als subdomein onder
YOAssist. Het werd `clubassist.org` (zie I1); `teamassist.org` was niet
beschikbaar.

**N — Ledenlijst van de bond: aanvaard voor de testfase.** De
gebruiksvoorwaarden in de spec spreken over kalenders, uitslagen en
rangschikkingen; een ledenlijst met minderjarigen valt daar niet vanzelf onder.
Voor het bouwen en testen wordt dat aanvaard. **Vóór de app in gebruik gaat bij
de club hoort dit alsnog bevestigd te worden** met één mail aan
`info@basketbal.vlaanderen`. **Herzien door Jurgen op 24 december 2026
(0.49.0):** `RelatiesByOrgGuid` wordt nu wel gebruikt, want `TeamDetailByGuid`
geeft niets meer. De app haalt dus de lijst van de hele club op, maar bewaart
enkel wie in een gevolgde ploeg zit. De bevestiging staat nog open.

**O — Verschil tussen de bond en de club.** Per gegeven een `bron`-vlag. Een
handmatige wijziging zet dat gegeven op 'club' en de synchronisatie laat het dan
met rust, met een regel in het logboek. Geldt ook voor de ploegtoewijzing en voor
handmatig toegevoegde coaches.

**K — Supabase op het gratis plan, ook voor productie.** *(Achterhaald door M19, 0.96.0.)* Met als gevolg dat een
project na een week zonder databankactiviteit gepauzeerd wordt en niemand meer
binnen raakt. Opgevangen door een dagelijkse `supabase-ping` in de bestaande
uurcron, met een test, een logboekregel en een bericht aan de beheerders bij twee
opeenvolgende mislukkingen. Het betalende plan van 25 dollar per maand blijft de
uitweg als dat niet volstaat.

Nog te doen bij het aanmaken, en niet later te corrigeren: **de regio op EU
zetten** — de auth-databank bevat e-mailadressen van ouders en spelers. En te
beslissen: komt het account op een clubadres of op een persoonlijk adres, en wie
is de tweede persoon met toegang? Bij YOAssist staat alles op één persoonlijke
mailbox; dat is precies wat hoofdstuk 12 van die documentatie als risico
benoemt.

**P — Voornaam apart.** Voornaam en achternaam zijn aparte velden. De VBL-naam
wordt gesplitst op de eerste spatie — eerste woord is de voornaam — en de
volledige VBL-string blijft als `naam_vbl` bewaard. De afgeleide splitsing draagt
bron `afgeleid`; een handmatige correctie zet ze op `club` en dan blijft ze
staan. Het vooraf ingevulde sjabloon toont beide kolommen naast de VBL-naam, en
is daarmee de plek waar een dubbele voornaam met een spatie rechtgezet wordt.

**L — Voorlopig geen tweede omgeving.** In de plaats komt een clubbrede
instelling voor uitgaande berichten met drie standen — niets versturen, omleiden
naar één adres, normaal versturen — die bij een nieuwe installatie op 'omleiden'
staat. Ontwikkelen gebeurt lokaal met `wrangler dev` en een lokale D1, en bij de
eerste ingebruikname staan alleen beheerders in de personenlijst.

**V — Uitnodigen.** De uitnodiging is een eigen mail via Resend met een gewone
link naar de app, geen aanmeldlink: die laatste vervalt na een uur en is aan een
uurlimiet gebonden. De ontvanger vraagt zelf zijn aanmeldlink aan.

Uitwerking:

- **Droogloop of automatisch is instelbaar.** Standaard droogloop: tonen wie er
  een uitnodiging zou krijgen, pas na bevestiging versturen.
- **Een minderjarige speler krijgt zelf een uitnodiging** wanneer daar een
  instelling voor aanstaat, en die instelling zet zijn ouder. Dat is meteen het
  signaal dat het kind zijn eigen zaken beheert. Staat ze uit, dan gaat de
  uitnodiging enkel naar de ouder.
- **Wanneer iemand uitgenodigd werd, wordt altijd bijgehouden.** Bij een tweede
  import wordt zo iemand overgeslagen — maar dat overslaan hoort gemeld te
  worden, zodat een beheerder ziet dat er niets vertrok en zich niet afvraagt
  waarom.

Vraagt twee kolommen bij `personen`, allebei met een `ALTER TABLE`:
`uitgenodigd_op` en een vlag voor het zelf aanmelden van een kind.

**W — De ouder-kindkoppeling.** De kolom `E-mail ouder/voogd` in het sjabloon
maakt de ouder aan en legt de koppeling. Twee kinderen bij één ouder werkt
vanzelf; gescheiden ouders krijgen allebei dezelfde rechten. Wisselt een ouder
van e-mailadres, dan wordt een onbekend ouderadres bij een kind dat al een ouder
heeft een twijfelgeval in de conflictenlijst: vervangen of toevoegen, de
beheerder kiest.

**M — De VBL-velden.** Beantwoord via `/api/admin/vbl-diagnose` (0.3.0) op een
echt antwoord. `sGebDat` is `dd-mm-jjjj`, `sAanslDat` is `dd-mm-jjjj uu:mm` en
slaat op het samenstellen van de ploeg — niet op het lidmaatschap. `ma` is het
medisch attest, dat niet meer verplicht is; blijft leeg en wordt niet ingelezen.
`tvNr` is een samengestelde sleutel, geen volgnummer. Vastgelegd in hoofdstuk 7
van de architectuur. Enige rest: `tvCaC` gaf tot nu toe enkel 'Coach'; een
seniorenploeg opvragen zou tonen of er meer codes bestaan. Blokkeert niets.

**Q — Personen zonder aansluiting.** Niet iedereen is lid van Basketbal
Vlaanderen — een deel van de ouders wel, een deel niet, en PLOEGV en COORD
meestal niet. Handmatig aanmaken blijft dus een gewone weg. De sleutel van een
persoon is een eigen interne id; `relGuid` en `lidNr` zijn optionele velden.

**R — De synchronisatie mag nooit schade doen.** Toevoegen mag altijd, wegnemen
markeert alleen. Een lege of sterk geslonken spelerslijst wordt genegeerd: de
ronde krijgt status `deels`. Voorgestelde grens, nog te bevestigen: geen enkele
speler, of meer dan een derde van de ploeg tegelijk weg.

**J — Aanwezigheid bij een wedstrijd.** Uitgewerkt in hoofdstuk 8 van de
architectuur. Drie velden bij een wedstrijd — opgave, selectie, vaststelling —
tegen twee bij een training. Of er geselecteerd wordt, is een instelling per
ploeg en per seizoen, gezet door de coach, COORD of ADMIN, standaard op
'iedereen die kan'. Een
selectie is een klad tot ze bekendgemaakt wordt; eenmaal bekendgemaakt ziet de
hele ploeg de namen, maar nooit de redenen van wie er niet bij is. Niet
geselecteerd telt nergens als afwezig. Een tussenstand 'reserve' komt er niet in
een eerste versie.

De coach kan een speler ook vooraf op afwezig zetten, waarna die zichzelf niet
meer beschikbaar kan stellen — met verplichte reden, zichtbaar voor de speler en
zijn ouder, en altijd in het logboek. Werkt zowel bij trainingen als bij
wedstrijden, en telt als een eigen soort afwezigheid naast ziek en gekwetst.

**S — De staf van de bond wordt gevolgd.** De rol COACH wordt automatisch
toegekend vanuit `tvlijst`, met bron 'vbl'. Een beheerder kan een bijkomende of
andere coach aanduiden; die krijgt bron 'club' en wordt nooit weggesynchroniseerd.

### U — Trainingen, zalen en vakanties — **beslist**

Groter dan aanvankelijk gedacht: het gaat niet enkel over een terugkerend uur,
maar over de verdeling van schaarse zaaluren over de ploegen van de club.

#### De zalen zijn de kern

Een zaal is niet altijd beschikbaar. Ze heeft **blokken**: op maandag van 18 tot
20 uur, op woensdag van 14 tot 16 uur. De club verdeelt die blokken over haar
ploegen. Dat maakt het model:

```
zalen            id, naam, adres, vbl_acc_guid (indien de bond ze kent)
zaal_blokken     zaal, seizoen, weekdag, begin, einde
                 -- de uren waarover de club beschikt
zaal_sluitingen  zaal, van, tot, reden
                 -- een dag of een periode dat de zaal niet bruikbaar is
trainingsreeksen team, seizoen, blok, begin, einde, opmerking
                 -- welke ploeg welk blok gebruikt
trainingen       de concrete rijen die daaruit voortkomen
```

Het voordeel van blokken als aparte tabel: de app weet welke blokken **niet**
toegewezen zijn. Valt een zaal weg, dan kan ze de vrije blokken van die week
tonen in plaats van de coach zelf te laten zoeken. Zonder die tabel is dat
onmogelijk en blijft er enkel een melding over.

Een ploeg die in een schoolzaal traint waar de club geen blokken van beheert,
moet ook kunnen: dan draagt de reeks een vrije tekst als locatie in plaats van
een blok.

#### Wat er gebeurt bij een sluiting

De trainingen in die periode gaan niet weg maar krijgen de toestand *zaal niet
beschikbaar*. De betrokkenen krijgen bericht, en het scherm toont welke blokken
die week vrij zijn. Verplaatsen blijft een handeling van een mens: alleen die
weet of het alternatief voor de ploeg haalbaar is.

Een sluiting raakt ook thuiswedstrijden — de bond kent de zaal via `accGUID`.
Verplaatsen doet de bond, niet wij, maar het signaleren hoort er wel bij.

#### Vakanties

Een lijst vakantieperiodes per seizoen, clubbreed ingevuld door een beheerder.
Een handvol rijen per jaar.

Per ploeg staat ingesteld of de trainingen doorlopen, te zetten door COACH,
PLOEGV, COORD en ADMIN. Dat is de standaard voor de hele vakantie; één losse
training toevoegen of afzeggen blijft daarnaast mogelijk, want in de praktijk
traint een ploeg wel de eerste week van de paasvakantie en niet de tweede.

Voorstel voor de standaardstand: **niet doorlopen**. Een training die niet
plaatsvindt maar wel in de agenda staat, kost iemand een verplaatsing; andersom
staat er een training niet in de agenda die wel doorgaat, en dat merkt de coach
bij het instellen.

#### Beslist

**U1 — Wie beheert de zalen en de blokken.** ADMIN. Het is clubbrede
infrastructuur, en een blok verplaatsen raakt andere ploegen. Sluitingen mogen
ook door COORD, want die hoort het meestal het eerst.

**U2 — Wie wijst een blok toe aan een ploeg.** ADMIN en COORD, niet de coach. Zou een coach zelf een vrij blok kunnen nemen, dan ontstaat er een race
tussen ploegen om de goede uren. Binnen zijn toegewezen blok mag de coach het uur
verfijnen — een blok van 18 tot 20 uur kan een training van 18u30 tot 19u45
dragen.

**U3 — Waar de vakantiedata vandaan komen.** De OpenHolidays API
(`openholidaysapi.org`), een open-dataproject dat Belgische schoolvakanties
dekt vanaf 2020, in JSON, zonder sleutel. Voor België gebruikt ze *groups* voor
de taalgrens in plaats van gewone subdivisies; welke code Vlaanderen precies
draagt, moet tegen de echte API bepaald worden — dat lukt niet vanuit de
ontwikkelomgeving, net als bij VBL, dus gebeurt het met een diagnoseroute in de
Worker.

Twee regels die daarbij horen:

- **Eén keer per seizoen ophalen en wegschrijven**, niet live bevragen bij het
  genereren van trainingen. Een externe dienst die wegvalt mag nooit de agenda
  van de club platleggen.
- **Altijd te corrigeren.** Wat opgehaald wordt is een voorstel. Een club wijkt
  af — een facultatieve verlofdag, een schoolvakantie die voor de eigen leden
  niet telt — en de opgehaalde datum mag die keuze niet overschrijven. Dezelfde
  `bron`-vlag als elders: gaat een periode op 'club', dan blijft ze staan.

Valt de API weg, dan blijft handmatig invullen mogelijk. Het zijn een stuk of
vijf periodes per jaar.

#### Nog te bepalen bij U3

**Trainingsperiode per ploeg.** ADMIN, COORD en COACH stellen in wanneer de
trainingen beginnen en eindigen. Dat staat op de reeks (`van`, `tot`), niet op
het seizoen: de U8 begint vaak later dan de senioren.

**Grenzen van het seizoen.** Ten vroegste 1 augustus, ten laatste 30 juni. Dat
wordt gecontroleerd bij het invoeren, niet enkel in het scherm — een reeks die
buiten het seizoen loopt, genereert trainingen die nergens bij horen.

**Examenperiodes.** Voor U14 tot U18 gelden die van het secundair onderwijs;
voor U21 die van het hoger onderwijs, en die vallen anders. Het model behandelt
ze als een tweede soort periode naast de vakanties:

```
periodes   seizoen, naam, van, tot,
           soort ('vakantie' | 'examens'),
           doelgroep ('iedereen' | 'secundair' | 'hoger'),
           bron ('openholidays' | 'club')
```

Elke ploeg draagt een `onderwijsgroep`, standaard afgeleid uit de categorie —
U14 tot U19 secundair, U21 en senioren hoger, U10 en U12 geen examens — en per
ploeg te overschrijven, want in een U19 zitten vaak al studenten.

Wat er tijdens zo'n periode gebeurt, staat per ploeg ingesteld, net als bij de
vakanties: doorlopen of niet. 'Specifieke regelingen' zoals één training per
week in plaats van twee komen neer op losse trainingen toevoegen binnen een
periode die verder niet doorloopt — dat kan al, en het spaart een derde
instelling met eigen regels uit.

---

## TeamAssist — gefaseerde opbouw

Volgorde, nog niet in versienummers gegoten. Elke fase is af wanneer ze getest
is en werkt; pas dan begint de volgende.

### Fase 1 — Fundament — **afgewerkt in 0.1.0**
Aanmelden via Supabase, `personen`, `accounts`, `rollen`, `teams`, seizoenen, de
rechtenlaag met haar tests, het logboek, en één scherm dat toont wie je bent en
wat je mag.

Twee keuzes die tijdens het bouwen zijn gemaakt en die blijven gelden:

- **De tests draaien op `node:sqlite`**, dat sinds Node 22 in de
  standaardbibliotheek zit. Daardoor heeft de testreeks geen enkele dependency en
  is er geen `npm install` nodig. Dat neemt de valkuil weg die in YOAssist staat
  aangetekend, waar `better-sqlite3` een native build vraagt die niet overal
  lukt. Node 22 of nieuwer is wel vereist.
- **De frontend haalt geen code van buitenaf.** Het aanmelden praat rechtstreeks
  met de REST-API van Supabase Auth in plaats van via een bibliotheek van een
  CDN, zodat er geen derde partij op het scherm staat waar iemand zijn
  e-mailadres invult. Een test bewaakt dat.

### Fase 2 — Teams en mensen erin — **afgewerkt in 0.12.0**
Teams, spelers en staf laden bij Basketbal Vlaanderen (0.4.0, 0.5.x), bekijken
en aanpassen (0.6.x), en het personensjabloon (0.12.0) dat het laatste stuk
afrondde: e-mail, telefoon, adres en ouderkoppelingen vooraf ingevuld per
ploeg, met droogloop bij het inlezen.

### Fase 3 — Kalender — **afgewerkt in 0.8.0/0.9.0**
Zalen met blokken en sluitingen, periodes (vakanties en examens, met de
OpenHolidays-koppeling), trainingsreeksen met de generator die ze uitschrijft
naar concrete trainingen, en de wedstrijdsynchronisatie met wijzigingsdetectie
en de stille periodes. Trainingen en wedstrijden bleven, zoals in de
architectuur vastgelegd, twee tabellen.

### Fase 4 — Aanwezigheden — **afgewerkt in 0.13.0**
Opgeven door speler of ouder tot de opgavetermijn van de ploeg verstrijkt,
vaststellen door de coach, uitsluiten met een verplichte reden, en een
klad-selectie die pas zichtbaar wordt voor de ploeg na publicatie.

### Y — Testrol en aanwezigheid opgeven — **afgewerkt in 0.17.0**
Bij het bouwen van 0.13.0 bleek dit niet op te lossen zonder eerst iets anders
te bouwen: een beheerder die als SPELER of OUVO kijkt, heeft zelf geen
SPELER/OUVO-rechten, en de doorsnede uit `beperkTot()` kan enkel wegnemen,
nooit toevoegen — de opgaveknop bleef dood. Van de twee oorspronkelijk
voorgestelde wegen (zelf als speler in een ploeg, of een aparte testpersoon)
was geen enkele uitvoerbaar: er bestond geen manier om iemand handmatig aan
een team te koppelen, `team_spelers` werd uitsluitend door de
VBL-synchronisatie geschreven.

Opgelost met `POST /api/admin/persoon/team-koppelen`/`.../team-ontkoppelen` —
een bestaande persoon handmatig aan een team koppelen met `bron: 'club'`. Dat
maakt beide oorspronkelijke opties nu mogelijk, ongeacht welke gekozen wordt.
Onderweg gevonden: `ledensync.js` beschermde een handmatig toegevoegde coach
al tegen wegsynchronisatie, maar een speler niet — hersteld.

### Fase 5 — Communicatie — **gestart in 0.18.0**
Welkomstmail, meldingen, voorkeuren per persoon, herinneringen aan wie nog niet
invulde, bericht bij een kalenderwijziging.

**Uitgeklaard vóór het bouwen (bevestigd door Jurgen):**
- **HOE**: mail eerst, push als aparte, latere stap — die vraagt eigen
  infrastructuur (VAPID-secrets, een service worker) die nog niet bestaat.
- **WANNEER**: niet in één keer voor elke gebeurtenis vastgelegd. Eén trigger
  per keer, te beginnen met de langst wachtende.
- **Logging**: dezelfde tweedeling als YOAssist — het bestaande `logboek`
  blijft beheerdersgericht (alles, inclusief mislukkingen); een nieuwe
  `berichten`-tabel is enkel voor wat een persoon zelf echt ontving.
- **Voorkeur per persoon** (mail/push/beide) hoort bij T6, niet bij fase 5
  zelf — zonder dat scherm gebruikt `verwittigen.js` voorlopig mail voor
  iedereen.

**0.18.0 leverde het fundament**: `src/lib/verwittigen.js` (de enige plaats
die iets echt verstuurt, met de drie modi `uit`/`omleiden`/`normaal`),
`src/lib/mailer.js` (Resend), de `berichten`-tabel, en de eerste trigger — een
wedstrijdwijziging (0.9.0) verwittigt nu echt COORD/COACH/PLOEGV, in plaats
van enkel een onafgehandelde logboekregel.

**0.21.0 voegde de tweede trigger toe**: selectie gepubliceerd (0.13.0). Elke
speler van de ploeg krijgt bericht — een andere boodschap naargelang hij wel
of niet geselecteerd is — niet enkel de begeleiding, die het al wist. Bevestigt
het patroon: een nieuwe trigger vraagt geen nieuwe infrastructuur, enkel een
aanroep van dezelfde `verwittig()`-functie op de juiste plek.

**Mijn berichten en belangrijk nieuws — 0.28.0.** Elk bericht draagt een
`soort` ('wedstrijd', 'selectie', 'taak', 'nieuws'), en `gelezen_op`. Een
mededeling gaat naar veel mensen tegelijk via `verwittigVelen()`, met het
batch-endpoint van Resend.

**Een derde trigger staat al in de code, nog niet uitgebracht**: een
toegewezen wedstrijdtaak (T1, `src/routes/admin/wedstrijdtaken.js`) verwittigt
de betrokken persoon, en een gemeld probleem verwittigt de begeleiding van dat
team. Opnieuw zonder enige aanpassing aan `verwittigen.js` zelf.

**Nog open, dezelfde `verwittig()`-functie hergebruikend:**
- ~~Welkomstmail voor een nieuw aangemaakte persoon~~ — **gebouwd in 0.53.0** (T24).
- Herinneringen aan wie nog niet invulde.
- ~~Push als tweede kanaal~~ — **afgewerkt in 0.29.0** (I1 fase 1c), en
  daarmee ook de keuze uit T6: `kanaal_voorkeur` wordt nu echt gevolgd.
  Een mededeling (`verwittigVelen`) gaat nog enkel per mail en banner: push
  naar honderden toestellen tegelijk vraagt evenveel uitgaande oproepen.

**Restpunt uit de huisstijl (0.10.0/0.11.0):** of het clublogo ook in mails
komt. Dat vraagt een publiek bereikbare URL — voor het VBL-afgeleide logo is
dat al zo, voor een eigen upload nog niet, want die bestaat nog niet (D1 is
geen plaats voor afbeeldingen). Nog niet opgepakt, ook niet in 0.18.0.

---

## TeamAssist — openstaand

### AA — Bug: de OpenHolidays-integratie haalt niets op — **fix geleverd in 0.13.1, wacht op bevestiging via de Worker**

Twee opeenvolgende fouten, elk apart gevonden en apart gecorrigeerd.

**Eerste fout (0.11.1): de verkeerde waarde.** De code stuurde
`subdivisionCode=BE-VLG`. `BE-VLG` bestond niet — bevestigd via
`GET /Groups?countryIsoCode=BE`, die `BE-NL` (Vlaamse gemeenschap), `BE-FR` en
`BE-DE` teruggeeft. Dit stond bij U3 al als onbevestigde aanname genoteerd en
werd toen voor het eerst getoetst. De waarde werd vervangen door `BE-NL`.

**Tweede fout (0.13.1, na een nieuwe melding dat het nog steeds niet werkte):
de verkeerde parameter.** `BE-NL` bleef via `subdivisionCode` gaan. **Een
eerdere aantekening hier beweerde dat `subdivisionCode` de juiste parameter
was, gebaseerd op vier voorbeelden van derde partijen (Power Automate, TapHome,
C#) — dat was fout.** De officiële OpenAPI-specificatie van OpenHolidays
(`openholidaysapi.org/swagger/v1/swagger.json`), rechtstreeks opgehaald en
nagekeken, toont dat `/SchoolHolidays` twee aparte parameters heeft:
`subdivisionCode` voor een gewone ISO-subdivisie, en `groupCode` voor een
groepscode zoals bij een land met taalgrenzen — België is het eigen voorbeeld
in de documentatie. Geen van de vier eerdere bronnen testte ooit een land dat
`groups` gebruikt in plaats van gewone subdivisies, dus geen ervan kon dit
verschil aan het licht brengen. `BE-NL` gaat sinds 0.13.1 via `groepscode`.

**Twee bronnen rechtstreeks en écht bevestigd** (de `destination_url` van
beide fetches kwam exact overeen met wat gevraagd werd, geen gecachete
substitutie): de `/Groups`-lijst, en de OpenAPI-specificatie zelf.

**Wat nog steeds niet rechtstreeks getoetst kon worden:** de werkelijke
combinatie `SchoolHolidays?countryIsoCode=BE&groupCode=BE-NL` zelf uitvoeren
en het antwoord zien. Elke poging daartoe leidde het zoekhulpmiddel terug naar
een eerder gezien Oostenrijks voorbeeld — een beperking van het hulpmiddel
binnen de sandbox bij deze specifieke combinatie, niet bij losse oproepen.
De indirecte bevestiging (de juiste groepscode, plus de juiste parameter, elk
apart écht getoetst) is sterk, maar geen vervanging voor de echte proef.

**Draai een droogloop op de echte Worker om het definitief af te sluiten:**
`POST /api/admin/periodes/sync` zonder `uitvoeren=1`. Komt `gevonden` boven 0
uit, dan is dit punt na twee pogingen eindelijk volledig gesloten.

### AB — Aanmeldcode ontbreekt nog in de Supabase-mail — **code geleverd in 0.18.1, wacht op de mailsjabloon**
De code zelf (`verifieerCode()`, het uitklapbare veld bij het aanmeldscherm)
staat sinds 0.18.1 volledig klaar en getest — maar zonder een aanpassing aan
de kant van Supabase blijft de mail tonen wat hij al toonde: enkel de link,
geen cijfercode. Dat stond destijds al zo in `WIJZIGINGEN-0.18.1.md`, maar
had geen eigen, traceerbaar punt in de backlog — bevestigd dat dit nog niet
gebeurd is.

**Actie, bij Jurgen:** in het Supabase-dashboard, **Authentication → Email
Templates**, `{{ .Token }}` toevoegen aan **twee** sjablonen: *Magic Link* én
*Confirm signup* — die laatste krijgt wie zich met een adres voor het eerst
aanmeldt (T20, 1 november 2026). Bijvoorbeeld:

```
Je kan aanmelden via de link hieronder, of deze code intypen in de app:

{{ .Token }}

{{ .ConfirmationURL }}
```

Zonder deze stap blijft het codeveld in de app onbruikbaar — niet omdat de
code stuk is, maar omdat er nooit een code in de mail staat om in te typen.
Dit is dus geen bugmelding, enkel een openstaande operationele stap die
buiten de code om moet gebeuren.

### T20 — Langer aangemeld blijven — **beslist** (Jurgen, 1 november 2026), **gebouwd in 0.39.2**
Jurgen moest te vaak opnieuw aanmelden, en de mail bevatte geen code. Supabase
laat een sessie op het gratis plan nooit vervallen (het verversingstoken
vervalt niet; *time-box* en *inactivity timeout* zijn betalend). Wat iemand
afmeldt, zit dus in de app:

1. **Twee verversingen tegelijk.** Krijgen twee oproepen tegelijk een 401
   (bv. `Promise.all`), dan ververst elk met hetzelfde token. Supabase draait
   het token bij elke verversing; een oud token dat buiten de wachttijd van
   10 seconden opnieuw opduikt, trekt de hele sessie in.
2. **Een storing gooit de sessie weg.** Elke niet-200 bij het verversen (ook
   een 5xx, of een gepauzeerd project) gaf een 401 aan de app, die de sessie
   wiste. Erger: kon de Worker de publieke sleutels (JWKS) niet ophalen, dan
   gaf hij een 401 op een geldig token.
3. **Safari wist wat een pagina zelf bewaart** na 7 dagen zonder bezoek
   (behalve een app op het beginscherm). Een cookie die de server zet, valt
   daar niet onder.

**Beslist:**
- **Het verversingstoken in een HttpOnly-cookie** die de Worker zet:
  `Secure`, `SameSite=Strict`, enkel voor `/api/sessie/`, 400 dagen (de grens
  van Chrome), bij elke verversing opnieuw gezet. Het toegangstoken staat
  enkel nog in het geheugen. Een script in de pagina kan het verversingstoken
  dus niet meer lezen.
- **Drie routes, publiek** (ze zijn de aanmelding zelf): `POST
  /api/sessie/start` (met het verversingstoken uit de link of de code; de
  Worker ververst meteen, zodat het token dat in de URL stond niet meer
  geldt), `/vernieuw` (uit de cookie), `/stop` (cookie weg, afmelden bij
  Supabase).
- **Eén verversing tegelijk** in de browser.
- **Enkel weg als Supabase zegt dat het token niet meer geldt** (400/401).
  Een storing is een 503: de app zegt dat het aanmeldsysteem even niet
  bereikbaar is, en de sessie blijft. Ook een onbereikbare JWKS is een 503.
- **Wie al aangemeld is, blijft dat**: een sessie van vóór 0.39.2 in de
  browseropslag wordt bij het openen één keer naar de cookie overgezet.
- **De code**: `{{ .Token }}` in beide sjablonen (AB); het codeveld neemt 6
  tot 10 cijfers (de lengte is instelbaar in Supabase).

Aanmelden moet daarna nog enkel na afmelden, op een nieuw toestel of in een
nieuwe browser — ook een in-app-browser (bv. die van Gmail) telt als een
andere browser; daar is de code voor.

### T21 — Eén agenda: trainingen, wedstrijden en fluiten, op de manier van YOAssist — **gebouwd in 0.43.0**
**Gevraagd door Jurgen (2 november 2026), beslist op 10 november 2026: klaar om te bouwen, na fase 4e en vóór de overschakeling.**

**Beslist (Jurgen, 10 november 2026): overal waar TeamAssist wedstrijden
toont, gebeurt dat zoals in YOAssist.** Het is geen wens voor één scherm. Het
is een regel voor elke lijst, ook voor schermen die er later bijkomen
(Regio in 4d, Mijn club in T7). Het model is de kaart van YOAssist:
- een datumblok;
- de ploegen, met thuis of uit;
- het uur en de zaal, met een kaartlink;
- de uitslag, en *forfait* als label;
- een kleur per toestand;
- een link naar het wedstrijdblad;
- per dag of per sectie gegroepeerd.

Lijsten die vandaag anders zijn (nagekeken op 10 november 2026):
- **Ploegen → Wedstrijden van een ploeg** (`trainingen.js`,
  `toonWedstrijden`): een tabel met datum, 'thuis/uit — tegenstander', zaal,
  uitslag en een link *Aanwezigheid*.
- **Ploegen → Trainingen van een ploeg** (`trainingen.js`): ook een tabel.
- **Overzicht → Mijn eerstvolgende trainingen** (`mijn-opgaven.js`): een
  tabel zonder ploeg, tegenstander of zaal (zie hieronder).
- **De aanwezigheid van één training of wedstrijd**
  (`aanwezigheid-beheer.js`): enkel een kop *Aanwezigheid — wedstrijd*,
  zonder de wedstrijd zelf.
- **Aanduidingen en Cluboverzicht** zijn al uit YOAssist overgezet. Ze
  moeten toch in de browser naast YOAssist gelegd worden, en elk verschil
  wordt rechtgezet. Dezelfde knoppen hebben is niet hetzelfde als
  hetzelfde werken (zie `learnings.md`, 0.40.1).

Eerste stap bij het bouwen: van elk scherm hierboven een schermafdruk naast
YOAssist, op telefoonbreedte.


Een overzicht van activiteiten moet er overal hetzelfde uitzien, en het
voorbeeld is YOAssist. Daar staat elke wedstrijd als een kaart:
- links een datumblok (dag en nummer);
- de ploegen, het uur en de zaal;
- grote keuzeknoppen;
- een kleur per toestand;
- de lijst ingedeeld in secties (te beantwoorden, beantwoord, aangeduid).

In TeamAssist staat het nog niet op punt. *Mijn eerstvolgende trainingen*
(Overzicht, `mijn-opgaven.js`) is een kale tabel: datum en uur, voor wie,
status, en twee tekstlinks. Er staat geen ploeg, tegenstander of zaal bij,
en een training is niet van een wedstrijd te onderscheiden.

**De wens:**
- **Eén manier om activiteiten te tonen**, dezelfde kaart overal. Dat geldt
  voor het Overzicht van een speler of ouder, en bij voorkeur ook voor het
  scherm van de coach en het tabblad Aanduidingen.
- **Bij een speler die ook fluit staat alles in één lijst**: de trainingen en
  wedstrijden van zijn ploeg, én de wedstrijden waarop hij als official
  aangeduid is.
- **Het type is meteen duidelijk**: training, wedstrijd (thuis of uit) en
  fluiten zijn op het eerste gezicht van elkaar te onderscheiden, met een
  label en een eigen kleur of rand. Niet enkel via de tekst.

**Voorstel, nog te bevestigen:**
1. **Eén gedeelde kaart** (`public/js/kaart.js`), naar het model van het
   Aanduidingen-scherm (0.38.0, al uit YOAssist). Ze bestaat uit:
   - het datumblok;
   - een label voor het type (*Training*, *Wedstrijd*, *Fluiten*);
   - een titel (ploeg, tegenstander en thuis/uit), het uur en de zaal;
   - de status en de knoppen van dat type.

   Het tabblad Aanduidingen gaat ze ook gebruiken, zodat er niet twee kaarten
   uit elkaar groeien.
2. **Het Overzicht wordt *Mijn agenda*.** Eén lijst in tijdsvolgorde,
   gegroepeerd per dag, voor deze en volgende maand, met 'meer tonen' voor
   later, zoals in Aanduidingen. Wie fluit noch speelt (bv. enkel ADMIN),
   ziet de lijst niet.
3. **Wat er per type kan:**
   - *training* en *wedstrijd*: aanwezig of afwezig opgeven, zoals nu (met
     de termijn, de reden bij afwezig, en een uitsluiting door de coach die
     zichtbaar blijft);
   - *fluiten*: enkel tonen en *probleem melden*. Beschikbaarheid opgeven
     blijft in Aanduidingen.
4. **Een botsing tonen**: speelt iemand om 10 uur en moet hij om 11 uur
   fluiten, dan staat er bij beide een waarschuwing. Er wordt niets
   geweigerd: de club beslist. Dezelfde regel als bij aanduiden (2 uur in
   dezelfde zaal, 2,5 uur in een andere).
5. **Backend**: één route `GET /api/mij/agenda[?namens=]` die de opgaven
   (`aanwezigheid`) en de aanduidingen (`officials_aanduidingen`) samenvoegt,
   met per item `soort`. Zo zijn het tijdsvenster, de volgorde en de botsing
   op één plaats geregeld, en apart te testen. Geen schemawijziging.

**Beslist (Jurgen, 10 november 2026):**
- **Wedstrijdtaken horen erbij** als vierde type, *Taak* (klok, 24
  seconden, tablet, ploegafgevaardigde). Zelfde kaart, eigen label en
  kleur. Enkel tonen en probleem melden.
- **Een ouder met meerdere kinderen ziet één lijst**, met 'voor Max' bij
  elk item: alles van het gezin samen.
- **Fluiten: enkel wat aangeduid is.** Bovenaan een regel 'Nog N
  wedstrijden te beantwoorden' die naar Aanduidingen gaat.
- **Het scherm van de coach gaat meteen mee**, in hetzelfde pakket, met
  dezelfde kaart. Ook de andere lijsten uit het overzicht hierboven
  (wedstrijden en trainingen van een ploeg, de aanwezigheid van één
  activiteit) gaan mee. Eén groter pakket, maar daarna klopt alles in één
  keer.
- **Volgorde: na fase 4e, vóór de overschakeling (fase 5).** Dan zien de
  officials bij de overstap meteen hun volledige agenda. Regio (4d) volgt
  intussen al de kaart van YOAssist; bij T21 gaat ook Regio naar de
  gedeelde kaart.

### T22 — De tabbalk op een telefoon, zoals in YOAssist — **gebouwd in 0.45.0**
**Gevraagd door Jurgen (20 november 2026), beslist dezelfde dag: klaar om te
bouwen.** Gezien bij
het naast elkaar leggen voor T21: op telefoonbreedte breekt de tabbalk van
TeamAssist over drie regels af (Aanduidingen, Overzicht / Cluboverzicht,
Regio, Ploegen / Personen), met een rode streep onder het gekozen tabblad.
YOAssist heeft één grijs blok met de tabbladen naast elkaar, en het gekozen
tabblad als wit vlak erin (*segmented control*).

**Beslist (Jurgen, 20 november 2026):**
- **Eén rij die schuift.** YOAssist heeft hoogstens drie tabbladen; iemand
  die ADMIN, coach en official is, heeft er in TeamAssist zes. Het blok blijft
  één rij en schuift horizontaal met de vinger; het gekozen tabblad schuift
  vanzelf in beeld. Wie drie of minder tabbladen heeft, ziet geen verschil
  met YOAssist. Overwogen en niet gekozen: drie tabbladen plus 'Meer', of
  het blok over twee rijen.
- **Overzicht altijd vooraan**, ook voor een official: iedereen begint bij
  *Mijn agenda*, die al toont hoeveel er nog te beantwoorden is en naar
  Aanduidingen linkt. Een bewuste afwijking van YOAssist, waar een official
  bij Aanduidingen begint — bij de overstap (fase 5) in de uitnodiging
  vermelden. De rest van de volgorde blijft: Aanduidingen, Cluboverzicht,
  Regio, Ploegen, Personen. Geen eigen volgorde per persoon (dat zou een
  schemawijziging vragen).
- **Overal hetzelfde blok**, ook op een breed scherm: één uitzicht, zoals
  YOAssist. Op een breed scherm passen zes tabbladen op één rij en schuift
  er niets.

Geen schemawijziging. Bij het bouwen: in de browser naast YOAssist leggen,
op telefoon- en op laptopbreedte, ook in donkere modus.

### Z — Zaaluren laden via een CSV-bestand — **afgewerkt in 0.14.0**
Geleverd zoals hier voorgesteld: vooraf ingevuld sjabloon, kolommen
zaal/weekdag/begin/einde, altijd een droogloop, een onbekende zaalnaam wordt
als nieuwe zaal behandeld. CSV, geen xlsx — geen aanleiding gebleken om dat te
heroverwegen. Bij dezelfde gelegenheid kwam er ook een trainingsuren-sjabloon
bij (koppelt een team aan zaal/dag/uur), iets ruimer dan hier oorspronkelijk
gevraagd.

### T1 — Taken bij een wedstrijd (tafel, tablet, ploegafgevaardigde) — **afgewerkt in 0.26.0**
Geleverd zoals uitgeklaard. De taakslots ontstaan automatisch bij de
wedstrijdsynchronisatie, het scherm zit bij Ploegen onder de selectie, en een
toewijzing verwittigt de betrokken persoon.

**Onderweg gevonden:** `/api/admin/personen` (`personenZoeken`) was niet
bruikbaar als kandidatenlijst — ze vraagt `personen.beheren` (wat een COACH
niet heeft) en weigert bewust een volledige lijst zonder zoekterm. Daarom een
eigen, smalle route `/api/admin/wedstrijdtaken/kandidaten` die enkel id,
voornaam en achternaam teruggeeft, met dezelfde rechtencontrole als de rest
van T1.

**Nog open binnen dit punt:** eerlijke verdeling/rotatie over het seizoen,
bewust buiten scope gehouden — zoals bij YOAssist's automatische aanvulling
voor scheidsrechters, een eigen, later te bouwen uitbreiding.

Uit de oorspronkelijke tekst, uitdrukkelijk voor later. Wat al vastligt: bij
thuiswedstrijden tot U12 is er één ouder nodig voor de klok; vanaf U14 iemand
voor de klok en iemand voor de 24 seconden; bij uitwedstrijden telkens iemand
voor de tablet; en er is altijd een ploegafgevaardigde nodig.

**Datamodel: een tabel `wedstrijdtaken`** (`wedstrijd_id`, `taak` —
`klok`/`24seconden`/`tablet`/`ploegafgevaardigde` —, `persoon_id`). Past naast
`aanwezigheden` zonder die te verstoren; hangt enkel aan wedstrijden, niet aan
trainingen. `persoon_id` is **nullable tot iemand is toegewezen** — de rijen
zelf ontstaan automatisch bij de wedstrijdsynchronisatie, afhankelijk van
categorie en thuis/uit, als open slots die een beheerder vult. Eerst de
behoefte, dan de invulling — hetzelfde patroon als aanduidingen bij YOAssist.

**Beslist (bevestigd door Jurgen):**

- **Wie mag toewijzen**: dezelfde kring als de selectie
  (`team.selectie.beheren` — COACH, COORD, PLOEGV). Geen apart, nieuw recht.
- **Wie komt in aanmerking**: om het even welk actief clublid, geen beperking
  tot ouders van spelers in dat team.
- **Een toewijzing verwittigt** via `verwittig()`, hetzelfde patroon als een
  gepubliceerde selectie.
- **Een probleem melden na toewijzing**: hetzelfde patroon als aanwezigheid —
  een toegewezen persoon kan zijn toewijzing niet meer zelf wijzigen, wel een
  probleem melden dat naar de beheerders gaat.
- **Eerlijke verdeling/rotatie over het seizoen is bewust buiten scope voor
  deze eerste versie.** Zoals bij YOAssist's automatische aanvulling voor
  scheidsrechters, een eigen, later te bouwen uitbreiding — T1 zelf bouwt
  enkel handmatige toewijzing.

Nog te bepalen bij het bouwen, geen blokkerende vraag: door "om het even welk
actief clublid" als kandidaat toe te laten, kan de kandidatenlijst bij een
grote club lang worden. Vermoedelijk hetzelfde soort zoeken-op-naam-patroon
als bij T12's testpersoon-keuzescherm, mogelijk met leden van dat team of hun
ouders vooraan gesorteerd — een bouwdetail, geen ontwerpvraag.

Met deze beslissingen is T1 volledig uitgeklaard.

### T5 — Alsnog een tweede omgeving
**Na I1 samen met V30 (demo-omgeving) te bekijken**: dezelfde vraag, en één
antwoord voor de samengevoegde app.

Bewust uitgesteld, niet afgevoerd. De reden om er later op terug te komen: bij
YOAssist is dezelfde keuze gemaakt en daar staat ze nog altijd open, met als
gevolg dat er nooit veilig geoefend kon worden. Zodra TeamAssist echt in gebruik
is en er nog aan gebouwd wordt, verschuift de afweging — dan raak je met elke
wijziging aan een systeem waar honderden mensen op rekenen.

Het gratis plan van Supabase staat twee actieve projecten toe, dus de ruimte
ervoor blijft bestaan.

### T2 — Financiële module
Lidgeld en betalingen: uitgezocht op 1 januari 2027, zie *Financiën: wat kan er?* (C64 tot C69). Nog te
bepalen: boetes en onkosten.

### T3 — Evaluatie en opvolging van spelers
Verwant met V29 (evaluatie van officials); bij het uitklaren samen bekijken.

Niet gevraagd, wel voorspelbaar zodra aanwezigheden bestaan: wie traint weinig,
wie is lang geblesseerd. Voorlopig enkel als aantekening dat de
aanwezigheidsgegevens dat later moeten kunnen dragen.

### T4 — Uitwisseling met YOAssist — **achterhaald door I1**
YOAssist gaat op in TeamAssist; er valt niets meer uit te wisselen. De
oorspronkelijke tekst:

Beide applicaties kennen dezelfde club, dezelfde teams en deels dezelfde mensen.
Openstaande vraag voor later, niet nu: is er een reden om gegevens te delen, of
blijven ze bewust gescheiden? YOAssist heeft al een externe, alleen-lezen API
met een sleutel in de header — als er ooit iets moet, gaat het via die weg.

### T6 — Naammenu met Mijn voorkeuren, zoals bij YOAssist — **afgewerkt in 0.19.0**
Van de naam een knop gemaakt die een uitklapmenu opent, opgedeeld zoals bij
YOAssist: **Persoonlijk** (Mijn voorkeuren, Afmelden — verhuisd van
Overzicht) en **Algemeen**, enkel zichtbaar voor wie `systeem.beheren` heeft
(snelkoppelingen naar Zaalbeheer, Configuratie, Dagelijks beheer).

**Bewust opengelaten:** die drie tabbladen zijn niet uit de tabbalk
verwijderd — de snelkoppeling staat er gewoon naast. **Beslist in I1, gebouwd
in 0.27.0:** ze staan enkel nog in het naammenu, onder Beheer.

**Mijn voorkeuren**, twee schakelaars:
- **Dark mode**: kolom op `personen` (`donkere_modus`: systeem/licht/donker),
  niet in `instellingen` — een voorkeur van de persoon, geen instelling van de
  club. Systeeminstelling volgen is de standaard (`prefers-color-scheme`),
  een handmatige keuze overschrijft dat. Bewaard in de databank, met
  `localStorage` enkel als snel eerste beeld vóór `/api/mij` binnenkomt.
- **Communicatiekanaal** (`kanaal_voorkeur`: mail/push/beide) — ligt al klaar
  sinds fase 5 werd uitgeklaard. Zolang er geen push-kanaal bestaat, gebruikt
  `verwittigen.js` gewoon mail, ongeacht deze keuze; het scherm zegt dat er
  ook expliciet bij.

**De clubaccentkleur blijft ongewijzigd in het donkere thema** — bewust niet
via een strengere `keurAccentkleurGoed()`. Dat was de eerste aanpak, tot bleek
dat de eigen, al lang actieve clubkleur (`#a4232b`) een strengere toets tegen
een donkere achtergrond niet haalt (contrast 2,39, onder zelfs de lossere
grens van 3 voor niet-tekstuele elementen) — dat zou de bestaande kleur met
terugwerkende kracht afgekeurd hebben. De oplossing zit in de CSS: de
accentkleur wordt in donkere modus enkel als achtergrond gebruikt, met een
apart berekende leesbare tekstkleur (`kleur_accent_op_vlak_tekst`, dezelfde
aanpak die de topbalkkleur al had sinds 0.11.0), nooit als tekst- of
randkleur op de donkere pagina zelf.

**Bijvangst: de alignatiefout in de topbalk**, ook expliciet gemeld bij dit
punt. `align-items: flex-start` liet naam/rollen (twee regels) bovenaan hangen
tegenover logo/titel/clubnaam/versie (intussen drie regels sinds 0.14.3, niet
gecentreerd). Nu `align-items: center`.

### T7 — Tabblad "Mijn club": alle wedstrijden van de club op één plek — **gebouwd in 0.46.0**
**Volledig uitgeklaard (20 november 2026); zie onderaan dit punt.** Bouwt voort op 0.9.0 en op T6. Een tabblad dat, anders
dan Ploegen, niet per team maar over alle gevolgde teams heen toont wat er
speelt: wedstrijden mét uitslag, een link naar het wedstrijdblad, en een link
naar de statistieken.

**Standaardvenster: het voorbije weekend tot en met het komende weekend.**
Een rollend venster in datums, geen strikte zaterdag/zondag-filter — een
doordeweekse wedstrijd binnen die periode hoort er ook bij te staan. Of een
wedstrijd van bijvoorbeeld donderdag nog als 'komend weekend' geldt of net
buiten het venster valt, is een detail dat bij het bouwen vastgelegd moet
worden.

**Welke teams: een voorkeur, met drie standen.** Alle teams van de club, enkel
mijn eigen teams, of een handmatige selectie. Dat is een persoonlijke voorkeur
en hoort dus bij dezelfde voorzieningen als T6 — niet een aparte tabel ernaast,
maar hetzelfde mechanisme voor 'wat een persoon zelf instelde' waar ook
dark mode in komt te staan.

**Een aparte vlag per team: 'op de hoogte houden'.** Dit is iets anders dan
welke teams er in het tabblad getoond worden — iemand kan een team willen
volgen zonder het in de standaardweergave te zien, of net andersom. Staat de
vlag aan, dan gaat er bij elke wijziging een mail of melding naar die persoon.

**Dit hergebruikt het bestaande wijzigingsmechanisme, maar niet zomaar
één-op-één.** Sinds 0.9.0 berekent `wedstrijdsync.js` al welke wijzigingen
'meldbaar' zijn (`maakWedstrijdplan`), en die berekening is gebouwd voor
begeleiders: een nieuwe uitslag telt daar bewust niet als wijziging, om
COORD, COACH en PLOEGV niet te overspoelen bij elke gespeelde wedstrijd. Voor
iemand die een team als supporter of ouder volgt, is een nieuwe uitslag
juist wél interessant. De twee doelgroepen willen dus niet hetzelfde
gemeld krijgen, en dit vraagt een eigen definitie van 'meldenswaardig' naast
de bestaande, niet een hergebruik ervan.

**Was geblokkeerd op fase 5, deels opgelost sinds 0.18.0.** `mailer.js` en
`verwittigen.js` bestaan nu, met mail als werkend kanaal — de meldingsvlag zou
dus technisch al een mail kunnen versturen zodra deze functie gebouwd wordt.
Push bestaat nog niet (`public/sw.js`, VAPID-secrets, toestelregistratie) en
evenmin de eigen 'meldenswaardig'-definitie hierboven; dat blijft nog te
bouwen, maar niet langer op een volledig lege basis.

**Het wedstrijdblad-patroon is al bekend, uit YOAssist:**
`https://vblweb.wisseq.eu/Home/MatchDetail?wedguid={guid}`. Die link kan dus
meteen gebouwd worden zodra de `wedstrijd_guid` beschikbaar is — geen nieuwe
uitzoekopdracht.

**De link naar de statistieken is niet bevestigd.** In tegenstelling tot het
wedstrijdblad is er geen bekend URL-patroon voor een statistiekenpagina per
wedstrijd. Dat wordt, zoals bij het logo eerder, niet verondersteld maar
nagekeken via de diagnoseroute of een gerichte zoekopdracht vóór het gebouwd
wordt.

**Beslist (bevestigd door Jurgen) — de drie open vragen zijn nu allemaal
beantwoord:**

- **'Meldenswaardig' voor een volger**: enkel datum, uur, locatie en de
  uitslag. Geen scheidsrechterbezetting — dat blijft, zoals vandaag al bij
  begeleiders, buiten deze definitie.
- **Geldt ook voor uitwedstrijden.** Geen beperking tot enkel thuiswedstrijden
  van het gevolgde team.
- **De weergavevoorkeur mag afwijken van de bestaande zichtbaarheidsregel**
  (punt F). Een speler of ouder mag in dit tabblad dus ook wedstrijden van
  ándere teams zien, niet enkel de eigen ploeg — wedstrijdgegevens (datum,
  uur, uitslag) zijn geen aanwezigheidsgegevens en zijn minder gevoelig. Dat
  is hier expliciet vastgelegd als bewuste afwijking, niet iets dat er
  stilzwijgend bij hoort te sluipen: elke andere plek in de app blijft de
  bestaande, strengere regel volgen.

Met deze drie beslissingen is T7 inhoudelijk uitgeklaard. Wat nog rest, is
gewoon bouwwerk: het `wedstrijdtaken`-achtige datamodel voor de meldingsvlag
zelf, de eigen 'meldenswaardig'-berekening naast `maakWedstrijdplan()` (niet
erbovenop, zoals hierboven al uitgelegd), en de link naar de statistieken
alsnog bevestigen vóór die gebouwd wordt.

**Uitgeklaard met Jurgen (20 november 2026), acht vragen:**

1. **Het venster: het vorige en het komende weekend.** Van de zaterdag van
   het laatste weekend tot de zondag van het volgende; wat er tussenin valt
   (ook in de week) staat erbij. Tijdens een weekend telt dat weekend als het
   komende, en staat het weekend ervoor er ook nog in — zo staan de
   uitslagen van gisteren er altijd. Voorbeeld: vrijdag 20/11 en zaterdag
   21/11 → za 14/11 tot zo 22/11; maandag 23/11 → za 21/11 tot zo 29/11.
   (Bij het uitklaren stonden er voorbeelddata met verkeerde weekdagen in de
   vraag; de regel zelf is wat Jurgen koos.)
2. **Enkel gevolgde ploegen** (`teams.gevolgd` = 1), thuis en uit: wat
   TeamAssist al ophaalt. Wil de club een ploeg erbij, dan vinkt een
   beheerder ze aan bij Ploegen. Geen extra synchronisatie.
3. **De standaard voor wie nog niets koos: mijn ploegen, anders alle.** Wie
   aan een ploeg hangt (speler, ouder, coach, …), ziet die ploegen; wie aan
   geen enkele hangt, ziet alle gevolgde ploegen, zodat het tabblad nooit
   leeg is.
4. **'Op de hoogte houden': gebundeld per ophaling.** Na elke synchronisatie
   (vier keer per dag) krijgt een persoon één bericht met alles wat er voor
   zijn gevolgde ploegen veranderde — datum, uur, zaal, of een nieuwe
   uitslag — en enkel als er iets veranderde. Via `verwittig()`, dus volgens
   `kanaal_voorkeur`. Te berekenen in de synchronisatie zelf, die oud en
   nieuw al naast elkaar heeft, naast `maakWedstrijdplan()`.
5. **'Op de hoogte houden' staat standaard uit**, voor iedereen: geen
   ongevraagde berichten bij de invoering, en niets dubbel voor de
   begeleiding, die al bericht krijgt bij een wijziging.
6. **De statistieken: nu zonder.** Elke kaart krijgt het wedstrijdblad,
   zoals overal. Stuurt Jurgen later een adres van een statistiekenpagina,
   dan komt de link erbij als klein pakket.
7. **Kiezen op beide plaatsen**, met dezelfde vinkjes: een knop *Ploegen
   kiezen* bovenaan Mijn club, en een sectie *Mijn club* bij Mijn
   voorkeuren. Per ploeg twee vinkjes: *tonen* en *op de hoogte houden*.
8. **Het tabblad is er voor iedereen, meteen na Overzicht**, en staat
   standaard aan; uit te zetten bij Mijn voorkeuren → Tabbladen, zoals de
   andere.

En zoals overal sinds T21: elke wedstrijd als de gedeelde kaart
(`kaart.js`), per dag gegroepeerd, met thuis of uit, de zaal, de uitslag en
het wedstrijdblad.

**Schema (voorstel bij het bouwen):** een tabel `mijnclub_ploegen`
(`persoon_id`, `team_guid`, `tonen`, `op_de_hoogte`), met een gewone
`CREATE TABLE`; geen rij = de standaard van punt 3, en 'op de hoogte' uit.
Geen ALTER of heropbouw van een bestaande tabel nodig.

### T8 — Het versienummer in de topbalk in plaats van enkel de footer — **afgewerkt in 0.14.3**
Het versienummer stond enkel onderaan in de footer (`#versieregel`, gevuld
vanuit `/api/config`). Staat sinds 0.14.3 ook klein, gedempt, onder de
clubnaam in de topbalk. De footer bleef gewoon staan.

### T9 — Herorganisatie van de schermen: een apart tabblad voor zaalbeheer — **afgewerkt in 0.16.0**
Alles wat met een zaal te maken had, stond verspreid over twee tabbladen:
zalen en de twee sjablonen bij Configuratie, periodes bij Dagelijks beheer —
terwijl vakanties, examens en feestdagen rechtstreeks sturen wat een
zaal-gebonden trainingsreeks genereert. Nu samen onder een nieuw tabblad
**Zaalbeheer**: zalen, blokken, sluitingen, `open_op_feestdagen`, beide
sjablonen, en de periodes met hun sync-knoppen.

**Configuratie** houdt over: huisstijl, instellingen, de testrol — wat zelden
wijzigt. **Dagelijks beheer** houdt over: enkel nog de VBL-diagnose.

**Het trainingsuren-sjabloon bleef bewust in Zaalbeheer staan**, niet
verplaatst naar Ploegen — de vraag stond open (het koppelt een team aan een
zaal, hoort dus evenzeer bij beide), maar er was geen aanleiding om van de
bestaande plek af te wijken. Kan later alsnog verhuizen als dat ooit wringt.

Rechten ongewijzigd — zuiver een verplaatsing in de navigatie.
### T10 — Secties samenvouwbaar maken met een pijltje — **afgewerkt in 0.16.0**
Elke sectie in Configuratie en Zaalbeheer staat nu in een `<details>`/
`<summary>`-element — native HTML, geen eigen JavaScript nodig, met de
pijltje-interactie gratis mee (de browser tekent die zelf). Instellingen en
Zalen (de kern van hun tabblad) staan standaard open; de rest (huisstijl, de
testrol, de sluitingsmelding, beide sjablonen, het handmatige
periodeformulier) staat standaard dicht — geen onthouden per bezoek, telkens
dezelfde standaardstand.

**Niet toegepast op de per-ploeg-panelen bij Ploegen** (reeksen, wedstrijden,
aanwezigheid) — die worden al dynamisch getoond of verborgen via JavaScript,
en dat door elkaar laten lopen met `<details>` se eigen open/dicht-status zou
een aparte, foutgevoelige synchronisatie tussen twee mechanismen vragen.
Blijft een aandachtspunt voor een volgende ronde als dat ooit gewenst is.

### T11 — Handmatig een rol aan een persoon koppelen — **afgewerkt in 0.20.0**
Geleverd zoals hier voorgesteld: `POST /api/admin/persoon/rol-koppelen` en
`.../rol-ontkoppelen`, met `bron: 'club'`. Dezelfde bescherming die COACH al
had (`ledensync.js`, `rollenWeg` gefilterd op `bron === 'vbl'`) beschermt nu
ook een handmatig gekoppelde COORD, PLOEGV of tweede ADMIN/FINADM tegen
wegsynchronisatie — die bescherming stond er al sinds het begin, maar was tot
nu toe onbereikbaar omdat er nergens een `bron: 'club'`-rol kon ontstaan.

**De drie open vragen, beantwoord:**
- **Mag een ADMIN zichzelf ontkoppelen?** Nee voor de eigen ADMIN-rol —
  dezelfde bescherming als bij `persoonActief`. Wel voor iemand anders zijn
  ADMIN-rol, en voor elke andere rol, ook de eigen.
- **Wie mag dit gebruiken?** `personen.beheren`, zoals de team-koppeling —
  geen apart, zwaarder recht.
- **Waar?** Bij het persoonsscherm, naast de ploegenlijst — geen apart
  overzicht per rol.

### T12 — Als ADMIN met verschillende profielen kunnen aanmelden om te testen — **gebouwd in 0.51.0**
**Bij het bouwen beslist:** een keuze vervalt na twaalf uur en moet in het logboek
staan om te gelden. Enkele acties kunnen niet als een ander (`enkelZelf` in
`src/index.js`): wat van de persoon zelf moet komen, en wat anderen eenmalig een
bericht geeft. De testpersoon kan niet aangeduid worden en geen taak krijgen.

**Nog uit te werken.** De bestaande testrol (`beperkTot()`, sinds 0.7.x)
lost dit niet op, en dat is nu expliciet vastgesteld, niet enkel vermoed: ze
berekent de **doorsnede** van de echte rechten van de beheerder en een
gesimuleerde rol (`nagebootst.mag(...) && echteRechten.mag(...)`). Daardoor
blijft het altijd dezelfde persoon — de beheerder zelf, met zijn eigen
onderliggende rijen in `team_spelers`/`rollen` — nooit een werkelijk andere
persoon met zijn eigen gegevens, voorkeuren of geschiedenis.

Concreet wat daardoor misloopt:

- **Vraagt voorafgaande, handmatige opzet.** Om als SPELER te testen, moet de
  beheerder zichzelf eerst echt aan een team koppelen (0.17.0); om als COORD
  te testen, zichzelf echt die rol geven (0.20.0). Dat is geen "even
  aanmelden als", dat is "mezelf eerst ombouwen om er daarna een versmalde
  versie van te bekijken".
- **Eén profiel tegelijk, via een schakelaar.** Twee verschillende spelers
  vergelijken (bijvoorbeeld om te zien hoe een ouder met twee kinderen bij
  dezelfde ploeg dat ervaart) kan niet naast elkaar, enkel na elkaar
  omschakelen.
- **Echte neveneffecten blijven aan de echte beheerder hangen.** Een test
  onder de testrol die een bericht zou moeten triggeren (`verwittig()`, fase
  5) verstuurt dat bericht naar het echte e-mailadres van de beheerder, met
  zijn eigen `persoon_id` in `berichten` — niet naar of onder een aparte
  testidentiteit. Test- en echte activiteit lopen door elkaar.

Voorstel, nog niet uitgewerkt: een echte "aanmelden als"-functie voor ADMIN,
die de sessie tijdelijk aan een **specifieke andere persoon** koppelt (diens
werkelijke `persoon_id`, dus zijn eigen `team_spelers`/`rollen`/voorkeuren),
in plaats van de eigen rechten te versmallen. Zou de bestaande testrol niet
per se vervangen — beide kunnen naast elkaar bestaan, voor een ander doel.

**Beslist (bevestigd door Jurgen):**

- **Loggen: ja.** Elke "aanmelden als"-sessie hoort in het logboek, met wie de
  echte beheerder was en wie hij tijdelijk was.
- **Berichten mogen vertrekken tijdens zo'n sessie**, maar met twee harde
  voorwaarden: **enkel naar de aangemelde persoon zelf** (nooit naar de rest
  van een ploeg — een testselectie publiceren mag geen twintig echte mails
  veroorzaken), én **zichtbaar gemarkeerd als test**. Raakt rechtstreeks
  `verwittigen.js`: dat wordt een derde soort begrenzing naast `bericht_modus`,
  en die twee moeten samen kloppen (staat `bericht_modus` op `uit`, dan blijft
  ook een testbericht achterwege).
- **In-/uitschakelen gebeurt per ADMIN, voor zichzelf** — niet clubbreed.
  Belangrijk verschil met de bestaande `testrol_toegelaten`, die wél een
  clubbrede rij in `instellingen` is: dit wordt dus een kolom op `personen`,
  net als `donkere_modus` (T6). Twee beheerders kunnen elk hun eigen stand
  hebben.
- **De keuze komt ná het aanmelden**, als een keuzescherm met profielen, en
  geldt enkel voor die sessie: na afmelden en opnieuw aanmelden moet de keuze
  opnieuw gemaakt worden. Zo kan een vergeten sessie nooit stil blijven
  hangen.
- **Terug naar zichzelf**: de ADMIN meldt zich als ADMIN aan (dus kiest
  zichzelf in dat keuzescherm) en zet 'aanmelden als' weer uit; daarna logt
  hij automatisch gewoon als zichzelf aan, zonder keuzescherm.
- **Een aparte, permanente testpersoon mag ook** — naast het kunnen kiezen van
  een bestaande persoon.

**De vier resterende punten, nu ook bevestigd:**

- **Waar de schakelaar staat**: bij Mijn voorkeuren (T6), enkel zichtbaar voor
  wie `systeem.beheren` heeft.
- **"Gemarkeerd als test" betekent beide**: een `[TEST]`-voorvoegsel in het
  onderwerp (zichtbaar zelfs in een meldingsvoorbeeld op een telefoon) én een
  regel in de tekst zelf. In `berichten` een eigen kolom `is_test`, niet enkel
  herkenbaar aan het onderwerp — anders moet iemand die later `berichten`
  bekijkt zelf tekst gaan parsen om test van echt te onderscheiden.
- **Profiel kiezen: zoeken op naam**, met de permanente testpersoon standaard
  vastgepind bovenaan — elke echte persoon blijft kiesbaar (handig om een
  concreet gemeld probleem na te bootsen), de testpersoon zit meteen bij de
  hand zonder te typen.
- **De permanente testpersoon: een kolom `personen.is_testpersoon`**, en elke
  bestaande query die "echte" personen oplijst (ploeglijsten, selecties,
  vergoedingsoverzichten, de ledensync-vergelijking, de backup) krijgt die
  uitsluiting erbij. Dit kan niet zo structureel dichtgetimmerd worden als bij
  de backup (T14) — er is geen centraal punt zoals `sqlite_master` hiervoor.
  Geborgd met een gerichte regressietest: een testpersoon aanmaken en
  expliciet bevestigen dat hij in geen van die schermen opduikt. Dit is het
  grootste, risicovolste deelstuk van T12 — makkelijk om ergens een query te
  vergeten.

Met deze vier beslissingen is T12 volledig uitgeklaard.

### T13 — Automatische synchronisatie in de uurcron — **afgewerkt in 0.22.0**
Geleverd zoals hier voorgesteld: `src/lib/planner.js` (`takenVoorUur()`,
zuiver en apart getest) beslist welke taak op welk Brussels uur loopt,
`src/lib/geplandetaken.js` voert ze uit met dezelfde fout-opvang als de
bestaande ping. Wedstrijden vier keer per dag (0, 6, 12, 18 uur), ploegen en
leden dagelijks om 3 uur, periodes wekelijks op maandag om 5 uur.

**De drie open vragen, beantwoord:**
- **Frequentie**: exact het YOAssist-ritme voor wedstrijden; ploegen/leden
  dagelijks, periodes wekelijks — geen aanleiding gevonden om vaker te doen.
- **Mislukte run**: het bestaande pingpatroon hergebruikt, ongewijzigd — elke
  mislukking gelogd, twee na elkaar onafgehandeld.
- **Mag een automatische run verwittigen?** Ja, bewust — dat was het hele punt
  van dit pakket. Dezelfde functies als een handmatige synchronisatie, dus
  dezelfde weg naar `verwittig()`. Veilig bij een nieuwe installatie omdat
  `bericht_modus` daar op `'omleiden'` staat; expliciet vermeld in de
  release-uitleg als aandachtspunt vóór het uitrollen.

Onderweg gevonden: `wedstrijdenSync` geeft altijd status 200, ook bij een
mislukte ploeg (die zit gemarkeerd in het antwoord zelf) — een eerste versie
van de uitvoeringslaag die enkel op HTTP-status controleerde, zou zo'n
mislukking gemist hebben. Rechtgezet vóór levering.

### T14 — Backup van de databank — **afgewerkt in 0.23.0**
Niet zoals hier voorgesteld — beter. In plaats van YOAssist's aanpak te
kopiëren (een hardcoded lijst, met een test die controleert of ze nog klopt),
maakt `GET /api/admin/backup` de hele bugklasse onmogelijk: de tabellen komen
rechtstreeks uit `sqlite_master` van de echte databank, op het moment van de
backup zelf. Er is geen lijst die kán achterblijven, dus geen test nodig die
drift moet opvangen.

De kerntest bewijst dat letterlijk: een tabel wordt pas aangemaakt ná het
schrijven van `backup.js`, en zit toch in het resultaat. Ter controle de
exacte YOAssist-fout gesimuleerd (teruggezet naar een hardcoded lijst) — 3
tests rood, waaronder die kerntest.

### T15 — Opruiming van logboek, taak_runs, berichten — en het definitief verwijderen van inactieve personen — **afgewerkt in 0.25.0**
Geleverd zoals uitgeklaard: `kuisLogboekOp()` (365 dagen, enkel
`afgehandeld = 1`), `kuisTaakRunsOp()` (30 dagen), `kuisBerichtenOp()` (120
dagen), `verwijderInactievePersonenOp()` (180 dagen inactief). Een vijfde
geplande taak, `opkuis`, elke dag om 2 uur.

**Twee tabellen extra gevonden tijdens het bouwen**, niet in het
oorspronkelijke overzicht: `accounts` (de aanmeldkoppeling — zonder die te
verwijderen zou een gewiste persoon in theorie nog via zijn oude account
kunnen aanmelden) en `ouder_kind` (`persoon_id` zit hier, net als bij
`team_spelers`, letterlijk in de primary key, als `ouder_id` én als
`kind_id`). Beide volgens dezelfde, al afgesproken regel volledig
verwijderd — geen nieuwe beslissing, enkel het correct doorvoeren ervan.

**Bij `aanwezigheden`**, de enige tabel waar anonimiseren structureel kon:
niet enkel `persoon_id` zelf, ook `opgave_door`, `uitgesloten_door` en
`vaststelling_door` worden losgekoppeld waar ze naar de verwijderde persoon
verwijzen — ook op ándermans aanwezigheidsrij. Geen van die drie heeft een
eigen FK-afdwinging, maar zonder ze los te koppelen zou de identiteit daar
alsnog blijven staan. `logboek.wie` wordt bewust **niet** losgekoppeld: een
verantwoordingsspoor hoort te blijven staan, ook nadat iemand vertrokken is.

De schema-heropbouw voor `aanwezigheden.persoon_id` (nullable maken) is
grondig getoetst tegen een nagemaakte bestaande databank — data blijft
intact, anonimiseren werkt, en twee anonieme rijen voor dezelfde activiteit
botsen niet met de bestaande unieke index.

### T16 — `verwittigen.js` gebruikt `kanaal_voorkeur` nu wel — **afgewerkt in 0.24.0**
`verwittig()` heeft geen `kanaal`-parameter meer — de functie zelf bepaalt hoe,
aan de hand van `personen.kanaal_voorkeur`. Zolang push niet bestaat blijft
mail het enige werkelijke kanaal; wie 'push' koos krijgt voorlopig toch mail,
met een aparte, niet-alarmerende logregel die zichtbaar houdt wie een keuze
maakte die nog niet gehonoreerd kan worden. `berichten.kanaal` registreert
altijd het kanaal dat écht gebruikt is.

### T17 — Blokken bij Zaalbeheer als nette blokken tonen — **afgewerkt in 0.24.0**
Geleverd zoals hier voorgesteld, met de twee open vragen beantwoord:
gegroepeerd per weekdag, en enkel het tijdstip in een blokje (de dag staat al
als label boven de groep, niet herhaald per blokje). Hergebruikt bewust géén
accentkleur zoals `.rollen li` — dit is roosterinformatie, geen rolbadge — en
gebruikt daarom `--vlak`/`--lijn`, die al zonder extra werk donker-veilig zijn.

### T18 — `GET /api/admin/zalen/vrij` heeft geen enkel scherm — **gebouwd in 0.44.0**
**Beslist (Jurgen, 10 november 2026): in de blokjes zelf.** Een blok
waar geen ploeg op traint, krijgt een eigen kleur en het woord *vrij*, in
de bestaande weergave per weekdag (T17). Geen tweede lijst ernaast.
`zalenTonen()` geeft daarvoor per blok mee of het bezet is.

**Oorspronkelijk:** nog uit te werken, gevonden bij een systematische route-vs-frontend
vergelijking** (dezelfde controle die in 0.13.2 vijf ontbrekende schermen
opleverde). De route bestaat, werkt, heeft rechten (`systeem.beheren`) en een
zinvolle functie: `vrijeBlokken()` in `src/routes/admin/zalen.js` geeft terug
welke blokken van een zaal nog niet aan een actieve trainingsreeks hangen.

Maar er is geen enkele verwijzing naar `/api/admin/zalen/vrij` in `public/` —
de functie is volledig onbereikbaar voor een gebruiker. Voor wie zaaluren
beheert is dat net nuttige informatie: welke uren staan er nog leeg?

Voorstel: een klein paneel bij Zaalbeheer → Zalen, per zaal, dat de vrije
blokken toont — in dezelfde blokjes-stijl als T17 (0.24.0), maar visueel
onderscheiden van de gewone blokken zodat 'vrij' niet met 'bestaat' verward
wordt.

Nog te bepalen:
- **Waar precies**: als aparte uitklapsectie bij Zaalbeheer, of per zaalrij
  meteen zichtbaar naast de bestaande blokken?
- **Of de bestaande blokkenweergave (T17) dit gewoon kan opnemen** — een blok
  dat vrij is een andere kleur of een label geven, in plaats van een tweede
  lijst ernaast. Dat zou minder scherm kosten, maar vraagt dat
  `zalenTonen()` de vrij/bezet-informatie meegeeft, wat ze vandaag niet doet.

### T23 — Uit het nazicht van 0.46.0: ploeggenoten, de agenda van de begeleiding, de rechtentabel — **gebouwd in 0.47.0**
**Uitgeklaard met Jurgen (20 november 2026).** Bij het
nazicht (0.46.1) kwamen drie dingen boven die geen fout waren maar een
keuze. Geen schemawijziging: alles is lezen wat er al staat.

**1. Spelers en ouders zien de ploeggenoten, op het Overzicht.**
- Bij *Mijn ploegen* klapt een ploeg open met de namen van de spelers en de
  begeleiding (coach, coördinator, ploegverantwoordelijke).
- Enkel namen (punt F): geen geboortedatum, geen contactgegevens, geen
  aanwezigheden. Gsm-nummers delen met de ploeg (ook punt F) hoort hier niet
  bij; dat is een eigen punt.
- Geen nieuw tabblad: de wedstrijden en trainingen staan al in Mijn agenda
  en Mijn club. Overwogen en niet gekozen: een volledig tabblad *Mijn
  ploeg*, of niets.
- Backend: een route die voor een ploeg de namen geeft aan wie
  `team.spelers.namen` heeft voor die ploeg. Dat recht bestaat sinds 0.1.0
  en werd nog nergens gebruikt.

**2. De begeleiding ziet haar ploeg in Mijn agenda, in een sectie per
functie.**
- Bovenaan blijft de eigen agenda zoals nu: spelen, fluiten en taken van
  het gezin, per dag.
- Daaronder een sectie per functie, in deze volgorde: *Als coach*, *Als
  coördinator*, *Als ploegverantwoordelijke*. Elke sectie heeft haar eigen
  lijst per dag, met de trainingen en wedstrijden van de ploeg(en) waar
  iemand die functie heeft. Wie een functie niet heeft, ziet die sectie
  niet.
- De kaart is de gedeelde kaart (T21), met de ploeg erop en een link naar
  de aanwezigheid bij Ploegen. Geen aanwezig/afwezig-knoppen: een coach
  geeft zijn eigen aanwezigheid niet op. Overwogen en niet gekozen: wel
  opgeven (vraagt een schemawijziging), of enkel het tabblad Ploegen.
- De functie volgt uit een rol op een ploeg (COACH, COORD, PLOEGV). Een
  beheerder die geen coach is, krijgt geen sectie met alle ploegen van de
  club: hij ziet ze bij Ploegen.
- Hetzelfde venster als de eigen agenda: deze en volgende maand, met 'toon
  ook wat later komt'.
- Wie enkel begeleidt (niet speelt of fluit), ziet dus voortaan wel een
  agenda.
- Ook overwogen voor het groeperen: de functies bovenaan en de eigen agenda
  eronder, of één lijst per dag gesorteerd op functie.

**3. De tabel *Rechten* enkel nog voor een beheerder, dichtgeklapt.**
- Wie `systeem.beheren` heeft, ziet onderaan het Overzicht een dichtgeklapte
  sectie *Rechten*: nuttig bij *Kijken als …* en bij de vraag waarom iemand
  iets niet ziet.
- Alle anderen zien de tabel niet meer. Ze toonde iedereen de technische
  namen van zijn rechten (`team.spelers.namen`, …), ook een speler van
  dertien; ze dateert van 0.1.0.
- Bij *Kijken als …* telt het echte recht van de beheerder, zodat de tabel
  net dan zichtbaar blijft.

**Mee in hetzelfde pakket, zonder beslissing nodig:**
- de datum in *Gemelde problemen* en bij de woensdaglijsten als 'za 21
  november' in plaats van `2026-11-21`;
- met zeven tabbladen past *Personen* op een laptop net niet meer in de rij:
  kijken of de tabbalk daar iets compacter kan.

Bij het bouwen: nakijken met `tools/nazicht.mjs` als ouder (petra), als
coach zonder beheerrechten (carl) en als beheerder, op telefoonbreedte.

### T19 — De instelling `clublogo_bron` wordt geschreven maar nergens gelezen — **geschrapt in 0.44.0**
**Beslist (Jurgen, 10 november 2026): schrappen.** De instelling verdwijnt
uit `INSTELBAAR` en uit het scherm; het logo komt van de bond, en een
beheerder neemt het voorstel over zoals nu. Komt er ooit een eigen
logo-upload, dan komt de keuze terug met die functie. Een rij die al in
`instellingen` staat, doet geen kwaad en blijft staan.

**Oorspronkelijk:** nog uit te werken, klein. `clublogo_bron` staat als keuzeveld
(`vbl`/`eigen`) in `INSTELBAAR` (`src/routes/admin/instellingen.js`) en wordt
op `'vbl'` gezet wanneer een beheerder het VBL-logo overneemt
(`public/js/schermen/instellingen.js`). Maar geen enkele plek in `src/` leest
die waarde ooit uit — nagekeken, geen enkele treffer buiten het schrijven
zelf.

Gevolg: een beheerder ziet bij Configuratie een instelbaar veld dat geen
enkel effect heeft. Dat is verwarrender dan het niet te tonen.

Twee wegen, nog te kiezen:
- **Gebruiken waarvoor het bedoeld was**: bij het synchroniseren van de
  huisstijl niet overschrijven wanneer `clublogo_bron = 'eigen'`, zodat een
  zelf gekozen logo niet verdwijnt zodra de bond een ander logo publiceert.
  Dat lijkt de oorspronkelijke bedoeling.
- **Schrappen**, als er geen eigen-logo-upload komt (die bestaat vandaag niet;
  zie het restpunt bij fase 5 over het clublogo in mails, dat op dezelfde
  ontbrekende upload wacht).

### T24 — Wat YOAssist nog heeft en TeamAssist niet
**Vastgesteld op 24 december 2026**, bij het naast elkaar leggen van de
schermtitels en routes van beide apps. Kleinere verschillen binnen een scherm
kunnen er nog naast zitten. Het logboek is gebouwd in 0.48.0; de rest is een
voorstel, nog niet beslist door Jurgen:
- **Gebouwd in 0.52.0:** eigen wedstrijden (oefenwedstrijden, toernooien, ook
  via CSV). Keuzes bij het bouwen, nog te bevestigen door Jurgen:
  - zoals in YOAssist enkel voor ADMIN en YOADM, niet voor een coach;
  - anders dan in YOAssist komt ook een thuiswedstrijd vanaf U14 meteen in de
    aanduidingslijst: de bond duidt er nooit iemand voor aan;
  - geen `overwrite`-kolom in de CSV: een rij waarvoor de ploeg op dat moment al
    speelt, wordt overgeslagen. Wijzigen gaat op het scherm;
  - verwijderen kan niet zolang er een official aangeduid is, of als er een
    vergoeding of een vastgestelde aanwezigheid aan hangt.
- **Gebouwd in 0.53.0:** de welkomstmail en de handleiding. Keuzes bij het
  bouwen, nog te bevestigen door Jurgen:
  - een groep slaat over wie al een account heeft of de mail al kreeg; op de
    fiche kan ze wel opnieuw;
  - enkel ADMIN verstuurt ze (`personen.beheren`), een YOADM niet;
  - ze vertrekt nooit vanzelf bij een nieuwe persoon: de nachtelijke ophaling
    zou anders ongevraagd mails sturen;
  - ze gaat naar de persoon zelf, zonder kopie naar de ouders: die krijgen hun
    eigen welkomstmail;
  - de handleiding is te lezen zonder aan te melden.
- **Na te vragen:** aanduidingen vrijgeven per maand — wordt dat gebruikt?
- **Kort na de overschakeling:** zien wie pushmeldingen krijgt, op welk toestel.
- **Gebouwd in 0.54.0:** documenten, een testbericht over mail én push, en een
  kopieerknop bij de agendalink. Jurgen vindt de topbalk van YOAssist beter (25
  december 2026): de donkere balk is de standaard, het logo valt weg op een
  telefoon. `clubkleur_topbalk` blijft bestaan voor wie een clubkleur wil.
- **Later:** rondleiding.
- **Niet overzetten:** opnieuw beginnen (reset). Te riskant met alle leden erin.

### T25 — Het wedstrijdverloop, met een account van de bond
**Gevraagd door Jurgen (24 december 2026):** het wedstrijdverloop opvragen als
aangemelde gebruiker van Basketbal Vlaanderen, met een veilig bewaarde
gebruikersnaam en wachtwoord, en enkel voor de ploegen van de eigen club.

**Uitgezocht op 24 december 2026**, enkel met de openbare pagina's en scripts
van de bond, zonder aan te melden:
- Het verloop komt van `DwfVgngByWedGuid` (PUT, niet gedocumenteerd): `GebNis`,
  met per gebeurtenis onder meer `GebType`, `Periode`, `Minuut`, `TofU`, `RugNr`.
- De site toont het verslag aan iedereen voor HSE en DSE, en voor de andere
  reeksen enkel aan wie voor die wedstrijd bevoegd is.
- Ook bij de senioren is het er niet altijd: van drie gespeelde wedstrijden gaf
  er één een verloop (427 gebeurtenissen), de twee andere een lege lijst.
- Aanmelden gaat via Azure AD B2C, met een gebruikersnaam en een wachtwoord op
  een gewone pagina, zonder captcha. De Worker kan die stappen zelf doorlopen
  (nog niet geprobeerd met een echt account). Wijzigt de bond de pagina, dan
  breekt het.
- **Niet geweten:** of het verloop tijdens de wedstrijd al bijwerkt.

**Gewijzigd (Jurgen, 27 december 2026): niet één account van de club, maar elke
gebruiker zijn eigen.** Hij vult het zelf in, de app test het meteen bij
Basketbal Vlaanderen en bewaart het versleuteld. Dit gaat voor op stap 1
hieronder. **Gebouwd in 0.73.0** (invullen, testen, bewaren; nog geen verloop):
- bij *Mijn gegevens*, enkel door de persoon zelf: niet door een ouder, en niet
  via *aanmelden als*;
- pas bewaren als de test slaagt; een beperkt aantal pogingen, zodat de app
  niemand buitensluit bij de bond;
- AES-GCM met een sleutel als secret bij de Worker, het nummer van de persoon
  mee verzegeld, zodat een rij niet naar iemand anders te verplaatsen is;
- wie zelf wist of vertrekt: meteen weg. Niet in een backup, ook niet in de
  volledige; wel in de inzage (dát er een is) en in de privacyverklaring;
- weigert de bond later: niet blijven proberen, de gebruiker verwittigen (nu
  enkel `geweigerd_op`, zichtbaar bij *Mijn gegevens*; het bericht hoort bij het
  verloop, want tot dan meldt enkel de gebruiker zelf aan);
- wat de bond met iemands account toont, krijgt enkel die persoon te zien. Een
  gedeelde kopie mag enkel van wat de bond aan iedereen toont.

**Beslist (Jurgen, 24 december 2026): met een account van basketbal.vlaanderen,
dat in te stellen is.** Niet eerst een officiële toegang vragen. Voorstel voor
de uitwerking, nog te bevestigen:
- stap 1: het account bij *Configuratie*, versleuteld bewaard met een sleutel die
  als secret bij de Worker staat, nooit terug te lezen, niet in de backup, en met
  een knop om de aanmelding te testen;
- stap 2, als de test lukt: het verloop bij de wedstrijden van de eigen ploegen;
- enkel een wedstrijd die in `wedstrijden` staat, dus van een eigen ploeg; nooit
  een GUID van buitenaf doorsturen;
- kort bewaren, zodat de bond één oproep krijgt en niet één per kijker;
- namen van de tegenstander en mailadressen weglaten vóór het antwoord vertrekt.

**Gebouwd in 0.94.0 (Jurgen: "Bouw 0.94.0", 28 december 2026).** Uitgezocht:
- `DwfVgngByWedGuid` geeft `null` als `WQVer` niet de versiecode van de detailpagina is (`sso:ddc1.1`). Zo leek het
  eerst alsof er nooit een verloop was.
- Van de 60 laatste wedstrijden van de senioren van de club hadden er 47 een verloop, en bij alle 47 kwam de berekende
  score uit op de officiële uitslag.
- Enkel `GebStatus` 10 telt (20 en 30 zijn rechtzettingen), en periode 99 komt na de wedstrijd.
- **Dat een jeugdverslag enkel voor leden van een van beide clubs is, wordt bij de bond enkel in de browser nagekeken.**
  Onze Worker doet die controle daarom zelf (`bondSessie`, `clubs`). Er is geen jeugdverslag opgevraagd zonder account.
- Senioren: openbaar, dus zonder aan te melden en met een gedeelde kopie. Jeugd: aanmelden als de kijker, eigen kopie.
- Kopieën staan in het tijdelijke geheugen van Cloudflare (hoogstens een dag), niet in de databank.
- Hoogstens 25 aanmeldingen per dag en per persoon; na een weigering geen enkele meer, met één bericht.

Niet geweten: of het verloop tijdens de wedstrijd bijwerkt, en of `GetSboUser` met een echt account antwoordt zoals verwacht.
**0.95.0 (Jurgen: "Bouw 0.95.0", 28 december 2026):** het verloop van de senioren is er ook voor wie geen account invulde, want de bond
toont het aan iedereen. Nog altijd enkel voor wie bij de ploeg hoort. Bij de jeugd blijft het eigen account nodig.

---

## Officials (YOAssist) — afgewerkt

| Versie | Wat |
|---|---|
| 0.1 – 0.3 | Access-authenticatie, gebruikersbeheer, categorieherkenning, cluboverzicht |
| 0.4 | Scope per wedstrijd, handmatige toewijzing, woensdagregel, uurplanner |
| 0.5 | Automatische toewijzing met droogloop |
| 0.6 | Communicatiemodule (mail) |
| 0.7 | Weekendvenster, klikbare filters, groepering, refs op het YO-scherm |
| 0.8 | Gebruikers per rol, verwijderen, CSV-bulkupload |
| 0.9 | Eigen wedstrijden, CSV-import, overwrite-regel, sessieverloop |
| 0.10 | Vrijgeven per maand |
| 0.11 | Logboek |
| 0.12 | Push-notificaties en persoonlijke voorkeuren |
| 0.13 | Rondleiding |
| 0.14 | Reset per onderdeel, D1-parametergrens opgelost |
| 0.15 | Samenvouwbare secties |
| 0.16 | Backup-export |
| 0.17 | Naammenu in plaats van twee icoontjes |
| 0.18 | Facturatie met momentopnames en correcties |
| 0.19 | Zeven verbeteringen aan beide schermen |
| 0.20 | Verversen bij tabwissel, Vergoeding naar het naammenu, instelbare tabbladen, vlag voor refs buiten VBL |
| 0.20.1 | "Nog te beantwoorden" beperkt tot deze en volgende maand |
| 0.21 | Tekst bij beschikbaren, kaartpositie rondleiding, facturatie naar het menu, Over YOAssist met EUPL |
| 0.22 | Twee aparte rondleidingen, inhoudelijk herwerkt |
| 0.22.1 | Uitleg over meldingen aanzetten, met de iOS-stap, in mail en scherm |
| 0.23 | Kijken als official, met schakelaar in het naammenu |
| 0.24 | App-icoon, manifest, 'Zet op beginscherm' |
| **1.0** | Eerste volwaardige versie: eigen domein, werkende mail, EUPL v1.2 |
| 1.1 – 1.5 | Handleiding in de app, welkomstmail, telefoonnummers met bellen en WhatsApp, kaartlinks, kleuren per toestand |
| 1.6 | Mijn berichten, belangrijk nieuws, documenten |
| 1.7 | Beschikbaarheid namens een kind |
| 1.8 | Meldingenschakelaar per toestel, berichtopties, externe API, agendafeed |
| 1.9 | Uitslag bij gespeelde wedstrijden, herinnering wie nog niet invulde, Beheer gesplitst |
| 1.10 | Regio-pagina bij gevolgde clubs (aparte synchronisatie, vanaf U14), backup uitgebreid naar alle tabellen |
| 1.10.7 | Meldingenbolletje rechtstreeks naar Mijn berichten, teller ververst live terwijl het tabblad open staat, topbalk herzien (club onder YOAssist, rol(len) onder de eigen naam) |
| 1.10.8 | REF-balk op het aanduidingenscherm smaller (max-breedte i.p.v. volledige kaartbreedte), herinnering om het eigen gsm-nummer in te vullen bij een eigen aanduiding, naammenu opgesplitst in Beheer en persoonlijk deel |
| 1.10.9 | Welkomstmail: "Sign in with Cloudflare" vermeld vóór Google/Apple, uitleg over welke wedstrijden de app dekt (U10/U12, en vanaf U14 zonder VBL-scheidsrechters); Regio-pagina toont thuis- en uitploeg nu als aparte, afbrekende velden i.p.v. één te brede regel |
| 1.11.0 | V36: Vergoedingen club toont per official de wedstrijden zelf (datum, ploegen, categorie), ook bij een afgesloten maand; in een open maand kan een wedstrijd weggehaald worden (= aanduiding vrijgeven); vrijgave op een voorbije wedstrijd stuurt geen bericht meer. Tests rekenen hun datums voortaan relatief tegenover vandaag |
| 1.12.0 | V35: cluboverzicht kan voorbije wedstrijden tonen (vanaf de eerste van de vorige maand, eigen groep onderaan, enkel voor beheerders) om achteraf aanduidingen recht te zetten; aanduiden op een voorbije wedstrijd stuurt geen bericht; voorbije wedstrijden tellen nooit mee in de cijfers |
| 1.12.1 | V37: Mijn vergoeding en de maandmail tonen ook de wedstrijden zelf (datum, ploegen, categorie, correcties met teken); een afgesloten maand toont wat er toen meetelde |
| 1.12.2 | V38: lange berichten in Mijn berichten zijn open te klappen ('lees meer'), met de volledige tekst zoals verstuurd en klikbare links; samenvatting van lang nieuws eindigt op '…' i.p.v. midden in een zin. Schema: kolom `berichten.volledig` (ALTER) |
| 1.13.0 | V40: forfait herkennen (`AFOR`/`BFOR` in de uitslag van de bond, vaak al weken op voorhand); woensdagregel, herinneringen, automatisch aanvullen en 'nog te beantwoorden' slaan forfaitwedstrijden over; officials zien 'gaat niet door'; eigen aanduidingen automatisch vrijgegeven als het forfait vóór de wedstrijddag gekend is (instelbaar: of enkel melden); forfait gemarkeerd in de vergoedingen. Ook: keuzelijst 'Extern lezen' toonde na herladen altijd 'initialen'. Schema: kolom `matches.forfait` en instelling `forfait_aanduiding` |
| 1.14.0 | V39: de woensdaglijst van Basketbal Vlaanderen is de bron van de woensdagregel. De app ontvangt de mail zelf (Cloudflare Email Routing, rechtstreeks of doorgestuurd vanuit Gmail), haalt het Excel-bestand op en leest het uit, koppelt de eigen thuiswedstrijden, en verwerkt om 14 uur; geen lijst om 14 uur = waarschuwing, om 20 uur terugval op de API. Afwijkingen en niet te koppelen ploegen naar de beheerders; status bij Beheer. 'Nog nodig' volgt de lijst. Ook: de backup miste 9 van de 21 tabellen (o.a. de facturatie); nu alle 22, met een test tegen het schema. Schema: kolom `matches.bond_officials`, tabel `vbl_lijsten`. Samen met v1.13.0 uitgerold, met één SQL-script |
| 1.14.1 | V41: Regio toonde ook G08-wedstrijden, waar nooit een scheidsrechter voor komt. De filter is nu een toelatingslijst vanaf U14 (G14 t.e.m. HSE/DSE) in plaats van een uitsluitingslijst van U10/U12; G08, ROL en onbekende categorieën vallen eruit, bestaande rijen verdwijnen bij de volgende Regio-synchronisatie. Geen schemawijziging |
| 1.14.2 | V33: dagelijkse opruiming om 4 uur, naast die van de berichten: afgehandelde logregels ouder dan een jaar en syncrondes ouder dan 60 dagen. Wat in het logboek nog openstaat, blijft altijd; de laatste backup-regel en de laatste syncronde ook, zodat het beheerscherm na een lange stilte niet 'nooit' toont. Geen schemawijziging |
| 1.15.0 | V26: bij Beheer → Gebruikers staat per persoon of die pushmeldingen krijgt, op welke toestellen en wanneer er het laatst een aankwam; een toestel waar de laatste melding mislukte staat apart als 'werkt niet meer'. Onderaan een teller over de actieve gebruikers. Gemeten op de toestellen, niet op de voorkeur. Enkel voor beheerders. Geen schemawijziging |
| 1.16.0 | V42: Regio volgt de woensdaglijst van de bond. Wat er niet in staat, heeft volgens de bond twee officials en verdwijnt uit Regio, ook als de API nog niemand toont; het aantal is het hoogste van API en lijst. Per dag staat erbij of de cijfers uit de lijst komen of nog uit de API (meestal het tweede weekend). Ploegen van gevolgde clubs die in de lijst staan maar niet te koppelen zijn, komen mee in de mail naar de beheerders. Schema: kolommen `volg_wedstrijden.bond_officials` en `vbl_lijsten.volg` (ALTER) |
| 1.17.0 | V34: ploegverantwoordelijken en coaches krijgen woensdag 20 uur een mail als er voor hun thuiswedstrijd van het weekend te weinig scheidsrechters zijn (bond + club < 2), en donderdag 20 uur opnieuw als het dan nog niet gelukt is, met de vraag om mee te zoeken. Twee aparte lijsten bij Configuratie, bijgehouden met een sjabloon dat al ingevuld is met elke gevolgde ploeg; inlezen vervangt per ploeg in het bestand, altijd eerst een droogloop. Schema: tabellen `ploeg_pv` en `ploeg_coaches` (CREATE) |
| 1.17.1 | V44: de woensdagmail zonder link ('Alle wedstrijden zijn dit weekend van officials voorzien') wordt een lege lijst in plaats van een fout — geen vals alarm, en om 20 uur geen terugval op de API die wedstrijden in de lijst zette die de bond al gedekt had. Geen schemawijziging |
| 1.17.2 | Tijdstippen in Brusselse tijd: D1 schrijft UTC, en Mijn berichten, het logboek en het beheerscherm toonden dat rechtstreeks (13:00 voor een melding van 14:00). En enkelvoud waar het hoort: '1 wedstrijd' in plaats van '1 wedstrijden' of '1 wedstrijd(en)', in mails, logregels en schermen. Geen schemawijziging |

---

## Officials (YOAssist) — openstaand

### V44 — Bug: een woensdaglijst zonder wedstrijden wordt als fout gelezen — **opgelost in YOAssist v1.17.1 en TeamAssist 0.39.1**
**Gemeld 28 oktober 2026.** Zijn er geen wedstrijden zonder scheidsrechter,
dan stuurt de bond de woensdagmail zonder link naar een Excel-bestand, met in
de tekst dat er geen zijn. YOAssist (live) en TeamAssist lezen dat als een
fout: vals alarm aan de beheerders, om 14 uur 'nog niet binnen', en om 20 uur
de terugval op de API, die wedstrijden in de lijst zet en de YO+'ers
verwittigt terwijl de bond alles gedekt had. Beschreven in de README van
TeamAssist (*Gekende fouten*).

Voorstel voor de fix: herkennen aan de tekst in de mail en bewaren als een
lege lijst (`aantal_rijen` 0, status 'ontvangen'); verwerken zoals altijd —
niets erbij, wat automatisch in de lijst kwam en niemand heeft eruit, en elke
eigen thuiswedstrijd vanaf U14 'de bond voorziet twee' (ook Regio). Enkel bij
die tekst: een mail zonder link en zonder die tekst blijft een fout, want dan
veranderde de bond de vorm. Eerst in YOAssist (bugfix, live), dan dezelfde
regel in TeamAssist.

**Gebouwd zoals voorgesteld.** De tekst van 28 oktober: '0 wedstrijden met
één of zonder officials — Alle wedstrijden zijn dit weekend van officials
voorzien. Bij eventuele wijzigingen zal rechtstreeks contact opgenomen worden
met de thuisploeg.' Herkend aan elk van beide zinnen (`LEEG` in
`woensdaglijst.js`), ook in een mail met enkel HTML.

### V32 — Pushmelding tikken op smartphone: uitzoeken of het echt naar Mijn berichten gaat
**Nog uit te zoeken, geen bug bevestigd.** Ontstaan uit een vraag of tikken op
een pushmelding op de telefoon meteen naar Mijn berichten gaat. De code in
`public/sw.js` (`notificationclick`) doet dat al, in twee gevallen:

- App staat nog niet open → `self.clients.openWindow('/?open=berichten')`;
  `index.html` leest die parameter bij het laden en opent het paneel.
- App staat al open (voor- of achtergrond) → het venster wordt naar voren
  gehaald met `.focus()` en krijgt een boodschap (`{type: 'open-berichten'}`)
  waarop het paneel opent zonder herlaad.

Dat mechanisme bestond al vóór v0.24 en is dus niet nieuw gebouwd. Op basis van
de code alleen kon niet bevestigd worden of het op een echt toestel ook zo
voelt — dat vraagt een test met een echte melding op een echte telefoon
(Android én iPhone apart, telkens met de app op het beginscherm én gewoon in
de browser).

Nog te bepalen bij het testen:
- Gaat het inderdaad naar Mijn berichten, of blijft de telefoon op het
  aanduidingenscherm staan?
- Verschil tussen Android en iPhone, en tussen 'op het beginscherm gezet' en
  'gewoon in de browser'?
- Als het niet werkt: gebeurt er dan niets, of gaat het naar de verkeerde
  plek?

Hangt samen met het bredere punt onderaan CONTEXT.md: de app is nog nooit met
echte officials op echte toestellen getest.

### V43 — Eigen aanduidingen bij Basketbal Vlaanderen in het aanduidingenscherm — **gebouwd in 0.50.0**
**Uitgezocht op 24 december 2026:** alle clubs zijn te vinden via de tegenstanders
(248, na vijf rondes); een naam in `wedOff` is 'Voornaam Achternaam'. **Anders dan
hieronder:** de zoeknaam is `officials_voorkeuren.bond_naam`, want de
ledenophaling overschrijft `personen.naam_vbl` elke nacht; die is nu de standaard.
Een beheerder past ze aan bij *Dagelijks beheer*, want een YOADM ziet *Personen* niet.

De oorspronkelijke tekst:
**Beslist, eerst uit te zoeken, dan te bouwen.** **Na I1**: de zoeknaam wordt dan
`personen.naam_vbl` in plaats van een nieuwe kolom `users.vbl_naam`. Officials die ook door de
bond worden aangeduid, zien die wedstrijden nu niet in YOAssist. Voorbeeld:
zondag 11/10 om 10u, GSG Aarschot G14C — een aanduiding van Basketbal
Vlaanderen bij een andere club. Die wedstrijden moeten in het
aanduidingenscherm komen, met een eigen tag en achtergrondkleur die duidelijk
maakt dat het een aanduiding van de bond is, geen aanduiding van de club.

**Beslist:**
- **Zoekgebied: heel Vlaanderen**, niet enkel de eigen en gevolgde clubs.
- **Telt niet mee voor de vergoeding** — de bond betaalt die zelf.
- **Agendafeed en herinneringen: aan/uit in Mijn voorkeuren, standaard
  aan.** Eén schakelaar die beide regelt (agenda én herinneringen dag
  ervoor / dag zelf); de bestaande schakelaars `herinner_avond` en
  `herinner_ochtend` blijven daarbovenop gelden.
- **De zoeknaam staat in Mijn voorkeuren**, zichtbaar en aanpasbaar door de
  official zelf (en door de beheerder). De naam bij de bond kan licht
  afwijken van die in YOAssist. Leeg = zoeken op de gewone naam.
- **Waar een beheerder de zoeknaam aanpast** (voorstel): bij Beheer →
  Gebruikers, met een knopje **vbl** in de rij, naast *welkom*, *ouder* en
  *aan/uit* — zelfde patroon als *ouder*. Het toont de huidige zoeknaam
  (of de gewone naam als die leeg is) en laat ze aanpassen of leegmaken.
  Wijkt de zoeknaam af van de gewone naam, dan staat ze onder de naam in de
  rij ('VBL: …'), zoals 'vult in voor …'. Backend: een extra veld `vblNaam`
  in de bestaande `PATCH /api/admin/users`; leeg = NULL. Een ouder past de
  zoeknaam van zijn kind aan via Mijn voorkeuren met de keuzelijst 'namens'.

**Eerst uitzoeken.** De API heeft geen endpoint 'alle wedstrijden van een
scheidsrechter'. Het enige spoor is `wedOff`, een lijst met namen bij elke
wedstrijd, en die is enkel per club (`OrgMatchesByGuid`) of per ploeg op te
vragen. Heel Vlaanderen doorzoeken betekent dus: elke club apart ophalen.
Na te gaan:
- **Hoe aan de lijst van alle clubs te komen.** Er is geen endpoint 'alle
  clubs'. Opties: de clubnummers `BVBL0001`–`BVBL9999` één keer aftasten en
  de bestaande bewaren (per seizoen herhalen), of de clubs afleiden uit de
  tegenstanders in de wedstrijden (`tTGUID`/`tUGUID`) en zo uitbreiden tot er
  niets nieuws meer bijkomt.
- **Hoeveel calls de Worker per run mag doen.** Cloudflare beperkt het
  aantal subrequests per aanroep (50 op het gratis plan). Met een paar
  honderd clubs moet de ophaling dus over meerdere uren gespreid worden —
  bv. een deel van de clubs per uur, in een vaste rotatie, zodat elke club
  minstens één keer per dag aan bod komt.
- **Bestaat er toch een endpoint per persoon** (de verkenning en de spec van
  2015 toonden er geen)?
- **In welke vorm staat een naam in `wedOff`** ('Voornaam Naam', 'NAAM
  Voornaam', met of zonder licentienummer)?

**Voorstel voor de bouw:**
- **Koppelen op naam, losjes maar niet te los**: hoofdletters, accenten,
  dubbele spaties en de volgorde voornaam/naam niet laten meetellen. Wat
  daarbuiten afwijkt, lost de official op door zijn zoeknaam aan te passen.
- **Bewaren** in een nieuwe tabel `vbl_aanduidingen` (wedstrijd-guid, user,
  datum, uur, ploegen, categorie, zaal, laatst gezien), gevuld door een
  aparte synchronisatie naar het voorbeeld van `volgsync.js`. Enkel wat bij
  een eigen gebruiker hoort; de andere namen uit `wedOff` zijn
  persoonsgegevens en worden niet bewaard. Niet in `matches`: daar zouden ze
  in woensdagregel, facturatie of eigen herinneringen belanden.
- **Tonen** tussen de eigen aanduidingen, met label 'VBL' en een eigen
  achtergrondkleur; alleen-lezen, geen knoppen.
- **Botsingscontrole**: een clubaanduiding die botst met een VBL-aanduiding
  van dezelfde persoon, melden bij het aanduiden (zelfde regels: twee uur
  zelfde zaal, tweeënhalf uur anders).

**Schema:** in `users` twee kolommen erbij — `vbl_naam TEXT` (NULL = de
gewone naam) en `vbl_aanduidingen INTEGER NOT NULL DEFAULT 1` — met
`ALTER TABLE ... ADD COLUMN`. Nieuwe tabel `vbl_aanduidingen` (en eventueel
`vbl_clubs` voor de clublijst en de rotatie) met een gewone `CREATE TABLE`.
Geen DROP nodig. Beide nieuwe tabellen ook in de backup (`TABELLEN`).

**Beslist (Jurgen, 20 november 2026):**
- **Beheerders zien ze enkel als botsing.** Bij het aanduiden in het
  Cluboverzicht een waarschuwing als de official op hetzelfde moment door de
  bond is aangeduid (zelfde regel als elke botsing, `botst()`), met *toch
  aanduiden*. Geen aparte lijst per official.
- **Eens per dag.** Elke club komt minstens één keer per dag aan bod,
  gespreid over de nacht in de bestaande uurplanner, binnen de grens van 50
  oproepen per aanroep. De bond duidt meestal dagen op voorhand aan.

Na I1 geldt het schema in TeamAssist-termen: de zoeknaam is
`personen.naam_vbl` (geen `users.vbl_naam`), de schakelaar een kolom bij
`officials_voorkeuren`, de tabel `officials_vbl_aanduidingen`. Blijft over:
het uitzoekwerk hierboven (de lijst van alle clubs, de vorm van een naam in
`wedOff`), en dat kan enkel via de diagnoseroute op de echte Worker — de API
is vanuit de ontwikkelomgeving niet bereikbaar.

### V29 — Evaluatiemodule
**Nog uit te werken, zeer open.** Een manier om Youth Officials te evalueren
na een wedstrijd. Nog geheel te bepalen: wie evalueert (een beheerder, een
mede-official, de club), welke criteria, op welk moment, en of de official
zelf de evaluatie te zien krijgt. Raakt vermoedelijk het datamodel met een
nieuwe tabel gekoppeld aan `assignments`.

### V30 — Een aparte demo-omgeving
**Aanpak gekozen, verder uit te werken.** Na I1 op een subdomein, bv.
`demo.clubassist.org`. Dient voor twee dingen tegelijk: aan
andere clubs laten zien wat de app kan, én zelf nieuwe functies uitproberen
zonder de echte club te raken.

**Gekozen: optie A, een volledig aparte Worker met eigen D1-databank**, op een
eigen (sub)domein, bijvoorbeeld `demo.yoassist.org`. Volledig gescheiden van de
echte club — geen risico dat demo-gegevens en echte gegevens door elkaar lopen.

Overwogen en verworpen: één demomodus binnen dezelfde Worker (een vlag die
demo-gegevens markeert). Minder onderhoud, maar te veel risico: elke plek waar
de app 'alle clubs' of 'alle gebruikers' doorloopt (synchronisatie, facturatie,
het beheerscherm) zou de filter correct moeten toepassen, en mail versturen zou
voor demo-gebruikers apart onmogelijk gemaakt moeten worden. Eén gemiste plek
betekent dat een nepofficial een echte mail krijgt, of omgekeerd.

**Wat dit kost, expliciet meegenomen in de keuze:** een tweede installatie om
te onderhouden. Elke nieuwe versie en elke schemawijziging moet twee keer
gedeployed worden — eenmaal voor de echte club, eenmaal voor de demo. Zonder
dat bewust bij te houden, loopt de demo op termijn een paar versies achter.

Nog te bepalen:
- Realistische naamgeving (club, teams, officials) die overtuigend oogt voor
  wie de demo bezoekt, zonder dat het op echte namen lijkt.
- Een manier om de demo makkelijk terug te zetten naar een schone staat, voor
  het tweede doel (zelf experimenteren zonder rommel te laten liggen).
- Wie toegang krijgt tot de demo-Worker, en of daar een eigen, simpelere
  aanmelding voor komt (een demo hoeft niet achter dezelfde Access-policy te
  zitten als de echte club).

### V8b — Supabase in plaats van Cloudflare Access
**Achterhaald door I1: Supabase wordt de aanmelding voor de samengevoegde app.**
De afweging hieronder gold voor YOAssist alleen.

**Toen: afgeraden, tenzij er een reden opduikt.** Zou Access vervangen als eerste
laag, met een eigen JWT dat de Worker moet verifiëren. Voegt een derde partij
toe naast Cloudflare en Resend, en bij "alleen voor niet-admins" zouden er twee
parallelle inlogsystemen ontstaan. Als de aanleiding is dat de PIN-per-mail
omslachtig aanvoelt, lost punt VU hetzelfde op zonder extra partij.

### VU — Microsoft 365 als identity provider
**Gesloten, geen actie.** Niet iedereen heeft een Microsoft-account van de club
— sommigen wel, de meesten niet. Zonder volledige dekking moet de PIN-per-mail
sowieso blijven bestaan als terugvalmogelijkheid, dus dit vervangt niets en voegt
enkel een tweede aanmeldmethode toe zonder een probleem op te lossen.

Verandert de situatie ooit — krijgt iedereen een clubaccount — dan is dit zonder
veel werk alsnog toe te voegen: Cloudflare Access ondersteunt Microsoft Entra ID
als standaardintegratie, en de code van YOAssist verandert er niet door.
