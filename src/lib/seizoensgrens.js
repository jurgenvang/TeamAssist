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
