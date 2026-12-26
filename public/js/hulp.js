// Kleine hulpjes voor het scherm.

export const el = (id) => document.getElementById(id);

export function toon(id, tekst, foutief = false) {
  const vak = el(id);
  vak.textContent = tekst;
  vak.classList.toggle('fout', foutief);
  vak.hidden = false;
}

/**
 * Ontsmet tekst die in HTML terechtkomt.
 *
 * Namen komen uit een externe bron en uit invoervelden. Ze rechtstreeks in een
 * sjabloon plakken laat een naam met een punthaak het scherm breken — of erger.
 */
export function veilig(waarde) {
  return String(waarde ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function datum(waarde) {
  return waarde ?? '';
}

const ROLNAMEN = {
  ADMIN: 'Beheerder', FINADM: 'Financieel beheerder', YOADM: 'Beheerder van de officials', YO: 'Youth Official', YOPLUS: 'Youth Official, ook vanaf U14', BACKUP: 'Volledige backup',
  COORD: 'Coördinator', COACH: 'Coach', PLOEGV: 'Ploegverantwoordelijke', SPELER: 'Speler', OUVO: 'Ouder of voogd',
};
/** Een rolcode als gewone tekst; een onbekende code blijft zichtbaar. */
export const rolNaam = (code) => ROLNAMEN[code] ?? code;
