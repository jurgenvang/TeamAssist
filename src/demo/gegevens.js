// De verzonnen club van de demo (S110, 0.114.0).
//
// Alles hier bestaat niet: de club, de gemeente, de mensen, hun nummers en adressen. De e-mailadressen
// eindigen op .example, een naam die nooit van iemand kan zijn. De datums tellen vanaf vandaag.
//
// Geen toeval en geen klok: dezelfde dag geeft altijd dezelfde club, zodat een test ze kan nakijken.
// Houd het licht: op het gratis plan heeft een verzoek maar tien milliseconden rekentijd.

import { brusselDatum, brusselWeekdag, plusDagen } from '../lib/klok.js';
import { seizoenVanMaand } from '../lib/seizoensgrens.js';
import { takenVoorWedstrijd } from '../lib/wedstrijdtaken.js';
import { taakRegel } from '../lib/taakregels.js';

const CLUB = 'BVBL9999';
const NAAM = 'BC Voorbeeldhove';
/** Voor tools/nieuwe-club.mjs: zo staat de naam er al voor iemand zich aanmeldt. */
export const DEMOCLUB = { nummer: CLUB, naam: NAAM };
const mail = (id) => `${id}@demo.example`;

/** De personen die een bezoeker kan spelen. Hun nummer en adres blijven altijd dezelfde: daaraan hangt zijn sessie. */
export const ROLLEN = Object.fromEntries(
  [['ouder', 'sofie'], ['coach', 'tom'], ['official', 'jonas'], ['beheerder', 'els']].map(([rol, wie]) => [rol, { id: `demo-${wie}`, email: mail(wie) }])
);

const VOORNAMEN = ['Lars', 'Mila', 'Finn', 'Nora', 'Arthur', 'Ella', 'Jules', 'Marie', 'Noah', 'Lotte', 'Stan', 'Fien', 'Warre', 'Juna', 'Vic', 'Amber', 'Seppe', 'Lina', 'Kobe', 'Elise', 'Mats', 'Roos', 'Briek', 'Hanne', 'Milo', 'Julie', 'Otis', 'Louise', 'Lowie', 'Jade'];
const OUDERNAMEN = ['Karen', 'Wim', 'Inge', 'Bart', 'Nele', 'Koen', 'Katrien', 'Peter', 'Ann', 'Steven', 'Leen', 'Geert', 'Hilde', 'Dirk', 'Sara', 'Johan', 'Veerle', 'Pieter', 'Liesbeth', 'Kris'];
const ACHTERNAMEN = ['Wouters', 'Claes', 'Goossens', 'Willems', 'Mertens', 'Lambrecht', 'De Smet', 'Hermans', 'Aerts', 'Pauwels', 'Van Damme', 'Martens', 'Segers', 'Baert', 'Michiels', 'Lemmens', 'De Cock', 'Thijs', 'Bogaert', 'Smets'];
const TEGEN = ['Zandbeke', 'Molenrode', 'Lindeveld', 'Waterdaal', 'Heuvelgem', 'Kasteelhoek', 'Berkendonk'];

const PLOEGEN = [
  { code: 'G10', kort: 'U10 A', lid: 'BC Voorbeeldhove G10 A', leeftijd: 9, spelers: 8, training: [[1, '17:30', '18:30'], [3, '14:00', '15:30']], thuis: '09:30', uit: '10:00', reeks: 'ING1031A', poule: 'U10 regio A', cent: 22000 },
  { code: 'G12', kort: 'U12 A', lid: 'BC Voorbeeldhove G12 A', leeftijd: 11, spelers: 9, training: [[2, '18:00', '19:30'], [4, '18:00', '19:30']], thuis: '11:30', uit: '11:00', reeks: 'ING1231C', poule: 'U12 regio C', cent: 24000 },
  { code: 'G14', kort: 'U14 A', lid: 'BC Voorbeeldhove G14 A', leeftijd: 13, spelers: 10, training: [[1, '18:30', '20:00'], [5, '18:00', '19:30']], thuis: '14:00', uit: '13:00', reeks: 'ING1422H', poule: 'U14 niveau 2 ronde 2 H', cent: 26000 },
  { code: 'J16', kort: 'U16 A', lid: 'BC Voorbeeldhove J16 A', leeftijd: 15, spelers: 10, training: [[2, '19:30', '21:00'], [5, '19:30', '21:00']], thuis: '16:30', uit: '15:00', reeks: 'INJ1611F', poule: 'U16 niveau 1 F', cent: 26000 },
  { code: 'HSE', kort: 'Heren A', lid: 'BC Voorbeeldhove HSE A', leeftijd: 24, spelers: 10, training: [[3, '20:30', '22:00'], [5, '21:00', '22:30']], thuis: '20:30', uit: '20:00', reeks: 'LIHSE2B', poule: 'Heren 2e provinciale B', cent: 30000 },
];
const WEEK_VAN = -4; // trainingen: vier weken terug, acht vooruit
const WEEK_TOT = 8;
const RONDEN_VOORBIJ = 7; // van de veertien speeldagen

/** Een getal van 0 tot `tot`, altijd hetzelfde voor dezelfde `n`. */
const kies = (n, tot) => (Math.imul(n + 7, 2654435761) >>> 9) % tot;

