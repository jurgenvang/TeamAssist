// De modules van de app (S31, 0.84.0): wat een club wil gebruiken.
//
// Een module uit neemt haar rechten weg (rechten.js), en daarmee de schermen en
// knoppen; haar routes antwoorden niet meer (index.js) en haar geplande taken
// lopen niet (geplandetaken.js). De gegevens blijven staan: weer aanzetten geeft
// alles terug zoals het was.
//
// Dit bestand kent geen databank, behalve in modulesUit(). Een route, recht of taak
// die nergens hoort, laat test/modules.test.mjs mislukken: anders zou iets nieuws
// ongemerkt blijven werken bij een club die het uitzette.
//
// Wat altijd aan staat, is geen module: aanmelden, personen en rollen, berichten,
// privacy, backup, het seizoen, de ploegen en de wedstrijden zelf.

export const MODULES = [
  {
    code: 'leden',
    naam: 'Ledenbeheer',
    uitleg: 'Spelers en staf ophalen bij Basketbal Vlaanderen, het ledenbestand, en nakijken wie nergens meer bij hoort.',
    rechten: ['leden.beheren', 'team.spelers.toevoegen'],
    paden: ['/api/admin/leden', '/api/admin/ledenbestand', '/api/admin/sjabloon', '/api/admin/personen/gelijkzetten', '/api/admin/personen/zonder-ploeg', '/api/admin/persoon/samenvoegen'],
    taken: ['leden'],
  },
  {
    code: 'ploegwerking',
    naam: 'Ploegwerking',
    uitleg: 'Trainingen, aanwezigheden, selecties, andere activiteiten, taken en vervoer bij een wedstrijd, en berichten van de coach.',
    vraagt: ['leden'],
    rechten: [
      'trainingen.plannen', 'team.configureren', 'team.trainingen.wijzigen', 'team.bericht.sturen', 'team.activiteit.beheren', 'team.indeling.beheren', 'team.aanwezigheid.bekijken',
      'team.aanwezigheid.vaststellen', 'team.selectie.beheren', 'team.taak.opnemen', 'speler.uitsluiten',
      'aanwezigheid.opgeven.eigen', 'aanwezigheid.opgeven.kind',
    ],
    paden: [
      '/api/aanwezigheid', '/api/antwoord', '/api/vervoer', '/api/mij/taak', '/api/mij/blijf', '/api/admin/activiteiten', '/api/admin/indeling', '/api/admin/aanwezigheid', '/api/admin/selectie', '/api/admin/wedstrijdtaken',
      '/api/admin/ploeg', '/api/admin/trainingen', '/api/admin/trainingsreeksen', '/api/admin/trainingsplan', '/api/admin/periodes',
    ],
    taken: ['afwezigheden', 'herinnering-opgave', 'herinnering-blijven', 'periodes', 'reistijden'],
  },
  {
    code: 'zalen',
    naam: 'Zaalbeheer',
    uitleg: 'Zalen met hun uren en sluitingen, en de rijtijd naar uitwedstrijden.',
    rechten: ['zalen.beheren'],
    paden: ['/api/admin/zalen', '/api/admin/reistijden'],
    taken: ['reistijden', 'botsingen'],
  },
  {
    code: 'kalender',
    naam: 'Clubkalender',
    uitleg: 'Het tabblad Mijn club: de wedstrijden en uitslagen van alle ploegen.',
    rechten: [],
    paden: ['/api/mijnclub'],
    taken: ['standen'],
  },
  {
    code: 'officials',
    naam: 'Youth officials',
    uitleg: 'Beschikbaarheden, aanduidingen, Regio en de woensdaglijst.',
    rechten: ['officials.opgeven', 'officials.vanaf_u14', 'officials.begeleiden', 'officials.beheren'],
    // /api/kalender/ is de agendalink van een official; /alles/ hoort bij iedereen (PADEN_BASIS).
    paden: ['/api/officials', '/api/admin/officials', '/api/extern', '/api/kalender'],
    taken: [
      'officials', 'woensdagregel', 'woensdag-terugval', 'avondcontrole', 'herinnering-avond', 'herinnering-ochtend', 'weekoverzicht',
      'regio', 'bond', 'ploegen-woensdag', 'ploegen-donderdag',
    ],
  },
  {
    code: 'vergoedingen',
    naam: 'Vergoeding officials',
    uitleg: 'De vergoeding per wedstrijd van de officials: tarieven, maand afsluiten en de staat voor de penningmeester.',
    vraagt: ['officials'],
    rechten: ['officials.vergoedingen'],
    paden: ['/api/officials/vergoeding', '/api/admin/officials/facturatie', '/api/admin/officials/tarieven'],
    taken: [],
  },
  // Apart van de officials: een club zonder youth officials heeft wel coaches.
  {
    code: 'coaches',
    naam: 'Vergoeding coaches',
    uitleg: 'Wat een coach per maand krijgt: een vast bedrag, of een tarief volgens functie en diploma.',
    rechten: ['coaches.vergoedingen'],
    paden: ['/api/coachvergoeding', '/api/admin/coachvergoeding'],
    taken: [],
  },
  // De module aan laat enkel het beheerscherm zien. Leden zien pas iets als de club het daar aanzet.
  {
    code: 'lidgeld',
    naam: 'Lidgeld',
    uitleg: 'Een bedrag per ploeg, betalen met een QR-code, en bijhouden wie betaalde. Leden zien het pas als je het bij Lidgeld aanzet.',
    vraagt: ['leden'],
    rechten: ['lidgeld.beheren'],
    paden: ['/api/lidgeld', '/api/admin/lidgeld'],
    taken: [],
  },
];

