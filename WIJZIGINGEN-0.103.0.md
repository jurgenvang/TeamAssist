# TeamAssist 0.103.0 — bericht als een wedstrijd niet doorgaat, en vervoer binnen het gezin

**Met SQL. In deze volgorde:** eerst `migratie-0.103.0.sql` in de D1-console van `teamassist`, dan `schema-controle.sql` (bovenaan hoort `ALLES OK`), dan pas live. De vorige versie blijft gewoon werken met dit schema. Er komen twee tabellen bij, er verdwijnt niets.

## Een wedstrijd die niet doorgaat
Tot nu kreeg de ploeg enkel bericht als een wedstrijd verplaatst werd. Nu ook:
- als ze van de kalender van Basketbal Vlaanderen verdwijnt;
- als ze **uitgesteld** is (de bond haalde de datum weg). Zodra er een nieuwe datum is, krijgt iedereen die ook;
- bij een **forfait**, thuis en op verplaatsing, met wie het gaf;
- als ze daarna toch doorgaat.

Het bericht gaat naar de spelers, hun ouders, de begeleiding, wie een taak heeft bij die wedstrijd, en wie de ploeg volgt bij *Club*. Officials krijgen het van TeamAssist zodra YOAssist stopt. Op de kaart staat *uitgesteld* of *forfait*, er wordt niet meer gevraagd of je komt, en vervoer en taken vallen weg.

De app kijkt vier keer per dag bij de bond: om middernacht, 6, 12 en 18 uur.

Hersteld: een wedstrijd die even van de kalender was en onveranderd terugkwam, bleef verborgen. Een taak bij een geschrapte wedstrijd bleef in de agenda staan.

## Een training afgelasten of verplaatsen vanuit je agenda
- Een coach of coördinator tikt in *Mijn agenda* bij een training van zijn ploeg op **Afgelasten of verplaatsen**. Je ziet eerst wie bericht krijgt; na bevestigen vertrekt het naar spelers, ouders en begeleiding. Bij *Ploegen* blijft de knop ook staan.

## Trainingen plannen
- *Trainingen per week en duur* staat boven het raster in plaats van eronder.

## Wie brengt je kind?
- De knop *Vervoer* bij een wedstrijd heeft nu twee delen, en bij elk deel staat wie het ziet.
- **Voor je gezin** (enkel jullie zien dit): tik op *Ik* of op de naam van de andere ouder. Op de kaart staat dan *Jij brengt Lotte*, met een huisje. Nog eens tikken haalt het weg. Dit kan ook bij een thuiswedstrijd.
- **Voor de ploeg** (iedereen van de ploeg ziet dit): de auto met plaatsen, zoals voordien. Enkel bij een uitwedstrijd.
- Zet een ouder zijn auto erbij voor de ploeg, of krijgt het kind een plaats bij een ander, dan valt de keuze in het gezin vanzelf weg.
- De begeleiding ziet zo'n kind niet meer bij *Nog geen vervoer*. Wie brengt, ziet ze niet.
- Er vertrekt geen bericht.

## Ploegen bij Beheer
- Wie de club beheert, vindt *Ploegen* en *Volgend seizoen* nu bij **Beheer**, onder *Leden*. Een coach, coördinator of ploegverantwoordelijke houdt *Ploegen* als eigen tabblad.

## Youth officials
- In *Mijn agenda* staat voor een official altijd een weg **naar Aanduidingen**, ook als er niets te beantwoorden valt. Daar geef je je beschikbaarheid op, ook voor je kind.

## Klein
- *Mijn lidkaart* staat standaard niet meer in het menu. Aanzetten: *Beheer*, *Configuratie*, *Instellingen*, *Mijn lidkaart in het menu*.
- In het Frans en het Engels staat ook *vertrekt om* bij een auto nu vertaald.

Tests bij een wedstrijd die niet doorgaat: gezien dat ze falen als een storing bij de bond voor afgelaste wedstrijden zou zorgen, als iets voorbij is en toch gemeld wordt, als hetzelfde twee keer gemeld wordt, als een forfait bij de verkeerde ploeg staat, als een forfait op verplaatsing niet op het scherm komt, als een beloofde nieuwe datum in een stille periode verzwegen wordt, als een wedstrijd onder een nieuwe code op hetzelfde moment toch een bericht geeft, als een official bij forfait twee berichten krijgt, en als een teruggekeerde wedstrijd verborgen blijft.

Tests bij de tabbladen, de official en de lidkaart: gezien dat ze falen als een coach zijn tabblad verliest, als de delen van Beheer door elkaar staan, als het verkeerde tabblad oplicht, als iemand zonder die rol de weg naar Aanduidingen krijgt of een official ze mist, en als de lidkaart vanzelf aan staat.

Tests bij de agenda: gezien dat ze falen als een ploegverantwoordelijke de knop krijgt, als ze blijft staan bij een training die al begonnen is, en als ze ontbreekt bij een training van je eigen kind.

Tests bij het vervoer: gezien dat ze falen als de begeleiding het kind blijft zoeken, als een ander dan het gezin kiest, als iemand die geen ouder is gekozen wordt, als de keuze blijft staan naast een plaats bij de ploeg of later weer opduikt, als een ouder die al rijdt nog te kiezen is, als een losgekoppelde ouder blijft staan, als ze blijft bestaan op een andere dag, na de opkuis of na het verwijderen van een persoon, en als van twee kinderen in één ploeg enkel het eerste op de knop staat.
