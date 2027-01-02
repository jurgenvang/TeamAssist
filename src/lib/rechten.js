// De rechtenlaag.
//
// Eén plaats waar bepaald wordt wat iemand mag. Geen enkele route mag zelf
// naar een rol kijken — `if (rol === 'COACH')` verspreid door de codebasis is
// precies hoe rechtenfouten ontstaan die niemand meer overziet.
//
// De functie is zuiver: ze krijgt rijen mee en geeft een antwoord terug. Alles
// wat met de databank praat, staat in rechten-db.js. Zo is elke combinatie van
// rollen te testen zonder databank.
//
// Rollen zijn geen niveaus maar verzamelingen: wie meerdere rollen heeft,
// krijgt de vereniging van de rechten, nooit de doorsnede.

import { rechtenWeg } from './modules.js';

// Alle rechten die de applicatie kent. Een route vraagt er precies één.
export const RECHTEN = [
  'systeem.beheren', // de club: ploegen, zalen, seizoen, huisstijl, nieuws
  // Drie delen van het vroegere systeem-, personen- en officialsrecht (0.84.0), elk
  // apart omdat een module ze kan wegnemen terwijl de rest blijft.
  'leden.beheren', // leden van de bond, het ledenbestand, wie nergens meer bij hoort
  'trainingen.plannen', // vaste trainingsuren, vakanties en examens
  'wedstrijden.beheren', // eigen wedstrijden: oefenwedstrijden en toernooien
  'zalen.beheren', // zalen, zaaluren, sluitingen en rijtijden (S35, 0.83.0)
  // De techniek (T27, 0.75.0): geplande taken, mails, clubbackup. Van de
  // IT-beheerder, en van ADMIN zolang er geen is (zie bouwRechten).
  'techniek.beheren',
  // Voor allebei; de routes tonen elk enkel het deel dat bij hen hoort.
  'logboek.bekijken',
  'instellingen.wijzigen',
  'personen.beheren',
  'persoonsgegevens.bekijken',
  'financieel.bekijken',
  'team.bekijken',
  'team.spelers.namen',
  'team.spelers.bekijken',
  'team.spelers.toevoegen', // spelers zonder ploeg bij de eigen ploeg zetten (S115, 0.105.0)
  'team.telefoon.bekijken', // gsm van spelers, ouders en begeleiding (S17, 0.80.0)
  'team.configureren',
  'team.trainingen.wijzigen', // één training afgelasten of verplaatsen (0.56.0)
  'team.bericht.sturen', // een bericht aan de hele ploeg (0.70.0)
  'team.indeling.beheren', // de ploegen van volgend seizoen (C45, 0.93.0)
  'team.activiteit.beheren', // ploegfeest, stage, vergadering (S4, 0.88.0)
  'team.aanwezigheid.bekijken',
  'team.aanwezigheid.vaststellen',
  'team.selectie.beheren',
  'team.taak.opnemen', // zelf een vrije taak bij een wedstrijd nemen (S7, 0.81.0)
  'speler.uitsluiten',
  'aanwezigheid.opgeven.eigen',
  'aanwezigheid.opgeven.kind',
  // De module Officials (0.30.0). Allemaal clubbreed: een official fluit voor
  // de club, niet voor één ploeg.
  'officials.opgeven',      // eigen beschikbaarheid opgeven (YO, YO+)
  'officials.vanaf_u14',    // ook wedstrijden vanaf U14 zien (YO+)
  'officials.begeleiden',   // zeggen waar je als mentor kan komen (S128, 0.113.0)
  'officials.beheren',      // aanduiden, woensdagregel, Regio, wedstrijden
  'officials.vergoedingen', // de vergoedingen van de club bekijken en afsluiten
  'lidgeld.beheren',        // bedragen, rekening en wie betaalde (C64 tot C67, 0.104.0)
  'coaches.vergoedingen',   // hetzelfde voor de coaches, met hun diploma en tarieven (S34, 0.88.0)
  // Een backup met persoonsgegevens maken of terugzetten (0.64.0). Bewust niet
  // bij ADMIN: wie dat mag, krijgt de rol BACKUP er apart bij.
  'persoonsgegevens.backup',
];

