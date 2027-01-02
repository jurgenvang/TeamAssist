// De deur van de demo (S110, 0.114.0): één wachtwoord voor iedereen, en dan een rol kiezen.
//
// De demo draait in dezelfde Worker als de echte clubs. Ze mag dus nooit iets naar buiten
// sturen, en nooit een andere club raken. Dat eerste zit op twee plaatsen:
// - omgevingVan() in clubs.js geeft haar geen enkele sleutel, dus geen mail, push of sms;
// - GEWEIGERD hieronder: wat zonder sleutel naar buiten gaat, en wat met een echt toestel of
//   een echt adres te maken heeft. test/demo.test.mjs zoekt in de code na of die lijst volledig is.
//
// Elke rol is één verzonnen persoon, gedeeld door wie op dat moment kijkt.

import { fout, json, leesJson } from '../lib/http.js';
import { HOORT_BIJ, afdruk, eigenHerkomst, leesCookie, maakSessie, nieuwGeheim, sessieCookie, stopSessie } from '../lib/sessies.js';
import { geldigeTaal } from '../lib/vertalen.js';
import { ROLLEN } from './gegevens.js';
import { vul, vulAlsOud } from './vullen.js';

/** Zonder wachtwoord: wat het scherm met het wachtwoord zelf nodig heeft. */
const OPEN = ['/api/config', '/api/branding', '/api/versie'];

/** Een pad, of alles wat eronder staat als het op / eindigt. */
export const GEWEIGERD = [
  // Het gewone aanmelden: in de demo kies je een rol.
  '/api/aanmeldlink', '/api/aanmeldsms', '/api/aanmeldhulp', '/api/sessie/start', '/api/sessie/uitdaging', '/api/sessie/sleutel',
  // Van een echt toestel of een echt adres. De persoon is van iedereen die kijkt.
  '/api/mij/email', '/api/mij/email/', '/api/mij/gsm', '/api/mij/gsm/', '/api/mij/sleutels/', '/api/mij/toestellen/', '/api/push/abonneer', '/api/admin/sms/test',
  // De bond.
  '/api/mij/bond/', '/api/mij/clubs', '/api/mij/andere-club/zoeken', '/api/ploeg/verloop', '/api/admin/vbl-diagnose', '/api/admin/branding-voorstel', '/api/admin/teams/sync',
  '/api/admin/leden/sync', '/api/admin/leden/kandidaten', '/api/admin/leden/toewijzen', '/api/admin/leden/vrij', '/api/admin/persoon/andere-club/zoeken', '/api/admin/wedstrijden/sync',
  '/api/admin/officials/sync', '/api/admin/officials/bond/sync', '/api/admin/officials/regio/sync',
  // Andere diensten: vakanties, rijtijd en De Lijn.
  '/api/admin/periodes/sync', '/api/admin/periodes/feestdagen-sync', '/api/admin/reistijden/opzoeken', '/api/vervoer/bus', '/api/vervoer/haltes', '/api/vervoer/ritten',
  // Een bestand van buiten dat de hele databank overschrijft.
  '/api/admin/backup/terugzetten', '/api/admin/backup/nacht/', '/api/admin/backup/volledig/terugzetten',
];
/** Lezen mag, wijzigen niet. */
export const ENKEL_LEZEN = ['/api/mij/sleutels', '/api/mij/bond', '/api/admin/testgegevens', '/api/admin/officials/volg-clubs'];

export const isGeweigerd = (methode, pad) =>
  GEWEIGERD.some((g) => (g.endsWith('/') ? pad.startsWith(g) : pad === g)) || (methode !== 'GET' && ENKEL_LEZEN.includes(pad));

const KWARTIER = `datetime('now', '-15 minutes')`;
export const PER_ADRES = 10;
export const SAMEN = 300;

/** Telt een poging, en geeft hoeveel het er dit kwartier al zijn. Eerst tellen en dan kijken: anders glippen er veel tegelijk door. */
const tel = (db, sleutel) =>
  db
    .prepare(
      `INSERT INTO instellingen (sleutel, waarde) VALUES (?, '1')
       ON CONFLICT (sleutel) DO UPDATE SET
         waarde = CASE WHEN gewijzigd < ${KWARTIER} THEN '1' ELSE CAST(waarde AS INTEGER) + 1 END,
         gewijzigd = CASE WHEN gewijzigd < ${KWARTIER} THEN datetime('now') ELSE gewijzigd END
       RETURNING CAST(waarde AS INTEGER) AS n`
    )
    .bind(sleutel)
    .first('n');

/** Even lang bezig, waar het verschil ook zit. */
function gelijk(a, b) {
  let verschil = a.length ^ b.length;
  for (let i = 0; i < a.length; i += 1) verschil |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return verschil === 0;
}

/** In het nummer van elke sessie: een ander wachtwoord, en geen enkele sessie van vroeger telt nog. */
const merkVan = async (wachtwoord) => `demo-${(await afdruk(`demo:${wachtwoord}`)).slice(0, 12)}-`;

const metCookie = (antwoord, cookie) => {
  antwoord.headers.append('set-cookie', cookie);
  return antwoord;
};

