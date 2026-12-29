// Wie bij Supabase aangemeld was, blijft aangemeld (M19, 0.96.0).
//
// De cookie van vroeger (`ta_sessie`) bevat een verversingstoken van Supabase. Dat ruilen we één
// keer in, en daarna komt Supabase er niet meer aan te pas. Enkel voor een account dat hier al
// gekend was, met het adres dat nu bij de persoon staat: iemand nieuw meldt zich gewoon aan.
//
// Tijdelijk. Staat SUPABASE_URL niet meer ingesteld, dan doet dit niets, en mag het bestand weg.

import { leesCookie } from './sessies.js';

export const OUDE_COOKIE = 'ta_sessie';
export const OUDE_COOKIE_WEG = `${OUDE_COOKIE}=; Path=/api/sessie/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

const inhoud = (token) => {
  const deel = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(deel), (c) => c.charCodeAt(0))));
};

/**
 * @returns {Promise<{soort: 'geen'|'ongeldig'|'storing'} | {soort: 'ok', email: string, persoon: {id: string}}>}
 *   'storing' laat de oude cookie staan: dan lukt het een volgende keer
 */
export async function zetOver({ db, env, request }, fetcher = fetch) {
  const oud = leesCookie(request, OUDE_COOKIE);
  const basis = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  if (!oud || !basis) return { soort: 'geen' };
  let claims;
  try {
    const r = await fetcher(`${basis}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: env.SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ refresh_token: decodeURIComponent(oud) }),
      signal: AbortSignal.timeout(10_000),
    });
    // Enkel wat Supabase zelf weigert, is voorbij. Een hapering is dat niet (T20).
    if (r.status === 400 || r.status === 401) return { soort: 'ongeldig' };
    if (!r.ok) return { soort: 'storing' };
    // Rechtstreeks van Supabase gekregen, dus de handtekening nakijken voegt niets toe.
    claims = inhoud((await r.json()).access_token);
  } catch {
    return { soort: 'storing' };
  }
  // De app werkte zonder wachtwoorden. Bestaat er toch een, dan zette iemand het rechtstreeks bij
  // Supabase, en dat kan een ander zijn dan wie de mails van dat adres leest (0.95.1).
  if ([claims.amr].flat().some((m) => (m?.method ?? m) === 'password')) return { soort: 'ongeldig' };
  const persoon = await db
    .prepare(
      `SELECT p.id, lower(p.email) AS email FROM accounts a JOIN personen p ON p.id = a.persoon_id
        WHERE a.sub = ?1 AND p.actief = 1 AND lower(p.email) = ?2 AND lower(a.email) = ?2`
    )
    .bind(String(claims.sub ?? ''), String(claims.email ?? '').toLowerCase())
    .first();
  return persoon ? { soort: 'ok', email: persoon.email, persoon: { id: persoon.id } } : { soort: 'ongeldig' };
}
