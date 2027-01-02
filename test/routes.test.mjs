// De routetabel.
//
// Elke route zegt expliciet wat ze vraagt: publiek, of een geldige identiteit,
// of een bepaald recht. Een route die dat vergeet te zeggen, zou stilzwijgend
// op 'enkel aanmelden' terechtkomen — vandaar deze controle.

import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES } from '../src/index.js';
import { RECHTEN } from '../src/lib/rechten.js';

test('elke route heeft een methode, een pad en iets om uit te voeren', () => {
  for (const route of ROUTES) {
    assert.match(route.methode, /^(GET|POST|PUT|DELETE|PATCH)$/, `methode van ${route.pad}`);
    assert.ok(route.pad.startsWith('/api/'), `${route.pad} hoort onder /api/ te staan`);
    assert.equal(typeof route.doe, 'function', `${route.pad} heeft geen functie`);
  }
});

test('geen twee routes op dezelfde methode en hetzelfde pad', () => {
  const gezien = new Set();
  for (const route of ROUTES) {
    const sleutel = `${route.methode} ${route.pad}`;
    assert.ok(!gezien.has(sleutel), `${sleutel} staat twee keer in de tabel`);
    gezien.add(sleutel);
  }
});

test('een route vraagt enkel rechten die bestaan', () => {
  for (const route of ROUTES) {
    if (!route.recht) continue;
    assert.ok(RECHTEN.includes(route.recht), `${route.pad} vraagt onbekend recht ${route.recht}`);
  }
});

test('publieke routes geven geen persoonsgegevens terug', () => {
  // Alles wat publiek staat, is van buitenaf op te vragen zonder aanmelden.
  // /api/aanmeldlink hoort daarbij omdat wie een link vraagt nog niet aangemeld
  // is; ze geeft wel altijd hetzelfde antwoord terug. /api/branding geeft enkel
  // de huisstijl (clubnaam, kleur, logo) — geen enkel gegeven over personen.
  // De externe API en de agendafeed (0.37.0) wel, maar enkel met een eigen
  // sleutel: die controleren ze zelf (officials-regio.test.mjs). De sessie
  // (T20) geeft enkel een toegangstoken, en enkel tegen een geldig
  // verversingstoken (sessie.test.mjs). Antwoorden vanuit een mail (0.66.0) geeft
  // de voornaam en de activiteit, enkel tegen een ondertekende link (antwoordlink.test.mjs).
  // Je adres bevestigen (0.108.0) geeft de club en de voornaam, enkel met de link uit de mail (bevestig.test.mjs).
  // Resend meldt een mail die niet aankwam, met een handtekening (personen-beheer.test.mjs).
  const publiek = ROUTES.filter((r) => r.publiek).map((r) => r.pad);
  assert.deepEqual(publiek.sort(), [
    '/api/aanmeldhulp', '/api/aanmeldlink', '/api/aanmeldsms', '/api/antwoord', '/api/antwoord/bekijken', '/api/bevestig', '/api/bevestig/bekijken', '/api/branding', '/api/config', '/api/extern/aanduidingen', '/api/extern/meldingen', '/api/gezond', '/api/kalender/', '/api/kalender/alles/', '/api/mailgebeurtenis', '/api/privacy',
    '/api/sessie/sleutel', '/api/sessie/start', '/api/sessie/stop', '/api/sessie/uitdaging', '/api/sessie/vernieuw', '/api/versie', '/api/website/wedstrijden',
  ]);
});

