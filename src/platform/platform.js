// De platformbeheerder (S32, 0.86.0): beheert de clubs, niet de leden.
//
// Hij staat in een kleine centrale databank (binding PLATFORM, platform-schema.sql) en
// niet in die van een club. In een club heeft hij geen enkel recht, tenzij hij er zelf
// een persoon is, of de club hem tijdelijk laat meekijken (src/lib/meekijken.js).
//
// Zonder PLATFORM is er geen platformbeheerder en werkt alles zoals met één club.

/** Staat dit adres bij de platformbeheerders? Het adres komt uit het token, nooit uit het verzoek. */
export async function isPlatformbeheerder(env, email) {
  if (!env?.PLATFORM || !email) return false;
  return Boolean(await env.PLATFORM.prepare(`SELECT 1 AS ja FROM beheerders WHERE email = ?`).bind(String(email).toLowerCase()).first());
}

/** Wat een platformbeheerder doet, staat hier; raakt het een club, dan ook in haar eigen logboek. */
export const platformLog = (env, { wie, club = null, wat, details = null }) =>
  env.PLATFORM.prepare(`INSERT INTO logboek (wie, club, wat, details) VALUES (?, ?, ?, ?)`).bind(wie, club, wat, details).run();