/**
 * Rollen waarmee iemand bij gegevens of geld van anderen kan. Wie er een heeft, meldt zich nooit
 * aan met een sms (0.108.0), en zijn adres wijzigt niemand vanuit een lijst.
 */
export const BEHEERROLLEN = ['ADMIN', 'ITADM', 'ZAALADM', 'FINADM', 'YOADM', 'BACKUP'];

// Rechten die clubbreed gelden, los van een ploeg.
const ADMIN_RECHTEN = [
  'systeem.beheren',
  'leden.beheren',
  'trainingen.plannen',
  'wedstrijden.beheren',
  'zalen.beheren',
  'logboek.bekijken',
  'instellingen.wijzigen',
  'personen.beheren',
  'persoonsgegevens.bekijken',
  'financieel.bekijken',
  'team.bekijken',
  'team.spelers.namen',
  'team.spelers.bekijken',
  'team.spelers.toevoegen',
  'team.telefoon.bekijken',
  'team.configureren',
  'team.trainingen.wijzigen',
  'team.bericht.sturen',
  'team.activiteit.beheren',
  'team.indeling.beheren',
  'team.aanwezigheid.bekijken',
  'team.aanwezigheid.vaststellen',
  'team.selectie.beheren',
  'speler.uitsluiten',
  // Een beheerder van de club mag ook de officials beheren. Zelf fluiten
  // (officials.opgeven) komt niet mee: dat vraagt de rol YO of YO+.
  'officials.beheren',
  'officials.vergoedingen',
  'coaches.vergoedingen',
  'lidgeld.beheren',
];

// Wat een coach mag, mag een coördinator ook: beiden staan aan het hoofd van de
// ploegwerking. De indeling van volgend seizoen (0.93.0) is enkel voor de coördinator.
const BEGELEIDING_RECHTEN = [
  'team.bekijken',
  'team.spelers.namen',
  'team.spelers.bekijken',
  'team.spelers.toevoegen',
  'team.telefoon.bekijken',
  'team.configureren',
  'team.trainingen.wijzigen',
  'team.bericht.sturen',
  'team.activiteit.beheren',
  'team.aanwezigheid.bekijken',
  'team.aanwezigheid.vaststellen',
  'team.selectie.beheren',
  'speler.uitsluiten',
];

