// Berichten versturen: de enige plaats die dat echt doet.
//
// Vastgelegd in de projectinstructies: "Berichten gaan altijd via
// verwittigen.js, nooit rechtstreeks naar mailer.js of push.js." Andere code
// roept nooit verstuurMail() rechtstreeks aan — enkel deze functie, die
// bericht_modus toepast en bepaalt wat er in het logboek en in `berichten`
// terechtkomt.
//
// Welk kanaal gebruikt wordt, is sinds T16 geen keuze van de aanroeper meer.
// De aanroeper zegt enkel wie iets moet weten en wat — deze functie zelf
// bepaalt hoe, aan de hand van `personen.kanaal_voorkeur` (mail/push/beide,
// ingesteld bij Mijn voorkeuren, T6).
//
// Push bestaat sinds 0.29.0 (I1, uit YOAssist). Mail blijft het betrouwbare
// kanaal: op een iPhone werkt push enkel als de app op het beginscherm staat,
// en abonnementen verlopen stil. Daarom: wie 'push' koos maar geen enkel
// werkend toestel heeft, krijgt toch mail — liever een mail te veel dan een
// bericht dat nergens aankomt.
//
// bericht_modus bepaalt wat er met een bericht gebeurt:
//
//  'uit'      — niets versturen. Wel volledig opbouwen en loggen, zodat
//               zichtbaar is wat er verstuurd zou zijn zonder dat er ooit
//               een echte mail vertrekt. Staat bewust als standaard tot de
//               club echt van start gaat.
//  'omleiden' — echt versturen, maar naar één testadres in plaats van de
//               echte ontvanger. Komt niet in `berichten` terecht: de echte
//               persoon kreeg dit bericht niet, en 'Mijn berichten' zou
//               anders iets tonen dat nooit aankwam.
//  'normaal'  — echt versturen naar de echte ontvanger. Bij succes komt het
//               in `berichten`; bij een mislukking enkel in het logboek.

import { mailAfzender } from './club.js';
import { alsTijd, mailOfWacht, mailsOfWacht, DRINGEND } from './maildienst.js';
import { WIJZER, onderwerpDrie, stukkenDrie, tekstDrie } from './drietalig.js';
import { mailHtml, mailHtmlTalen } from './mailhtml.js';
import { stuurPush } from './push.js';
import { brusselTijd } from './klok.js';
import { logBegrensd, logSchrijf, logSchrijfAlle } from './logboek.js';
import { meelezen, oudersVan } from './namens.js';
import { vertaal, vertaalBericht } from '../../public/js/vertaal.js';

// Aangemeld als iemand anders (T12): een derde begrenzing, naast bericht_modus.
// Er vertrekt enkel iets naar de gekozen persoon zelf, en dat zegt dat het een
// test is. src/index.js zet ALS_PERSOON in env.
const ALS_UITLEG = 'Dit is een test: een beheerder was aangemeld als jou. Je hoeft niets te doen.';
const REDEN_ALS = 'aangemeld als iemand anders';

function logTegengehouden(db, aan, onderwerp) {
  return logSchrijf(db, { soort: 'beheer', wat: `bericht niet verstuurd (${REDEN_ALS})`, details: `${aan}: ${onderwerp}` });
}

async function instelling(db, sleutel) {
  const rij = await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(sleutel).first();
  return rij?.waarde || null;
}

/**
 * Push naar elk toestel van één persoon.
 *
 * Een verlopen abonnement (404/410) wordt meteen gewist: blijven proberen
 * levert enkel ruis op. Een gewone mislukking telt op in `mislukt`, want die
 * kan voorbijgaan. Bijwerken mag het versturen nooit laten mislukken.
 *
 * @returns {{verstuurd: number, verlopen: number, toestellen: number}}
 */
export async function pushNaarToestellen(ctx, persoon_id, { titel, tekst }) {
  const { db, env } = ctx;
  const rijen = await db
    .prepare(`SELECT id, endpoint, p256dh, auth FROM push_abonnementen WHERE persoon_id = ?`)
    .bind(persoon_id)
    .all();
  const toestellen = rijen.results ?? [];
  const uit = { verstuurd: 0, verlopen: 0, geweigerd: 0, toestellen: toestellen.length };
  if (!toestellen.length) return uit;

  const sleutels = {
    publiek: env.VAPID_PUBLIEK,
    prive: env.VAPID_PRIVE,
    // Wie `mailto:` al mee invulde, kreeg `mailto:mailto:`, en dat weigert Apple.
    onderwerp: `mailto:${String(env.VAPID_CONTACT || 'noreply@clubassist.org').trim().replace(/^mailto:\s*/i, '')}`,
  };
  // Tikken op een melding opent altijd Mijn berichten (sw.js), dus geen url
  // per bericht: je landt altijd op hetzelfde vertrouwde scherm.
  const bericht = { titel, tekst };

  // Samen versturen: een oud toestel dat niet antwoordt, houdt het nieuwe niet op.
  const uitkomsten = await Promise.all(toestellen.map((t) => stuurPush(t, bericht, sleutels)));
  for (const [i, t] of toestellen.entries()) {
    const res = uitkomsten[i];
    try {
      if (res.verstuurd) {
        uit.verstuurd += 1;
        await db.prepare(`UPDATE push_abonnementen SET laatst_ok = datetime('now'), mislukt = 0 WHERE id = ?`).bind(t.id).run();
      } else if (res.verlopen) {
        uit.verlopen += 1;
        await db.prepare(`DELETE FROM push_abonnementen WHERE id = ?`).bind(t.id).run();
      } else {
        uit.geweigerd += 1;
        // Meestal de sleutels van de club, en dan mislukt elk toestel: niet elke keer noteren.
        await logBegrensd(db, { soort: 'fout', wat: 'melding geweigerd door de pushdienst', details: `${new URL(t.endpoint).host}: ${res.reden}` });
        await db.prepare(`UPDATE push_abonnementen SET mislukt = mislukt + 1 WHERE id = ?`).bind(t.id).run();
      }
    } catch {
      // Het toestel bijwerken is boekhouding; het bericht is al vertrokken of niet.
    }
  }
  return uit;
}

/** De tekst van een pushmelding: de korte regel, of de eerste regels. */
function pushTekst(kort, inhoud) {
  if (kort) return kort;
  return String(inhoud ?? '').split('\n').filter((r) => r.trim()).slice(0, 2).join(' ').slice(0, 180);
}

