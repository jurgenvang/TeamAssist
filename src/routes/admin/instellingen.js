// Clubbrede instellingen.
//
// Bewust een korte, vaste lijst en geen vrije sleutel/waarde-opslag van
// buitenaf: wat hier gezet kan worden, staat in de code. Anders kan een
// verzoek een sleutel schrijven die ergens anders als schakelaar dienstdoet.

import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { DAGGRENS_STANDAARD } from '../../lib/maildienst.js';
import { isDagMaand, OPKUIS_STANDAARD } from '../../lib/seizoensgrens.js';
import { STANDAARD, magAdresZijn } from '../../lib/adres.js';
import { DIENSTEN, PER_DAG_STANDAARD } from '../../lib/smsdienst.js';
import { taalMeenemen } from '../../lib/taal.js';
import { AANSLUITEN_STANDAARD } from '../../lib/taakregels.js';
import { keurAccentkleurGoed, keurAchtergrondkleurGoed } from '../../lib/kleur.js';

// `groep`, `naam`, `uitleg` en `namen` (bij elke keuze) zijn wat het scherm toont
// (0.60.0). `techniek: true` hoort bij de IT-beheerder (0.75.0), al de rest bij de
// club. Ook het testadres en naar wie de berichten gaan: wie die twee kan zetten,
// kan de mails van alle leden naar zichzelf sturen.
// `soort: 'adres'` wordt nooit ingetypt: het is het adres waarop de beheerder de app
// open heeft. Zo is meteen bewezen dat de app en het aanmelden er werken.
// Ze staan hier, naast de sleutel, zodat een nieuwe instelling nooit
// zonder leesbare naam op het scherm komt.
export const INSTELBAAR = {
  clubnaam: { soort: 'tekst', groep: 'Club', naam: 'Naam van de club' },
  club_guid: { techniek: true, soort: 'tekst', groep: 'Club', naam: 'Clubnummer bij de bond', uitleg: 'BVBL en vier cijfers. Hiermee haalt de app ploegen, leden en wedstrijden op.' },
  app_adres: {
    techniek: true, soort: 'adres', groep: 'Club', naam: 'Adres van de app', standaard: STANDAARD,
    uitleg: 'Staat in elke mail. Verhuist de app, open ze dan op het nieuwe adres, meld je aan en kies daar de knop. Op het oude adres staat dan waar de app nu is.',
  },
  // S99, 0.102.0 (src/lib/taal.js). Het beheer zelf blijft Nederlands.
  standaardtaal: {
    soort: 'keuze', groep: 'Club', naam: 'Standaardtaal', standaard: 'nl', keuzes: ['nl', 'fr', 'en'], namen: ['Nederlands', 'Frans', 'Engels'],
    uitleg: 'Voor het aanmeldscherm, voor wie er nieuw bij komt en voor wie zich nog nooit aanmeldde. Wie de app al gebruikt, houdt zijn eigen taal. Voor één persoon kies je de taal op de fiche.',
  },
  // Standaard uit (Jurgen, 1 januari 2027, S105).
  lidkaart_tonen: { soort: 'vlag', groep: 'Club', naam: 'Mijn lidkaart in het menu', uitleg: 'Een kaart met naam, ploeg en lidnummer, voor wie speelt en voor de ouders. Enkel nodig als een zaal of de club ernaar vraagt.' },
  // Vanaf hier telt de rijtijd naar een uitwedstrijd (0.82.0, src/lib/reistijd.js).
  vertrekplaats: {
    soort: 'tekst', groep: 'Club', naam: 'Vertrekplaats voor een uitwedstrijd',
    uitleg: 'Het volledige adres van de sporthal of parking, met postcode. Vanaf daar rekent de app de rijtijd. De lijst staat bij Zalen.',
  },
  // De kalender op de website van de club (0.88.0, src/routes/website.js).
  website_kalender: { soort: 'vlag', groep: 'Club', naam: 'Kalender voor de clubwebsite', uitleg: 'Datum, ploegen, zaal en uitslag, zoals bij de bond. Iedereen kan ze dan lezen. Het stukje code voor de website staat bij Clubwebsite.' },
  bericht_modus: {
    soort: 'keuze',
    groep: 'Berichten',
    naam: 'Berichten gaan naar',
    keuzes: ['uit', 'omleiden', 'normaal'],
    namen: ['Niemand', 'Enkel het testadres', 'De leden zelf'],
    uitleg: 'Zolang de club nog niet met de app werkt: enkel het testadres.',
  },
  bericht_omleidadres: { soort: 'tekst', vorm: 'email', groep: 'Berichten', naam: 'Testadres', uitleg: 'Krijgt alles zolang berichten enkel naar het testadres gaan.' },
  mail_afzender: { techniek: true, soort: 'tekst', vorm: 'afzender', groep: 'Berichten', naam: 'Afzender van de mails' },
  // De daggrens (0.69.0, src/lib/maildienst.js).
  mail_daggrens: {
    techniek: true, soort: 'getal', van: 20, tot: 50000, groep: 'Berichten', naam: 'Hoogstens zoveel mails per dag', standaard: String(DAGGRENS_STANDAARD),
    uitleg: 'Het gratis plan van Resend laat er 100 toe, aanmeldcodes inbegrepen. Wat er niet bij kan, vertrekt later. Neem je een betalend plan, zet hier dan een hoger getal.',
  },
  // Langs waar (S63, 0.93.0, src/lib/mailer.js). De stappen staan in de README.
  mail_dienst: {
    techniek: true, soort: 'keuze', groep: 'Berichten', naam: 'Mails vertrekken via', standaard: 'resend',
    keuzes: ['resend', 'cloudflare'], namen: ['Resend', 'Cloudflare, met Resend als reserve'],
    uitleg: 'Cloudflare vraagt het betalende plan van Workers. Zolang de stappen niet gezet zijn, vertrekt alles via Resend.', stappen: 'cloudflaremail',
  },
  // Codes per sms (S123, 0.108.0, src/lib/smsdienst.js). Zonder sleutel bij de Worker blijft het uit.
  sms_dienst: {
    techniek: true, soort: 'keuze', groep: 'Codes per sms', naam: 'Sms versturen via', standaard: '',
    keuzes: DIENSTEN, namen: ['Uit', 'Spryng', 'Brevo'],
    uitleg: 'Dan kan een lid zich de eerste keer aanmelden met zijn gsm-nummer, en zijn nummer bevestigen. Elke sms kost de club ongeveer 7 cent. Berichten gaan nooit per sms.', stappen: 'sms',
  },
  sms_account: { techniek: true, soort: 'tekst', groep: 'Codes per sms', naam: 'Accountnummer bij Spryng', uitleg: 'Het begint met SPNL of SPBE en staat in je account bij Spryng. Bij Brevo laat je dit leeg.' },
  sms_per_dag: {
    techniek: true, soort: 'getal', van: 1, tot: 1000, groep: 'Codes per sms', naam: "Hoogstens zoveel sms'en per dag", standaard: String(PER_DAG_STANDAARD),
    uitleg: 'Een rem op de kosten. Is het getal bereikt, dan vertrekt er tot de volgende dag geen sms meer.',
  },
  // Het eigen account bij de bond (0.73.0, src/routes/bondaccount.js).
  bond_account: {
    soort: 'keuze', groep: 'Basketbal Vlaanderen', naam: 'Eigen account van de bond invullen kan door', standaard: 'begeleiding',
    keuzes: ['niemand', 'begeleiding', 'iedereen'], namen: ['Niemand', 'Coaches, coördinatoren, ploegverantwoordelijken en beheerders', 'Iedereen'],
    uitleg: 'Bij Mijn gegevens, en nooit verplicht. Het wachtwoord wordt getest en versleuteld bewaard. Begin met een kleine groep.',
  },
  // Wie geen lidnummer heeft en een taak bij een wedstrijd wil doen, komt hier terecht (S130, src/lib/taakregels.js).
  aansluiten_adres: {
    soort: 'tekst', vorm: 'webadres', groep: 'Basketbal Vlaanderen', naam: 'Pagina over aansluiten', standaard: AANSLUITEN_STANDAARD,
    uitleg: 'Wie geen lidnummer heeft, kan geen tafelfunctie of ploegafgevaardigde zijn. De app verwijst dan naar deze pagina. Leeg: de handleiding van Basketbal Vlaanderen.',
  },
  // Een dag van het jaar, als 'mm-dd' (0.63.0).
  opkuis_vorig_seizoen: {
    soort: 'dagmaand',
    groep: 'Bewaren',
    naam: 'Vorig seizoen opruimen op',
    standaard: OPKUIS_STANDAARD,
    uitleg: 'Vanaf die dag wist de app de reden van elke afwezigheid (ziek, gekwetst, ander) van het seizoen dat op 30 juni eindigde. Dat iemand afwezig was, blijft staan. Gewist is gewist.',
  },
  // De privacyverklaring (0.65.0, src/lib/privacy.js).
  privacy_contact: { soort: 'tekst', vorm: 'email', groep: 'Privacy', naam: 'Contactadres voor privacy', uitleg: 'Een e-mailadres dat iemand van de club leest, liefst geen adres van één persoon. Iedereen kan het zien.' },
  privacy_zetel: { soort: 'tekst', groep: 'Privacy', naam: 'Volledige naam en adres van de vereniging', uitleg: 'Zoals in de statuten, bijvoorbeeld: vzw Voorbeeld, Straat 1, 3000 Leuven. Iedereen kan het zien.' },
  privacy_gepubliceerd: { soort: 'vlag', groep: 'Privacy', naam: 'Privacyverklaring publiceren', uitleg: 'Pas aanzetten als het bestuur de tekst nalas. Daarna kan iedereen ze lezen, ook zonder aan te melden.' },
  // De automatische taken van de officials: woensdagregel, terugval en
  // avondcontrole (0.34.0), herinneringen en het weekoverzicht (0.35.0),
  // forfaits vrijgeven en de berichten aan PV's en coaches (0.37.0). Uit tot de overstap van YOAssist (I1, fase 5):
  // tot dan komt de woensdaglijst bij YOAssist binnen.
  officials_automatisch: {
    soort: 'vlag',
    groep: 'Officials',
    naam: 'Automatische taken voor de officials',
    uitleg: 'De woensdaglijst, herinneringen, het weekoverzicht en forfaits. Pas aanzetten als YOAssist stopt, anders krijgt iedereen alles dubbel.',
  },
  // Huisstijl. Elke kleur wordt bij het bewaren gecontroleerd op leesbaarheid
  // (zie src/lib/kleur.js) — een afgekeurde kleur wordt geweigerd, nooit
  // stilzwijgend aangepast. Het logo is een URL, geen upload: D1 is geen
  // plaats voor afbeeldingen (backlog, punt X).
  //
  // clubkleur_accent staat op knoppen en links tegen een witte achtergrond,
  // dus die moet contrasteren met wit. clubkleur_topbalk is een
  // achtergrondkleur — de felle merkkleur van een club faalt daar vaak de
  // eis van de accentkleur (te weinig contrast met wit), maar leest wél goed
  // met zwarte tekst erop. Vandaar een eigen, ruimere contrastregel.
  clubkleur_accent: { soort: 'kleur', kleurcontrole: 'accent', groep: 'Huisstijl', naam: 'Kleur van knoppen en links' },
  clubkleur_topbalk: { soort: 'kleur', kleurcontrole: 'achtergrond', groep: 'Huisstijl', naam: 'Kleur van de strook bovenaan' },
  // clublogo_bron (vbl/eigen) is geschrapt (T19, 0.44.0): ze werd geschreven
  // maar nergens gelezen, en een veld zonder effect verwart. Het logo komt van
  // de bond; komt er ooit een eigen upload, dan komt de keuze terug met die
  // functie. Een rij die al in `instellingen` staat, doet geen kwaad.
  clublogo_url: { soort: 'tekst', vorm: 'webadres', groep: 'Huisstijl', naam: 'Webadres van het logo' },
  // Laat een beheerder kiezen met welke rol hij wil werken. Staat uit bij een
  // verse installatie en hoort uit te staan zodra de club er echt mee werkt.
  testrol_toegelaten: { soort: 'vlag', groep: 'Uitproberen', naam: 'Beheerders mogen kijken als een andere rol', uitleg: 'Zet „Kijken als …” in het menu onder je naam.' },
};

