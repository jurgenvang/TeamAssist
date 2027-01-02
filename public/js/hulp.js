// Kleine hulpjes voor het scherm.

export const el = (id) => document.getElementById(id);

export function toon(id, tekst, foutief = false) {
  const vak = el(id);
  vak.textContent = tekst;
  vak.classList.toggle('fout', foutief);
  vak.hidden = false;
  if (vak.getBoundingClientRect) setTimeout(() => merkOp(vak, tekst, foutief), 120);
}

let tik = 0;
let klok = null;
let getoond = 0;

/** Staat dit echt op het scherm, en niet onder de topbalk, de tabbalk of een paneel? */
function inBeeld(vak) {
  const r = vak.getBoundingClientRect();
  const op = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20));
  return Boolean(op) && (vak.contains(op) || op.contains(vak));
}

/**
 * Een melding boven aan een lijst zag niemand die verderop bezig was, en de app schoof er dan
 * naartoe: weg van waar je was (gemeld door Jurgen, S91). Nu blijft de pagina staan. Wie de
 * melding niet kan zien, krijgt ze onderaan het scherm; een lange tekst komt zelf in beeld.
 */
function merkOp(vak, tekst, foutief) {
  if (vak.hidden || vak.textContent !== String(tekst) || !vak.getClientRects().length) return;
  if (inBeeld(vak)) {
    vak.classList.remove('vers');
    void vak.offsetWidth; // anders begint de beweging geen tweede keer
    vak.classList.add('vers');
  } else if (Date.now() - tik < 20_000) {
    // Zonder tik ervoor is het iets van bij het laden, en dan heeft niemand iets gedaan.
    if (vak.textContent.length > 200) vak.scrollIntoView({ block: 'nearest' });
    else meldKort(tekst, foutief);
  }
}

/**
 * Zegt onderaan het scherm of iets gelukt is, waar je ook op de pagina bent (S91). Verdwijnt
 * vanzelf; een fout blijft tot iemand ze sluit, en 'Bezig …' tot er een antwoord is.
 */
export function meldKort(tekst, foutief = false) {
  const vak = el('flits');
  if (!vak) return;
  clearTimeout(klok);
  klok = null;
  const bezig = /…$/.test(tekst);
  // Een groen vinkje bij 'Er is nog niets gewijzigd' of 'kreeg geen bericht' zegt het verkeerde (S94).
  const letOp = !foutief && !bezig && /\b(niets|niet|geen)\b/i.test(tekst);
  getoond = Date.now();
  vak.innerHTML = `<div class="flits-in${foutief ? ' fout' : letOp ? ' let' : ''}"><span class="flits-teken" aria-hidden="true">${foutief ? '!' : bezig ? '…' : letOp ? 'i' : '✓'}</span><span>${veilig(tekst)}</span><button type="button" data-flits-weg aria-label="Melding sluiten">×</button></div>`;
  if (!foutief && !bezig) klok = setTimeout(() => { vak.innerHTML = ''; }, Math.max(6000, tekst.length * 90));
}

/** Waarom iemand geen bericht kreeg, in gewone woorden: 'modus uit' zegt een coach niets (S94). */
export const waarom = (reden) => (reden ? ` (${{ 'modus uit': 'de club verstuurt nog geen berichten', 'geen omleidadres': 'er is geen testadres ingevuld' }[reden] ?? reden})` : '');

/** Eén keer, bij het starten. */
export function koppelFlits() {
  for (const soort of ['pointerdown', 'keydown']) document.addEventListener(soort, () => { tik = Date.now(); }, true);
  el('flits').addEventListener('click', (e) => { if (e.target.closest('[data-flits-weg]')) el('flits').innerHTML = ''; });
  // Wie verder tikt, heeft ze gelezen: dan staat ze niet meer over de volgende knop (S94). Een fout en 'Bezig …' blijven.
  document.addEventListener('click', (e) => {
    if (klok && Date.now() - getoond > 1500 && !el('flits').contains(e.target)) el('flits').innerHTML = '';
  }, true);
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
  sms: 'codes-per-sms-sinds-01080-niet-verplicht',
  rijtijd: 'de-rijtijd-naar-een-uitwedstrijd-sinds-0820',
  woensdaglijst: 'de-woensdaglijst-van-de-bond-sinds-0340',
};
export const stappenUrl = (welke) => `https://github.com/jurgenvang/TeamAssist#${STAPPEN[welke]}`;
export const stappen = (welke, tekst = 'De stappen') => `<a href="${stappenUrl(welke)}" target="_blank" rel="noopener">${tekst}</a>`;

