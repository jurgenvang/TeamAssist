// Een aanmeldlink aanvragen.
//
// De frontend vraagt de link niet meer rechtstreeks bij Supabase. Zou hij dat
// doen, dan kan iedereen via onze app mails laten sturen naar willekeurige
// adressen, op ons quota, en loopt de wachtrij vol met mensen die niets met de
// club te maken hebben.
//
// Deze route kijkt eerst of het adres bij een actieve persoon hoort. Alleen dan
// wordt er iets verstuurd.
//
// Het antwoord is altijd hetzelfde, of het adres nu bekend is of niet. Anders
// wordt dit een manier om uit te zoeken wie er lid is van de club — met namen
// van minderjarigen erachter.

import { json, leesJson } from '../lib/http.js';
import { isPlatformbeheerder } from '../platform/platform.js';
import { logSchrijf, logBegrensd } from '../lib/logboek.js';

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

const ANTWOORD = {
  boodschap:
    'Is dat adres bij ons bekend, dan is er een link onderweg. ' +
    'Ze blijft een uur geldig.',
};

export function normaliseerEmail(waarde) {
  return String(waarde ?? '').trim().toLowerCase();
}

/** Vraagt de link aan bij Supabase. Faalt luid; de route vangt dat op. */
export async function vraagLinkAan(env, email, herkomst, fetcher = fetch) {
  const basis = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  // redirect_to hoort als queryparameter mee; in de body wordt het genegeerd en
  // valt Supabase terug op de Site URL van het project.
  const url = `${basis}/auth/v1/otp?redirect_to=${encodeURIComponent(herkomst)}`;
  const antwoord = await fetcher(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
    },
    body: JSON.stringify({ email, create_user: true }),
  });
  if (!antwoord.ok) {
    throw new Error(`supabase gaf status ${antwoord.status}`);
  }
}

export async function aanmeldlink(ctx) {
  const { request, later } = ctx;
  const body = await leesJson(request);
  const email = normaliseerEmail(body?.email);

  // Een adres zonder apenstaartje is geen adres. Hier stoppen scheelt een
  // nutteloze oproep naar Supabase.
  if (!email || !email.includes('@')) return json(ANTWOORD);

  // Het antwoord wacht nergens op (0.93.0). Voor een gekend adres duurt het versturen even,
  // en aan die halve seconde was te zien wie lid is, ook al is de tekst dezelfde.
  const werk = () => verstuur(ctx, email);
  if (later) later(werk().catch((e) => logBegrensd(ctx.db, { soort: 'fout', wat: 'aanmeldlink niet verstuurd', details: String(e?.message ?? e) })));
  else await werk();
  return json(ANTWOORD);
}

async function verstuur({ db, env, request }, email) {
  const persoon = await db
    .prepare(
      `SELECT id, laatste_aanmeldlink FROM personen
        WHERE email = ? AND actief = 1`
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
        await vraagLinkAan(env, email, new URL(request.url).origin);
      } catch (e) {
        await logSchrijf(db, { soort: 'fout', wat: 'aanmeldlink niet verstuurd', details: String(e.message || e), afgehandeld: 0 });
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
    await vraagLinkAan(env, email, new URL(request.url).origin);
  } catch (e) {
    // Er vertrok niets, dus moet iemand het meteen opnieuw kunnen proberen.
    await db.prepare(`UPDATE personen SET laatste_aanmeldlink = ? WHERE id = ?`).bind(persoon.laatste_aanmeldlink, persoon.id).run();
    // Naar buiten blijft het antwoord gelijk: dat er iets misging bij Supabase,
    // zegt niets over dit adres en hoort niet als hint te dienen.
    await logSchrijf(db, {
      soort: 'fout',
      wie: persoon.id,
      wat: 'aanmeldlink niet verstuurd',
      details: String(e.message || e),
      afgehandeld: 0,
    });
    return;
  }
  await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: LOGREGEL });
}