// Wat bij geen enkele module hoort, met naam: een nieuwe route, recht of taak hoort
// ofwel hier, ofwel hierboven.
export const PADEN_BASIS = [
  '/api/versie', '/api/config', '/api/privacy', '/api/branding', '/api/aanmeldlink', '/api/aanmeldsms', '/api/bevestig', '/api/aanmeldhulp', '/api/mailgebeurtenis', '/api/gezond', '/api/website', '/api/sessie', '/api/mij', '/api/meelezen',
  '/api/kalender/alles', '/api/extern/meldingen', '/api/berichten', '/api/mededeling', '/api/push', '/api/ploegen', '/api/ploeg',
  '/api/admin/privacy', '/api/admin/mededeling', '/api/admin/welkom', '/api/admin/bevestiging', '/api/admin/sms', '/api/admin/vbl-diagnose', '/api/admin/teams', '/api/admin/team-leden', '/api/admin/oudervragen', '/api/admin/vragen',
  '/api/admin/personen', '/api/admin/persoon', '/api/admin/rollen', '/api/admin/mails', '/api/admin/meldingen', '/api/admin/aanmeldingen', '/api/admin/seizoen',
  '/api/admin/instellingen', '/api/clubinfo', '/api/admin/clubinfo', '/api/admin/aandacht', '/api/admin/modules', '/api/admin/meekijken', '/api/admin/backup', '/api/admin/testgegevens', '/api/admin/logboek', '/api/admin/taken', '/api/admin/wedstrijden',
  '/api/admin/eigen-wedstrijden', '/api/admin/cijfers', '/api/admin/branding-voorstel',
];
export const RECHTEN_BASIS = [
  'systeem.beheren', 'techniek.beheren', 'logboek.bekijken', 'instellingen.wijzigen', 'personen.beheren', 'persoonsgegevens.bekijken',
  'persoonsgegevens.backup', 'financieel.bekijken', 'wedstrijden.beheren', 'team.bekijken', 'team.spelers.namen', 'team.spelers.bekijken',
  'team.telefoon.bekijken',
];
export const TAKEN_BASIS = ['opkuis', 'nachtbackup', 'accounts', 'mails', 'teams', 'seizoen', 'bondcontrole', 'wedstrijden'];

// De naam in taak_runs is soms een andere dan die van de planner.
const TAAKRUNS = { leden: ['leden-sync'], officials: ['officials-sync', 'regio-sync', 'bond-sync'] };

export const SLEUTEL = 'modules_uit';
/** Wat de platformbeheerder voor deze club niet beschikbaar maakt (0.86.0). De club kan het niet zelf aanzetten. */
export const GEBLOKKEERD = 'modules_geblokkeerd';
const CODES = MODULES.map((m) => m.code);

/**
 * Wat er werkelijk uit staat: wat de beheerder uitzette, en wat zonder dat niet kan.
 * Enkel het eerste wordt bewaard. Zet hij Ledenbeheer weer aan, dan komt
 * Ploegwerking dus vanzelf mee terug.
 */
export function effectiefUit(gekozen) {
  const uit = new Set([...gekozen].filter((c) => CODES.includes(c)));
  for (let vorig = -1; vorig !== uit.size; ) {
    vorig = uit.size;
    for (const m of MODULES) if ((m.vraagt ?? []).some((v) => uit.has(v))) uit.add(m.code);
  }
  return uit;
}

/** De bewaarde tekst als lijst. Een onbekende code (een latere versie) doet niets. */
export const leesGekozen = (waarde) => String(waarde ?? '').split(',').map((c) => c.trim()).filter((c) => CODES.includes(c));

/** @returns {Promise<Set<string>>} de codes van de modules die uit staan */
export async function modulesUit(db) {
  const rijen = (await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel IN (?, ?)`).bind(SLEUTEL, GEBLOKKEERD).all()).results ?? [];
  return effectiefUit(rijen.flatMap((r) => leesGekozen(r.waarde)));
}

/** De rechten die niemand heeft zolang deze modules uit staan. */
export function rechtenWeg(uit) {
  return new Set(MODULES.filter((m) => uit.has(m.code)).flatMap((m) => m.rechten));
}

const past = (pad, begin) => pad === begin || pad.startsWith(`${begin}/`);

/** Bij welke module hoort dit pad? null: bij geen enkele. Het langste pad wint. */
export function moduleVanPad(pad) {
  let beste = { lengte: 0, code: null };
  const kijk = (begin, code) => {
    if (begin.length > beste.lengte && past(pad, begin)) beste = { lengte: begin.length, code };
  };
  for (const b of PADEN_BASIS) kijk(b, null);
  for (const m of MODULES) for (const p of m.paden) kijk(p, m.code);
  return beste.code;
}

/** Loopt deze geplande taak nog? Een taak van twee modules loopt zolang er één aan staat. */
export function taakLoopt(taak, uit) {
  const van = MODULES.filter((m) => m.taken.includes(taak));
  return van.length === 0 || van.some((m) => !uit.has(m.code));
}

/** Hoort deze regel uit taak_runs bij een module die uit staat? Dan is stilte geen storing. */
export function runHoortStilTeZijn(run, uit) {
  return MODULES.some((m) => uit.has(m.code) && (TAAKRUNS[m.code] ?? []).includes(run));
}