/** Heen en terug, elke ploeg een keer per speeldag (de methode van Berger). De eigen ploeg is nummer 0. */
function speeldagen(aantal) {
  const heen = Array.from({ length: aantal - 1 }, (_, r) => {
    const rij = [0, ...Array.from({ length: aantal - 1 }, (_, i) => ((i + r) % (aantal - 1)) + 1)];
    return Array.from({ length: aantal / 2 }, (_, i) => [rij[i], rij[aantal - 1 - i]]).map(([a, b], i) => ((r + i) % 2 ? [b, a] : [a, b]));
  });
  return [...heen, ...heen.map((dag) => dag.map(([a, b]) => [b, a]))];
}
const SCHEMA = speeldagen(TEGEN.length + 1);

export function demoGegevens(nu = new Date()) {
  const vandaag = brusselDatum(nu);
  const maandag = plusDagen(vandaag, 1 - brusselWeekdag(nu));
  const dag = (week, weekdag) => plusDagen(maandag, week * 7 + weekdag - 1);
  const over = (n) => plusDagen(vandaag, n);
  // Op het uur, en elk uur maar een keer uitgerekend: een datum maken is hier het duurste werk.
  const uren = new Map();
  const geleden = (n) => {
    const u = Math.round(n);
    if (!uren.has(u)) uren.set(u, new Date(nu.getTime() - u * 3600000).toISOString().slice(0, 19).replace('T', ' '));
    return uren.get(u);
  };
  const jaar = Number(vandaag.slice(0, 4));
  const seizoen = seizoenVanMaand(vandaag.slice(0, 7));
  const beginjaar = Number(seizoen.slice(0, 4));
  const guidVoor = (regio) => `BVBL${seizoen.slice(2, 4)}${seizoen.slice(5)}${regio}`;

  const t = Object.fromEntries(
    ['seizoenen', 'personen', 'accounts', 'contactbewijzen', 'teams', 'rollen', 'team_spelers', 'ouder_kind', 'logboek', 'berichten', 'mededelingen', 'instellingen', 'zalen', 'zaal_blokken',
      'zaal_sluitingen', 'periodes', 'trainingsreeksen', 'trainingen', 'wedstrijden', 'aanwezigheden', 'afwezigheden', 'wedstrijdtaken', 'taak_runs', 'officials_wedstrijd', 'officials_beschikbaarheid',
      'officials_aanduidingen', 'officials_mentors', 'officials_mentor_beschikbaarheid', 'reistijden', 'vervoer_autos', 'vervoer_passagiers', 'gezinsmomenten', 'activiteiten', 'activiteit_ploegen',
      'activiteit_antwoorden', 'standen', 'coach_tarieven', 'app_meldingen', 'ploegberichten', 'activiteit_notas', 'clubvragen', 'lidgeld_bedragen', 'lidgelden', 'lidgeld_betalingen'].map((n) => [n, []])
  );
  t.seizoenen.push({ code: seizoen, naam: `${beginjaar}-${beginjaar + 1}`, actief: 1 });

  // --- De mensen --------------------------------------------------------------
  const personen = new Map();
  const mens = (id, voornaam, achternaam, leeftijd, anders = {}) => {
    const n = personen.size + 1;
    const volwassen = leeftijd >= 18;
    const p = {
      id: `demo-${id}`, voornaam, achternaam,
      // De eerste maanden van het jaar: zo is iemand van achttien het zeker al voor een wedstrijd van volgende week.
      geboortedatum: `${jaar - leeftijd - 1}-${String((n % 11) + 1).padStart(2, '0')}-${String((n % 27) + 1).padStart(2, '0')}`,
      email: volwassen || leeftijd >= 15 ? mail(id) : null,
      tel_gsm: volwassen ? `+3245000${String(n).padStart(4, '0')}` : null,
      rel_guid: `DEMO-${n}`, lid_nr: null, gsm_delen: n % 3 ? 'team' : 'begeleiding',
      straat: ['Kerkstraat', 'Molenweg', 'Stationslaan', 'Dorpsplein', 'Beukendreef'][n % 5], nummer: String((n * 7) % 90 + 1), postcode: '9999', gemeente: 'Voorbeeldhove',
      foto_toestemming: n % 9 ? 1 : 0, foto_op: geleden(900), foto_door: `demo-${id}`, vervoer_training: 0, rondleiding_op: geleden(800), diploma: null, taal: 'nl', taal_gekozen: 1,
      ...anders,
    };
    personen.set(p.id, p);
    t.personen.push(p);
    return p;
  };
  const lidNr = () => String(9900000 + personen.size);
  const rol = (id, r, team = null, functie = null) =>
    t.rollen.push({ persoon_id: `demo-${id}`, rol: r, team_guid: team && team.guid, seizoen: team && seizoen, functie, bron: team ? 'vbl' : 'club' });

  const ploegen = PLOEGEN.map((p) => ({ ...p, guid: `${CLUB}${p.code}  1`, wie: [] }));
  const [u10, u12, u14, u16, heren] = ploegen;
  for (const p of ploegen) {
    t.teams.push({
      guid: p.guid, seizoen, naam: p.lid, naam_kort: p.kort, categorie: p.code, gevolgd: 1, selectie_aan: p === u14 || p === heren ? 1 : 0, herinnering_opgave: 1,
      onderwijsgroep: { J16: 'secundair', G14: 'secundair', HSE: 'hoger' }[p.code] ?? 'geen', laatst_gezien: geleden(5), trainingen_per_week: 2,
    });
    t.lidgeld_bedragen.push({ seizoen, team_guid: p.guid, bedrag_cent: p.cent });
  }

  const sofie = mens('sofie', 'Sofie', 'Peeters', 42, { lid_nr: '9900101', vervoer_training: 1, foto_toestemming: 1 });
  const tom = mens('tom', 'Tom', 'De Ridder', 36, { lid_nr: '9900102', diploma: 'instructeur_b', foto_toestemming: 1 });
  const jonas = mens('jonas', 'Jonas', 'Maes', 20, { lid_nr: '9900103', foto_toestemming: 1 });
  const els = mens('els', 'Els', 'Janssens', 47, { foto_toestemming: 1 });
  const vader = mens('dries', 'Dries', 'Jacobs', 44, { lid_nr: '9900104' });
  const echt = [sofie, tom, jonas, els];

  const inPloeg = (p, ploeg, bij = ploeg.wie.length) => {
    ploeg.wie.push(p);
    t.team_spelers.push({ persoon_id: p.id, team_guid: ploeg.guid, seizoen, rugnummer: String(4 + bij), bron: 'vbl', bij_bond: 1 });
  };
  const ouderVan = (ouder, kind) => t.ouder_kind.push({ ouder_id: ouder.id, kind_id: kind.id });

  // Het gezin van Sofie: een kind in de U12 en een in de U14, dus bij een coach die de bezoeker ook kan spelen.
  for (const [id, naam, leeftijd, ploeg] of [['noor', 'Noor', u12.leeftijd, u12], ['emiel', 'Emiel', u14.leeftijd, u14]]) {
    const kind = mens(id, naam, 'Jacobs', leeftijd, { lid_nr: lidNr(), foto_toestemming: 1, foto_door: sofie.id });
    inPloeg(kind, ploeg);
    ouderVan(sofie, kind);
    ouderVan(vader, kind);
  }
  inPloeg(jonas, heren);

  const helpers = new Map(ploegen.map((p) => [p, []])); // wie een taak bij een wedstrijd kan doen
  helpers.get(u12).push(sofie, vader);
  helpers.get(u14).push(sofie, vader);
  let n = 0;
  for (const ploeg of ploegen) {
    while (ploeg.wie.length < ploeg.spelers) {
      n += 1;
      const achternaam = ACHTERNAMEN[(n * 3) % ACHTERNAMEN.length];
      const kind = mens(`speler${n}`, VOORNAMEN[(n - 1) % VOORNAMEN.length], achternaam, ploeg.leeftijd + (ploeg === heren ? kies(n, 9) : 0), { lid_nr: lidNr() });
      inPloeg(kind, ploeg);
      if (ploeg === heren) {
        helpers.get(ploeg).push(kind);
        continue;
      }
      for (let o = 0; o < (n % 3 ? 2 : 1); o += 1) {
        const ouder = mens(`ouder${n}${o ? 'b' : 'a'}`, OUDERNAMEN[(n * 2 + o) % OUDERNAMEN.length], o ? ACHTERNAMEN[(n * 3 + 7) % ACHTERNAMEN.length] : achternaam, 38 + (n % 12), { lid_nr: (n + o) % 2 ? lidNr() : null });
        ouderVan(ouder, kind);
        if (ouder.lid_nr) helpers.get(ploeg).push(ouder);
      }
    }
  }

  // De begeleiding. Tom is de coach die een bezoeker speelt.
  rol('tom', 'COACH', u14, 'hoofd');
  rol('tom', 'COACH', u12, 'assistent');
  const coaches = new Map([[u14, tom]]);
  for (const [id, voornaam, achternaam, leeftijd, diploma, ploeg] of [
    ['greet', 'Greet', 'Vermeulen', 33, 'initiator', u10], ['yves', 'Yves', 'Desmedt', 41, 'initiator', u12], ['pol', 'Pol', 'Verhaegen', 52, 'trainer_b', u16], ['hans', 'Hans', 'Cools', 48, 'trainer_a', heren],
  ]) {
    coaches.set(ploeg, mens(id, voornaam, achternaam, leeftijd, { lid_nr: lidNr(), diploma }));
    rol(id, 'COACH', ploeg, 'hoofd');
  }
  mens('rita', 'Rita', 'Van Acker', 55, { lid_nr: lidNr() });
  for (const p of [u10, u12, u14]) rol('rita', 'COORD', p);
  rol(vader.id.slice(5), 'PLOEGV', u14);

  // Beheer en officials. Nog een beheerder, zoals een echte club er beter twee heeft.
  rol('els', 'ADMIN');
  rol('els', 'YOADM');
  mens('guy', 'Guy', 'Brants', 58);
  rol('guy', 'ADMIN');
  rol('guy', 'FINADM');
  rol('jonas', 'YOPLUS');
  rol('jonas', 'MENTOR');
  const fluiters = [jonas];
  for (const p of u16.wie.slice(0, 5)) {
    fluiters.push(p);
    rol(p.id.slice(5), 'YO');
  }
  for (const p of heren.wie.slice(1, 3)) {
    fluiters.push(p);
    rol(p.id.slice(5), 'YOPLUS');
  }
  const plus = fluiters.filter((p) => heren.wie.includes(p));

  for (const [i, p] of t.personen.filter((x) => x.email).entries()) {
    if (i % 7 === 6 && !echt.includes(p)) continue;
    t.accounts.push({ sub: `demo-${i}`, persoon_id: p.id, email: p.email, eerste_aanmelding: geleden(900), laatste_aanmelding: geleden(1 + kies(i, 300)) });
    t.contactbewijzen.push({ persoon_id: p.id, soort: 'email', waarde: p.email, stand: 'ja', beantwoord_op: geleden(900) });
    if (p.tel_gsm) t.contactbewijzen.push({ persoon_id: p.id, soort: 'gsm', waarde: p.tel_gsm, stand: 'ja', beantwoord_op: geleden(900) });
  }

  // --- Zalen en trainingen ----------------------------------------------------
  t.zalen.push(
    { id: 'demo-hal', naam: 'Sporthal De Linde', adres: 'Sportlaan 1, 9999 Voorbeeldhove', vbl_acc_guid: 'DEMOHAL', terreinen: 2, open_op_feestdagen: 0 },
    { id: 'demo-school', naam: 'Turnzaal De Wijzer', adres: 'Schoolstraat 12, 9999 Voorbeeldhove', vbl_acc_guid: 'DEMOSCHOOL', terreinen: 1, open_op_feestdagen: 0 }
  );
  for (const [weekdag, begin, einde] of [[1, '17:30', '20:00'], [2, '18:00', '21:00'], [3, '20:30', '22:00'], [4, '18:00', '21:00'], [5, '18:00', '22:30']])
    t.zaal_blokken.push({ zaal_id: 'demo-hal', seizoen, weekdag, begin, einde, terreinen: 1 });
  t.zaal_blokken.push({ zaal_id: 'demo-school', seizoen, weekdag: 3, begin: '13:30', einde: '16:00', terreinen: 1 });
  t.zaal_sluitingen.push({ zaal_id: 'demo-school', van: dag(5, 1), tot: dag(5, 7), reden: 'examens in de turnzaal' });
  t.periodes.push({ seizoen, naam: 'Clubvrije week', van: dag(WEEK_TOT + 1, 1), tot: dag(WEEK_TOT + 1, 7), soort: 'vakantie', doelgroep: 'iedereen', bron: 'club' });

  const zaalVan = (p, weekdag) => (p === u10 && weekdag === 3 ? 'demo-school' : 'demo-hal');
  for (const p of ploegen) {
    for (const [weekdag, begin, einde] of p.training) {
      const reeks = t.trainingsreeksen.length + 1;
      t.trainingsreeksen.push({ id: reeks, team_guid: p.guid, seizoen, weekdag, begin, einde, zaal_id: zaalVan(p, weekdag), van: dag(WEEK_VAN, 1), tot: dag(WEEK_TOT, 7) });
      for (let w = WEEK_VAN; w <= WEEK_TOT; w += 1) {
        const dicht = zaalVan(p, weekdag) === 'demo-school' && w === 5;
        t.trainingen.push({
          id: t.trainingen.length + 1, team_guid: p.guid, seizoen, reeks_id: reeks, datum: dag(w, weekdag), begin, einde, zaal_id: zaalVan(p, weekdag),
          status: dicht ? 'zaal_niet_beschikbaar' : 'gepland', handmatig_gewijzigd: 0, opmerking: null,
        });
      }
    }
  }
  const komend = (lijst, ploeg, i = 0) => lijst.filter((x) => x.team_guid === ploeg.guid && x.datum > vandaag).sort((a, b) => (a.datum < b.datum ? -1 : 1))[i];
  Object.assign(komend(t.trainingen, u14, 2), { status: 'afgelast', handmatig_gewijzigd: 1, opmerking: 'de coach is die avond op bijscholing' });

  // --- Wedstrijden, uitslagen en standen ---------------------------------------
  const competitie = (ploeg, i, { reeks, naam, eersteWeek, dagen, stand }) => {
    const poule = `${guidVoor('9170')}${reeks}`;
    const rij = [ploeg.lid, ...TEGEN.map((x) => `${x} ${ploeg.code} A`)].map((x, k) => ({
      guid: k ? `BVBL99${String(k).padStart(2, '0')}${ploeg.code}  1` : ploeg.guid, naam: x, rang: 0, gespeeld: 0, gewonnen: 0, gelijk: 0, verloren: 0, punten: 0, voor: 0, tegen: 0,
    }));
    const hoog = ploeg === heren ? 60 : 34;
    dagen.forEach((matchen, r) => {
      const thuisdag = dag(eersteWeek + r, 6);
      const week = plusDagen(thuisdag, 1);
      for (const [k, [a, b]] of matchen.entries()) {
        const eigen = a === 0 || b === 0;
        const thuis = a === 0;
        const datum = eigen && !thuis ? week : thuisdag;
        // Hoe lager het nummer, hoe sterker; met genoeg verschil dat er ook eens een verrassing is.
        const score = (x, m) => hoog + 14 - Math.min(x, 7) * 2 + kies(r * 97 + k * 13 + m + i * 31, 19);
        const [voor, tegen] = [score((a + 2) % 8, 1), score((b + 2) % 8, 5)];
        const punten = [voor === tegen ? voor + 2 : voor, tegen];
        const gespeeld = datum < vandaag;
        if (gespeeld) {
          for (const [x, y, z] of [[rij[a], punten[0], punten[1]], [rij[b], punten[1], punten[0]]]) {
            x.gespeeld += 1;
            x.voor += y;
            x.tegen += z;
            x[y > z ? 'gewonnen' : 'verloren'] += 1;
            x.punten += y > z ? 3 : 1;
          }
        }
        if (!eigen) continue;
        const ander = TEGEN[(thuis ? b : a) - 1];
        t.wedstrijden.push({
          id: t.wedstrijden.length + 1, wedstrijd_guid: `${poule}${String.fromCharCode(65 + (r % 26))}${String.fromCharCode(65 + k)}`, team_guid: ploeg.guid, seizoen, datum, begin: thuis ? ploeg.thuis : ploeg.uit,
          thuis: thuis ? 1 : 0, tegenstander: `${ander} ${ploeg.code} A`, locatie_tekst: thuis ? 'Sporthal De Linde' : `Sporthal ${ander}`, vbl_acc_guid: thuis ? 'DEMOHAL' : `DEMO${ander}`,
          uitslag: gespeeld ? `${String(punten[0]).padStart(3)}-${String(punten[1]).padStart(3)}` : null, laatst_gezien: geleden(5), bron: 'vbl',
          selectie_gepubliceerd: 0,
        });
      }
    });
    if (!stand) return;
    rij.sort((x, y) => y.punten - x.punten || y.voor - y.tegen - (x.voor - x.tegen));
    rij.forEach((x, k) => { x.rang = k + 1; });
    t.standen.push({ poule_guid: poule, seizoen, naam, rijen: JSON.stringify(rij), opgehaald: geleden(4) });
  };
  ploegen.forEach((p, i) => {
    const stand = ![u10, u12].includes(p);
    // De U14 speelde eerst een andere ronde: zo is er ook een rangschikking die voorbij is.
    if (p === u14) competitie(p, 9, { reeks: 'ING1411A', naam: 'U14 niveau 1 ronde 1 A', eersteWeek: -RONDEN_VOORBIJ * 2 - 1, dagen: SCHEMA.slice(0, 7), stand });
    // De ene ploeg begint thuis en de andere uit.
    competitie(p, i, { reeks: p.reeks, naam: p.poule, eersteWeek: -RONDEN_VOORBIJ, dagen: i % 2 ? [...SCHEMA.slice(7), ...SCHEMA.slice(0, 7)] : SCHEMA, stand });
  });
  const extra = (guid, ploeg, datum, begin, tegenstander, thuis, bron) =>
    t.wedstrijden.push({
      id: t.wedstrijden.length + 1, wedstrijd_guid: guid, team_guid: ploeg.guid, seizoen, datum, begin, thuis, tegenstander, locatie_tekst: thuis ? 'Sporthal De Linde' : 'Sporthal Berkendonk',
      vbl_acc_guid: thuis ? 'DEMOHAL' : 'DEMOBerkendonk', uitslag: null, laatst_gezien: null, bron, selectie_gepubliceerd: 0,
    });
  extra(`${guidVoor('9140')}BVBH01AB`, heren, dag(2, 4), '20:30', 'Kasteelhoek HSE A', 1, 'vbl');
  extra('HAND-demo-1', u10, dag(3, 7), '10:00', 'Lentetoernooi Berkendonk', 0, 'handmatig');
  for (const [i, x] of TEGEN.entries())
    t.reistijden.push({ acc_guid: `DEMO${x}`, naam: `Sporthal ${x}`, club_guid: `BVBL99${String(i + 1).padStart(2, '0')}`, adres: `Sportpark 1, ${x}`, minuten: 12 + kies(i, 35), bron: 'club', vanaf: null });

  // --- Wie komt er, en wie was er ----------------------------------------------
  const ouderId = new Map(t.ouder_kind.map((o) => [o.kind_id, o.ouder_id]));
  const gekwetst = u14.wie[3];
  const [ziekVan, ziekTot] = [over(-9), over(12)];
  t.afwezigheden.push({ id: 1, persoon_id: gekwetst.id, van: ziekVan, tot: ziekTot, reden: 'gekwetst', toelichting: 'verstuikte enkel', door: ouderId.get(gekwetst.id), opgegeven_op: geleden(220) });
  const eigenGezin = new Set([...t.ouder_kind.filter((o) => o.ouder_id === sofie.id).map((o) => o.kind_id), jonas.id]);
  const laatsteU14 = t.trainingen.filter((x) => x.team_guid === u14.guid && x.datum < vandaag).reduce((m, x) => (x.datum > m ? x.datum : m), '');
  const perGuid = new Map(ploegen.map((p) => [p.guid, p]));
  const aanwezig = (soort, x) => {
    const weken = (Date.parse(x.datum) - Date.parse(vandaag)) / 604800000;
    if (weken < -3.5 || weken > 1.6 || x.status === 'afgelast') return;
    const ploeg = perGuid.get(x.team_guid);
    const voorbij = x.datum < vandaag;
    // Van de laatste training van de U14 moet de coach nog ingeven wie er was.
    const nogTeDoen = soort === 'training' && ploeg === u14 && x.datum === laatsteU14;
    ploeg.wie.forEach((p, i) => {
      const kans = kies(x.id * 41 + i * 17 + (soort === 'training' ? 0 : 5000), 100);
      const ziek = p === gekwetst && x.datum >= ziekVan && x.datum <= ziekTot;
      // Wat nog komt: niet iedereen antwoordde al. Het gezin en de official van de bezoeker kiezen zelf.
      if (!ziek && !voorbij && (kans >= 72 || eigenGezin.has(p.id))) return;
      const weg = ziek || (voorbij ? kans < 12 : kans < 10);
      t.aanwezigheden.push({
        soort, activiteit_id: x.id, team_guid: x.team_guid, seizoen, persoon_id: p.id, hoedanigheid: 'SPELER',
        opgave_status: weg ? 'afwezig' : 'aanwezig', opgave_reden: ziek ? 'gekwetst' : weg ? ['ziek', 'ander', 'ander'][kans % 3] : null, opgave_toelichting: null,
        opgave_door: ouderId.get(p.id) ?? p.id, opgave_tijdstip: geleden(voorbij ? -weken * 168 + 20 : 1 + (kans % 60)),
        vaststelling_status: !voorbij || nogTeDoen ? null : weg ? 'afwezig' : kans > 95 ? 'te_laat' : 'aanwezig', vaststelling_door: !voorbij || nogTeDoen ? null : coaches.get(ploeg).id,
        vaststelling_tijdstip: !voorbij || nogTeDoen ? null : geleden(Math.max(1, -weken * 168 - 22)), afwezigheid_id: ziek ? 1 : null,
      });
    });
  };
  for (const x of t.trainingen) aanwezig('training', x);
  for (const x of t.wedstrijden) aanwezig('wedstrijd', x);

  // --- Taken bij een wedstrijd --------------------------------------------------
  const perWedstrijd = [...t.wedstrijden].sort((a, b) => (a.datum + a.begin < b.datum + b.begin ? -1 : 1));
  let beurt = 0;
  for (const w of perWedstrijd) {
    if (w.datum < dag(-3, 1)) continue;
    const ploeg = perGuid.get(w.team_guid);
    const bezig = new Set();
    for (const taak of takenVoorWedstrijd({ categorie: ploeg.code, thuis: w.thuis === 1 })) {
      beurt += 1;
      const wie = helpers.get(ploeg).filter((p) => !bezig.has(p.id) && !taakRegel(p, taak, w.datum).niet && (w.datum < vandaag || p !== sofie));
      // Voorbij: alles ingevuld. De komende twee weken: twee op de drie. Daarna nog niets.
      const doet = w.datum < vandaag || (w.datum <= over(14) && beurt % 3) ? wie[beurt % wie.length] : null;
      if (doet) bezig.add(doet.id);
      t.wedstrijdtaken.push({ wedstrijd_id: w.id, taak, persoon_id: doet?.id ?? null, toegewezen_door: doet ? coaches.get(ploeg).id : null, toegewezen_tijdstip: doet ? geleden(90) : null });
    }
  }
  const taakVan = (w, taak) => t.wedstrijdtaken.find((x) => x.wedstrijd_id === w.id && x.taak === taak);
  const thuisU12 = perWedstrijd.find((w) => w.team_guid === u12.guid && w.thuis && w.datum > vandaag);
  Object.assign(taakVan(thuisU12, 'klok'), { persoon_id: sofie.id, toegewezen_door: sofie.id, toegewezen_tijdstip: geleden(30) });

  // --- Officials ------------------------------------------------------------------
  const thuis = perWedstrijd.filter((w) => w.thuis && w.bron === 'vbl' && w.datum >= dag(-8, 1));
  let kandidaat = 0;
  for (const w of thuis) {
    const ploeg = perGuid.get(w.team_guid);
    const vanBond = ploeg === heren;
    const jong = ploeg === u10 || ploeg === u12;
    const binnenkort = w.datum <= over(9);
    t.officials_wedstrijd.push({
      wedstrijd_id: w.id, cat_code: ploeg.code, poule_naam: ploeg.poule, off_namen: vanBond && binnenkort ? '["Ilse Fictief","Raf Verzonnen"]' : '[]', off_aantal: vanBond && binnenkort ? 2 : 0,
      scope: !vanBond && (jong || binnenkort) ? 1 : 0, scope_reden: jong ? 'auto' : !vanBond && binnenkort ? 'woensdag' : null, refs_bevestigd: 0,
    });
    if (vanBond || (!jong && !binnenkort)) continue;
    const mag = (jong ? fluiters : plus).filter((p) => !ploeg.wie.includes(p));
    // Voorbij: twee. Binnenkort: twee, een of nog niemand. Later: nog niemand.
    const aantal = w.datum < vandaag ? 2 : binnenkort ? [1, 2, 0][kandidaat % 3] : 0;
    for (let k = 0; k < aantal; k += 1) t.officials_aanduidingen.push({ wedstrijd_id: w.id, persoon_id: mag[(kandidaat + k) % mag.length].id, toegewezen_door: els.id, toegewezen_op: geleden(120) });
    if (w.datum >= vandaag) {
      for (const [k, p] of mag.entries()) {
        if (p !== jonas && kies(w.id * 7 + k, 3)) t.officials_beschikbaarheid.push({ persoon_id: p.id, wedstrijd_id: w.id, status: kies(w.id * 7 + k, 3) === 1 ? 'ja' : 'nee' });
      }
    }
    kandidaat += 1;
  }
  // Jonas heeft altijd iets in zijn lijst staan: een aanduiding, een wedstrijd waar hij kan, en een als mentor.
  const straks = thuis.filter((w) => w.datum > vandaag && [u10.guid, u12.guid].includes(w.team_guid));
  const aangeduid = (w) => t.officials_aanduidingen.filter((a) => a.wedstrijd_id === w.id);
  const [eerste, tweede, derde] = straks;
  if (!aangeduid(eerste).some((a) => a.persoon_id === jonas.id)) {
    t.officials_aanduidingen = t.officials_aanduidingen.filter((a) => a !== aangeduid(eerste)[1]);
    t.officials_aanduidingen.push({ wedstrijd_id: eerste.id, persoon_id: jonas.id, toegewezen_door: els.id, toegewezen_op: geleden(60) });
  }
  t.officials_aanduidingen = t.officials_aanduidingen.filter((a) => a.persoon_id !== jonas.id || (a.wedstrijd_id !== tweede.id && a.wedstrijd_id !== derde.id));
  t.officials_beschikbaarheid.push({ persoon_id: jonas.id, wedstrijd_id: eerste.id, status: 'ja' }, { persoon_id: jonas.id, wedstrijd_id: derde.id, status: 'ja' });
  t.officials_mentor_beschikbaarheid.push({ persoon_id: jonas.id, wedstrijd_id: tweede.id, status: 'ja' });
  t.officials_mentors.push({ wedstrijd_id: tweede.id, persoon_id: jonas.id, toegewezen_door: els.id, toegewezen_op: geleden(40) });

  // --- Vervoer -----------------------------------------------------------------------
  for (const [i, p] of [u12, u14].entries()) {
    const w = perWedstrijd.find((x) => x.team_guid === p.guid && !x.thuis && x.datum > vandaag);
    const rijdt = helpers.get(p).find((x) => x !== sofie && x !== vader);
    const meer = p.wie.filter((x) => !eigenGezin.has(x.id) && x !== gekwetst && !t.ouder_kind.some((o) => o.ouder_id === rijdt.id && o.kind_id === x.id));
    t.vervoer_autos.push({ id: i + 1, wedstrijd_id: w.id, persoon_id: rijdt.id, plaatsen: 3, vertrek: '09:45', nota: 'vertrek aan de sporthal' });
    t.vervoer_passagiers.push({ wedstrijd_id: w.id, persoon_id: meer[0].id, auto_id: i + 1 });
  }
  for (const [weekdag] of u12.training) {
    t.gezinsmomenten.push({ kind_id: 'demo-noor', team_guid: u12.guid, seizoen, weekdag, zaal: 'demo-hal', richting: 'heen', hoe: 'ouder', ouder_id: sofie.id });
    t.gezinsmomenten.push({ kind_id: 'demo-noor', team_guid: u12.guid, seizoen, weekdag, zaal: 'demo-hal', richting: 'terug', hoe: 'ouder', ouder_id: vader.id });
  }

  // --- Activiteiten, berichten en vragen -----------------------------------------------
  t.activiteiten.push(
    { id: 1, seizoen, naam: 'Clubfeest met spaghetti', datum: dag(3, 6), tot: null, begin: '18:00', einde: '22:00', plaats: 'Cafetaria Sporthal De Linde', uitleg: 'Iedereen welkom: spelers, ouders en supporters.', doelgroep: 'iedereen', gemaakt_door: els.id, plaatsen: 80, inschrijven_tot: dag(3, 3), prijs: '€ 12 per persoon' },
    { id: 2, seizoen, naam: 'Ploegetentje U14', datum: dag(2, 5), tot: null, begin: '19:45', einde: '21:30', plaats: 'Cafetaria Sporthal De Linde', uitleg: 'Meteen na de training.', doelgroep: 'ploegen', gemaakt_door: tom.id, plaatsen: null, inschrijven_tot: null, prijs: null },
    { id: 3, seizoen, naam: 'Spelregelavond voor youth officials', datum: dag(1, 4), tot: null, begin: '19:30', einde: '21:00', plaats: 'Vergaderzaal Sporthal De Linde', uitleg: 'We bekijken samen vijf wedstrijdbeelden.', doelgroep: 'officials', gemaakt_door: els.id, plaatsen: null, inschrijven_tot: null, prijs: null }
  );
  t.activiteit_ploegen.push({ activiteit_id: 2, team_guid: u14.guid });
  for (const [i, p] of t.personen.entries()) if (!echt.includes(p) && !eigenGezin.has(p.id) && kies(i, 4) === 0) t.activiteit_antwoorden.push({ activiteit_id: 1, persoon_id: p.id, komt: 1, door: p.id, tijdstip: geleden(50) });
  for (const [i, p] of u14.wie.entries()) if (!eigenGezin.has(p.id) && i % 4) t.activiteit_antwoorden.push({ activiteit_id: 2, persoon_id: p.id, komt: i % 4 === 1 ? 0 : 1, door: p.id, tijdstip: geleden(40) });
  t.activiteit_notas.push({ soort: 'training', activiteit_id: komend(t.trainingen, u14).id, tekst: 'Breng allemaal een springtouw mee.', door: tom.id, gewijzigd: geleden(20) });
  t.mededelingen.push({ tekst: 'Inschrijven voor het clubfeest kan nog. Je vindt het bij Mijn agenda.', doelgroep: 'iedereen', geldig_tot: `${dag(3, 3)}T22:00:00Z`, gezet_door: els.id, gezet_op: geleden(70) });
  const bericht = (p, onderwerp, kort, inhoud, uren, soort, gelezen = false, activiteit = null) =>
    t.berichten.push({ persoon_id: p.id, kanaal: 'mail', onderwerp, inhoud, kort, soort, verzonden: geleden(uren), gelezen_op: gelezen ? geleden(uren - 1) : null, activiteit });
  bericht(sofie, 'Bericht van de coach van U14 A', 'Springtouw meebrengen', 'Dag allemaal\n\nBreng deze week een springtouw mee naar de training.\n\nTom', 20, 'training');
  bericht(sofie, 'Training afgelast: U14 A', 'Een training van U14 A gaat niet door', 'De coach is die avond op bijscholing. De training gaat niet door.', 44, 'training', true, `training:${komend(t.trainingen.filter((x) => x.status === 'afgelast'), u14).id}`);
  bericht(tom, 'Afwezig: een speler van U14 A', `${gekwetst.voornaam} is gekwetst`, `${gekwetst.voornaam} ${gekwetst.achternaam} kan drie weken niet meedoen: een verstuikte enkel.`, 220, 'training', true);
  bericht(tom, 'Nog niet ingevuld: wie was er?', 'De vorige training van U14 A', 'Van de vorige training van U14 A staat nog niet wie er was.', 10, 'training');
  bericht(jonas, 'Je bent aangeduid', `Je fluit een wedstrijd van ${perGuid.get(eerste.team_guid).kort}`, `Je fluit ${perGuid.get(eerste.team_guid).kort} – ${eerste.tegenstander} in Sporthal De Linde. Wees er twintig minuten voor het begin.`, 60, 'wedstrijd', false, `wedstrijd:${eerste.id}`);
  bericht(jonas, 'Je bent mentor', 'Je begeleidt een youth official', `Je begeleidt de official bij ${perGuid.get(tweede.team_guid).kort} – ${tweede.tegenstander}.`, 40, 'wedstrijd', true);
  bericht(els, 'Weekoverzicht officials', 'Nog een paar plaatsen open', 'Bij de wedstrijden van de komende twee weken zijn nog enkele plaatsen open.', 30, 'systeem');
  t.ploegberichten.push({ team_guid: u14.guid, seizoen, persoon_id: tom.id, groep: 'iedereen', onderwerp: 'Springtouw meebrengen', tekst: 'Breng deze week een springtouw mee naar de training.', dringend: 0, ontvangers: 24, verstuurd: geleden(20) });
  t.clubvragen.push({ soort: 'vraag', persoon_id: vader.id, over_id: 'demo-noor', tekst: 'Kan Noor ook eens meetrainen met de U14?', aangemaakt: geleden(26) });
  t.app_meldingen.push({ soort: 'idee', titel: 'Foto van de ploeg bij Mijn ploegen', uitleg: 'Het zou leuk zijn om de ploegfoto te zien.', belang: 3, scherm: 'Mijn ploegen', persoon_id: vader.id, rol: 'OUVO', status: 'nieuw', aangemaakt: geleden(50) });

  // --- Lidgeld en vergoedingen ---------------------------------------------------------
  const betaald = (id, cent, i, dagen) =>
    t.lidgeld_betalingen.push({ lidgeld_id: id, bedrag_cent: cent, datum: over(-dagen), bron: i % 2 ? 'bank' : 'manueel', kenmerk: i % 2 ? `demo-${id}-${i}` : null, door: 'demo-guy' });
  for (const p of ploegen) {
    for (const [i, lid] of p.wie.entries()) {
      const id = t.lidgelden.length + 1;
      t.lidgelden.push({ id, persoon_id: lid.id, seizoen, eigen_bedrag_cent: null });
      // Noor is betaald en Emiel nog niet; van de anderen betaalden er acht op de tien.
      if (lid.id === 'demo-emiel') continue;
      if (lid.id === 'demo-noor' || id % 5) betaald(id, p.cent, id, 20 + kies(id, 60));
      else if (id % 2) betaald(id, 10000, i, 25);
    }
  }
  for (const [diploma, hoofd, assistent] of [['geen', 5000, 3000], ['initiator', 7500, 4500], ['instructeur_b', 10000, 6000], ['trainer_b', 12500, 7500], ['trainer_a', 15000, 9000]]) {
    for (const [functie, bedrag_cent] of [['hoofd', hoofd], ['assistent', assistent]]) t.coach_tarieven.push({ functie, diploma, vanaf: `${beginjaar}-07`, bedrag_cent });
  }

  // --- De club zelf -----------------------------------------------------------------------
  const contact = (naam, waarvoor, p, integriteit = false) => ({ id: `demo-${p.id}`, naam, waarvoor, email: p.email, telefoon: p.tel_gsm, integriteit });
  const wie = (id) => personen.get(`demo-${id}`);
  for (const [sleutel, waarde] of Object.entries({
    clubnaam: NAAM, club_guid: CLUB, clubkleur_accent: '#0f5c7a', clubkleur_topbalk: '#0f5c7a', bericht_modus: 'normaal', mail_daggrens: '100000', testrol_toegelaten: '0', stille_periodes: '[]',
    forfait_aanduiding: 'vrijgeven', extern_namen: 'initialen', vertrekplaats: 'Sportlaan 1, 9999 Voorbeeldhove', eerste_stappen_weg: '1', officials_automatisch: '0', standaardtaal: 'nl',
    lidgeld_aan: '1', lidgeld_rekening: 'BE60999000000070', lidgeld_begunstigde: 'DEMO, NIET BETALEN',
    eigen_documenten: JSON.stringify([{ id: 'demo-doc', naam: 'Huishoudelijk reglement', url: 'https://example.org/reglement', uitleg: 'Een voorbeeld van een document van de club.', voor: 'iedereen' }]),
    contactpersonen: JSON.stringify([contact('Rita Van Acker', 'Vertrouwenspersoon', wie('rita'), true), contact('Els Janssens', 'Inschrijvingen en algemene vragen', els), contact('Guy Brants', 'Lidgeld en vergoedingen', wie('guy'))]),
    demo_gevuld: vandaag,
  })) t.instellingen.push({ sleutel, waarde });

  const taken = ['hartslag', 'wedstrijden-sync', 'officials-sync', 'teams-sync', 'leden-sync', 'opkuis-logboek'];
  for (const taak of taken) for (const u of [25, 1]) t.taak_runs.push({ taak, gestart: geleden(u), geeindigd: geleden(u), status: 'ok', melding: null });
  t.logboek.push(
    { tijdstip: geleden(44), soort: 'beheer', wie: tom.id, wat: 'training afgelast', details: 'U14 A', afgehandeld: 1 },
    { tijdstip: geleden(28), soort: 'sync', wie: null, wat: 'wedstrijd gewijzigd', details: 'U12 A: was 11:00, wordt 11:30', afgehandeld: 0 },
    { tijdstip: geleden(70), soort: 'beheer', wie: els.id, wat: 'mededeling geplaatst', details: null, afgehandeld: 1 }
  );
  return { tabellen: t };
}