/**
 * @param {object} ctx              { db, env } — dezelfde context als een route krijgt
 * @param {object} bericht
 * @param {string} bericht.persoon_id
 * @param {string} bericht.onderwerp
 * @param {string} bericht.inhoud
 * @param {string} [bericht.soort]  waar het over gaat, voor Mijn berichten
 * @param {string} [bericht.kort]   één regel voor de lijst in Mijn berichten
 * @param {boolean} [bericht.altijd] bericht_modus negeren. Enkel voor het
 *   alarm aan de beheerders dat niemand nog kan aanmelden (taakalarm.js): dat
 *   mag niet stranden op een instelling die leden tegen testmails beschermt.
 *   Nooit voor een bericht aan leden.
 *
 * @param {function} [bericht.mailInhoud] (ontvanger, {test}) → de tekst van de
 *   mail, als die per ontvanger verschilt: knoppen om te antwoorden (0.66.0).
 *   Enkel in de mail. `inhoud` gaat naar Mijn berichten, push en het logboek,
 *   en bevat dus nooit zo'n persoonlijke link.
 *
 * Geen kanaal-parameter: deze functie bepaalt zelf hoe, aan de hand van
 * `personen.kanaal_voorkeur`:
 *  - 'mail'  — enkel mail;
 *  - 'push'  — push naar elk toestel; komt er op geen enkel toestel iets aan
 *              (geen toestel, of alle mislukt), dan toch mail;
 *  - 'beide' — mail én push.
 * Push vertrekt enkel in de modus 'normaal': in 'omleiden' kan een melding
 * niet naar een testadres omgeleid worden, en naar de echte persoon mag ze
 * dan net niet.
 *
 * @param {boolean} [bericht.dringend]  gaat voor bij de daggrens van de mails
 *   (maildienst.js). Standaard volgens de soort.
 * @param {string} [bericht.geldigTot]  tot wanneer een mail die moet wachten nog
 *   zin heeft; standaard drie dagen.
 *
 * Elk bericht vertrekt in de taal van de ontvanger (C11, 0.88.0). In `berichten` en in
 * het logboek blijft het Nederlands: het scherm vertaalt het voor wie het leest, en dat
 * is soms een ouder met een andere taal dan zijn kind.
 *
 * @param {string} [bericht.vrij]  wat iemand zelf schreef: dat wordt niet vertaald.
 *
 * @param {string} [bericht.activiteit]  waarover het gaat: 'training:12', 'wedstrijd:34' of
 *   'activiteit:5' (S48, 0.93.0). Mijn berichten zet er dan een knop naar de agenda bij.
 * @param {string} [bericht.antwoordAan]  wie op de mail antwoordt, schrijft naar dit adres (S51).
 *
 * `uitgesteld`: minstens één mail vertrekt later. Het bericht staat dan wel al in
 * Mijn berichten, en `verstuurd` is waar.
 *
 * @returns {{verstuurd, omgeleid?, mail?, push?, uitgesteld?, reden?}}
 */
