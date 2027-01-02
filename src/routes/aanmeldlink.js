// Een code en een link vragen om je aan te melden.
//
// Sinds 0.96.0 maakt de app ze zelf (lib/aanmeldcodes.js) en vertrekt de mail langs onze eigen
// mailer. Tot dan deed Supabase dat, en lag het aanmelden stil als dat project stilviel.
//
// Deze route kijkt eerst of het adres bij een actieve persoon hoort. Alleen dan
// wordt er iets verstuurd.
//
// Het antwoord is altijd hetzelfde, of het adres nu bekend is of niet. Anders
// wordt dit een manier om uit te zoeken wie er lid is van de club — met namen
// van minderjarigen erachter. Ook `poging` staat er altijd in: het geheim waarmee de code
// straks enkel in deze browser werkt.

import { fout, json, leesJson } from '../lib/http.js';
import { isPlatformbeheerder } from '../platform/platform.js';
import { logSchrijf, logBegrensd } from '../lib/logboek.js';
import { maakCode } from '../lib/aanmeldcodes.js';
import { eigenHerkomst, nieuwGeheim } from '../lib/sessies.js';
import { TAAL_GEKEND } from '../lib/taal.js';
import { techniekbeheerders } from '../lib/techniek.js';
import { pushNaarToestellen, verstuurCode } from '../lib/verwittigen.js';

// Eén link per minuut per persoon. Wie de knop twee keer aantikt omdat de mail
// niet meteen aankomt, hoort geen tweede mail te krijgen die de eerste ongeldig
// maakt.
export const WACHTTIJD_SECONDEN = 60;

// En hoogstens zoveel per uur en per dag (0.95.1). Zonder grens kan iedereen die een adres
// kent, die mailbox laten vollopen en de daggrens van de mails opgebruiken.
// Het aanmeldscherm telt met hetzelfde getal per uur (schermen/aanmelden.js).
export const LINKS_PER_UUR = 5;
export const LINKS_PER_DAG = 12;
const LOGREGEL = 'aanmeldlink verstuurd';

/**
 * Neemt de beurt van deze persoon: waar als er nu een mail mag vertrekken. In één opdracht, en
 * vóór het versturen. Tot 0.95.0 werd er pas na het versturen genoteerd: twee tikken na elkaar
 * gaven dan twee mails in dezelfde seconde, elk met een andere code, en maar één ervan werkte.
 */
export async function neemBeurt(db, id) {
  const uit = await db
    .prepare(`UPDATE personen SET laatste_aanmeldlink = datetime('now') WHERE id = ? AND coalesce(laatste_aanmeldlink, '') <= datetime('now', ?)`)
    .bind(id, `-${WACHTTIJD_SECONDEN} seconds`)
    .run();
  return uit.meta.changes > 0;
}

export function normaliseerEmail(waarde) {
  return String(waarde ?? '').trim().toLowerCase();
}

/** Maakt een code en stuurt ze. Faalt luid; de route vangt dat op. */
export async function stuurCode(ctx, { email, taal = null, drietalig = false, doel, persoonId = null, poging }) {
  const { code, link } = await maakCode(ctx.db, { email, doel, persoonId, poging });
  await verstuurCode(ctx, { naar: email, taal, drietalig, code, link: link && `${new URL(ctx.request.url).origin}/#aanmelden=${link}` });
}

const STUK = 'aanmeldlink niet verstuurd';
const ALARM = 'aanmeldmail stuk: beheerders verwittigd';

/**
 * De mail vertrok niet. Dan raakt niemand nog binnen, en een mail daarover vertrekt ook niet: dus
 * een melding op het toestel van de IT-beheerders, hoogstens één keer per dag.
 */
async function meldStuk(ctx, wie, e) {
  const { db } = ctx;
  await logSchrijf(db, { soort: 'fout', wie, wat: STUK, details: String(e?.message ?? e), afgehandeld: 0 });
  if (await db.prepare(`SELECT 1 AS ja FROM logboek WHERE wat = ? AND tijdstip > datetime('now', '-1 day')`).bind(ALARM).first()) return;
  await logSchrijf(db, { soort: 'taak', wat: ALARM });
  for (const id of await techniekbeheerders(db)) {
    await pushNaarToestellen(ctx, id, { titel: 'TeamAssist: aanmelden lukt niet', tekst: 'Een mail met een aanmeldcode vertrok niet. Kijk in het logboek wat er misging.' });
  }
}

