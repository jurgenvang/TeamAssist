// De welkomstmail (0.53.0, uit YOAssist): voor wie nog nooit aanmeldde.
//
// Twee vragen op één plaats: wie krijgt ze, en wat staat erin.
//
// WIE. Een aparte lijst naast `ontvangers()` in doelgroep.js, want het is net
// het omgekeerde: een mededeling gaat naar wie al een account heeft, de
// welkomstmail naar wie er nog geen heeft.
//
// Dat iemand ze al kreeg, staat in `berichten` (soort 'welkom'), dus zonder
// extra kolom. Twee gevolgen daarvan:
//  - in de modus 'omleiden' of 'uit' wordt niets in `berichten` bewaard, en
//    telt een proefverzending dus niet mee — dat is de bedoeling;
//  - de opkuis laat deze soort staan (opkuis.js), anders zou iemand na vier
//    maanden opnieuw als 'nog niet verwelkomd' gelden.
// Verwijdert iemand het bericht zelf, dan heeft hij een account en valt hij
// daarom weg.
//
// WAT. Enkel wat voor die persoon geldt: een ouder heeft niets aan uitleg over
// aanduidingen. Eén alinea per hoedanigheid.

import { inDoelgroep } from './doelgroep.js';
import { TAAL_GEKEND } from './taal.js';

export const WELKOM_GROEPEN = ['officials', 'begeleiding', 'ploeg', 'iedereen'];

// Een rol geldt clubbreed (zonder seizoen) of voor dit seizoen.
const rol = (p, rollen) =>
  `EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = ${p} AND r.rol IN (${rollen})
            AND (r.seizoen IS NULL OR r.seizoen = m.seizoen))`;
const speelt = (p) => `EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = ${p} AND ts.seizoen = m.seizoen)`;
const OFFICIAL = `'YO', 'YOPLUS'`;
const kind = (wat) =>
  `EXISTS (SELECT 1 FROM ouder_kind ok JOIN personen k ON k.id = ok.kind_id AND k.actief = 1 AND k.is_testpersoon = 0
            WHERE ok.ouder_id = p.id AND ${wat('ok.kind_id')})`;

const HOEDANIGHEDEN = `
  ${rol('p.id', `'ADMIN'`)} AS admin,
  ${rol('p.id', `'ITADM'`)} AS itadm,
  ${rol('p.id', `'ZAALADM'`)} AS zaaladm,
  ${rol('p.id', `'YOADM'`)} AS yoadm,
  ${rol('p.id', `'FINADM'`)} AS finadm,
  ${rol('p.id', OFFICIAL)} AS official,
  ${rol('p.id', `'MENTOR'`)} AS mentor,
  ${rol('p.id', `'COACH', 'COORD'`)} AS coach,
  ${rol('p.id', `'PLOEGV'`)} AS ploegv,
  ${speelt('p.id')} AS speler,
  ${kind(speelt)} AS ouder_speler,
  ${kind((id) => rol(id, OFFICIAL))} AS ouder_official`;

const NAMEN = ['admin', 'itadm', 'zaaladm', 'yoadm', 'finadm', 'official', 'mentor', 'coach', 'ploegv', 'speler', 'ouder_speler', 'ouder_official'];

const VELDEN = `
  p.id, p.voornaam, p.achternaam, p.email, NOT ${TAAL_GEKEND} AS drietalig,
  EXISTS (SELECT 1 FROM accounts a WHERE a.persoon_id = p.id) AS heeft_account,
  (SELECT max(b.verzonden) FROM berichten b
    WHERE b.persoon_id = p.id AND b.soort = 'welkom' AND b.is_test = 0) AS verwelkomd_op,
  ${HOEDANIGHEDEN}`;

/**
 * Iedereen in de groep die iets in de app te doen heeft, met of hij al een
 * account heeft of al verwelkomd is. Wie geen enkele hoedanigheid heeft (een
 * oud-lid dat nog in de lijst staat), hoort er niet bij: die zou een mail
 * krijgen over een app waarin hij niets ziet.
 */
export async function welkomKandidaten(db, { groep, team_guid = null, seizoen }) {
  const inGroep = groep === 'officials' ? '(x.official = 1 OR x.mentor = 1)' : inDoelgroep('x.id', 'x');
  const rijen = await db
    .prepare(
      `SELECT x.* FROM (
         SELECT m.*, ${VELDEN}
           FROM personen p, (SELECT ?1 AS doelgroep, ?2 AS team_guid, ?3 AS seizoen, NULL AS ploegen) m
          WHERE p.actief = 1 AND p.is_testpersoon = 0) x
        WHERE (${NAMEN.map((n) => `x.${n}`).join(' OR ')}) AND ${inGroep}
        ORDER BY x.achternaam COLLATE NOCASE, x.voornaam COLLATE NOCASE, x.id`
    )
    .bind(groep, team_guid, seizoen)
    .all();
  return rijen.results ?? [];
}

/** Eén persoon, voor de knop op de fiche: ook opnieuw, of met een account. */
export async function welkomPersoon(db, id, seizoen) {
  return db
    .prepare(
      `SELECT p.actief, p.is_testpersoon, ${VELDEN}
         FROM personen p, (SELECT ?2 AS seizoen) m
        WHERE p.id = ?1`
    )
    .bind(id, seizoen)
    .first();
}

/** Verdeelt de kandidaten: wie krijgt ze nu, en waarom de anderen niet. */
export function verdeel(kandidaten) {
  const uit = { krijgt: [], heeft_account: 0, al_verwelkomd: 0, zonder_mail: 0 };
  for (const k of kandidaten) {
    if (k.heeft_account) uit.heeft_account += 1;
    else if (k.verwelkomd_op) uit.al_verwelkomd += 1;
    else if (!k.email) uit.zonder_mail += 1;
    else uit.krijgt.push(k);
  }
  return uit;
}