export async function verwittig(ctx, {
  persoon_id, onderwerp, inhoud, soort = null, kort = null, altijd = false, mailInhoud = null,
  dringend = DRINGEND.includes(soort), geldigTot = null, vrij = '', activiteit = null, antwoordAan = null,
}) {
  const { db } = ctx;
  const als = ctx.env?.ALS_PERSOON ?? null;
  if (als) {
    if (persoon_id !== als) {
      await logTegengehouden(db, persoon_id, onderwerp);
      return { verstuurd: false, reden: REDEN_ALS };
    }
    onderwerp = `[TEST] ${onderwerp}`;
    inhoud = `${ALS_UITLEG}\n\n${inhoud}`;
    kort = kort ? `[TEST] ${kort}` : null;
  }

  const persoon = await db
    .prepare(
      `SELECT id, voornaam, achternaam, email, kanaal_voorkeur, taal, geboortedatum, ouders_meelezen
         FROM personen WHERE id = ?`
    )
    .bind(persoon_id)
    .first();

  // Een kind: de ouders krijgen het mee als dat aanstaat (namens.js). Wie
  // geen ouders heeft, heeft een lege lijst — dan verandert er niets.
  const ouders = persoon && !als && meelezen(persoon).aan ? await oudersVan(db, persoon_id) : [];

  const modus = altijd ? 'normaal' : (await instelling(db, 'bericht_modus')) || 'omleiden';

  if (modus === 'uit') {
    await logSchrijf(db, {
      soort: 'beheer',
      wat: 'bericht niet verstuurd (modus uit)',
      // Zonder adres en zonder de tekst (0.96.0): die kan over iemands gezondheid of geld gaan.
      details: `${persoon_id}: ${onderwerp}${ouders.length ? ` (en ${ouders.length} ouder(s))` : ''}`,
    });
    return { verstuurd: false, reden: 'modus uit' };
  }

  const zelf = await bezorg(ctx, modus, persoon ?? { id: persoon_id }, {
    onderwerp, inhoud, kort, vrij, antwoordAan, mailInhoud: als ? null : mailInhoud, wachten: { dringend, geldigTot, altijd },
  });

  // De kopie: het onderwerp zegt voor wie, en de mail zegt het nog eens bovenaan.
  // Geen eigen rij in `berichten` — de ouder ziet het bericht van zijn kind in
  // zijn eigen Mijn berichten (berichten.js), zodat er één exemplaar is.
  let ouderBereikt = 0;
  let uitgesteld = Boolean(zelf.uitgesteld);
  const naam = `${persoon?.voornaam ?? ''} ${persoon?.achternaam ?? ''}`.trim();
  for (const ouder of ouders) {
    const kopie = await bezorg(ctx, modus, ouder, {
      onderwerp: `Voor ${persoon.voornaam || naam}: ${onderwerp}`,
      inhoud: `Dit bericht is voor ${naam}.\n\n${inhoud}`,
      mailInhoud: mailInhoud && (async (...x) => `Dit bericht is voor ${naam}.\n\n${await mailInhoud(...x)}`),
      kort: kort ? `Voor ${persoon.voornaam || naam}: ${kort}` : null,
      vrij,
      antwoordAan,
      wachten: { dringend, geldigTot, altijd },
    });
    if (kopie.verstuurd) ouderBereikt += 1;
    if (kopie.uitgesteld) uitgesteld = true;
  }

  if (!zelf.verstuurd && !ouderBereikt) {
    if (zelf.reden === 'geen e-mailadres') {
      await logSchrijf(db, {
        soort: 'fout',
        wat: 'bericht niet verstuurd: geen e-mailadres',
        details: `${persoon_id}: ${onderwerp}${persoon ? ' — ook geen ouder met een adres' : ''}`,
        afgehandeld: 0,
      });
    }
    return { verstuurd: false, reden: zelf.reden };
  }

  if (modus === 'omleiden') return { verstuurd: true, omgeleid: true, ouders: ouderBereikt, uitgesteld };

  // modus === 'normaal': aangekomen bij de persoon, bij een ouder, of beide.
  // Eén rij, bij de persoon zelf — Mijn berichten hoort een bericht niet twee
  // keer te tonen. `kanaal` zegt wat er bij de persoon zeker aankwam: mail als
  // die vertrok, anders push; kwam het enkel bij de ouders, dan 'mail'.
  await db
    .prepare(`INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud, soort, kort, activiteit, is_test) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(persoon_id, zelf.mail || zelf.uitgesteld || !zelf.push ? 'mail' : 'push', onderwerp, inhoud, soort, kort, activiteit, als ? 1 : 0)
    .run();

  return { verstuurd: true, omgeleid: false, mail: zelf.mail, push: zelf.push, ouders: ouderBereikt, uitgesteld };
}

/**
 * Eén ontvanger, één bericht: push en/of mail volgens zijn eigen voorkeur, of
 * omgeleid. Schrijft niets in `berichten` — dat beslist verwittig(), dat weet
 * voor wie het bericht eigenlijk is.
 *
 * @returns {{verstuurd, mail, push, uitgesteld?, reden?}}
 */
async function bezorg(ctx, modus, ontvanger, { onderwerp, inhoud, kort, vrij = '', antwoordAan = null, mailInhoud = null, wachten = {} }) {
  const { db, env } = ctx;
  const { taal } = ontvanger;
  const kop = vertaalBericht(onderwerp, taal, vrij);
  // De terugval op 'mail' is defensief: kanaal_voorkeur is NOT NULL DEFAULT
  // 'mail', dit pad bestaat enkel voor een rij die buiten de app om veranderde.
  const voorkeur = ontvanger.kanaal_voorkeur || 'mail';

  // Eerst push, want of er nog mail moet volgen, hangt ervan af.
  let push = { verstuurd: 0, verlopen: 0, toestellen: 0 };
  if (modus === 'normaal' && (voorkeur === 'push' || voorkeur === 'beide')) {
    push = await pushNaarToestellen(ctx, ontvanger.id, { titel: kop, tekst: vertaalBericht(pushTekst(kort, inhoud), taal, vrij) });
  }
  const mailNodig = voorkeur !== 'push' || push.verstuurd === 0;

  let mail = false;
  let uitgesteld = false;
  if (mailNodig) {
    if (!ontvanger.email) {
      if (push.verstuurd === 0) return { verstuurd: false, mail: false, push: 0, reden: 'geen e-mailadres' };
    } else {
      const van = await mailAfzender(db);
      let bestemming = ontvanger.email;

      if (modus === 'omleiden') {
        const omleidadres = await instelling(db, 'bericht_omleidadres');
        if (!omleidadres) {
          await logSchrijf(db, {
            soort: 'fout',
            wat: 'omleiden ingesteld maar geen omleidadres gevuld',
            details: onderwerp,
            afgehandeld: 0,
          });
          return { verstuurd: false, mail: false, push: 0, reden: 'geen omleidadres' };
        }
        bestemming = omleidadres;
      }

      try {
        // Omgeleid naar het testadres: een link die daar getikt wordt, mag niets bewaren.
        const tekst = mailInhoud ? await mailInhoud(ontvanger, { test: modus === 'omleiden' }) : inhoud;
        const hoe = await mailOfWacht({ db, env }, { van, naar: bestemming, onderwerp: kop, tekst: vertaalBericht(tekst, taal, vrij), html: mailInhoud ? mailHtml(tekst, taal) : null, antwoordAan }, {
          ...wachten, persoon_id: modus === 'normaal' ? ontvanger.id : null,
        });
        if (hoe === 'te laat') throw new Error('de daggrens van de mails is bereikt, en later heeft geen zin');
        mail = hoe === 'verstuurd';
        uitgesteld = hoe === 'uitgesteld';
      } catch (e) {
        await logSchrijf(db, {
          soort: 'fout',
          wat: 'bericht versturen mislukt',
          details: `${bestemming}: ${onderwerp} — ${e.message}`,
          afgehandeld: 0,
        });
        if (push.verstuurd === 0) return { verstuurd: false, mail: false, push: 0, reden: e.message };
      }

      if (modus === 'omleiden') {
        await logSchrijf(db, {
          soort: 'beheer',
          wat: uitgesteld ? 'bericht wacht op de daggrens (omgeleid)' : 'bericht verstuurd (omgeleid)',
          details: `voor ${ontvanger.email}, echt naar ${bestemming}: ${onderwerp}`,
        });
        return { verstuurd: true, mail, uitgesteld, push: 0 };
      }
    }
  }

  if (voorkeur === 'push' && push.verstuurd === 0) {
    // Geen fout — wel zichtbaar maken dat deze persoon push koos en het niet
    // kreeg, zodat een beheerder hem kan aanspreken.
    await logSchrijf(db, {
      soort: 'beheer',
      wat: 'bericht via mail, terwijl de voorkeur push is',
      details: `${ontvanger.id}: ${onderwerp} — ${push.toestellen ? 'geen toestel bereikbaar' : 'geen toestel ingeschreven'}`,
    });
  }

  return { verstuurd: true, mail, uitgesteld, push: push.verstuurd };
}

/** Zoveel testmails per persoon per uur: het gratis plan van Resend geeft er honderd per dag, voor de hele club. */
export const TESTMAILS_PER_UUR = 5;
const TESTREGEL = 'testbericht aan zichzelf';

/**
 * Een testbericht aan jezelf over beide kanalen, vanuit Mijn voorkeuren
 * (0.54.0, uit YOAssist) — ook over het kanaal dat je uitzette: je wil net
 * weten of het zou werken.
 *
 * Niet via verwittig(): die kiest zelf een kanaal, valt bij een mislukte push
 * terug op mail en zet het bericht in Mijn berichten. Hier moet je per kanaal
 * zien wat er gebeurde.
 *
 * De push gaat ook in de modus 'omleiden': het enige toestel dat ze kan
 * krijgen, is dat van wie op de knop drukte. De mail gaat dan naar het
 * testadres, zoals elke mail. In de modus 'uit' vertrekt niets, ook geen test.
 *
 * @returns {{modus, mail?: 'verstuurd'|'omgeleid'|'mislukt'|'geen adres'|'geen omleidadres'|'te veel'|'uitgesteld', push?: {verstuurd, verlopen, toestellen}}}
 */
export async function verwittigTest(ctx, persoon_id) {
  const { db, env } = ctx;
  const modus = (await instelling(db, 'bericht_modus')) || 'omleiden';
  if (modus === 'uit') return { modus };

  const taal = await db.prepare(`SELECT taal FROM personen WHERE id = ?`).bind(persoon_id).first('taal');
  const push = await pushNaarToestellen(ctx, persoon_id, {
    titel: vertaal('TeamAssist — testbericht', taal),
    // Met het uur: zo zie je welke van twee tests aankwam.
    tekst: vertaal(`Verstuurd om ${brusselTijd(new Date())}. Als je dit ziet, werken meldingen op dit toestel.`, taal),
  });
  const mail = await testmail({ db, env }, persoon_id, modus);
  // Eén regel per poging, ook een mislukte: daarop telt de grens per uur.
  if (mail !== 'te veel') {
    await logSchrijf(db, {
      soort: 'beheer',
      wie: persoon_id,
      wat: TESTREGEL,
      details: `mail: ${mail}; push: ${push.verstuurd} van ${push.toestellen} toestel(len)`,
    });
  }
  return { modus, mail, push };
}

async function testmail({ db, env }, persoon_id, modus) {
  const persoon = await db.prepare(`SELECT email, taal FROM personen WHERE id = ?`).bind(persoon_id).first();
  if (!persoon?.email) return 'geen adres';
  const naar = modus === 'omleiden' ? await instelling(db, 'bericht_omleidadres') : persoon.email;
  if (!naar) return 'geen omleidadres';
  const pogingen = await db
    .prepare(`SELECT count(*) AS n FROM logboek WHERE wie = ? AND wat = ? AND tijdstip > datetime('now', '-1 hour')`)
    .bind(persoon_id, TESTREGEL)
    .first('n');
  if (pogingen >= TESTMAILS_PER_UUR) return 'te veel';
  const onderwerp = vertaal('TeamAssist — testbericht', persoon.taal);
  const tekst = vertaal('Als je dit leest, werken mails van TeamAssist.', persoon.taal);
  try {
    const hoe = await mailOfWacht(
      { db, env },
      {
        van: await mailAfzender(db),
        naar,
        onderwerp,
        tekst: modus === 'omleiden' ? `[Omgeleid: bedoeld voor ${persoon.email}]\n\n${tekst}` : tekst,
      },
      { persoon_id: modus === 'omleiden' ? null : persoon_id }
    );
    if (hoe === 'uitgesteld') return 'uitgesteld';
    return modus === 'omleiden' ? 'omgeleid' : 'verstuurd';
  } catch (e) {
    // De reden van Resend is voor een beheerder, niet voor wie op de knop drukte.
    await logSchrijf(db, { soort: 'fout', wat: 'bericht versturen mislukt', details: `${naar}: ${onderwerp} — ${e.message}`, afgehandeld: 0 });
    return 'mislukt';
  }
}

/**
 * Hetzelfde bericht aan veel mensen tegelijk — voor een mededeling.
 *
 * Dezelfde drie modi als verwittig(), met twee verschillen die bij een grote
 * groep tellen:
 *  - 'normaal' verstuurt via het batch-endpoint van Resend, honderd per
 *    oproep, in plaats van één oproep per persoon. Een Worker mag per aanroep
 *    maar een beperkt aantal uitgaande oproepen doen.
 *  - 'omleiden' stuurt één mail naar het testadres, met erin voor hoeveel
 *    mensen ze bedoeld was — niet driehonderd keer dezelfde mail.
 * Een batch die mislukt, laat de andere niet mislukken; wie erin zat, komt
 * niet in `berichten` en staat als mislukt in het logboek.
 *
 * @param {Array<{id, email}>} ontvangers  zie doelgroep.js
 * @param {string|function} bericht.inhoud  dezelfde tekst voor iedereen, of een
 *   functie die ze per ontvanger maakt (de welkomstmail, 0.53.0). Bij omleiden
 *   vertrekt dan de tekst van de eerste ontvanger, als voorbeeld.
 * @param {string} [bericht.geldigTot]  zie verwittig()
 * Een ontvanger met `drietalig` krijgt de mail in drie talen: zijn taal is nog niet gekend (0.108.0).
 * @returns {{verstuurd, uitgesteld, mislukt, zonderMail, omgeleid?, reden?}}
 */
export async function verwittigVelen(ctx, ontvangers, { onderwerp, inhoud, soort = null, kort = null, geldigTot = null, vrij = '' }) {
  const { db, env } = ctx;
  const metMail = ontvangers.filter((o) => o.email);
  const zonderMail = ontvangers.length - metMail.length;
  const uitkomst = { verstuurd: 0, uitgesteld: 0, mislukt: 0, zonderMail };
  const tekstVoor = typeof inhoud === 'function' ? inhoud : () => inhoud;
  if (!metMail.length) return uitkomst;
  if (env?.ALS_PERSOON) {
    await logTegengehouden(db, `${ontvangers.length} ontvangers`, onderwerp);
    return { ...uitkomst, reden: REDEN_ALS };
  }

  const modus = (await instelling(db, 'bericht_modus')) || 'omleiden';
  if (modus === 'uit') {
    await logSchrijf(db, {
      soort: 'beheer',
      wat: 'bericht niet verstuurd (modus uit)',
      details: `${metMail.length} ontvangers: ${onderwerp}`,
    });
    return { ...uitkomst, reden: 'modus uit' };
  }

  const van = await mailAfzender(db);

  if (modus === 'omleiden') {
    const omleidadres = await instelling(db, 'bericht_omleidadres');
    if (!omleidadres) {
      await logSchrijf(db, {
        soort: 'fout',
        wat: 'omleiden ingesteld maar geen omleidadres gevuld',
        details: onderwerp,
        afgehandeld: 0,
      });
      return { ...uitkomst, reden: 'geen omleidadres' };
    }
    const drie = metMail[0].drietalig;
    const tekst = `[Omgeleid: bedoeld voor ${metMail.length} ontvanger(s)]\n\n${drie ? tekstDrie(tekstVoor(metMail[0]), vrij) : tekstVoor(metMail[0])}`;
    try {
      await mailOfWacht({ db, env }, { van, naar: omleidadres, onderwerp: drie ? onderwerpDrie(onderwerp, vrij) : onderwerp, tekst }, { geldigTot });
    } catch (e) {
      await logSchrijf(db, {
        soort: 'fout',
        wat: 'bericht versturen mislukt',
        details: `${omleidadres}: ${onderwerp} — ${e.message}`,
        afgehandeld: 0,
      });
      return { ...uitkomst, mislukt: metMail.length, reden: e.message };
    }
    await logSchrijf(db, {
      soort: 'beheer',
      wat: 'bericht verstuurd (omgeleid)',
      details: `voor ${metMail.length} ontvangers, echt naar ${omleidadres}: ${onderwerp}`,
    });
    return { ...uitkomst, omgeleid: true };
  }

  const talen = new Map(((await db.prepare(`SELECT id, taal FROM personen WHERE taal <> 'nl' AND actief = 1`).all()).results ?? []).map((p) => [p.id, p.taal]));
  for (let i = 0; i < metMail.length; i += 100) {
    const groep = metMail.slice(i, i + 100).map((o) => {
      const bron = tekstVoor(o);
      if (o.drietalig) return { id: o.id, email: o.email, bron, onderwerp: onderwerpDrie(onderwerp, vrij), tekst: tekstDrie(bron, vrij) };
      return { id: o.id, email: o.email, bron, onderwerp: vertaalBericht(onderwerp, talen.get(o.id), vrij), tekst: vertaalBericht(bron, talen.get(o.id), vrij) };
    });
    const uit = await mailsOfWacht({ db, env }, groep, { van, onderwerp, geldigTot });
    if (uit.mislukt) {
      const aantal = uit.geprobeerd.length;
      uitkomst.mislukt += aantal;
      await logSchrijf(db, {
        soort: 'fout',
        wat: 'bericht versturen mislukt',
        details: `${aantal} ontvangers (${groep[0].email} …): ${onderwerp} — ${uit.mislukt.message}`,
        afgehandeld: 0,
      });
      groep.splice(0, aantal);
    }
    if (uit.geweigerd?.length) {
      uitkomst.mislukt += uit.geweigerd.length;
      await logSchrijfAlle(db, uit.geweigerd.map(({ o, fout: e }) => ({ soort: 'fout', wat: 'bericht versturen mislukt', details: `${o.email}: ${onderwerp} — ${e.message}`, afgehandeld: 0 })));
      for (const { o } of uit.geweigerd) groep.splice(groep.indexOf(o), 1);
    }
    uitkomst.verstuurd += uit.verstuurd;
    uitkomst.uitgesteld += uit.uitgesteld;
    if (!groep.length) continue;
    // Enkel wie in een geslaagde batch zat, of van wie de mail wacht: 'Mijn
    // berichten' toont wat vertrok of nog vertrekt, zoals bij verwittig().
    // In één query per batch (0.53.0): D1 staat per verzoek maar een beperkt
    // aantal queries toe, en één per ontvanger haalt dat bij een hele club niet.
    await db
      .prepare(
        `INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud, soort, kort)
         SELECT json_extract(value, '$.id'), 'mail', ?2, json_extract(value, '$.tekst'), ?3, ?4 FROM json_each(?1)`
      )
      .bind(JSON.stringify(groep.map(({ id, bron }) => ({ id, tekst: bron }))), onderwerp, soort, kort)
      .run();
  }
  return uitkomst;
}

/** Zoveel meldingen op een toestel per bundel; daarna mail. Elke melding is een aparte oproep. */
export const MAX_PUSH = 25;
/** Zoveel oproepen om slechte adressen uit een geweigerde bundel te zoeken. */
const MAX_ZOEKEN = 16;

/**
 * Berichten aan veel mensen, met alle mails in één oproep (0.70.0 voor een ploeg,
 * sinds 0.71.0 ook met een eigen tekst per persoon).
 *
 * Volgt per persoon dezelfde regels als verwittig(): zijn kanaal, en de ouders bij
 * een kind. Maar een ploeg van vijftien kinderen met elk twee ouders geeft al meer
 * dan veertig mails, en een Worker mag er per verzoek maar vijftig oproepen voor
 * doen. Krijgt iemand twee keer precies hetzelfde (een ouder met twee kinderen in de
 * ploeg), dan is dat één mail.
 *
 * @param {Array<{persoon_id, onderwerp, inhoud, kort?, mailInhoud?, geldigTot?, activiteit?, antwoordAan?}>} berichten
 *   hoogstens één per persoon. De velden: zie verwittig(). `enkelZelf`: geen kopie naar de ouders.
 *   `drietalig`: de mail in drie talen (drietalig.js).
 * @param {string} [opties.afzender]  krijgt zelf geen mail, maar wel het bericht in
 *   Mijn berichten: zo kan hij nalezen wat hij stuurde. Hij ziet op zijn scherm wie
 *   niets kreeg; zonder afzender komt dat in het logboek.
 * @param {boolean} [opties.ookVertrokken]  ook wie niet meer actief is: wie stopt met
 *   fluiten, krijgt zijn laatste vergoeding nog te zien.
 * @returns {{verstuurd, uitgesteld, niet, namen, ids, omgeleid?, reden}}  in personen, niet in mails; met `metIds` ook `ids`: wie het kreeg
 */
export async function verwittigBundel(ctx, berichten, { soort = null, dringend = DRINGEND.includes(soort), afzender = null, ookVertrokken = false, metIds = false } = {}) {
  const { db, env } = ctx;
  if (env?.ALS_PERSOON) {
    // Aangemeld als iemand anders: verwittig() houdt alles tegen, behalve naar hem.
    let verstuurd = 0;
    for (const b of berichten) if ((await verwittig(ctx, { ...b, soort, dringend })).verstuurd) verstuurd += 1;
    return { verstuurd, uitgesteld: 0, niet: berichten.length - verstuurd, namen: [], reden: REDEN_ALS };
  }
  const personen = (
    await db
      .prepare(
        `SELECT id, voornaam, achternaam, email, kanaal_voorkeur, taal, geboortedatum, ouders_meelezen FROM personen
          WHERE (actief = 1 OR ?2 = 1) AND is_testpersoon = 0 AND id IN (SELECT value FROM json_each(?1)) ORDER BY voornaam, achternaam`
      )
      .bind(JSON.stringify(berichten.map((b) => b.persoon_id)), ookVertrokken ? 1 : 0)
      .all()
  ).results ?? [];
  const naam = (p) => `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim();
  const van = new Map(berichten.map((b) => [b.persoon_id, b]));

  // Eén stuk per ontvanger en tekst, met voor wie hij het krijgt.
  const stukken = new Map();
  const voegToe = (o, p, zelf) => {
    const b = van.get(p.id);
    const sleutel = JSON.stringify([o.id, b.onderwerp, b.inhoud, b.mailInhoud ? p.id : 0]);
    if (stukken.has(sleutel)) stukken.get(sleutel).voor.push(p);
    else stukken.set(sleutel, { o, b, zelf, voor: [p] });
  };
  for (const p of personen) voegToe(p, p, true);
  const kinderen = new Map(personen.filter((p) => meelezen(p).aan).map((p) => [p.id, p]));
  const ouders = (
    await db
      .prepare(
        `SELECT ok.kind_id, p.id, p.email, p.kanaal_voorkeur, p.taal FROM ouder_kind ok JOIN personen p ON p.id = ok.ouder_id
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.id IS NOT ?2 AND ok.kind_id IN (SELECT value FROM json_each(?1))
          ORDER BY ok.kind_id`
      )
      .bind(JSON.stringify([...kinderen.keys()]), afzender)
      .all()
  ).results ?? [];
  // Een eerste bericht (0.108.0) gaat enkel naar de persoon zelf, en in drie talen zolang we de zijne niet kennen.
  for (const o of ouders) if (!van.get(o.kind_id).enkelZelf) voegToe(o, kinderen.get(o.kind_id), false);

  const modus = (await instelling(db, 'bericht_modus')) || 'omleiden';
  if (modus !== 'normaal') return bundelProef(ctx, modus, [...stukken.values()], personen.length);

  const bereikt = new Map(); // persoon_id → 'mail' of 'push'
  const later = new Set();
  let reden = null;
  const kwamAan = (m, kanaal) => { for (const p of m.voor) if (bereikt.get(p.id) !== 'mail') bereikt.set(p.id, kanaal); };
  const logs = [];
  const mislukt = (wie, onderwerp, e) => {
    reden = 'versturen mislukt';
    logs.push({ soort: 'fout', wat: 'bericht versturen mislukt', details: `${wie}: ${onderwerp} — ${e.message}`, afgehandeld: 0 });
  };

  const mails = [];
  let meldingen = 0;
  for (const m of stukken.values()) {
    const { o, b, zelf } = m;
    const wie = (f) => m.voor.map(f).join(' en ');
    const roep = zelf ? '' : wie((p) => p.voornaam || naam(p));
    const kop = zelf ? '' : `Dit bericht is voor ${wie(naam)}.\n\n`;
    const onderwerp = b.drietalig ? onderwerpDrie(b.onderwerp, b.vrij) : vertaalBericht(zelf ? b.onderwerp : `Voor ${roep}: ${b.onderwerp}`, o.taal, b.vrij);
    let push = 0;
    if (['push', 'beide'].includes(o.kanaal_voorkeur) && meldingen < MAX_PUSH) {
      const uit = await pushNaarToestellen(ctx, o.id, {
        titel: onderwerp, tekst: vertaalBericht(pushTekst(b.kort && !zelf ? `Voor ${roep}: ${b.kort}` : b.kort, kop + b.inhoud), o.taal, b.vrij),
      });
      meldingen += uit.toestellen;
      push = uit.verstuurd;
    }
    if (push) kwamAan(m, 'push');
    if (!o.email || (o.kanaal_voorkeur === 'push' && push)) continue;
    if (o.kanaal_voorkeur === 'push') {
      logs.push({ soort: 'beheer', wat: 'bericht via mail, terwijl de voorkeur push is', details: `${o.id}: ${b.onderwerp}` });
    }
    const tekst = kop + (b.mailInhoud ? await b.mailInhoud(o, { test: false }) : b.inhoud);
    mails.push({ id: o.id, email: o.email, onderwerp, tekst: b.drietalig ? tekstDrie(tekst, b.vrij) : vertaalBericht(tekst, o.taal, b.vrij), html: b.mailInhoud ? mailHtml(tekst, o.taal) : null, geldigTot: b.geldigTot ?? null, antwoordAan: b.antwoordAan ?? null, voor: m.voor });
  }

  const afzenderAdres = await mailAfzender(db);
  let zoeken = MAX_ZOEKEN;
  const verstuur = async (groep) => {
    const uit = await mailsOfWacht({ db, env }, groep, { van: afzenderAdres, dringend });
    for (const m of uit.wacht) {
      kwamAan(m, 'mail');
      for (const p of m.voor) later.add(p.id);
    }
    for (const m of uit.teLaat) mislukt(m.email, m.onderwerp, new Error('de daggrens van de mails is bereikt, en later heeft geen zin'));
    for (const { o: m, fout: e } of uit.geweigerd ?? []) mislukt(m.email, m.onderwerp, e);
    if (!uit.mislukt) return uit.geprobeerd.forEach((m) => kwamAan(m, 'mail'));
    const n = uit.geprobeerd.length;
    // Eén onmogelijk adres, en Resend weigert ze allemaal. Dan telkens in twee: zo
    // vind je het in enkele oproepen, en krijgt de rest zijn mail.
    if ([400, 422].includes(uit.mislukt.status) && n > 1 && zoeken >= 2) {
      zoeken -= 2;
      await verstuur(uit.geprobeerd.slice(0, n >> 1));
      return verstuur(uit.geprobeerd.slice(n >> 1));
    }
    return mislukt(n === 1 ? uit.geprobeerd[0].email : `${n} ontvangers`, uit.geprobeerd[0].onderwerp, uit.mislukt);
  };
  for (let i = 0; i < mails.length; i += 100) await verstuur(mails.slice(i, i + 100));

  // Eén rij per persoon; een ouder ziet die van zijn kind.
  const rijen = personen.filter((p) => bereikt.has(p.id)).map((p) => {
    const { onderwerp, inhoud, kort = null, activiteit = null } = van.get(p.id);
    return { id: p.id, kanaal: bereikt.get(p.id), onderwerp, inhoud, kort, activiteit };
  });
  if (afzender) {
    const { onderwerp, inhoud, kort = null, activiteit = null } = berichten[0];
    rijen.push({ id: afzender, kanaal: 'mail', onderwerp: `Verstuurd: ${onderwerp}`, inhoud, kort, activiteit, gelezen: 1 });
  }
  await db
    .prepare(
      `INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud, soort, kort, activiteit, gelezen_op)
       SELECT json_extract(value, '$.id'), json_extract(value, '$.kanaal'), json_extract(value, '$.onderwerp'), json_extract(value, '$.inhoud'), ?2,
              json_extract(value, '$.kort'), json_extract(value, '$.activiteit'), CASE WHEN json_extract(value, '$.gelezen') = 1 THEN datetime('now') END FROM json_each(?1)`
    )
    .bind(JSON.stringify(rijen), soort)
    .run();

  const nietBereikt = personen.filter((p) => !bereikt.has(p.id));
  const metAdres = new Set(mails.flatMap((m) => m.voor.map((p) => p.id)));
  const zonder = nietBereikt.filter((p) => !metAdres.has(p.id));
  if (zonder.length && !afzender) {
    logs.push({ soort: 'fout', wat: 'bericht niet verstuurd: geen e-mailadres', details: `${zonder.map((p) => p.id).join(', ')}: ${van.get(zonder[0].id).onderwerp}`, afgehandeld: 0 });
  }
  if (logs.length) await logSchrijfAlle(db, logs);
  return {
    verstuurd: bereikt.size, ...(metIds ? { ids: [...bereikt.keys()] } : {}), uitgesteld: later.size, niet: nietBereikt.length, namen: nietBereikt.map(naam),
    reden: nietBereikt.length ? reden ?? 'geen e-mailadres' : null,
  };
}

