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

/**
 * De stappen om iets buiten de app in te stellen, staan bij de code (S75, 0.97.0). Een link:
 * 'zie de README' zegt niets aan wie de club beheert. test/schermpunten.test.mjs kijkt of elke kop bestaat.
 */
export const STAPPEN = {
  cloudflaremail: 'mails-via-cloudflare-sinds-0930-niet-verplicht',
  nachtbackup: 'elke-nacht-een-backup-sinds-0880',
  mailgevolg: 'weten-welke-mails-niet-aankomen-sinds-0880',
  rijtijd: 'de-rijtijd-naar-een-uitwedstrijd-sinds-0820',
  woensdaglijst: 'de-woensdaglijst-van-de-bond-sinds-0340',
};
export const stappenUrl = (welke) => `https://github.com/jurgenvang/TeamAssist#${STAPPEN[welke]}`;
export const stappen = (welke, tekst = 'De stappen') => `<a href="${stappenUrl(welke)}" target="_blank" rel="noopener">${tekst}</a>`;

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
  COORD: 'Mag voor één ploeg hetzelfde als een coach, en verdeelt haar spelers over de ploegen van volgend seizoen.',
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

// Van veel naar weinig: wat iemand vooral is, staat in de kopbalk.
const ROLVOLGORDE = ['ADMIN', 'ITADM', 'ZAALADM', 'YOADM', 'FINADM', 'COORD', 'COACH', 'PLOEGV', 'YOPLUS', 'YO', 'BACKUP'];
/** Eén rol in gewone woorden, met '+2' als er meer zijn (S46, 0.93.0). */
export function rolKort(rollen = [], ploegen = []) {
  const op = [...new Set(rollen)].sort((a, b) => (ROLVOLGORDE.indexOf(a) + 1 || 99) - (ROLVOLGORDE.indexOf(b) + 1 || 99));
  if (!op.length) return !ploegen.length ? 'Lid' : ploegen.some((p) => p.speelt) ? 'Speler' : 'Ouder';
  const kort = op[0] === 'YOPLUS' ? 'Youth Official' : rolNaam(op[0]);
  return op.length > 1 ? `${kort} +${op.length - 1}` : kort;
}
