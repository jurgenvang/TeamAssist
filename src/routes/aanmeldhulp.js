// Hulp vragen bij het aanmelden (0.68.0).
//
// Een aanmeldlink voor een onbekend adres vertrekt nooit, en dat adres houden we
// bewust niet bij (aanmeldlink.js). Wie niet binnenraakt, kan het hier zelf laten
// weten, met zijn naam: dan kiest hij er zelf voor, en weet de club wie het is.
//
// Het antwoord is altijd hetzelfde, ook voor een adres dat we kennen. Naam en
// adres zijn niet nagekeken: enkel een beheerder koppelt, met de hand.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf, logBegrensd } from '../lib/logboek.js';
import { verwittig } from '../lib/verwittigen.js';
import { clubbeheerders } from '../officials/ontvangers.js';
import { normaliseerEmail } from './aanmeldlink.js';

export const VRAGEN_PER_DAG = 20;
export const VRAAG = 'vraag:';
const LOGREGEL = 'vraag om hulp bij het aanmelden';
const MAX_LENGTE = 100;

/** POST /api/aanmeldhulp  { email, naam } */
export async function aanmeldhulp(ctx) {
  const { db, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const email = normaliseerEmail(body.email);
  const naam = String(body.naam ?? '').replace(/\s+/g, ' ').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > MAX_LENGTE) return fout(400, 'dat is geen e-mailadres');
  if (naam.length < 2 || naam.length > MAX_LENGTE) return fout(400, 'vul je naam in');

  // Voor iedereen samen: van buitenaf is niemand van een ander te onderscheiden.
  // Zonder grens vult één script de lijst en de mailbox van de beheerders.
  const vandaag = await db.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = ? AND tijdstip > datetime('now', '-1 day')`).bind(LOGREGEL).first('n');
  if (vandaag >= VRAGEN_PER_DAG) {
    await logBegrensd(db, { soort: 'aanmelding', wat: 'te veel vragen om hulp bij het aanmelden' });
    return fout(429, 'er zijn vandaag al te veel vragen; spreek de club rechtstreeks aan');
  }
  // Eerst noteren: zonder regel telt de grens niet. Naam en adres staan enkel in
  // de wachtrij, die na een maand leeg is.
  if (!(await logSchrijf(db, { soort: 'aanmelding', wat: LOGREGEL }))) return fout(503, 'dat lukt nu even niet');

  await db
    .prepare(
      `INSERT INTO aanmeldingen_wachtrij (sub, email, naam) VALUES (?, ?, ?)
       ON CONFLICT (sub) DO UPDATE SET naam = excluded.naam, laatste_poging = datetime('now'), pogingen = pogingen + 1`
    )
    .bind(VRAAG + email, email, naam)
    .run();

  // Hoogstens één bericht per dag, zonder wat de vreemde typte: anders stuurt hij
  // via de app zijn eigen tekst naar de beheerders.
  if (!vandaag) {
    for (const id of await clubbeheerders(db)) {
      try {
        await verwittig(ctx, {
          persoon_id: id, soort: 'systeem', onderwerp: 'Iemand raakt niet binnen', kort: 'Iemand vraagt hulp bij het aanmelden',
          inhoud: 'Iemand vraagt hulp bij het aanmelden.\n\nJe vindt de naam en het adres bij Beheer, Personen, onder "Wie raakt niet binnen?". Komen er vandaag nog vragen bij, dan krijg je daar geen nieuw bericht van.',
        });
      } catch {
        // De vraag staat in de lijst; een mislukt bericht verandert daar niets aan.
      }
    }
  }
  return json({ ok: true });
}
