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
  ADMIN: 'Clubbeheerder', ITADM: 'IT-beheerder', ZAALADM: 'Zaalbeheerder', FINADM: 'Financieel beheerder', YOADM: 'Beheerder van de officials', YO: 'Youth Official', YOPLUS: 'Youth Official, ook vanaf U14', BACKUP: 'Volledige backup',
  COORD: 'Coördinator', COACH: 'Coach', PLOEGV: 'Ploegverantwoordelijke', SPELER: 'Speler', OUVO: 'Ouder of voogd',
};
/** Wat elke rol mag, in één zin: bij het geven van een rol (0.74.0). */
export const ROLUITLEG = {
  COACH: 'Begeleidt één ploeg: aanwezigheden, selectie, trainingen wijzigen en berichten aan de ploeg.',
  COORD: 'Mag voor één ploeg hetzelfde als een coach.',
  PLOEGV: 'Kijkt mee bij één ploeg, regelt haar instellingen en stuurt berichten. Geen selectie en geen aanwezigheden vaststellen.',
  YO: 'Fluit wedstrijden van de club tot en met U12.',
  YOPLUS: 'Fluit ook wedstrijden vanaf U14.',
  YOADM: 'Beheert de officials: aanduiden, wedstrijden en vergoedingen. Geen personen of zalen.',
  FINADM: 'Ziet de vergoedingen en sluit ze af.',
  ADMIN: 'Beheert de club: personen, rollen, ploegen, zalen en trainingen. Doet ook de techniek zolang er geen IT-beheerder is. Geef dit aan zo weinig mogelijk mensen.',
  ITADM: 'Volgt de techniek op: geplande taken, mails, de backup zonder persoonsgegevens en technische instellingen. Ziet geen personen en geeft geen rollen.',
  ZAALADM: 'Beheert de zalen: zaaluren, sluitingen en rijtijden. Krijgt bericht als een coach een losse training toevoegt. Ziet geen personen.',
  BACKUP: 'Neemt en herstelt een backup met alle persoonsgegevens. Kan enkel bij wie ook beheerder is.',
};
/** Een rolcode als gewone tekst; een onbekende code blijft zichtbaar. */
export const rolNaam = (code) => ROLNAMEN[code] ?? code;
