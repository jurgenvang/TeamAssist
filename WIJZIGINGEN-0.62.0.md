# TeamAssist 0.62.0 — Mijn gegevens

Geen SQL nodig. Bevat ook 0.60.1 en 0.61.0.

- **Zelf aanpassen** (naam rechtsboven → *Mijn gegevens*): naam, geboortedatum, gsm, vaste telefoon en
  adres. Een ouder doet het ook voor zijn minderjarig kind.
- **Lidnummer van Basketbal Vlaanderen**: te zien, niet te wijzigen. Op een breed scherm staat het
  klein onder de rollen in de topbalk, op een telefoon bovenaan het naammenu.
- **E-mailadres**: verandert pas na een code die naar het nieuwe adres gaat. Het oude adres krijgt
  bericht.
- **Wat bewaren we?** toont alles wat de app over iemand bijhoudt, met wie het ziet en hoelang het
  blijft. *Alles downloaden* geeft het als bestand.
- **Iets laten verbeteren of wissen**: de vraag gaat naar de beheerders en blijft open in het logboek.

Een minderjarige met ouders in de app wijzigt zijn geboortedatum niet zelf. Leest een ouder de
berichten van zijn kind niet mee, dan ziet hij ze ook hier niet.

Nog niet: de privacyverklaring (wacht op het contactadres) en korter bewaren (0.63.0).

## Tests

1281 tests. In Chromium doorlopen als zes personen, van 320 tot 1280 pixels. De code voor een nieuw
adres is enkel met een nagebootste Supabase getest.