/** Wat deze persoon in de app doet, één alinea per hoedanigheid. Niets over een module die uit staat. */
export function watJeDoet(rij, uitgezet = new Set()) {
  const uit = [];
  const k = { ...rij };
  if (uitgezet.has('ploegwerking')) k.coach = k.ploegv = k.speler = k.ouder_speler = 0;
  if (uitgezet.has('officials')) k.official = k.mentor = k.ouder_official = k.yoadm = 0;
  if (uitgezet.has('vergoedingen')) k.finadm = 0;
  if (uitgezet.has('zalen')) k.zaaladm = 0;
  if (k.speler) {
    uit.push('Als speler: in "Mijn agenda" op het Overzicht staan je trainingen en wedstrijden. Zeg bij elk of je komt, ook als het nee is.');
  }
  if (k.ouder_speler) {
    uit.push('Als ouder: in "Mijn agenda" op het Overzicht staan de trainingen en wedstrijden van je kinderen. Je kan voor hen aangeven of ze komen.');
  }
  if (k.official) {
    uit.push(
      'Als official: in het tabblad "Beschikbaarheden" zeg je bij elke wedstrijd of je kan fluiten, ook als het nee is. ' +
      'Ja betekent dat je beschikbaar bent. Word je aangeduid, dan krijg je daar apart bericht van. ' +
      'Lukt het toch niet, meld dat dan bij die wedstrijd in de app.'
    );
  }
  if (k.mentor) {
    uit.push('Als mentor: in het tabblad "Beschikbaarheden", bij Mentor, zeg je bij welke wedstrijden je een official kan begeleiden. Word je aangeduid, dan krijg je daar bericht van.');
  }
  if (k.ouder_official) {
    uit.push('Als ouder van een official: in het tabblad "Beschikbaarheden" kan je de beschikbaarheid van je kind invullen.');
  }
  if (k.coach) {
    uit.push('Als coach of coördinator: in het tabblad "Ploegen" zie je wie er komt, stel je de aanwezigheden vast en maak je de selectie.');
  } else if (k.ploegv) {
    uit.push('Als ploegverantwoordelijke: in het tabblad "Ploegen" zie je wie er komt.');
  }
  if (k.itadm) uit.push('Als IT Admin: in het tabblad "Beheer" staan het logboek, de geplande taken, de mails, de backup en de technische instellingen.');
  if (k.admin) {
    uit.push('Als beheerder: alles voor de club staat in het tabblad "Beheer".');
  } else {
    if (k.zaaladm) uit.push('Als Zaal Admin: in het tabblad "Beheer" staan de zalen met hun uren en sluitingen. Voegt een coach een losse training toe, dan krijg je bericht.');
    if (k.yoadm) uit.push('Als Youth Official Admin: in het tabblad "Aanduidingen" duid je aan wie welke wedstrijd fluit.');
    if (k.finadm) uit.push('Voor de vergoedingen: die staan in het tabblad "Beheer", bij "Vergoedingen".');
  }
  return uit;
}

/**
 * De mail zelf. Gewone tekst, zoals alle berichten.
 *
 * Hoe je de app op je telefoon zet, staat uitgeschreven per toestel: op een
 * iPhone is het de enige manier om meldingen te krijgen. Daar werkt de link uit
 * de aanmeldmail bovendien niet (hij opent Safari, niet de app) — vandaar de
 * nadruk op de code.
 *
 * @param {object} k  een rij uit welkomKandidaten()
 * @param {{adres: string, clubnaam?: string, extra?: string, privacy?: boolean, uitgezet?: Set<string>}} info
 */
export function welkomTekst(k, { adres, clubnaam = '', extra = '', privacy = false, uitgezet }) {
  const club = String(clubnaam || '').trim() || 'de club';
  const doet = watJeDoet(k, uitgezet);
  const delen = [
    `Hallo ${k.voornaam || 'daar'},`,
    `Je kan voortaan terecht in TeamAssist, de app van ${club} voor trainingen, wedstrijden en officials.`,
  ];
  if (extra) delen.push(extra);
  if (doet.length) delen.push(`WAT JE ER DOET\n${doet.join('\n\n')}`);
  delen.push(
    `AANMELDEN\nGa naar ${adres} en vul dit e-mailadres in: ${k.email}\n` +
      'Je krijgt een mail met een code. Typ ze in de app. Een wachtwoord is er niet.',
    'ZET DE APP OP JE TELEFOON\n' +
      `iPhone of iPad: open ${adres} in Safari, tik op het deelicoon (het vierkantje met de pijl omhoog) en kies "Zet op beginscherm".\n` +
      `Android: open ${adres} in Chrome, tik op de drie puntjes en kies "App installeren" of "Toevoegen aan startscherm".\n\n` +
      'Open je de app daarna via het icoon, meld je dan aan met de code uit de mail. Op een iPhone werkt de link daar niet.\n' +
      'Meldingen op je telefoon zet je aan bij "Mijn voorkeuren", onder je naam rechtsboven.',
    `MEER UITLEG\nDe handleiding staat onder je naam rechtsboven, en op ${adres}/handleiding.html${privacy ? `\nWat we met je gegevens doen, lees je op ${adres}/privacy.html` : ''}`
  );
  return delen.join('\n\n');
}

export const ONDERWERP = 'Welkom bij TeamAssist';
export const KORT = 'Hoe je aanmeldt, en wat je in de app doet.';