export const ROLRECHTEN = {
  // Clubbreed
  ADMIN: { bereik: 'globaal', rechten: ADMIN_RECHTEN },
  // De IT-beheerder (T27, 0.75.0): enkel de techniek. Bewust geen
  // personen.beheren: hij ziet geen leden en geeft geen rollen.
  ITADM: { bereik: 'globaal', rechten: ['techniek.beheren', 'logboek.bekijken', 'instellingen.wijzigen'] },
  // De zaalbeheerder (S35, 0.83.0): enkel de zalen. Ziet welke ploeg er traint,
  // geen leden.
  ZAALADM: { bereik: 'globaal', rechten: ['zalen.beheren'] },
  FINADM: { bereik: 'globaal', rechten: ['financieel.bekijken', 'officials.vergoedingen', 'coaches.vergoedingen', 'lidgeld.beheren'] },
  // De officials (0.30.0). YOADM beheert ze zonder beheerder van de hele club
  // te zijn: geen personen, zalen of aanwezigheden.
  YOADM: { bereik: 'globaal', rechten: ['officials.beheren', 'officials.vergoedingen', 'wedstrijden.beheren'] },
  YO: { bereik: 'globaal', rechten: ['officials.opgeven'] },
  YOPLUS: { bereik: 'globaal', rechten: ['officials.opgeven', 'officials.vanaf_u14'] },
  // De mentor (S128, 0.113.0) begeleidt een official. Fluit hij ook, dan heeft hij ook YO of YOPLUS.
  MENTOR: { bereik: 'globaal', rechten: ['officials.begeleiden'] },

  BACKUP: { bereik: 'globaal', rechten: ['persoonsgegevens.backup'] },

  // Per ploeg
  // Een coördinator verdeelt ook mee de ploegen van volgend seizoen, voor wie nu bij hem speelt (C45).
  COORD: { bereik: 'team', rechten: [...BEGELEIDING_RECHTEN, 'team.indeling.beheren'] },
  COACH: { bereik: 'team', rechten: BEGELEIDING_RECHTEN },
  // Een ploegverantwoordelijke configureert mee, maar stelt geen aanwezigheden
  // vast en sluit niemand uit: dat zijn beslissingen over de ploegwerking.
  PLOEGV: {
    bereik: 'team',
    rechten: [
      'team.bekijken',
      'team.spelers.namen',
      'team.spelers.bekijken',
      'team.telefoon.bekijken',
      'team.configureren',
      'team.bericht.sturen', // beslist door Jurgen, 28 december 2026 (S22)
      'team.aanwezigheid.bekijken',
    ],
  },

  // Afgeleide rollen. SPELER volgt uit team_spelers, OUVO uit ouder_kind; ze
  // staan niet in de rollen-tabel omdat twee bronnen van waarheid uit elkaar
  // lopen.
  SPELER: {
    bereik: 'team',
    rechten: ['team.bekijken', 'team.spelers.namen', 'aanwezigheid.opgeven.eigen'],
  },
  OUVO: {
    bereik: 'team',
    rechten: ['team.bekijken', 'team.spelers.namen', 'aanwezigheid.opgeven.kind', 'team.taak.opnemen'],
  },
};

/**
 * Mag deze persoon met een andere rol kijken?
 *
 * Drie voorwaarden, en alle drie moeten ze kloppen. Ze staan hier als één
 * functie zodat er een echte test op kan in plaats van een tekstvergelijking op
 * de broncode — die vangt een verwijderde regel, maar niet een verkeerd
 * herschreven regel.
 *
 * Het beheerrecht wordt gemeten op de **echte** rechten. Zou het op de al
 * versmalde rechten gemeten worden, dan kon een beheerder zichzelf tot coach
 * versmallen en daarna niet meer terug.
 *
 * @param {object} echteRechten  de rechten zoals ze uit de databank volgen
 * @param {string|null} instelling  de waarde van testrol_toegelaten
 * @param {string|null} gevraagdeRol
 */
export function magTestrolGebruiken(echteRechten, instelling, gevraagdeRol) {
  if (!gevraagdeRol) return false;
  // Alles behalve een uitdrukkelijke 1 geldt als uit, ook een ontbrekende rij.
  if (instelling !== '1') return false;
  return echteRechten.mag('systeem.beheren');
}

/**
 * Mag deze persoon de tabel met zijn rechten zien (T23)?
 *
 * Enkel een beheerder: de tabel toont technische namen. Bij *Kijken als …*
 * telt zijn echte recht, want net dan is de tabel nuttig — de versmalde
 * rechten hebben systeem.beheren meestal niet meer. Een lopende testrol
 * bestaat enkel voor wie magTestrolGebruiken() doorliet, en draagt dat mee.
 *
 * Enkel voor het tonen: geen route mag hierop iets toelaten.
 */
export function zietRechtentabel(rechten) {
  return rechten.echteBeheerder === true || rechten.mag('systeem.beheren');
}

/**
 * Mag deze persoon dit recht uitoefenen op deze training of wedstrijd?
 *
 * Rechten gelden voor één seizoen, en het verzoek mag een ander seizoen vragen
 * (`?seizoen=`). De GUID van een ploeg blijft elk seizoen dezelfde. Enkel de
 * ploeg vergelijken liet een coach van vorig jaar dus aan de aanwezigheden van
 * dit jaar (0.55.0). Wie het recht clubbreed heeft, heeft het in elk seizoen.
 */
