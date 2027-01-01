// De bus van wie zelf naar de training gaat (S120, 0.107.0).
//
// De Lijn geeft gratis haltes, dienstregelingen en live uren, met een eigen sleutel
// (DELIJN_SLEUTEL, als Secret bij de Worker). Zonder sleutel staat er nergens iets over een bus.
//
// Naar De Lijn gaan enkel haltenummers, een datum, en wat iemand intikt om zijn halte te
// zoeken. Nooit een naam, en ook niet voor wie het is.
//
// De Lijn beperkt het aantal vragen zonder te zeggen hoeveel. Daarom onthouden we elk
// antwoord kort: tien gezinnen aan één halte zijn dan één vraag per minuut.

import { brusselMoment } from './klok.js';
import { bewaarTijdelijk, leesTijdelijk } from './tijdelijk.js';

const KERN = 'https://api.delijn.be/DLKernOpenData/api/v1';
const ZOEK = 'https://api.delijn.be/DLZoekOpenData/v1';
const UUR = 3600;
export const LIVE_SECONDEN = 60;
const HALTES_MAX = 20;
// Haltes met dezelfde naam, aan de twee kanten van de straat of rond een plein.
export const SAMEN_MAX = 4;
// Zover zoeken we rond een zaal, in meter.
const STRAAL = 600;

const schoon = (x) => String(x ?? '').replace(/\s+/g, ' ').trim();
export const isHalte = (x) => /^[1-5]\d{5}$/.test(x);
/** Het eerste cijfer van een halte is de provincie; De Lijn vraagt dat apart. */
const adresVan = (halte) => `/haltes/${halte[0]}/${halte}`;
const doorkomsten = (data) => (data?.halteDoorkomsten ?? []).flatMap((h) => h?.doorkomsten ?? []);

