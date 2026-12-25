// De beveiligingsheaders, op één plaats (0.55.0).
//
// De Worker zet ze op elk antwoord dat hij zelf geeft. De bestanden in public/
// gaan buiten de Worker om; daarvoor staan ze ook in public/_headers. Een test
// legt beide naast elkaar.
//
// De CSP laat enkel eigen code toe. Mocht er ooit tekst van een gebruiker
// onontsmet in een scherm raken, dan voert de browser ze nog altijd niet uit.
// - connect-src: Supabase, voor het nakijken van de code (api.js, verifieerCode).
// - img-src https: het clublogo is een vrij in te stellen adres.
export const KOPREGELS = {
  'content-security-policy':
    "default-src 'self'; connect-src 'self' https://*.supabase.co; img-src 'self' https: data:; " +
    "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

/**
 * Hetzelfde antwoord, met de headers erbij. Een antwoord van de API mag nergens
 * bewaard blijven, tenzij de route zelf iets anders zegt.
 */
export function beveilig(antwoord, { bewaren = false } = {}) {
  const uit = new Response(antwoord.body, antwoord);
  for (const [naam, waarde] of Object.entries(KOPREGELS)) uit.headers.set(naam, waarde);
  if (!bewaren && !uit.headers.has('cache-control')) uit.headers.set('cache-control', 'no-store');
  return uit;
}