export function magBijActiviteit({ rechten, seizoen }, recht, activiteit) {
  if (rechten.ploegenMet(recht) === '*') return true;
  return Boolean(seizoen?.code) && seizoen.code === activiteit.seizoen && rechten.mag(recht, activiteit.team_guid);
}

/**
 * Versmalt een rechtenoverzicht tot wat één rol op één ploeg zou mogen.
 *
 * Voor de testrol: een beheerder kan zo kijken zoals een coach kijkt. De
 * uitkomst is de **doorsnede** van wat hij werkelijk mag en wat de gekozen rol
 * mag. Daardoor kan de schakelaar alleen wegnemen en nooit toevoegen — was het
 * anders, dan zou er in de rechtenlaag een pad bestaan waarlangs iemand meer
 * krijgt dan hem is toegekend, en dat is precies wat die laag moet uitsluiten.
 *
 * Gevolg dat hierbij hoort: rechten die de gekozen rol wél heeft en de echte
 * persoon niet, blijven geweigerd. Een beheerder die als SPELER kijkt, ziet dus
 * het scherm van een speler maar kan geen aanwezigheid opgeven.
 */
export function beperkTot(echteRechten, rol, teamGuid) {
  const nagebootst = ROLRECHTEN[rol]
    ? bouwRechten(
        ROLRECHTEN[rol].bereik === 'globaal'
          // Wie zelf ook IT-beheerder is, ziet als ADMIN net wat een gewone clubbeheerder dan ziet.
          ? { rollen: [{ rol, team_guid: null }], techniekApart: echteRechten.heeftRol('ITADM') }
          : rol === 'SPELER'
            ? { ploegenAlsSpeler: [teamGuid] }
            : rol === 'OUVO'
              ? { ploegenViaKind: [teamGuid] }
              : { rollen: [{ rol, team_guid: teamGuid }] }
      )
    : bouwRechten();

  return {
    mag(recht, team = null) {
      return nagebootst.mag(recht, team) && echteRechten.mag(recht, team);
    },
    ploegenMet(recht) {
      const van = nagebootst.ploegenMet(recht);
      if (van === '*') return echteRechten.ploegenMet(recht);
      return van.filter((guid) => echteRechten.mag(recht, guid));
    },
    heeftRol(gevraagd) {
      return nagebootst.heeftRol(gevraagd);
    },
    get rollen() {
      return nagebootst.rollen;
    },
    ploegenAls(gevraagd) {
      return nagebootst.ploegenAls(gevraagd).filter((guid) => echteRechten.mag('team.bekijken', guid));
    },
    get teams() {
      return nagebootst.teams.filter((guid) => echteRechten.mag('team.bekijken', guid));
    },
    overzicht() {
      const uit = {};
      for (const recht of RECHTEN) {
        const ploegen = this.ploegenMet(recht);
        if (ploegen === '*' || ploegen.length) uit[recht] = ploegen;
      }
      return uit;
    },
    heeftModule: (code) => echteRechten.heeftModule(code),
    get modulesUit() {
      return echteRechten.modulesUit;
    },
    testrol: { rol, team: teamGuid ?? null },
    echteBeheerder: echteRechten.mag('systeem.beheren'),
  };
}

/**
 * Bouwt het rechtenoverzicht van één persoon voor één seizoen.
 *
 * @param {object} bron
 * @param {Array<{rol: string, team_guid: string|null}>} bron.rollen
 *        Toegekende rollen: ADMIN, FINADM, COORD, COACH, PLOEGV.
 * @param {string[]} bron.ploegenAlsSpeler  ploeg-GUID's waar hij zelf speelt
 * @param {string[]} bron.ploegenViaKind    ploeg-GUID's waar een kind van hem speelt
 * @param {boolean} bron.techniekApart  er is een IT-beheerder: ADMIN doet de techniek dan niet meer zelf
 * @param {Set<string>} bron.modulesUit  modules die de club niet gebruikt: hun rechten heeft niemand, ook een ADMIN niet
 */
