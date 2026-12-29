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
import { afdruk, nieuwGeheim } from '../lib/sessies.js';
import { brusselDatum } from '../lib/klok.js';
import { normaliseerEmail } from './aanmeldlink.js';

// Per verbinding weinig, samen veel (0.96.0). Tot dan was het samen twintig: wie die opgebruikte,
// zorgde dat niemand anders die dag nog hulp kon vragen.
export const VRAGEN_PER_PLEK = 4;
export const VRAGEN_PER_DAG = 200;
export const VRAAG = 'vraag:';
const LOGREGEL = 'vraag om hulp bij het aanmelden';
const MAX_LENGTE = 100;

const ZOUT = 'aanmeldhulp_zout';

/**
 * Een kenmerk van de verbinding, om te tellen en niet om iemand te herkennen: een afdruk met een
 * geheim dat elke dag wisselt en dan weg is. Het IP-adres zelf bewaren we nergens. Bij IPv6 telt
 * het netwerk: daar heeft één huis er miljarden.
 */
async function kenmerkVan(db, request) {
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return null;
  const dag = brusselDatum();
  await db
    .prepare(
      `INSERT INTO instellingen (sleutel, waarde) VALUES (?1, ?2)
       ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde WHERE substr(waarde, 1, 10) <> ?3`
    )
    .bind(ZOUT, `${dag}:${nieuwGeheim()}`, dag)
    .run();
  const zout = await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(ZOUT).first('waarde');
  const net = ip.includes(':') ? voluit(ip).slice(0, 4).join(':') : ip;
  return `kenmerk ${(await afdruk(`${zout}|${net}`)).slice(0, 12)}`;
}

/** Een IPv6-adres als acht groepen: '2a02::1' laat er weg. */
function voluit(ip) {
  const [voor, na = null] = ip.toLowerCase().split('::');
  const a = voor ? voor.split(':') : [];
  const b = na ? na.split(':') : [];
  return (na === null ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b]).map((g) => g.replace(/^0+(?=.)/, ''));
}

/** POST /api/aanmeldhulp  { email, naam } */
export async function aanmeldhulp(ctx) {
  const { db, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const email = normaliseerEmail(body.email);
  const naam = String(body.naam ?? '').replace(/\s+/g, ' ').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > MAX_LENGTE) return fout(400, 'dat is geen e-mailadres');
  if (naam.length < 2 || naam.length > MAX_LENGTE) return fout(400, 'vul je naam in');

  const teVeel = async () => {
    await logBegrensd(db, { soort: 'aanmelding', wat: 'te veel vragen om hulp bij het aanmelden' });
    return fout(429, 'er zijn vandaag al te veel vragen; spreek de club rechtstreeks aan');
  };
  const plek = await kenmerkVan(db, request);
  const hier = plek && (await db.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = ? AND details = ? AND tijdstip > datetime('now', '-1 day')`).bind(LOGREGEL, plek).first('n'));
  if (hier >= VRAGEN_PER_PLEK) return teVeel();
  const vandaag = await db.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = ? AND tijdstip > datetime('now', '-1 day')`).bind(LOGREGEL).first('n');
  if (vandaag >= VRAGEN_PER_DAG) return teVeel();
  // Eerst noteren: zonder regel telt de grens niet. Naam en adres staan enkel in
  // de wachtrij, die na een maand leeg is.
  if (!(await logSchrijf(db, { soort: 'aanmelding', wat: LOGREGEL, details: plek }))) return fout(503, 'dat lukt nu even niet');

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
