// Wanneer het vorige seizoen opgeruimd wordt (0.63.0).
//
// De reden van een afwezigheid (ziek, gekwetst) is nuttig tot het seizoen om is,
// en hoort daarna niet te blijven: het zijn gezondheidsgegevens. Jurgen koos
// daarvoor een instelbare dag, standaard 1 augustus.
//
// Een seizoen loopt hier van 1 juli tot 30 juni. Er wordt naar de datum gekeken
// en niet naar het actieve seizoen: vergeet iemand het nieuwe seizoen aan te
// zetten, dan gebeurt het wissen toch.

export const OPKUIS_STANDAARD = '08-01';
const BEGIN_SEIZOEN = '07-01';
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const DAGEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Een dag die elk jaar bestaat, als 'mm-dd'. 29 februari dus niet. */
export function isDagMaand(waarde) {
  const m = /^(\d\d)-(\d\d)$/.exec(String(waarde ?? ''));
  return Boolean(m) && Number(m[2]) >= 1 && Number(m[2]) <= (DAGEN[Number(m[1]) - 1] ?? 0);
}

export const dagMaandTekst = (waarde) => `${Number(waarde.slice(3))} ${MAANDEN[Number(waarde.slice(0, 2)) - 1]}`;

/** De laatste keer dat deze dag voorbijkwam, vandaag inbegrepen ('jjjj-mm-dd'). */
const laatste = (dagMaand, vandaag) => {
  const jaar = Number(vandaag.slice(0, 4));
  return `${vandaag.slice(5) >= dagMaand ? jaar : jaar - 1}-${dagMaand}`;
};

/** Alles van vóór deze datum hoort bij een seizoen dat al opgeruimd mag zijn. */
export function grensVorigSeizoen(vandaag, opkuisdag = OPKUIS_STANDAARD) {
  return laatste(BEGIN_SEIZOEN, laatste(isDagMaand(opkuisdag) ? opkuisdag : OPKUIS_STANDAARD, vandaag));
}

// --- Van seizoen naar seizoen (0.67.0) ---------------------------------------

/** '2026-27' wordt { code: '2027-28', naam: '2027-2028' }; null bij een andere vorm. */
export function volgendSeizoen(code) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(code ?? ''));
  if (!m || (Number(m[1]) + 1) % 100 !== Number(m[2])) return null;
  const jaar = Number(m[1]) + 1;
  return { code: `${jaar}-${String((jaar + 1) % 100).padStart(2, '0')}`, naam: `${jaar}-${jaar + 1}` };
}

/** De code van het seizoen waarin een maand ('jjjj-mm') of dag valt. */
export function seizoenVanMaand(maand) {
  const jaar = Number(maand.slice(0, 4)) - (maand.slice(5, 7) >= BEGIN_SEIZOEN.slice(0, 2) ? 0 : 1);
  return `${jaar}-${String((jaar + 1) % 100).padStart(2, '0')}`;
}

/** Vanaf wanneer het volgende seizoen mag starten: 1 mei van het jaar waarin dit eindigt. */
export const startbaarVanaf = (code) => `${Number(code.slice(0, 4)) + 1}-05-01`;

/** Is dit seizoen voorbij (na 30 juni)? */
export const isVoorbij = (code, vandaag) => vandaag >= `${Number(code.slice(0, 4)) + 1}-${BEGIN_SEIZOEN}`;

/**
 * Het seizoen in de GUID van een wedstrijd: 'BVBL2627…' is 2026-27. Null als het
 * er niet uit te lezen is: dan beslist de aanroeper, en die laat ze door.
 *
 * Nodig omdat de GUID van een ploeg elk jaar dezelfde blijft. Rond de
 * seizoenswissel geeft de bond voor 'U16 2' dus wedstrijden van het ene of het
 * andere seizoen, los van wat in de app aanstaat.
 */
export function seizoenVanWedstrijd(guid) {
  const m = /^BVBL(\d{2})(\d{2})/.exec(String(guid ?? ''));
  return m && (Number(m[1]) + 1) % 100 === Number(m[2]) ? `20${m[1]}-${m[2]}` : null;
}