// Wat verkeerd ingetypt is, merk je hier en niet pas als er geen enkele mail meer vertrekt (0.96.0).
const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;
const VORMEN = {
  email: { fout: 'dat is geen e-mailadres', klopt: (w) => EMAIL.test(w) },
  afzender: {
    fout: 'schrijf het zo: Naam van de club <adres@voorbeeld.be>',
    klopt: (w) => EMAIL.test(w) || EMAIL.test(w.match(/^[^<>"@,;:\\\r\n]+ <([^<>]+)>$/)?.[1] ?? ''),
  },
  webadres: {
    fout: 'geef een volledig webadres dat met https:// begint',
    klopt: (w) => { try { return new URL(w).protocol === 'https:' && w.length <= 500; } catch { return false; } },
  },
};

const mag = (rechten, def) => rechten.mag(def.techniek ? 'techniek.beheren' : 'systeem.beheren');

export async function instellingLezen(db, sleutel, standaard = null) {
  const rij = await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(sleutel).first();
  return rij?.waarde ?? standaard;
}

/** Met een platform tellen alle clubs hun mails samen (maildienst.js): dan is de grens niet meer van één club. */
const vanPlatform = (ctx, sleutel) => sleutel === 'mail_daggrens' && Boolean(ctx.env?.PLATFORM);

export async function instellingenTonen(ctx) {
  const { db, rechten } = ctx;
  const rijen = await db.prepare(`SELECT sleutel, waarde FROM instellingen`).all();
  const gevonden = Object.fromEntries((rijen.results ?? []).map((r) => [r.sleutel, r.waarde]));

  // Ook de instellingen die nog niet in de databank staan, met hun standaard.
  // Een installatie van vóór een nieuwe instelling mist die rij anders.
  const uit = {};
  for (const [sleutel, def] of Object.entries(INSTELBAAR)) {
    if (!mag(rechten, def) || vanPlatform(ctx, sleutel)) continue;
    uit[sleutel] = { waarde: gevonden[sleutel] ?? def.standaard ?? (def.soort === 'vlag' ? '0' : ''), ...def };
  }
  return json({ instellingen: uit });
}

export async function instellingBewaren(ctx) {
  const { db, persoon, request, rechten } = ctx;
  const body = await leesJson(request);
  const sleutel = body?.sleutel;
  const def = INSTELBAAR[sleutel];
  if (!def) return fout(400, 'onbekende instelling');
  if (!mag(rechten, def)) return fout(403, 'die instelling is niet voor jouw rol');
  if (vanPlatform(ctx, sleutel)) return fout(400, 'die grens geldt voor alle clubs samen en staat bij de platformbeheerder');

  let waarde = body?.waarde;
  if (def.soort === 'vlag') waarde = body?.waarde ? '1' : '0';
  else if (def.soort === 'adres') {
    waarde = new URL(request.url).origin;
    if (!magAdresZijn(waarde)) return fout(400, 'open de app eerst op het adres dat je wil gebruiken');
  } else waarde = String(waarde ?? '').trim();

  if (def.soort === 'keuze' && !def.keuzes.includes(waarde)) {
    return fout(400, `waarde moet een van deze zijn: ${def.keuzes.join(', ')}`);
  }

  if (sleutel === 'mail_dienst' && waarde === 'cloudflare' && !ctx.env?.MAIL) {
    return fout(400, 'de mails van Cloudflare staan nog niet aan bij de Worker: volg eerst de stappen');
  }

  if (sleutel === 'sms_dienst' && waarde && !ctx.env?.SMS_SLEUTEL) {
    return fout(400, 'de sleutel van de sms-dienst staat nog niet bij de Worker: volg eerst de stappen');
  }

  if (def.soort === 'getal' && !(/^\d{1,6}$/.test(waarde) && Number(waarde) >= def.van && Number(waarde) <= def.tot)) {
    return fout(400, `geef een getal van ${def.van} tot ${def.tot}`);
  }

  if (def.soort === 'dagmaand' && !isDagMaand(waarde)) return fout(400, 'die dag bestaat niet elk jaar');

  // Een verklaring zonder adres laat niemand zijn rechten gebruiken.
  if (def.vorm && waarde && !VORMEN[def.vorm].klopt(waarde)) return fout(400, VORMEN[def.vorm].fout);
  if (sleutel === 'privacy_contact' && !waarde && (await instellingLezen(db, 'privacy_gepubliceerd', '0')) === '1') {
    return fout(400, 'de privacyverklaring is gepubliceerd en heeft een contactadres nodig');
  }
  if (sleutel === 'privacy_gepubliceerd' && waarde === '1' && !(await instellingLezen(db, 'privacy_contact', ''))) {
    return fout(400, 'vul eerst het contactadres voor privacy in');
  }

  // Een lege clubkleur betekent 'terug naar de standaard' en mag dus door de
  // controle heen; enkel een ingevulde waarde wordt op leesbaarheid getoetst.
  // Welke contrasteis geldt, hangt af van het veld: een accentkleur moet
  // contrasteren met wit, een achtergrondkleur met haar eigen leesbaarste
  // tekstkleur.
  if (def.soort === 'kleur' && waarde) {
    const keur = def.kleurcontrole === 'achtergrond' ? keurAchtergrondkleurGoed : keurAccentkleurGoed;
    const oordeel = keur(waarde);
    if (!oordeel.ok) return fout(400, `deze kleur wordt niet gebruikt: ${oordeel.reden}`);
  }

  const voordien = sleutel === 'standaardtaal' ? await instellingLezen(db, sleutel, def.standaard) : null;
  await db
    .prepare(
      `INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?)
       ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`
    )
    .bind(sleutel, waarde)
    .run();
  if (voordien) await taalMeenemen(db, voordien, waarde);

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'instelling gewijzigd',
    details: `${sleutel} = ${waarde}`,
  });

  return json({ sleutel, waarde });
}
