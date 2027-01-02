// Aangemeld blijven (M19, 0.96.0): de sessie staat in onze eigen databank.
//
// Tot 0.95.2 deed Supabase dat. Een gratis project daar valt stil als het te weinig
// gebruikt wordt, en dan raakt niemand binnen.
//
// De browser krijgt een lang willekeurig getal in een HttpOnly-cookie. Hier staat enkel
// de afdruk ervan (SHA-256): wie de databank kan lezen, kan er niet mee aanmelden.
//
// Een sessie hoort bij een persoon én bij het adres dat hij bewees. Wijzigt dat adres, of
// is hij geen lid meer, dan geldt ze niet langer, zonder dat iemand iets moet wissen.
//
// Meldde hij zich aan met een code per sms (0.108.0), dan staat er in `email` zijn nummer, als
// 'gsm:+32470123456'. Dan hoort de sessie bij dat nummer.

import { bevestigd } from './contactbewijs.js';
import { GSM_KAAL } from './gsm.js';
import { logSchrijf } from './logboek.js';
import { BEHEERROLLEN } from './rechten.js';

export const VIA_GSM = 'gsm:';

/**
 * In SQL: hoort deze aanmelding nog bij `p`? Op één plaats, want sessies, sleutels en de opkuis
 * moeten hetzelfde zeggen. Krijgt iemand een rol waarmee hij iets beheert, dan telt een sms niet
 * meer: dan meldt hij zich aan met zijn e-mailadres.
 */
export const HOORT_BIJ = (kolom) => `(lower(p.email) = ${kolom} OR ('${VIA_GSM}' || ${GSM_KAAL} = ${kolom}
  AND NOT EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = p.id AND r.rol IN (${BEHEERROLLEN.map((r) => `'${r}'`).join(', ')}))))`;

// `__Host-`: de browser aanvaardt de cookie enkel van dit adres zelf, over https. Een ander
// adres onder clubassist.org kan er dus geen in de plaats zetten.
export const COOKIE = '__Host-ta';
const DAGEN = 400; // de grens die Chrome oplegt; ze schuift op zolang iemand langskomt
export const HOOGSTENS = 20;

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/** 32 willekeurige bytes: niet te raden, dus een gewone afdruk ervan volstaat. */
export const nieuwGeheim = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));

export const afdruk = async (tekst) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(tekst)))));

export const sessieCookie = (waarde) =>
  `${COOKIE}=${waarde ?? ''}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${waarde ? DAGEN * 86400 : 0}`;

export function leesCookie(request, naam = COOKIE) {
  for (const deel of (request.headers.get('cookie') || '').split(';')) {
    const i = deel.indexOf('=');
    if (i > 0 && deel.slice(0, i).trim() === naam) return deel.slice(i + 1).trim() || null;
  }
  return null;
}

/**
 * Komt dit verzoek van onze eigen pagina? SameSite=Strict houdt de cookie al weg bij een andere
 * site, maar niet bij een ander adres onder clubassist.org. Een browser zet deze koppen zelf; een
 * script op een andere pagina kan ze niet wijzigen.
 */
export function eigenHerkomst(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const van = request.headers.get('origin');
  return !van || van === new URL(request.url).origin;
}

/** 'iPhone, Safari': genoeg om je toestel te herkennen, en niet meer dan dat. */
export function toestelnaam(kop) {
  const ua = String(kop ?? '');
  const toestel = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /CrOS/.test(ua) ? 'Chromebook' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : null;
  // Op volgorde: Edge en Samsung noemen zich ook Chrome, en Chrome noemt zich ook Safari.
  const browser = /Edg(e|A|iOS)?\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : null;
  return [toestel, browser].filter(Boolean).join(', ') || null;
}

/**
 * Meldt iemand aan en geeft de waarde voor de cookie. `persoon` is null bij een
 * platformbeheerder die in deze club niemand is.
 */