export async function aanmeldlink(ctx) {
  const { request, later } = ctx;
  if (!eigenHerkomst(request)) return fout(403, 'dat kan enkel vanuit de app zelf');
  const body = await leesJson(request);
  const email = normaliseerEmail(body?.email);
  const poging = nieuwGeheim(16);
  const antwoord = json({ boodschap: 'Is dat adres bij ons bekend, dan is er een code onderweg.', poging });
  if (!email.includes('@')) return antwoord;

  // Het antwoord wacht nergens op (0.93.0). Voor een gekend adres duurt het versturen even,
  // en aan die halve seconde was te zien wie lid is, ook al is de tekst dezelfde.
  const werk = () => verstuur(ctx, email, poging);
  if (later) later(werk().catch((e) => logBegrensd(ctx.db, { soort: 'fout', wat: STUK, details: String(e?.message ?? e) })));
  else await werk();
  return antwoord;
}

async function verstuur(ctx, email, poging) {
  const { db, env } = ctx;
  const persoon = await db
    .prepare(
      `SELECT p.id, p.taal, ${TAAL_GEKEND} AS taal_gekend, p.laatste_aanmeldlink FROM personen p
        WHERE p.email = ? AND p.actief = 1`
    )
    .bind(email)
    .first();

  // Een platformbeheerder hoeft in geen enkele club te staan (0.86.0).
  if (!persoon && (await isPlatformbeheerder(env, email))) {
    const mag = await env.PLATFORM
      .prepare(`UPDATE beheerders SET laatste_link = datetime('now') WHERE email = ? AND coalesce(laatste_link, '') <= datetime('now', ?)`)
      .bind(email, `-${WACHTTIJD_SECONDEN} seconds`)
      .run();
    if (mag.meta.changes) {
      try {
        await stuurCode(ctx, { email, doel: 'aanmelden', poging });
      } catch (e) {
        await meldStuk(ctx, null, e);
      }
    }
    return;
  }

  if (!persoon) {
    // Het adres bewust niet meelogboeken: dat zou gegevens bijhouden van mensen
    // die niets met de club te maken hebben. Het signaal volstaat.
    await logBegrensd(db, { soort: 'aanmelding', wat: 'aanvraag voor een onbekend adres' });
    return;
  }

  const al = await db
    .prepare(
      `SELECT count(*) AS dag, coalesce(sum(tijdstip > datetime('now', '-1 hour')), 0) AS uur FROM logboek
        WHERE wie = ? AND wat = ? AND tijdstip > datetime('now', '-1 day')`
    )
    .bind(persoon.id, LOGREGEL)
    .first();
  if (al.uur >= LINKS_PER_UUR || al.dag >= LINKS_PER_DAG) {
    await logBegrensd(db, { soort: 'aanmelding', wie: persoon.id, wat: 'te veel aanmeldmails gevraagd voor hetzelfde adres' });
    return;
  }

  // Geen beurt: naar buiten hetzelfde antwoord als anders. Zeggen dat er net al een
  // link vertrok, verklapt dat het adres bestaat.
  if (!(await neemBeurt(db, persoon.id))) return;

  try {
    await stuurCode(ctx, { email, taal: persoon.taal, drietalig: !persoon.taal_gekend, doel: 'aanmelden', poging });
  } catch (e) {
    // Er vertrok niets, dus moet iemand het meteen opnieuw kunnen proberen.
    await db.prepare(`UPDATE personen SET laatste_aanmeldlink = ? WHERE id = ?`).bind(persoon.laatste_aanmeldlink, persoon.id).run();
    // Naar buiten blijft het antwoord gelijk: dat er iets misging, hoort niet als hint te dienen.
    await meldStuk(ctx, persoon.id, e);
    return;
  }
  await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: LOGREGEL });
}