/** `weigert`: de sleutel deugt niet of het aantal vragen is op. Dat hoort in het logboek, een trage server niet. */
async function vraag(sleutel, url, seconden) {
  const bewaard = await leesTijdelijk(url);
  if (bewaard !== undefined) return bewaard;
  const r = await fetch(url, { headers: { accept: 'application/json', 'Ocp-Apim-Subscription-Key': sleutel }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw Object.assign(new Error(`De Lijn gaf status ${r.status}`), { weigert: [401, 403, 429].includes(r.status) });
  const data = await r.json();
  await bewaarTijdelijk(url, data, seconden);
  return data;
}

/** Haltes met dezelfde naam zijn voor een reiziger één halte: welke kant het is, zegt de bestemming van de bus. */
function perNaam(haltes) {
  const uit = new Map();
  for (const h of haltes.filter((x) => x.naam && isHalte(x.nummer))) {
    const al = uit.get(h.naam) ?? { naam: h.naam, nummers: [] };
    if (al.nummers.length < SAMEN_MAX && !al.nummers.includes(h.nummer)) al.nummers.push(h.nummer);
    uit.set(h.naam, al);
  }
  return [...uit.values()];
}

/** Haltes op naam, zoals 'kerkplein leuven'. */
export async function zoekHaltes(sleutel, tekst) {
  const data = await vraag(sleutel, `${ZOEK}/zoek/haltes/${encodeURIComponent(tekst)}?maxAantalHits=${HALTES_MAX}`, UUR);
  return perNaam((data?.haltes ?? []).map((h) => ({
    nummer: String(h.haltenummer ?? ''),
    // De lange naam heeft de gemeente erbij. Is er enkel een korte, dan zetten we ze erachter.
    naam: schoon(h.omschrijvingLang) || [schoon(h.omschrijving), schoon(h.omschrijvingGemeente)].filter(Boolean).join(', '),
  })));
}

/** Haltes rond een punt, de dichtste eerst. */
export async function haltesRond(sleutel, [lengte, breedte]) {
  const data = await vraag(sleutel, `${KERN}/haltes/indebuurt/${breedte},${lengte}?radius=${STRAAL}&maxAantalHaltes=${HALTES_MAX}`, 24 * UUR);
  // Ook van andere vervoerders staan er haltes in die lijst.
  return perNaam((data?.haltes ?? []).filter((h) => (h.type ?? 'DELIJN') === 'DELIJN').sort((a, b) => (a.afstand ?? 0) - (b.afstand ?? 0)).map((h) => ({ nummer: String(h.id ?? ''), naam: schoon(h.naam) }))).slice(0, 6);
}

/** Het nummer dat op de bus staat: De Lijn rekent zelf met een ander. Lukt dat niet, dan tonen we dat andere. */
async function publiekeNummers(sleutel, lijnen) {
  if (!lijnen.length) return new Map();
  try {
    const data = await vraag(sleutel, `${KERN}/lijnen/lijst/${lijnen.join('_')}`, 24 * UUR);
    return new Map((data?.lijnen ?? []).map((l) => [`${l.entiteitnummer}_${Number(l.lijnnummer)}`, schoon(l.lijnnummerPubliek)]));
  } catch (e) {
    if (e.weigert) throw e;
    return new Map();
  }
}

/** Wat er op die dag aan deze haltes voorbijkomt, op uur: [{ halte, lijn, lijn_richting, lijn_publiek, bestemming, uur }]. */
export async function dienstregeling(sleutel, haltes, datum) {
  const alle = (await Promise.all(haltes.map(async (halte) => doorkomsten(await vraag(sleutel, `${KERN}${adresVan(halte)}/dienstregelingen?datum=${datum}`, 6 * UUR)).map((d) => ({
    halte,
    lijn: Number(d.lijnnummer),
    lijn_richting: String(d.richting),
    bestemming: schoon(d.bestemmingKort) || schoon(d.plaatsBestemming) || schoon(d.bestemming) || null,
    dag: String(d.dienstregelingTijdstip ?? '').slice(0, 10),
    uur: String(d.dienstregelingTijdstip ?? '').slice(11, 16),
  }))))).flat().filter((d) => d.dag === datum && /^\d{2}:\d{2}$/.test(d.uur) && Number.isInteger(d.lijn) && ['HEEN', 'TERUG'].includes(d.lijn_richting));
  const sleutelVan = (d) => `${d.halte[0]}_${d.lijn}`;
  const publiek = await publiekeNummers(sleutel, [...new Set(alle.map(sleutelVan))].slice(0, 40));
  // Dezelfde bus aan twee palen van één halte (een eindpunt, een station) staat er maar één keer.
  const gezien = new Set();
  const nieuw = (d) => { const k = `${d.lijn} ${d.lijn_richting} ${d.uur}`; return !gezien.has(k) && gezien.add(k); };
  return alle
    .filter(nieuw)
    .map(({ dag, ...d }) => ({ ...d, lijn_publiek: publiek.get(sleutelVan(d)) || String(d.lijn) }))
    .sort((a, b) => a.uur.localeCompare(b.uur) || a.lijn - b.lijn);
}

/** Wat er nu aan deze halte verwacht wordt. */
export const live = async (sleutel, halte) => doorkomsten(await vraag(sleutel, `${KERN}${adresVan(halte)}/real-time?maxAantalDoorkomsten=40`, LIVE_SECONDEN));

/**
 * Hoe staat het met deze bus? Zuiver, zodat het te testen is.
 *
 * { soort: 'op_tijd' | 'later' | 'vroeger', minuten, uur }, { soort: 'geschrapt' } als De Lijn dat zegt,
 * { soort: 'weg' } als hij niet in een lijst staat die wel verder loopt, of null: niet geweten.
 * Nooit 'op tijd' zonder een live uur: dat zou iemand aan de halte laten staan.
 */
export function busStand(lijst, bus, datum, nu = new Date()) {
  const gepland = `${datum}T${bus.uur}`;
  const tijd = (d) => String(d.dienstregelingTijdstip ?? '').slice(0, 16);
  const mijn = lijst.find((d) => Number(d.lijnnummer) === bus.lijn && d.richting === bus.lijn_richting && tijd(d) === gepland);
  if (!mijn) return nu < brusselMoment(datum, bus.uur) && lijst.some((d) => tijd(d) > gepland) ? { soort: 'weg' } : null;
  const statussen = [mijn.predictionStatussen ?? [], mijn.status ?? []].flat().map((s) => String(s).toUpperCase());
  if (statussen.includes('GESCHRAPT') || statussen.includes('CANCELLED')) return { soort: 'geschrapt' };
  // De beschrijving noemt het doorkomstTijdstip, de echte antwoorden 'real-timeTijdstip'.
  const echt = mijn['real-timeTijdstip'] ?? mijn.doorkomstTijdstip;
  if (!echt || statussen.includes('GEENREALTIME')) return null;
  const verschil = Math.round((Date.parse(`${String(echt).slice(0, 19)}Z`) - Date.parse(`${gepland}:00Z`)) / 60000);
  if (!Number.isFinite(verschil)) return null;
  return { soort: verschil >= 1 ? 'later' : verschil <= -1 ? 'vroeger' : 'op_tijd', minuten: Math.abs(verschil), uur: String(echt).slice(11, 16) };
}