test('een route die geen recht vraagt, doet dat bewust', () => {
  // /api/mij gaat over jezelf: het recht zit in de identiteit, niet in een
  // aparte controle. De aanwezigheidsroutes leiden het team af uit een
  // activiteit die pas na een databankoproep bekend is, en controleren de
  // rechten daarom zelf in de route. Elke andere route zonder recht hoort
  // hier opgemerkt te worden bij het toevoegen.
  const zonderRecht = ROUTES.filter((r) => !r.publiek && !r.recht).map((r) => r.pad);
  assert.deepEqual(
    zonderRecht.sort(),
    [
      '/api/mij',
      // Documenten en contactpersonen (S82): voor elk lid; wat voor de begeleiding is, filtert de route.
      '/api/clubinfo',
      // Een bericht aan de ploeg (0.70.0): de route kijkt het recht op die ploeg na.
      '/api/admin/ploeg/bericht',
      '/api/admin/ploeg/berichten',
      '/api/admin/ploeg/nota',
      // Spelers zonder ploeg bij de eigen ploeg zetten (S115): de ploeg staat in het verzoek.
      '/api/admin/leden/vrij',
      '/api/admin/leden/vrij/weg',
      // Wat vraagt aandacht (S58) en het blad van een thuisdag (C43): elk deel kijkt zijn recht na.
      '/api/admin/aandacht',
      // De indeling van volgend seizoen (C45): een coördinator enkel voor zijn ploegen.
      '/api/admin/indeling',
      '/api/admin/indeling/plaats',
      // Blijf je volgend seizoen (S77)? Voor jezelf of je kind; de route kijkt ouder_kind na.
      '/api/mij/blijf',
      '/api/admin/wedstrijden/thuisdag',
      '/api/admin/aanwezigheid/herinneren',
      // Mijn agenda (T21): over jezelf en je kinderen, uit ouder_kind.
      '/api/mij/agenda',
      // De agendalink (0.57.0): enkel van wie aangemeld is.
      '/api/mij/agendalink',
      '/api/mij/lidkaart',
      // Mijn gegevens (0.62.0): over jezelf of je minderjarig kind; de route kijkt ouder_kind na.
      '/api/mij/gegevens',
      '/api/mij/gegevens',
      '/api/mij/toestemming',
      '/api/mij/oudervraag',
      '/api/mij/gegevens/vraag',
      // Lidgeld (0.104.0): van jezelf als je achttien bent, en van je kinderen; de route beslist.
      '/api/lidgeld',
      // De vergoeding als coach (S34, 0.88.0): enkel van jezelf.
      '/api/coachvergoeding',
      // Wat jij of je kind nog niet invulde (C47, 0.95.0).
      '/api/mij/aanvullen',
      '/api/mij/inzage',
      '/api/mij/meldingen',
      '/api/mij/meldingen',
      '/api/mij/email/code',
      '/api/mij/email',
      // Je eigen gsm-nummer bevestigen (0.108.0).
      '/api/mij/gsm/code',
      '/api/mij/gsm',
      // Het eigen account bij de bond (0.73.0): enkel van wie aangemeld is.
      '/api/mij/bond',
      '/api/mij/bond',
      '/api/mij/bond/test',
      '/api/mij/bond/wissen',
      // Mijn club (T7): enkel je eigen keuze en de wedstrijden van gevolgde ploegen.
      '/api/mijnclub',
      '/api/mijnclub/ploegen',
    '/api/mijnclub/standen',
      '/api/mijnclub/keuze',
      '/api/mij/voorkeuren',
      // De ploegen die je begeleidt: de route filtert zelf op team.spelers.bekijken.
      '/api/ploegen',
      // Over jezelf of een eigen kind; de route controleert ouder_kind zelf.
      '/api/meelezen',
      '/api/meelezen',
      '/api/meelezen/antwoord',
      // De rechten van wie het gaat om, eventueel een kind: in de route zelf.
      '/api/officials/wedstrijden',
      '/api/officials/beschikbaarheid',
    '/api/officials/mentor', // lezen
    '/api/officials/mentor', // opgeven
      '/api/officials/probleem',
      '/api/officials/vergoeding',
      '/api/officials/agenda',
      '/api/officials/voorkeuren',
      '/api/officials/voorkeuren',
      '/api/berichten',
      '/api/berichten/ongelezen',
      '/api/berichten/gelezen',
      '/api/berichten/verwijderen',
      '/api/mededeling',
      '/api/mededeling/wegklikken',
      '/api/push/abonneer',
      '/api/push/afmelden',
    '/api/push/mislukt',
    '/api/mij/toestelfout',
      '/api/push/toestellen',
      '/api/mij/taak/opnemen',
    '/api/mij/taak/teruggeven',
    '/api/mij/testbericht',
    '/api/mij/toestellen',
    '/api/mij/toestellen/afmelden',
    '/api/mij/sleutels',
    '/api/mij/sleutels',
    '/api/mij/sleutels/begin',
    '/api/mij/sleutels/weg',
      '/api/aanwezigheid/opgave',
      '/api/aanwezigheid/opgaven',
      '/api/aanwezigheid/afwezigheid',
      '/api/aanwezigheid/afwezigheid/einde',
      '/api/aanwezigheid/afwezigheid/schrappen',
      '/api/aanwezigheid/mijn',
      // Vervoer (0.88.0): de ploeg volgt uit de wedstrijd. Activiteiten: voor een ploeg of clubbreed.
      '/api/vervoer',
      '/api/vervoer/auto',
      '/api/vervoer/gezin',
      '/api/vervoer/gewoonte',
      '/api/vervoer/standaard',
      '/api/vervoer/standaard',
      '/api/vervoer/bus',
      '/api/vervoer/bus',
      '/api/vervoer/haltes',
      '/api/vervoer/ritten',
      // Lid bij een andere club (S117, 0.105.0): namen van clubs, en enkel je eigen gegevens.
      '/api/mij/clubs',
      '/api/mij/andere-club',
      // Het lidnummer zoeken bij een andere club (S129, 0.112.0).
      '/api/mij/andere-club/zoeken',
      '/api/vervoer/plaats',
      '/api/admin/activiteiten',
      '/api/admin/activiteiten',
      '/api/admin/activiteiten/wie',
      '/api/admin/activiteiten/afgelasten',
      // Welke ploeg, volgt uit de training of uit het verzoek (0.56.0).
      '/api/admin/trainingen/vrij',
      '/api/admin/trainingen/wijzigen',
      '/api/admin/trainingen/toevoegen',
      '/api/admin/ploeg/instellingen',
      '/api/admin/ploeg/rugnummers',
      '/api/admin/aanwezigheid/ploegen',
      '/api/admin/aanwezigheid',
      '/api/admin/aanwezigheid/vaststellen',
      '/api/admin/aanwezigheid/iedereen',
      '/api/admin/aanwezigheid/uitsluiten',
      '/api/admin/selectie',
      '/api/admin/selectie/publiceren',
      '/api/admin/wedstrijdtaken',
      '/api/admin/wedstrijdtaken/kandidaten',
      '/api/admin/wedstrijdtaken/toewijzen',
      '/api/admin/wedstrijdtaken/probleem',
      '/api/admin/trainingen',
    ].sort()
  );
});