export function bouwRechten({ rollen = [], ploegenAlsSpeler = [], ploegenViaKind = [], techniekApart = false, modulesUit = new Set() } = {}) {
  const weg = rechtenWeg(modulesUit);
  const globaal = new Set();
  // recht -> Set van ploeg-GUID's
  const perTeam = new Map();
  const rolnamen = new Set();
  const teams = new Set();
  // rol -> Set van ploeg-GUID's, voor wie wil weten in welke functie iemand
  // aan een ploeg hangt (Mijn agenda, T23). Geen recht: wat iemand mág, blijft
  // enkel via mag() en ploegenMet() te vragen.
  const perRol = new Map();

  function geefTeamRecht(recht, teamGuid) {
    if (weg.has(recht)) return;
    if (!perTeam.has(recht)) perTeam.set(recht, new Set());
    perTeam.get(recht).add(teamGuid);
    teams.add(teamGuid);
  }

  function ken(rol, teamGuid) {
    const definitie = ROLRECHTEN[rol];
    // Een onbekende rol geeft geen rechten. Stil negeren is hier juist: een rol
    // die uit een oudere versie in de databank staat, mag nooit per ongeluk
    // meer opleveren dan bedoeld.
    if (!definitie) return;
    rolnamen.add(rol);
    if (rol === 'ADMIN' && !techniekApart) globaal.add('techniek.beheren');
    if (definitie.bereik === 'team' && teamGuid) perRol.set(rol, (perRol.get(rol) ?? new Set()).add(teamGuid));
    for (const recht of definitie.rechten) {
      if (definitie.bereik === 'globaal') {
        if (!weg.has(recht)) globaal.add(recht);
      } else if (teamGuid) geefTeamRecht(recht, teamGuid);
    }
  }

  for (const rij of rollen) ken(rij.rol, rij.team_guid);
  for (const guid of ploegenAlsSpeler) ken('SPELER', guid);
  for (const guid of ploegenViaKind) ken('OUVO', guid);

  return {
    /**
     * Mag deze persoon dit recht uitoefenen, en zo ja op deze ploeg?
     *
     * Een ploegrecht zonder ploeg opvragen levert altijd false op. Dat is
     * opzettelijk: een route die vergeet welke ploeg ze bedoelt, hoort te
     * weigeren en niet toevallig te slagen.
     */
    mag(recht, teamGuid = null) {
      if (globaal.has(recht)) return true;
      if (!teamGuid) return false;
      const ploegen = perTeam.get(recht);
      return Boolean(ploegen && ploegen.has(teamGuid));
    },

    /** Op welke ploegen mag dit recht uitgeoefend worden? */
    ploegenMet(recht) {
      if (globaal.has(recht)) return '*';
      return [...(perTeam.get(recht) ?? [])].sort();
    },

    heeftRol(rol) {
      return rolnamen.has(rol);
    },

    /** Van welke ploegen is iemand COACH, COORD, …? Altijd een lijst. */
    ploegenAls(rol) {
      return [...(perRol.get(rol) ?? [])].sort();
    },

    get rollen() {
      return [...rolnamen].sort();
    },

    get teams() {
      return [...teams].sort();
    },

    /** Gebruikt de club deze module? Voor wat aan geen enkel recht hangt, zoals een lijst in Mijn agenda. */
    heeftModule(code) {
      return !modulesUit.has(code);
    },
    get modulesUit() {
      return [...modulesUit];
    },

    /** Alles in één object, voor het scherm en voor foutmeldingen. */
    overzicht() {
      const uit = {};
      for (const recht of RECHTEN) {
        const ploegen = this.ploegenMet(recht);
        if (ploegen === '*' || ploegen.length) uit[recht] = ploegen;
      }
      return uit;
    },
  };
}