/**
 * Een bundel in de modus 'uit' of 'omleiden'. Naar het testadres gaat elke
 * verschillende tekst één keer, met voor hoeveel mensen ze bedoeld was: niet dertig
 * keer dezelfde mail.
 */
async function bundelProef({ db, env }, modus, stukken, aantal) {
  const niets = (reden) => ({ verstuurd: 0, uitgesteld: 0, niet: aantal, namen: [], reden });
  const per = new Map();
  const bereikt = new Set();
  for (const m of stukken.filter((x) => x.o.email)) {
    for (const p of m.voor) bereikt.add(p.id);
    const sleutel = JSON.stringify([m.o.taal, m.b.onderwerp, m.b.inhoud, m.b.mailInhoud ? m.voor[0].id : 0]);
    if (per.has(sleutel)) per.get(sleutel).n += 1;
    else per.set(sleutel, { ...m, n: 1 });
  }
  const teksten = [...per.values()];
  if (!teksten.length) return niets('geen e-mailadres');
  if (modus === 'uit') {
    await logSchrijfAlle(db, teksten.map(({ b, n }) => ({
      soort: 'beheer', wat: 'bericht niet verstuurd (modus uit)', details: `${n} ontvanger(s): ${b.onderwerp}`,
    })));
    return niets('modus uit');
  }
  const omleidadres = await instelling(db, 'bericht_omleidadres');
  const { onderwerp } = teksten[0].b;
  if (!omleidadres) {
    await logSchrijf(db, { soort: 'fout', wat: 'omleiden ingesteld maar geen omleidadres gevuld', details: onderwerp, afgehandeld: 0 });
    return niets('geen omleidadres');
  }
  const mails = [];
  for (const { o, b, n } of teksten) {
    // Een link die op het testadres getikt wordt, mag niets bewaren.
    const tekst = `[Omgeleid: bedoeld voor ${n} ontvanger(s)]\n\n${b.mailInhoud ? await b.mailInhoud(o, { test: true }) : b.inhoud}`;
    mails.push({ id: null, email: omleidadres, onderwerp: b.drietalig ? onderwerpDrie(b.onderwerp, b.vrij) : vertaalBericht(b.onderwerp, o.taal, b.vrij), tekst: b.drietalig ? tekstDrie(tekst, b.vrij) : vertaalBericht(tekst, o.taal, b.vrij), html: b.mailInhoud ? mailHtml(tekst, o.taal) : null, geldigTot: b.geldigTot ?? null, antwoordAan: b.antwoordAan ?? null });
  }
  const van = await mailAfzender(db);
  for (let i = 0; i < mails.length; i += 100) {
    const uit = await mailsOfWacht({ db, env }, mails.slice(i, i + 100), { van });
    if (uit.mislukt) {
      await logSchrijf(db, { soort: 'fout', wat: 'bericht versturen mislukt', details: `${omleidadres}: ${onderwerp} — ${uit.mislukt.message}`, afgehandeld: 0 });
      return niets('versturen mislukt');
    }
  }
  await logSchrijf(db, {
    soort: 'beheer', wat: 'bericht verstuurd (omgeleid)', details: `${mails.length} mail(s) voor ${aantal} mensen, echt naar ${omleidadres}: ${onderwerp}`,
  });
  const niet = aantal - bereikt.size;
  return { ...niets(niet ? 'geen e-mailadres' : null), niet, omgeleid: bereikt.size };
}

