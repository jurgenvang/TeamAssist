// Het verloop van een gespeelde wedstrijd bij Basketbal Vlaanderen (T25 stap 2, 0.94.0).
//
// Het komt van DwfVgngByWedGuid, dezelfde oproep als het tabblad 'Verslag' op vblweb.
// Niet gedocumenteerd. Nagekeken op 28 december 2026 bij 40 gespeelde seniorenwedstrijden
// van de eigen club: 31 hadden een verloop, en bij alle 31 klopte de berekende score met
// de uitslag. Zonder de versiecode van de detailpagina (VERSIE) komt er `null`.
//
// De site van de bond toont het verslag aan iedereen bij HSE en DSE. Bij de andere reeksen
// enkel aan wie aangemeld is én aangesloten bij een van beide clubs. Dat laatste kijkt zij
// in de browser na; wij doen dezelfde controle hier, vóór er iets opgevraagd wordt.
//
// Er gaan nooit namen of mailadressen van de bond verder dan dit bestand: van de
// tegenstander blijft enkel het rugnummer over, van de eigen spelers de sleutel waarmee
// de app haar eigen naam opzoekt.

import { BondFout } from './bondlogin.js';
import { VBL_BASIS } from './vbl.js';

const SITE = 'https://vblweb.wisseq.eu';
const LEDENDIENST = 'https://vbl.wisseq.eu/WS_SBOService/Account/AccountApi.svc/Rest/GetSboUser';
const VERSIE = 'sso:ddc1.1';
const WACHT_MS = 10000;

const SCORE = 10;
const FOUT = 30;
/** Enkel deze stand telt; 20 en 30 zijn rechtgezette regels van de tafel. */
const GELDIG = 10;
/** Wat na de wedstrijd genoteerd werd, staat in 'periode' 99. */
const NA_DE_WEDSTRIJD = 99;

/** Toont de bond het verslag van deze ploeg aan iedereen? De reeks staat in de GUID. */
export const isOpenbaar = (teamGuid) => /^(HSE|DSE)$/.test(String(teamGuid).slice(8, 11));

/** Tot en met de U10 toont de bond geen score: daar telt wie een periode wint. */
export function heeftVerloop(teamGuid) {
  const m = /^BVBL\d{4}[A-Z](\d{2})/.exec(String(teamGuid));
  return /^BVBL\d{4}/.test(String(teamGuid)) && !(m && Number(m[1]) <= 10);
}

async function roep(fetcher, url, opties = {}) {
  let r;
  try {
    r = await fetcher(url, { ...opties, signal: AbortSignal.timeout(WACHT_MS) });
  } catch {
    throw new BondFout('onbereikbaar', 'geen antwoord');
  }
  if (r.status >= 500 || r.status === 429) throw new BondFout('onbereikbaar', `status ${r.status}`);
  return r;
}

const zet = (fetcher, url, kop, body) => roep(fetcher, url, {
  method: 'PUT', body: JSON.stringify(body),
  headers: { 'content-type': 'application/json; charset=utf-8', authorization: kop, ssoBearer: 'ssoWQAndre' },
});

/**
 * De sleutel van de site zelf, die ze in elke pagina zet en bij elke oproep meestuurt.
 * Wordt telkens gelezen: hij staat niet in deze code, en komt nooit in een logregel.
 */
async function sitesleutel(fetcher) {
  const r = await roep(fetcher, `${SITE}/Home/Login`);
  const m = r.status === 200 ? /var sboAccountToken = "([^"]+)"/.exec(await r.text()) : null;
  if (!m) throw new BondFout('onverwacht', 'de site van de bond ziet er anders uit');
  return m[1];
}

/** Voor de dagelijkse controle: staat de sleutel er nog? Enkel de naam ervan. */
export async function sitePagina(fetcher = fetch) {
  await sitesleutel(fetcher);
  return ['sboAccountToken'];
}

const basis = (tekst) => `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(tekst)))}`;

/**
 * Wie is deze gebruiker bij de bond, en van welke clubs is hij lid?
 *
 * @param {{gebruiker: string|null, lid_nr: string|null, sub: string|null}} wie  uit het bewijs
 *   dat de bond net gaf (bondlogin.js), nooit uit iets wat de gebruiker intypte
 * @returns {{kop: string, clubs: string[]}}
 */
export async function bondSessie(wie, fetcher = fetch) {
  if (!wie?.lid_nr) throw new BondFout('koppeling', 'geen lidnummer bij het account');
  const sleutel = await sitesleutel(fetcher);
  const vraag = { PeriodStart: '20140501', PeriodEnd: '20180531', Command: 'Available, Machtes' };
  let r = null;
  let kop = null;
  // Zoals de site: eerst met de gebruikersnaam, en kent de dienst die niet, met het nummer
  // van het account.
  for (const naam of [wie.gebruiker, wie.sub].filter(Boolean)) {
    kop = basis(`${naam}:${wie.lid_nr}:${sleutel}`);
    r = await zet(fetcher, LEDENDIENST, kop, vraag);
    if (r.status !== 400) break;
  }
  if (!r) throw new BondFout('onverwacht', 'geen gebruiker in het bewijs');
  if (r.status !== 200) throw new BondFout('koppeling', `de ledendienst gaf ${r.status}`);
  const uit = await r.json().catch(() => null);
  if (!uit || !('ExtraAccounts' in uit)) throw new BondFout('onverwacht', 'de ledendienst antwoordt anders');
  const eerste = uit.ExtraAccounts?.[0];
  if (!eerste) return { kop, clubs: [] };
  try {
    const clubs = JSON.parse(eerste.Description).curOrgGuids;
    if (Array.isArray(clubs)) return { kop, clubs: clubs.map(String) };
  } catch { /* hieronder */ }
  throw new BondFout('onverwacht', 'de clubs van het account zijn niet te lezen');
}

