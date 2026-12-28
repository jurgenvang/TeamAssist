# TeamAssist 0.76.0 — telefoon en adres in één vorm, en wie welke rol heeft

**Geen SQL nodig.**

## Telefoon en adres
- Elk nummer staat in de app als `+32 470 12 34 56`. Typen mag zoals je wil: `0470/12.34.56`, `0032 470…`, `470123456` uit Excel.
- Een buitenlands nummer begint met + en het landnummer. Zonder landnummer is het Belgisch.
- Een nummer dat niet klopt, wordt geweigerd met een voorbeeld erbij. Er wordt niets geraden.
- Straat en gemeente krijgen hoofdletters als alles in hoofd- of kleine letters staat. `Kerkstraat 5 bus 2` wordt verdeeld over
  straat, nummer en bus. Een postcode is in België vier cijfers; een buitenlandse mag ook.
- Het geldt overal: *Mijn gegevens*, de fiche, een nieuwe persoon, het sjabloon per ploeg en het overzetten uit YOAssist. Het veld
  toont meteen wat er bewaard wordt.
- **Voor wat er al stond:** *Personen → Telefoonnummers en adressen gelijkzetten*. Eerst bekijken, dan uitvoeren. Wat de app niet kan
  lezen, blijft staan en komt in een lijst.
- Een oud nummer dat niet klopt, houdt een andere wijziging niet tegen.

## Rollen
Nieuw scherm bij *Beheer*: elke rol met een korte uitleg en wie ze dit seizoen heeft, met de ploeg erbij. Een tik op een naam opent de
fiche. Van spelers en ouders staat er enkel het aantal: die rollen volgen uit de ploeg en uit de koppeling met een kind.

## Nagekeken
- Van 46 fouten die bewust in de code gezet werden, zagen de tests er eerst 4 over het hoofd; daarvoor zijn tests bijgekomen.
- In de browser als clubbeheerder, IT-beheerder, ouder en coach, op telefoon en laptop, licht en donker.