/** POST /api/demo/start { wachtwoord } */
async function begin({ db, env, request }, merk) {
  if (!eigenHerkomst(request)) return fout(403, 'dat kan enkel vanuit de app zelf');
  const gegeven = (await leesJson(request))?.wachtwoord;
  // Het adres zelf bewaren we niet, enkel een afdruk die zonder het wachtwoord niets zegt.
  const van = (await afdruk(`${merk}${env.DEMO_WACHTWOORD}${request.headers.get('cf-connecting-ip') ?? ''}`)).slice(0, 16);
  const [zelf, samen] = [await tel(db, `demo_poging:${van}`), await tel(db, 'demo_poging')];
  if (zelf > PER_ADRES || samen > SAMEN) return fout(429, 'te veel pogingen; probeer het over een kwartier opnieuw');
  if (typeof gegeven !== 'string' || !gelijk(await afdruk(gegeven.trim()), await afdruk(env.DEMO_WACHTWOORD.trim()))) return fout(401, 'dat wachtwoord klopt niet');
  await vulAlsOud(db);
  await db.prepare(`DELETE FROM instellingen WHERE sleutel = ?`).bind(`demo_poging:${van}`).run();
  await stopSessie(db, request);
  return metCookie(json({ ok: true }), sessieCookie(await maakSessie(db, { email: 'demo', request, id: `${merk}${nieuwGeheim(8)}` })));
}

/** POST /api/demo/rol { rol, taal? }; zonder rol terug naar de keuze. */
async function kiesRol({ db, request }, sessie) {
  const body = (await leesJson(request)) ?? {};
  const zet = (persoon, email) => db.prepare(`UPDATE sessies SET persoon_id = ?, email = ? WHERE id = ?`).bind(persoon, email, sessie.id).run();
  if (!body.rol) {
    await zet(null, 'demo');
    return json({ rol: null });
  }
  const rol = Object.hasOwn(ROLLEN, body.rol) ? ROLLEN[body.rol] : null;
  if (!rol) return fout(400, 'onbekende rol');
  // Iemand kan deze persoon intussen gewist of gewijzigd hebben: dan begint de demo opnieuw.
  const er = () => db.prepare(`SELECT id FROM personen WHERE id = ? AND email = ? AND actief = 1`).bind(rol.id, rol.email).first();
  if (!(await er())) await vul(db);
  await db.batch([
    db.prepare(`UPDATE sessies SET persoon_id = ?, email = ? WHERE id = ?`).bind(rol.id, rol.email, sessie.id),
    // Wat de vorige bezoeker koos, is niet wat deze wil zien.
    db.prepare(`UPDATE personen SET taal = ?, donkere_modus = 'systeem', verborgen_tabs = NULL, agenda_weergave = 'lijst', aanmelden_als = 0 WHERE id = ?`).bind(geldigeTaal(body.taal) ? body.taal : 'nl', rol.id),
  ]);
  return json({ rol: body.rol });
}

/** POST /api/demo/terugzetten: alles zoals het was. */
async function terugzetten({ db }) {
  const net = await db.prepare(`SELECT 1 AS ja FROM instellingen WHERE sleutel = 'demo_gevuld' AND gewijzigd > datetime('now', '-2 minutes')`).first('ja');
  if (!net) await vul(db);
  return json({ ok: true });
}

/** De sessie van deze bezoeker, met de persoon van zijn rol als die er nog is. */
const leesDemosessie = async (db, request, merk) => {
  const geheim = leesCookie(request);
  if (!geheim) return null;
  return db
    .prepare(
      `SELECT s.id, p.id AS persoon FROM sessies s LEFT JOIN personen p ON p.id = s.persoon_id AND p.actief = 1 AND ${HOORT_BIJ('s.email')}
        WHERE s.sleutel_hash = ?1 AND s.geldig_tot > datetime('now') AND substr(s.id, 1, length(?2)) = ?2`
    )
    .bind(await afdruk(geheim), merk)
    .first();
};

/**
 * Elk verzoek aan de API van de demo komt hier eerst langs.
 * @returns {Promise<Response|null>} null: gewoon verder, zoals bij een club
 */
export async function demoPoort(request, env, url) {
  const db = env.DB;
  const pad = url.pathname.replace(/\/+$/, '');
  if (request.method === 'GET' && OPEN.includes(pad)) return null;
  if (!String(env.DEMO_WACHTWOORD ?? '').trim()) return fout(503, 'de demo is gesloten');
  const merk = await merkVan(env.DEMO_WACHTWOORD.trim());
  const doet = (p) => request.method === 'POST' && pad === `/api/demo/${p}`;
  if (doet('start')) return begin({ db, env, request }, merk);

  const sessie = await leesDemosessie(db, request, merk);
  if (!sessie) return fout(401, 'geef eerst het wachtwoord van de demo', { reden: 'demo' });
  if (request.method !== 'GET' && !eigenHerkomst(request)) return fout(403, 'dat kan enkel vanuit de app zelf');
  if (doet('rol')) return kiesRol({ db, request }, sessie);
  if (doet('terugzetten')) return terugzetten({ db });
  if (pad === '/api/sessie/stop') return null;
  // Het scherm vraagt dit na elke 401. Het gewone antwoord zoekt ook bij het oude aanmeldsysteem van een club.
  if (pad === '/api/sessie/vernieuw') return sessie.persoon ? json({ ok: true }) : fout(401, 'kies eerst een rol', { reden: 'rol' });
  if (isGeweigerd(request.method, pad)) return fout(403, 'dat kan niet in de demo', { reden: 'demo' });
  if (!sessie.persoon) return fout(401, 'kies eerst een rol', { reden: 'rol' });
  // Wie nog als dezelfde persoon kijkt, gaat niemand aan.
  if (pad === '/api/mij/toestellen') return json({ toestellen: [] });
  return null;
}