export function datum(waarde) {
  return waarde ?? '';
}

const ROLNAMEN = {
  ADMIN: 'Club Admin', ITADM: 'IT Admin', ZAALADM: 'Zaal Admin', FINADM: 'Financieel Admin', YOADM: 'Youth Official Admin', YO: 'Youth Official', YOPLUS: 'Youth Official Plus', MENTOR: 'Youth Official Mentor', BACKUP: 'Volledige backup',
  COORD: 'Coördinator', COACH: 'Coach', PLOEGV: 'Ploegverantwoordelijke', SPELER: 'Speler', OUVO: 'Ouder of voogd',
};
/** Wat elke rol mag, in één zin: bij het geven van een rol (0.74.0). */
export const ROLUITLEG = {
  COACH: 'Begeleidt één ploeg: aanwezigheden, selectie, trainingen wijzigen en berichten aan de ploeg.',
  COORD: 'Mag voor één ploeg hetzelfde als een coach, en verdeelt haar spelers over de ploegen van volgend seizoen.',
  PLOEGV: 'Kijkt mee bij één ploeg, regelt haar instellingen en stuurt berichten. Geen selectie en geen aanwezigheden vaststellen.',
  YO: 'Fluit wedstrijden van de club tot en met U12.',
  YOPLUS: 'Fluit ook wedstrijden vanaf U14.',
  MENTOR: 'Begeleidt een youth official bij een wedstrijd. Zegt zelf waar hij kan komen; de Youth Official Admin duidt aan. Fluit hij ook, geef dan ook die rol.',
  YOADM: 'Beheert de officials: aanduiden, wedstrijden en vergoedingen. Geen personen of zalen.',
  FINADM: 'Ziet de vergoedingen en sluit ze af. Beheert het lidgeld.',
  ADMIN: 'Beheert de club: personen, rollen, ploegen, zalen en trainingen. Doet ook de techniek zolang er geen IT Admin is. Geef dit aan zo weinig mogelijk mensen.',
  ITADM: 'Volgt de techniek op: geplande taken, mails, de backup zonder persoonsgegevens en technische instellingen. Ziet geen personen en geeft geen rollen.',
  ZAALADM: 'Beheert de zalen: zaaluren, sluitingen en rijtijden. Krijgt bericht als een coach een losse training toevoegt. Ziet geen personen.',
  BACKUP: 'Neemt en herstelt een backup met alle persoonsgegevens. Kan enkel bij wie ook beheerder is.',
};
/** Een rolcode als gewone tekst; een onbekende code blijft zichtbaar. */
export const rolNaam = (code) => ROLNAMEN[code] ?? code;

// Van veel naar weinig: wat iemand vooral is, staat in de kopbalk.
const ROLVOLGORDE = ['ADMIN', 'ITADM', 'ZAALADM', 'YOADM', 'FINADM', 'COORD', 'COACH', 'PLOEGV', 'YOPLUS', 'YO', 'MENTOR', 'BACKUP'];
/** Eén rol in gewone woorden, met '+2' als er meer zijn (S46, 0.93.0). */
export function rolKort(rollen = [], ploegen = []) {
  const op = [...new Set(rollen)].sort((a, b) => (ROLVOLGORDE.indexOf(a) + 1 || 99) - (ROLVOLGORDE.indexOf(b) + 1 || 99));
  if (!op.length) return !ploegen.length ? 'Lid' : ploegen.some((p) => p.speelt) ? 'Speler' : 'Ouder';
  const kort = rolNaam(op[0]);
  return op.length > 1 ? `${kort} +${op.length - 1}` : kort;
}