/** Hetzelfde bericht aan de mensen van één ploeg (0.70.0). Zie verwittigBundel(). */
export const verwittigPloeg = (ctx, ids, { onderwerp, inhoud, kort = null, geldigTot = null, vrij = '', activiteit = null, antwoordAan = null, ...opties }) =>
  verwittigBundel(ctx, ids.map((persoon_id) => ({ persoon_id, onderwerp, inhoud, kort, geldigTot, vrij, activiteit, antwoordAan })), opties);

/**
 * Een bericht naar adressen die geen persoon in de app zijn (0.36.0): de
 * ontvangers van de verzamelstaat (`facturatie_ontvangers`) — de
 * penningmeester hoeft daarvoor geen account te hebben. Geen voorkeuren, geen
 * push, geen `berichten`; wel bericht_modus, net als hierboven.
 *
 * @param {string[]} adressen
 * @returns {{verstuurd, mislukt, omgeleid?, reden?}}
 */
export async function verwittigExtern(ctx, adressen, { onderwerp, inhoud }) {
  const { db, env } = ctx;
  const uitkomst = { verstuurd: 0, mislukt: 0 };
  if (!adressen.length) return uitkomst;
  if (env?.ALS_PERSOON) {
    await logTegengehouden(db, adressen.join(', '), onderwerp);
    return { ...uitkomst, reden: REDEN_ALS };
  }

  const modus = (await instelling(db, 'bericht_modus')) || 'omleiden';
  if (modus === 'uit') {
    await logSchrijf(db, {
      soort: 'beheer',
      wat: 'bericht niet verstuurd (modus uit)',
      details: `${adressen.length} adres(sen) buiten de app: ${onderwerp}`,
    });
    return { ...uitkomst, reden: 'modus uit' };
  }

  const van = await mailAfzender(db);
  let naar = adressen;
  let tekst = inhoud;
  if (modus === 'omleiden') {
    const omleidadres = await instelling(db, 'bericht_omleidadres');
    if (!omleidadres) {
      await logSchrijf(db, { soort: 'fout', wat: 'omleiden ingesteld maar geen omleidadres gevuld', details: onderwerp, afgehandeld: 0 });
      return { ...uitkomst, reden: 'geen omleidadres' };
    }
    naar = [omleidadres];
    tekst = `[Omgeleid: bedoeld voor ${adressen.join(', ')}]\n\n${inhoud}`;
  }

  for (const adres of naar) {
    try {
      await mailOfWacht({ db, env }, { van, naar: adres, onderwerp, tekst }, { dringend: true });
      uitkomst.verstuurd += 1;
    } catch (e) {
      uitkomst.mislukt += 1;
      await logSchrijf(db, {
        soort: 'fout',
        wat: 'bericht versturen mislukt',
        details: `${adres}: ${onderwerp} — ${e.message}`,
        afgehandeld: 0,
      });
    }
  }
  return modus === 'omleiden' ? { ...uitkomst, omgeleid: true } : uitkomst;
}

