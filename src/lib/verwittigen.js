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

import { mailOfWacht, mailsOfWacht, DRINGEND } from './maildienst.js';
import { mailHtml } from './mailhtml.js';
import { stuurPush } from './push.js';
import { logSchrijf } from './logboek.js';
import { meelezen, oudersVan } from './namens.js';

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
  const uit = { verstuurd: 0, verlopen: 0, toestellen: toestellen.length };
  if (!toestellen.length) return uit;

  const sleutels = {
    publiek: env.VAPID_PUBLIEK,
    prive: env.VAPID_PRIVE,
    onderwerp: `mailto:${env.VAPID_CONTACT || 'noreply@clubassist.org'}`,
  };
  // Tikken op een melding opent altijd Mijn berichten (sw.js), dus geen url
  // per bericht: je landt altijd op hetzelfde vertrouwde scherm.
  const bericht = { titel, tekst };

  for (const t of toestellen) {
    const res = await stuurPush(t, bericht, sleutels);
    try {
      if (res.verstuurd) {
        uit.verstuurd += 1;
        await db.prepare(`UPDATE push_abonnementen SET laatst_ok = datetime('now'), mislukt = 0 WHERE id = ?`).bind(t.id).run();
      } else if (res.verlopen) {
        uit.verlopen += 1;
        await db.prepare(`DELETE FROM push_abonnementen WHERE id = ?`).bind(t.id).run();
      } else {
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
 * `uitgesteld`: minstens één mail vertrekt later. Het bericht staat dan wel al in
 * Mijn berichten, en `verstuurd` is waar.
 *
 * @returns {{verstuurd, omgeleid?, mail?, push?, uitgesteld?, reden?}}
 */
export async function verwittig(ctx, {
  persoon_id, onderwerp, inhoud, soort = null, kort = null, altijd = false, mailInhoud = null,
  dringend = DRINGEND.includes(soort), geldigTot = null,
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
      `SELECT id, voornaam, achternaam, email, kanaal_voorkeur, geboortedatum, ouders_meelezen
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
      details:
        `${persoon?.email ?? persoon_id}: ${onderwerp} — ${inhoud}` +
        (ouders.length ? ` (en ${ouders.length} ouder(s))` : ''),
    });
    return { verstuurd: false, reden: 'modus uit' };
  }

  const zelf = await bezorg(ctx, modus, persoon ?? { id: persoon_id }, {
    onderwerp, inhoud, kort, mailInhoud: als ? null : mailInhoud, wachten: { dringend, geldigTot, altijd },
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
    .prepare(`INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud, soort, kort, is_test) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(persoon_id, zelf.mail || zelf.uitgesteld || !zelf.push ? 'mail' : 'push', onderwerp, inhoud, soort, kort, als ? 1 : 0)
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
async function bezorg(ctx, modus, ontvanger, { onderwerp, inhoud, kort, mailInhoud = null, wachten = {} }) {
  const { db, env } = ctx;
  // De terugval op 'mail' is defensief: kanaal_voorkeur is NOT NULL DEFAULT
  // 'mail', dit pad bestaat enkel voor een rij die buiten de app om veranderde.
  const voorkeur = ontvanger.kanaal_voorkeur || 'mail';

  // Eerst push, want of er nog mail moet volgen, hangt ervan af.
  let push = { verstuurd: 0, verlopen: 0, toestellen: 0 };
  if (modus === 'normaal' && (voorkeur === 'push' || voorkeur === 'beide')) {
    push = await pushNaarToestellen(ctx, ontvanger.id, { titel: onderwerp, tekst: pushTekst(kort, inhoud) });
  }
  const mailNodig = voorkeur !== 'push' || push.verstuurd === 0;

  let mail = false;
  let uitgesteld = false;
  if (mailNodig) {
    if (!ontvanger.email) {
      if (push.verstuurd === 0) return { verstuurd: false, mail: false, push: 0, reden: 'geen e-mailadres' };
    } else {
      const van = (await instelling(db, 'mail_afzender')) || 'TeamAssist <noreply@clubassist.org>';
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
        const hoe = await mailOfWacht({ db, env }, { van, naar: bestemming, onderwerp, tekst, html: mailInhoud ? mailHtml(tekst) : null }, {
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

  const push = await pushNaarToestellen(ctx, persoon_id, {
    titel: 'TeamAssist — testbericht',
    tekst: 'Als je dit ziet, werken meldingen op dit toestel.',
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
  const persoon = await db.prepare(`SELECT email FROM personen WHERE id = ?`).bind(persoon_id).first();
  if (!persoon?.email) return 'geen adres';
  const naar = modus === 'omleiden' ? await instelling(db, 'bericht_omleidadres') : persoon.email;
  if (!naar) return 'geen omleidadres';
  const pogingen = await db
    .prepare(`SELECT count(*) AS n FROM logboek WHERE wie = ? AND wat = ? AND tijdstip > datetime('now', '-1 hour')`)
    .bind(persoon_id, TESTREGEL)
    .first('n');
  if (pogingen >= TESTMAILS_PER_UUR) return 'te veel';
  const onderwerp = 'TeamAssist — testbericht';
  const tekst = 'Als je dit leest, werken mails van TeamAssist.';
  try {
    const hoe = await mailOfWacht(
      { db, env },
      {
        van: (await instelling(db, 'mail_afzender')) || 'TeamAssist <noreply@clubassist.org>',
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
 * @returns {{verstuurd, uitgesteld, mislukt, zonderMail, omgeleid?, reden?}}
 */
export async function verwittigVelen(ctx, ontvangers, { onderwerp, inhoud, soort = null, kort = null, geldigTot = null }) {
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
      details: `${metMail.length} ontvangers: ${onderwerp} — ${tekstVoor(metMail[0])}`,
    });
    return { ...uitkomst, reden: 'modus uit' };
  }

  const van = (await instelling(db, 'mail_afzender')) || 'TeamAssist <noreply@clubassist.org>';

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
    const tekst = `[Omgeleid: bedoeld voor ${metMail.length} ontvanger(s)]\n\n${tekstVoor(metMail[0])}`;
    try {
      await mailOfWacht({ db, env }, { van, naar: omleidadres, onderwerp, tekst }, { geldigTot });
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

  for (let i = 0; i < metMail.length; i += 100) {
    const groep = metMail.slice(i, i + 100).map((o) => ({ id: o.id, email: o.email, tekst: tekstVoor(o) }));
    const uit = await mailsOfWacht({ db, env }, groep, { van, onderwerp, geldigTot });
    if (uit.mislukt) {
      const aantal = groep.length - uit.uitgesteld;
      uitkomst.mislukt += aantal;
      await logSchrijf(db, {
        soort: 'fout',
        wat: 'bericht versturen mislukt',
        details: `${aantal} ontvangers (${groep[0].email} …): ${onderwerp} — ${uit.mislukt.message}`,
        afgehandeld: 0,
      });
      groep.splice(0, aantal);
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
      .bind(JSON.stringify(groep.map(({ id, tekst }) => ({ id, tekst }))), onderwerp, soort, kort)
      .run();
  }
  return uitkomst;
}

/**
 * Hetzelfde bericht aan de mensen van één ploeg, en aan de ouders die meelezen
 * (0.70.0, een bericht van de coach).
 *
 * Volgt per persoon dezelfde regels als verwittig(): zijn kanaal, en de ouders bij
 * een kind. Maar de mails vertrekken in één oproep. Een ploeg van vijftien kinderen
 * met elk twee ouders geeft er al meer dan veertig, en een Worker mag er per verzoek
 * maar vijftig doen. Een ouder met twee kinderen in de ploeg krijgt één mail.
 *
 * @param {string[]} ids
 * @param {string} bericht.afzender  krijgt zelf geen mail, maar wel het bericht in
 *   Mijn berichten: zo kan hij nalezen wat hij stuurde.
 * @returns {{verstuurd, uitgesteld, niet, namen, omgeleid?, reden?}}  in personen, niet in mails
 */
export async function verwittigPloeg(ctx, ids, { onderwerp, inhoud, soort = null, kort = null, dringend = false, geldigTot = null, afzender = null }) {
  const { db, env } = ctx;
  const personen = (
    await db
      .prepare(
        `SELECT id, voornaam, achternaam, email, kanaal_voorkeur, geboortedatum, ouders_meelezen FROM personen
          WHERE actief = 1 AND is_testpersoon = 0 AND id IN (SELECT value FROM json_each(?)) ORDER BY voornaam, achternaam`
      )
      .bind(JSON.stringify(ids))
      .all()
  ).results ?? [];
  const naam = (p) => `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim();
  // Eén rij per ontvanger, met voor wie van de ploeg hij het krijgt.
  const per = new Map(personen.map((p) => [p.id, { ...p, zelf: true, voor: [p] }]));
  const ouders = (
    await db
      .prepare(
        `SELECT ok.kind_id, p.id, p.email, p.kanaal_voorkeur FROM ouder_kind ok JOIN personen p ON p.id = ok.ouder_id
          WHERE p.actief = 1 AND p.is_testpersoon = 0 AND p.id IS NOT ?2 AND ok.kind_id IN (SELECT value FROM json_each(?1))
          ORDER BY ok.kind_id`
      )
      .bind(JSON.stringify(personen.filter((p) => meelezen(p).aan).map((p) => p.id)), afzender)
      .all()
  ).results ?? [];
  for (const o of ouders) {
    const kind = per.get(o.kind_id).voor[0];
    if (per.has(o.id)) per.get(o.id).voor.push(kind);
    else per.set(o.id, { ...o, zelf: false, voor: [kind] });
  }
  const tekstVoor = (o) => {
    if (o.zelf) return { onderwerp, tekst: inhoud, kort };
    const wie = (f) => o.voor.map(f).join(' en ');
    const roep = wie((p) => p.voornaam || naam(p));
    return { onderwerp: `Voor ${roep}: ${onderwerp}`, tekst: `Dit bericht is voor ${wie(naam)}.\n\n${inhoud}`, kort: kort ? `Voor ${roep}: ${kort}` : null };
  };

  const niets = (reden) => ({ verstuurd: 0, uitgesteld: 0, niet: personen.length, namen: [], reden });
  const modus = (await instelling(db, 'bericht_modus')) || 'omleiden';
  if (modus !== 'normaal' || env?.ALS_PERSOON) {
    // Uit, of één mail naar het testadres: hetzelfde als bij een mededeling.
    const uit = await verwittigVelen(ctx, [...per.values()], { onderwerp, inhoud, soort, kort, geldigTot });
    return uit.omgeleid ? { ...niets(null), niet: 0, omgeleid: true } : niets(uit.reden ?? 'geen e-mailadres');
  }

  const bereikt = new Map(); // persoon_id → 'mail' of 'push'
  const later = new Set();
  let reden = null;
  const kwamAan = (o, kanaal) => { for (const p of o.voor) if (bereikt.get(p.id) !== 'mail') bereikt.set(p.id, kanaal); };
  const mails = [];
  for (const o of per.values()) {
    const t = tekstVoor(o);
    const push = ['push', 'beide'].includes(o.kanaal_voorkeur)
      ? (await pushNaarToestellen(ctx, o.id, { titel: t.onderwerp, tekst: pushTekst(t.kort, t.tekst) })).verstuurd
      : 0;
    if (push) kwamAan(o, 'push');
    if ((o.kanaal_voorkeur !== 'push' || !push) && o.email) mails.push({ ...t, id: o.id, email: o.email, o });
  }

  const van = (await instelling(db, 'mail_afzender')) || 'TeamAssist <noreply@clubassist.org>';
  const mislukt = async (wie, e) => {
    reden = 'versturen mislukt';
    await logSchrijf(db, { soort: 'fout', wat: 'bericht versturen mislukt', details: `${wie}: ${onderwerp} — ${e.message}`, afgehandeld: 0 });
  };
  const wacht = (m) => { kwamAan(m.o, 'mail'); for (const p of m.o.voor) later.add(p.id); };
  for (let i = 0; i < mails.length; i += 100) {
    const groep = mails.slice(i, i + 100);
    const uit = await mailsOfWacht({ db, env }, groep, { van, onderwerp, dringend, geldigTot });
    const eerst = groep.slice(0, groep.length - uit.uitgesteld);
    groep.slice(eerst.length).forEach(wacht);
    if (!uit.mislukt) eerst.forEach((m) => kwamAan(m.o, 'mail'));
    else if (![400, 422].includes(uit.mislukt.status)) await mislukt(`${eerst.length} ontvangers`, uit.mislukt);
    else {
      // Eén onmogelijk adres, en Resend weigert ze allemaal. Dan apart: de rest van
      // de ploeg mag er niet onder lijden.
      for (const m of eerst) {
        try {
          const hoe = await mailOfWacht({ db, env }, { van, naar: m.email, onderwerp: m.onderwerp, tekst: m.tekst }, { persoon_id: m.id, dringend, geldigTot });
          if (hoe === 'uitgesteld') wacht(m);
          else if (hoe === 'verstuurd') kwamAan(m.o, 'mail');
        } catch (e) {
          await mislukt(m.email, e);
        }
      }
    }
  }

  // Eén rij per persoon van de ploeg; een ouder ziet die van zijn kind.
  const rijen = personen.filter((p) => bereikt.has(p.id)).map((p) => ({ id: p.id, kanaal: bereikt.get(p.id), onderwerp }));
  if (afzender) rijen.push({ id: afzender, kanaal: 'mail', onderwerp: `Verstuurd: ${onderwerp}`, gelezen: 1 });
  await db
    .prepare(
      `INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud, soort, kort, gelezen_op)
       SELECT json_extract(value, '$.id'), json_extract(value, '$.kanaal'), json_extract(value, '$.onderwerp'), ?2, ?3, ?4,
              CASE WHEN json_extract(value, '$.gelezen') = 1 THEN datetime('now') END FROM json_each(?1)`
    )
    .bind(JSON.stringify(rijen), inhoud, soort, kort)
    .run();
  const nietBereikt = personen.filter((p) => !bereikt.has(p.id));
  return {
    verstuurd: bereikt.size, uitgesteld: later.size, niet: nietBereikt.length, namen: nietBereikt.map(naam),
    reden: nietBereikt.length ? reden ?? 'geen e-mailadres' : null,
  };
}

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
      details: `${adressen.join(', ')}: ${onderwerp}`,
    });
    return { ...uitkomst, reden: 'modus uit' };
  }

  const van = (await instelling(db, 'mail_afzender')) || 'TeamAssist <noreply@clubassist.org>';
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
