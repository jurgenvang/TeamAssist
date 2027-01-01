// De handleiding per rol, met zoeken (S76, 0.97.0): wat zonder scherm te testen is.

/** Deze hoofdstukken gelden voor iedereen. */
const ALTIJD = ['beginnen', 'iedereen', 'problemen'];

/** Welk hoofdstuk hoort bij welk tabblad? Wie het tabblad heeft, krijgt het hoofdstuk. */
const BIJ_TAB = {
  aanduidingen: 'official', ploegen: 'begeleiding', cluboverzicht: 'officialsbeheer', vergoedingen: 'vergoedingen', cijfers: 'vergoedingen', lidgeld: 'vergoedingen',
  personen: 'beheer', logboek: 'beheer', zaalbeheer: 'beheer', techniek: 'beheer', configuratie: 'beheer', yobeheer: 'officialsbeheer',
};

/** Het adres van de handleiding voor deze persoon. Enkel namen van hoofdstukken, dus niets persoonlijks. */
export function handleidingAdres(tabs) {
  const delen = ['speler', ...new Set(tabs.map((t) => BIJ_TAB[t]).filter(Boolean))];
  return `/handleiding.html?voor=${delen.join(',')}`;
}

/** Welke hoofdstukken staan er? Zonder keuze, of met een onbekende, allemaal. */
export function hoofdstukkenVoor(voor, alle) {
  const gekozen = String(voor ?? '').split(',').filter((d) => alle.includes(d));
  return gekozen.length ? alle.filter((d) => ALTIJD.includes(d) || gekozen.includes(d)) : alle;
}

export const plat = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Staan alle woorden van de vraag in de tekst? Een vraag van één letter zoekt nog niet. */
export function zoeker(vraag) {
  const woorden = plat(vraag).split(' ').filter((w) => w.length > 1);
  return woorden.length ? (tekst) => { const t = plat(tekst); return woorden.every((w) => t.includes(w)); } : null;
}
