# TeamAssist 0.49.0 — spelers en coaches uit de ledenlijst van de club

**D1:** geen wijziging.

**Eén keer te doen, na de update:** *Ploegen → Spelers en staf ophalen*, nakijken,
en op *Uitvoeren* tikken. Tot dan wijzigt de nachtelijke ophaling niets.

## Waarom

Sinds 24 november 2026 geeft de bond op `TeamDetailByGuid` niets meer terug
(`null`), voor geen enkele ploeg. De ledenophaling mislukte daardoor elke nacht.
Er is niets gewist: de app stopte vóór ze iets schreef.

## Wat er verandert

- **Een andere bron:** `RelatiesByOrgGuid`, de ledenlijst van de club, met per lid
  de ploegen en of het speler of coach is. Eén oproep in plaats van één per ploeg.
- **Enkel wie in een gevolgde ploeg zit, wordt bewaard.** De lijst bevat alle leden
  van de club; de rest wordt meteen weggegooid.
- **De droogloop toont namen, per ploeg:** nieuw, bijgewerkt, niet meer bij de
  bond, en wie ontbreekt maar blijft staan.
- **De nachtelijke ophaling wacht op een eerste nazicht.** Een andere bron kan
  iemand missen die er wel is.
- **Voornaam en achternaam komen apart binnen:** een dubbele voornaam wordt niet
  meer fout gesplitst.
- **Eén foutmelding** in plaats van dezelfde bij elke ploeg, en een ploeg die de
  bond niet invult, vraagt één keer aandacht in plaats van elke nacht.

De bescherming van vroeger blijft: ontbreken bij de bond alle spelers, of meer dan
een derde, dan gaat er niemand uit de ploeg. Een lege lijst coaches haalt geen
coach weg. Wat de club zelf toevoegde, blijft altijd staan.

## Tests

1082 tests, waarvan 7 nieuw. Rood gezien tegen 15 fouten, onder meer: `null` als
gewoon antwoord; een lijst zonder ploegen die leest als 'er speelt niemand'; een
coach die speler wordt; iemand die in één ploeg speelt én coacht; een nacht die
niet wacht; een droogloop die als akkoord telt; elke nacht opnieuw aandacht vragen.

Proefgedraaid met de echte lijst op een lege databank in het geheugen: 259
personen en 302 koppelingen, en een tweede keer geen enkele wijziging.
