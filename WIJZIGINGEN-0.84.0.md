# TeamAssist 0.84.0 — modules

**Geen SQL.** Alles staat aan, dus er verandert niets tot iemand iets uitzet.

- *Configuratie → Modules*: Ledenbeheer, Ploegwerking, Zaalbeheer, Clubkalender, Youth officials en Vergoedingen, elk aan of uit. Voor de
  IT-beheerder, of voor de clubbeheerder als er geen is.
- Uit: de schermen en knoppen verdwijnen voor iedereen, de geplande taken lopen niet en er vertrekken geen berichten over. De gegevens blijven.
- Ploegwerking gaat mee uit met Ledenbeheer, en Vergoedingen met Youth officials. Zet je die weer aan, dan komen ze vanzelf terug.
- Zonder Ploegwerking toont *Mijn agenda* nog de wedstrijden, zonder vraag of je komt, en een ploeg nog wie erin zit.
- Altijd aan: aanmelden, personen, rollen, berichten, privacy, backup, seizoen, ploegen en wedstrijden, ook de eigen.
- *Rollen* zegt het als een rol nu niets doet.

Nieuw: `GET` en `POST /api/admin/modules` (`techniek.beheren`), instelling `modules_uit`. Een route van een uitgezette module antwoordt 404 met
`reden: 'module'`. Drie rechten zijn afgesplitst: `leden.beheren` (was `personen.beheren`), `trainingen.plannen` (was `systeem.beheren`) en
`wedstrijden.beheren` (was `officials.beheren`); dezelfde rollen hebben ze. `/api/mij` geeft `modules_uit`, `/api/admin/rollen` `zonder_werking`.

Tests: `test/modules.test.mjs`, die ook faalt als een nieuwe route, recht of taak nergens ingedeeld is. Zestien ingespoten fouten, elk gezien,
onder meer: de controle in de Worker weg, de rechten die blijven, een taak die doorloopt, en een bericht over een taak zonder Ploegwerking.