/**
 * De club wijzigde het adres van iemand: zeg het aan het oude adres (S68, 0.96.0). Wie dat
 * adres heeft, meldt zich vanaf nu niet meer aan. Was dat niet gevraagd, dan hoort hij het hier,
 * en nergens anders. Gooit nooit: het adres is dan al gewijzigd.
 */
export async function meldOudAdres(ctx, { oud, nieuw, taal }) {
  if (!oud || String(oud).toLowerCase() === String(nieuw ?? '').toLowerCase()) return;
  const inhoud = nieuw
    ? `De club wijzigde je adres. Je meldt je voortaan aan met ${nieuw}.\n\nVroeg jij dit niet? Laat het meteen weten aan de club.`
    : 'De club haalde je adres van je fiche. Aanmelden met dit adres kan niet meer.\n\nVroeg jij dit niet? Laat het meteen weten aan de club.';
  await verwittigExtern(ctx, [oud], { onderwerp: vertaalBericht('Je e-mailadres is gewijzigd', taal), inhoud: vertaalBericht(inhoud, taal) }).catch(() => null);
}

/**
 * Een code om aan te melden, of om een nieuw adres te bewijzen (0.96.0). Naar het adres zelf en
 * niet naar een persoon, en los van bericht_modus: ook wie nog alles omleidt, moet binnen kunnen.
 *
 * De code staat vooraan in het onderwerp, dan is ze te lezen zonder de mail te openen. Ze komt
 * nooit in `berichten` of in het logboek. Gooit als de mail niet vertrekt.
 *
 * `drietalig`: zijn taal is nog niet gekend (0.108.0). De code staat dan één keer bovenaan, met de
 * uitleg eronder in elke taal.
 */