/** Het ruwe antwoord, of null als de bond niets toont. `kop` is enkel nodig als het niet openbaar is. */
export async function haalVerslag(wedstrijdGuid, kop = 'na', fetcher = fetch) {
  const r = await zet(fetcher, `${VBL_BASIS}/DwfVgngByWedGuid`, kop, { AuthHeader: kop, WQVer: VERSIE, WedGUID: wedstrijdGuid, CRUD: 'R' });
  if (r.status !== 200) throw new BondFout('onverwacht', `het verslag gaf ${r.status}`);
  let uit;
  try {
    uit = JSON.parse(await r.text());
  } catch {
    throw new BondFout('onverwacht', 'het verslag is geen JSON');
  }
  if (uit === null) return null;
  if (!Array.isArray(uit.GebNis)) throw new BondFout('onverwacht', 'het verslag ziet er anders uit');
  return uit.GebNis;
}

const COACH = ['HC', 'AC', 'C', 'A'];
/** Wat we van een nummer doorgeven: enkel een rugnummer of 'coach', nooit vrije tekst. */
const rugnummer = (nr) => {
  const s = String(nr ?? '').trim();
  return /^\d{1,2}$/.test(s) ? s : COACH.includes(s) ? 'coach' : null;
};

/**
 * Zuiver: van het verslag van de bond naar wat de app toont.
 *
 * @param {object[]} gebeurtenissen  GebNis
 * @param {boolean} thuis            speelt de eigen ploeg thuis?
 * @returns {null | {perioden, eigen, tegen, lijnen}}  null als er niets in staat
 */
export function leesVerloop(gebeurtenissen, thuis) {
  const eigenKant = thuis ? 'T' : 'U';
  const perioden = [];
  const spelers = { eigen: new Map(), tegen: new Map() };
  const lijnen = [];
  const stand = { T: 0, U: 0 };
  const rijen = (gebeurtenissen ?? [])
    .filter((g) => g && (g.GebType === SCORE || g.GebType === FOUT) && g.GebStatus === GELDIG && (g.TofU === 'T' || g.TofU === 'U')
      && Number.isInteger(g.Periode) && g.Periode > 0 && g.Periode < NA_DE_WEDSTRIJD)
    .sort((a, b) => a.Index - b.Index);

  for (const g of rijen) {
    const punten = g.GebType === SCORE ? Number(/^-?\d/.exec(String(g.Text))?.[0] ?? 0) : 0;
    const code = g.GebType === FOUT ? /^\(?[A-Z]{1,3}\d?\)?$/.exec(String(g.Text ?? '').trim())?.[0]?.replace(/[()]/g, '') ?? '' : null;
    if (g.GebType === SCORE && !punten) continue;
    const kant = g.TofU === eigenKant ? 'eigen' : 'tegen';
    const nr = rugnummer(g.RugNr);
    const rel = String(g.RelGUID ?? '') || null; // enkel voor de eigen ploeg, zie hieronder
    const p = perioden.find((x) => x.nr === g.Periode) ?? perioden[perioden.push({ nr: g.Periode, thuis: 0, uit: 0, fouten_eigen: 0, fouten_tegen: 0 }) - 1];
    stand[g.TofU] += punten;
    p[g.TofU === 'T' ? 'thuis' : 'uit'] += punten;
    if (g.GebType === FOUT) p[`fouten_${kant}`] += 1;

    const sleutel = nr ?? '?';
    if (!spelers[kant].has(sleutel)) spelers[kant].set(sleutel, { nr, ...(kant === 'eigen' ? { rel } : {}), punten: 0, fouten: 0 });
    const s = spelers[kant].get(sleutel);
    s.punten += punten;
    if (g.GebType === FOUT) s.fouten += 1;
    lijnen.push({
      periode: g.Periode, minuut: Number.isInteger(g.Minuut) ? g.Minuut : null, kant, nr, ...(kant === 'eigen' ? { rel } : {}),
      ...(g.GebType === FOUT ? { fout: code } : { punten, stand: [stand.T, stand.U] }),
    });
  }
  if (!lijnen.length) return null;
  const opPunten = (m) => [...m.values()].sort((a, b) => b.punten - a.punten || b.fouten - a.fouten || Number(a.nr) - Number(b.nr));
  return { perioden: perioden.sort((a, b) => a.nr - b.nr), eigen: opPunten(spelers.eigen), tegen: opPunten(spelers.tegen), lijnen };
}

/**
 * Voor de dagelijkse controle: het verslag van de laatste wedstrijden waarvan er een iets
 * bevat. Niet elke wedstrijd heeft er een; enkel als de bond ze álle weigert, is er iets mis.
 */
export async function verslagVoorControle(guids, fetcher = fetch) {
  let leeg = null;
  for (const guid of guids) {
    const uit = await haalVerslag(guid, 'na', fetcher);
    if (uit?.length) return { GebNis: uit };
    if (uit) leeg = { GebNis: [] };
  }
  if (!leeg) throw new Error('VBL gaf geen gegevens terug (null)');
  return leeg;
}
