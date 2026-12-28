// Op welk adres de app draait (0.78.0).
//
// Een mail die de uurplanner verstuurt, hoort bij geen enkel verzoek: het adres
// moet dus ergens staan. Het staat in de databank en niet in de code, want elke
// club krijgt een eigen adres (T36).

export const SLEUTEL = 'app_adres';
export const STANDAARD = 'https://teamassist.clubassist.org';

/**
 * Mag de app op dit adres wonen? Het workers.dev-adres is er voor nood, en
 * yoassist.org stuurt door.
 */
export function magAdresZijn(url) {
  const { protocol, hostname } = new URL(url);
  return protocol === 'https:' && !hostname.endsWith('.workers.dev') && !/(^|\.)yoassist\.org$/.test(hostname);
}

/** Het gekozen adres, of null als niemand er een koos. */
export async function gekozenAdres(db) {
  const waarde = await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(SLEUTEL).first('waarde');
  return /^https:\/\/[a-z0-9.-]+$/.test(waarde ?? '') ? waarde : null;
}

/** Het adres voor in een mail. `anders`: wat er geldt zolang niemand koos. */
export const appAdres = async (db, anders = STANDAARD) => (await gekozenAdres(db)) ?? anders;