export async function maakSessie(db, { email, persoon = null, request, id = nieuwGeheim(8) }) {
  const geheim = nieuwGeheim();
  const toestel = toestelnaam(request?.headers.get('user-agent'));
  const opdrachten = [
    db.prepare(`INSERT INTO sessies (id, sleutel_hash, email, persoon_id, toestel, geldig_tot) VALUES (?, ?, ?, ?, ?, datetime('now', '+${DAGEN} days'))`)
      .bind(id, await afdruk(geheim), email, persoon?.id ?? null, toestel),
  ];
  if (persoon) {
    opdrachten.push(
      // Wie nog een account van vroeger heeft, houdt het: `eerste_aanmelding` blijft dan kloppen.
      db.prepare(
        `INSERT INTO accounts (sub, persoon_id, email) VALUES (?1, ?2, ?3)
         ON CONFLICT (persoon_id) DO UPDATE SET email = excluded.email, laatste_aanmelding = datetime('now')`
      ).bind(`${EIGEN}${crypto.randomUUID()}`, persoon.id, email),
      // Binnen: dan hoeft een beheerder er niet meer naar te kijken (0.68.0).
      db.prepare(`DELETE FROM aanmeldingen_wachtrij WHERE email = ?`).bind(email),
      // Hij las de code die daarheen ging: dan is het adres of het nummer van hem (0.108.0).
      email.startsWith(VIA_GSM) ? bevestigd(db, persoon.id, 'gsm', email.slice(VIA_GSM.length)) : bevestigd(db, persoon.id, 'email', email.toLowerCase()),
      db.prepare(`DELETE FROM sessies WHERE persoon_id = ?1 AND id NOT IN (SELECT id FROM sessies WHERE persoon_id = ?1 ORDER BY laatst_gezien DESC, gemaakt DESC, rowid DESC LIMIT ${HOOGSTENS})`).bind(persoon.id)
    );
  }
  await db.batch(opdrachten);
  await logSchrijf(db, { soort: 'aanmelding', wie: persoon?.id ?? null, wat: 'aangemeld', details: toestel });
  return geheim;
}

/** Het nummer van een account dat niet bij Supabase bestaat: daar valt niets te wissen. */
export const EIGEN = 'eigen:';

/**
 * Wie is dit? Uit de cookie, nooit uit de body.
 *
 * @returns {Promise<null | {id: string, email: string, meldt: boolean, persoon: object|null, koekje: string|null}>}
 *   `meldt`: de meldingen van dit toestel zijn gekend
 *   `koekje`: de cookie met een nieuwe termijn, om met het antwoord mee te sturen
 */
export async function leesSessie(db, request) {
  const geheim = leesCookie(request);
  if (!geheim) return null;
  const rij = await db
    .prepare(
      `SELECT s.id AS sessie_id, s.push_endpoint IS NOT NULL AS sessie_push, s.email AS sessie_email, s.persoon_id AS sessie_persoon, s.laatst_gezien < datetime('now', '-1 hour') AS sessie_oud, p.*
         FROM sessies s LEFT JOIN personen p ON p.id = s.persoon_id AND p.actief = 1 AND ${HOORT_BIJ('s.email')}
        WHERE s.sleutel_hash = ? AND s.geldig_tot > datetime('now')`
    )
    .bind(await afdruk(geheim))
    .first();
  if (!rij) return null;
  const { sessie_id: id, sessie_email: email, sessie_persoon: hoort, sessie_oud: oud, sessie_push: meldt, ...velden } = rij;
  if (hoort && !velden.id) return null;

  // Hoogstens één keer per uur: elk verzoek noteren kostte de databank meer dan al de rest samen (M20).
  if (oud) {
    await db.batch([
      db.prepare(`UPDATE sessies SET laatst_gezien = datetime('now'), geldig_tot = datetime('now', '+${DAGEN} days') WHERE id = ?`).bind(id),
      db.prepare(`UPDATE accounts SET laatste_aanmelding = datetime('now') WHERE persoon_id = ?`).bind(hoort),
    ]);
  }
  return { id, email, meldt: meldt === 1, persoon: velden.id ? velden : null, koekje: oud ? sessieCookie(geheim) : null };
}

/**
 * Beëindigt sessies, en de meldingen op die toestellen: van een gsm die je kwijt bent, hoort ook
 * op het vergrendelde scherm niets meer te komen. `waar` is een vaste voorwaarde uit de code, met
 * de waarden apart. Geeft het aantal sessies.
 */
export async function sluitSessies(db, waar, ...waarden) {
  const uit = await db.batch([
    db.prepare(`DELETE FROM push_abonnementen WHERE endpoint IN (SELECT push_endpoint FROM sessies WHERE push_endpoint IS NOT NULL AND (${waar}))`).bind(...waarden),
    db.prepare(`DELETE FROM sessies WHERE ${waar}`).bind(...waarden),
  ]);
  return uit[1].meta?.changes ?? 0;
}

export async function stopSessie(db, request) {
  const geheim = leesCookie(request);
  if (geheim) await sluitSessies(db, 'sleutel_hash = ?', await afdruk(geheim));
}

/** De meldingen van dit toestel horen bij deze sessie, en bij geen andere meer. */
export const koppelMeldingen = (db, sessieId, endpoint) => db.batch([
  db.prepare(`UPDATE sessies SET push_endpoint = NULL WHERE push_endpoint = ? AND id <> ?`).bind(endpoint, sessieId ?? ''),
  db.prepare(`UPDATE sessies SET push_endpoint = ? WHERE id = ?`).bind(endpoint, sessieId ?? ''),
]);