export async function verstuurCode({ db, env }, { naar, taal, code, link, drietalig = false }) {
  const slot = ['', 'Ze werkt een half uur, en één keer.', '', 'Vroeg je dit niet zelf? Dan hoef je niets te doen. Geef de code aan niemand door, ook niet aan iemand van de club.'];
  if (drietalig) {
    const uitleg = ['Dit is je code voor TeamAssist.', 'Typ ze in de app of op de pagina waar je ze vroeg. Of tik hier:', `Aanmelden: ${link}`, ...slot].join('\n');
    await mailOfWacht({ db, env }, {
      van: await mailAfzender(db), naar, onderwerp: `${code} · code TeamAssist`, tekst: `${code}\n\n${tekstDrie(uitleg)}`, html: mailHtmlTalen(stukkenDrie(uitleg), `${code}\n${WIJZER}`),
    }, { altijd: true });
    return;
  }
  const regels = link
    ? ['Dit is je code om je aan te melden bij TeamAssist:', '', code, '', 'Typ ze in de app of op de pagina waar je ze vroeg. Of tik hier:', `Aanmelden: ${link}`]
    : ['Met deze code bevestig je je nieuwe e-mailadres bij TeamAssist:', '', code];
  regels.push(...slot);
  const tekst = regels.join('\n');
  await mailOfWacht(
    { db, env },
    { van: await mailAfzender(db), naar, onderwerp: `${code} ${vertaal('is je code voor TeamAssist', taal)}`, tekst: vertaalBericht(tekst, taal), html: mailHtml(tekst, taal ?? 'nl') },
    { altijd: true }
  );
}

