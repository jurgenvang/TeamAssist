// Lid bij een andere club: alle clubs van de bond, en het lidnummer erbij zoeken (S129, 0.112.0).
//
// De bond heeft geen zoekfunctie voor één persoon, enkel de ledenlijst van een hele club. Die
// vragen we dus pas op als iemand een club kiest en laat zoeken, en enkel van die ene club. Wie op
// die lijst staat en niet de gezochte is, wordt niet bewaard, niet getoond en niet gelogd: ook
// niet dat er iemand met dezelfde naam op staat, als het de aanvrager zelf is die zoekt.

import { vblDatumNaarIso } from './datum.js';
import { normaliseerNaam } from './naam.js';
import { haalVbl, leesAlleLeden, orgLijstUrl, relatiesUrl } from './vbl.js';
import { bewaarTijdelijk, leesTijdelijk } from './tijdelijk.js';

const DAG = 86400;
const ophalen = (url) => haalVbl(url, (u, o) => fetch(u, { ...o, signal: AbortSignal.timeout(15000) }));

/** Alle clubs van de bond: [{ guid, naam, plaats }]. Een dag onthouden: er komt zelden een club bij. */
export async function clubsVanDeBond() {
  const bewaard = await leesTijdelijk('bondclubs');
  if (bewaard) return bewaard;
  const data = await ophalen(orgLijstUrl());
  const schoon = (x) => String(x ?? '').replace(/\s+/g, ' ').trim();
  const clubs = (Array.isArray(data) ? data : []).map((c) => ({ guid: schoon(c?.guid), naam: schoon(c?.naam), plaats: schoon(c?.plaats) || null })).filter((c) => c.guid && c.naam);
  if (!clubs.length) throw new Error('de lijst van clubs bij de bond is leeg');
  await bewaarTijdelijk('bondclubs', clubs, DAG);
  return clubs;
}

// Met dezelfde geboortedatum erbij is een spatie, een streepje of een accent geen verschil meer:
// 'Van den Berg' is dan 'Vandenberg'. Zonder geboortedatum koppelen we nooit.
const letters = (naam) => normaliseerNaam(naam).replace(/[^\p{L}]/gu, '');

/**
 * Zuiver: wie op deze ledenlijst is deze persoon?
 *
 * @returns {{lid_nr: string} | {reden: 'niemand'|'datum'|'meer'}}  `datum`: wel de naam, niet de geboortedatum
 */
export function zoekInLeden(leden, { voornaam, achternaam, geboortedatum }) {
  const naam = letters(`${voornaam} ${achternaam}`);
  const zelfdeNaam = leden.filter((l) => letters(l.naam) === naam);
  const treffers = new Set(zelfdeNaam.filter((l) => vblDatumNaarIso(l.sGebDat) === geboortedatum).map((l) => String(l.lidNr ?? '').trim()).filter(Boolean));
  if (treffers.size === 1) return { lid_nr: [...treffers][0] };
  if (treffers.size > 1) return { reden: 'meer' };
  return { reden: zelfdeNaam.length ? 'datum' : 'niemand' };
}

/**
 * Het lidnummer van deze persoon bij de club met deze naam.
 *
 * @returns {{club: string, lid_nr: string} | {reden: 'club'|'niemand'|'datum'|'meer'|'bond'}}
 */
export async function zoekLidnummer(persoon, clubnaam) {
  try {
    const gezocht = normaliseerNaam(clubnaam);
    // Twee clubs kunnen dezelfde naam hebben: dan kijken we in allebei.
    const clubs = (await clubsVanDeBond()).filter((c) => normaliseerNaam(c.naam) === gezocht).slice(0, 3);
    if (!clubs.length) return { reden: 'club' };
    const leden = [];
    for (const c of clubs) leden.push(...leesAlleLeden(await ophalen(relatiesUrl(c.guid))));
    const uit = zoekInLeden(leden, persoon);
    return uit.lid_nr ? { ...uit, club: clubs[0].naam } : uit;
  } catch {
    // Nooit de tekst van de bond doorgeven: die kan namen bevatten.
    return { reden: 'bond' };
  }
}