export const VRAAG_ADRES = 'Is dit e-mailadres van jou?';

/** De tekst van de vraag. Enkel de voornaam en de club: misschien leest een ander dit. */
export const vraagAdresTekst = ({ voornaam, club, link }) => [
  `Hallo ${voornaam || 'daar'},`, '', `${club || 'De club'} vraagt of dit e-mailadres van jou is.`, '', `Bevestigen: ${link}`, '',
  'Kreeg je deze mail per vergissing? Ook dat kan je daar zeggen. De link werkt zeven dagen, en één keer.', '', 'Doe je niets, dan verandert er niets.',
].join('\n');

export const VRAAG_NUMMER = 'Klopt je gsm-nummer nog?';
export const vraagNummerTekst = ({ club, gsm, app }) => [
  `${club || 'De club'} vraagt of ${gsm} je gsm-nummer is.`, '',
  'Open in de app Mijn gegevens en tik bij je nummer op Bevestigen. Je krijgt dan een sms met een code. Klopt het nummer niet, verbeter het dan eerst.', '',
  'Doe je niets, dan verandert er niets.', '', `Naar de app: ${app}`,
].join('\n');

/**
 * Vraagt mensen of hun e-mailadres klopt (S104, 0.108.0). Enkel naar dat adres zelf: geen kopie
 * naar een ouder, geen melding op een toestel, en niets in Mijn berichten. Wie de link heeft, kan
 * ermee antwoorden, dus hij staat nergens anders.
 *
 * @param {Array<{id, email, taal, drietalig, link, voornaam}>} mensen
 * @param {string} proef  de link voor het testadres: die toont de pagina en bewaart niets
 * @returns {{verstuurd, uitgesteld, niet: string[], omgeleid?, reden?}}  `niet`: de id's van wie ze niet kreeg
 */
export async function vraagAdressen(ctx, mensen, { club, proef, dringend = false }) {
  const { db, env } = ctx;
  const allemaal = mensen.map((m) => m.id);
  const niets = (reden) => ({ verstuurd: 0, uitgesteld: 0, niet: allemaal, reden });
  if (!mensen.length) return niets(null);
  if (env?.ALS_PERSOON) {
    await logTegengehouden(db, `${mensen.length} ontvangers`, VRAAG_ADRES);
    return niets(REDEN_ALS);
  }
  const modus = (await instelling(db, 'bericht_modus')) || 'omleiden';
  if (modus === 'uit') {
    await logSchrijf(db, { soort: 'beheer', wat: 'bericht niet verstuurd (modus uit)', details: `${mensen.length} ontvangers: ${VRAAG_ADRES}` });
    return niets('modus uit');
  }
  const maak = (m, link, naar, kop = '') => {
    const bron = vraagAdresTekst({ voornaam: m.voornaam, club, link });
    const samen = { id: kop ? null : m.id, email: naar };
    return m.drietalig
      ? { ...samen, onderwerp: onderwerpDrie(VRAAG_ADRES), tekst: kop + tekstDrie(bron), html: mailHtmlTalen(stukkenDrie(bron), `${kop}${WIJZER}`) }
      : { ...samen, onderwerp: vertaalBericht(VRAAG_ADRES, m.taal), tekst: kop + vertaalBericht(bron, m.taal), html: mailHtml(kop + bron, m.taal) };
  };
  const van = await mailAfzender(db);
  // Zolang de link geldt, heeft een mail die moet wachten nog zin; een dag speling om te antwoorden.
  const opties = { van, onderwerp: VRAAG_ADRES, dringend, geldigTot: alsTijd(new Date(Date.now() + 6 * 86400000)) };

  if (modus === 'omleiden') {
    const omleidadres = await instelling(db, 'bericht_omleidadres');
    if (!omleidadres) return niets('geen omleidadres');
    const uit = await mailsOfWacht({ db, env }, [maak(mensen[0], proef, omleidadres, `[Omgeleid: bedoeld voor ${mensen.length} ontvanger(s)]\n\n`)], opties);
    if (uit.mislukt) await logSchrijf(db, { soort: 'fout', wat: 'bericht versturen mislukt', details: `${omleidadres}: ${VRAAG_ADRES} — ${uit.mislukt.message}`, afgehandeld: 0 });
    return uit.mislukt ? niets('versturen mislukt') : { ...niets(null), omgeleid: true };
  }

  const uitkomst = { verstuurd: 0, uitgesteld: 0, niet: [], reden: null };
  for (let i = 0; i < mensen.length; i += 100) {
    const groep = mensen.slice(i, i + 100).map((m) => maak(m, m.link, m.email));
    const uit = await mailsOfWacht({ db, env }, groep, opties);
    uitkomst.verstuurd += uit.verstuurd;
    uitkomst.uitgesteld += uit.uitgesteld;
    const mis = [...(uit.mislukt ? uit.geprobeerd.map((o) => ({ o, fout: uit.mislukt })) : []), ...(uit.geweigerd ?? [])];
    if (!mis.length) continue;
    uitkomst.reden = 'versturen mislukt';
    uitkomst.niet.push(...mis.map(({ o }) => o.id));
    await logSchrijfAlle(db, mis.slice(0, 20).map(({ o, fout: e }) => ({ soort: 'fout', wat: 'bericht versturen mislukt', details: `${o.email}: ${VRAAG_ADRES} — ${e.message}`, afgehandeld: 0 })));
  }
  return uitkomst;
}
