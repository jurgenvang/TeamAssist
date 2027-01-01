// De gedeelde kaart (T21): elke lijst met wedstrijden of trainingen toont ze
// zoals YOAssist dat doet. Beslist met Jurgen, 10 november 2026: het is een
// regel voor elke lijst, ook voor schermen die er later bijkomen.
//
// Links het datumblok (dag, nummer, uur), rechts de ploegen met thuis of uit,
// de categorie, de zaal met een kaartlink, het wedstrijdblad, de uitslag en
// een forfait als label. De rand links vertelt de toestand; een label bovenaan
// het type, als een lijst er meer dan één door elkaar toont (Mijn agenda).
//
// Eén functie die HTML teruggeeft, geen DOM: zo blijft ze zonder browser te
// testen (test/kaart.test.mjs). Alles wat uit de databank komt, gaat door
// veilig(); wat de aanroeper als `inhoud` of `acties` meegeeft, is al HTML en
// heeft hij zelf ontsmet.

import { veilig } from './hulp.js';
import { dagVan, maandLabel, forfaitTekst } from './officials-hulp.js';
import { afspraakTekst } from './afspraak.js';
import { typeIcoon, wedstrijdtype } from './iconen.js';

export const SOORTEN = {
  training: 'Training',
  wedstrijd: 'Wedstrijd',
  fluiten: 'Fluiten',
  bond: 'Fluiten voor de bond',
  taak: 'Taak',
  activiteit: 'Activiteit',
};

export const kaartlink = (plaats) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(plaats)}`;

/** Een eigen wedstrijd (GUID 'HAND-…', 0.52.0) heeft geen wedstrijdblad bij de bond. */
export const wedstrijdblad = (guid) => String(guid).startsWith('HAND-') ? null : `https://vblweb.wisseq.eu/Home/MatchDetail?wedguid=${encodeURIComponent(guid)}`;

/** De GUID uit de link van het blad: zo krijgt elke lijst het type, zonder nog een veld van de server. */
function typeVan(k) {
  if (!k.tegenstander) return null;
  // null is een eigen wedstrijd: die heeft geen blad. Niets meegegeven is iets anders: dan weten we het niet.
  if (k.blad === null) return 'eigen';
  const guid = /[?&]wedguid=([^&]+)/.exec(k.blad ?? '')?.[1];
  return guid ? wedstrijdtype(decodeURIComponent(guid)) : null;
}

/**
 * Eén kaart.
 *
 * @param {object} k
 * @param {string} k.datum        'jjjj-mm-dd'
 * @param {string} [k.uur]        'uu:mm'
 * @param {string} [k.soort]      training | wedstrijd | fluiten | bond | taak — enkel voor het label
 * @param {boolean} [k.label]     het label van het type tonen (in een gemengde lijst)
 * @param {string} [k.ploeg]      de eigen ploeg, of de thuisploeg
 * @param {string} [k.tegenstander]
 * @param {boolean|null} [k.thuis] true/false toont 'thuis'/'uit'; null of afwezig toont niets
 * @param {string} [k.cat]        categorie, als klein label
 * @param {string} [k.locatie]    zaal; met een kaartlink
 * @param {string|null} [k.blad]  URL van het wedstrijdblad, null bij een eigen wedstrijd; geeft ook het type
 * @param {string} [k.uitslag]
 * @param {boolean} [k.deel]      een knop om ploeg, uur en zaal door te sturen
 * @param {string} [k.forfait]    'thuis' | 'uit' | 'beide'
 * @param {string} [k.voor]       'Max' of 'jij', in een lijst voor het hele gezin
 * @param {string} [k.toestand]   zet de kleur van de rand (data-toestand)
 * @param {string} [k.inhoud]     HTML onder de kop (scheidsrechters, botsing, …)
 * @param {string} [k.acties]     HTML met de knoppen
 * @param {object} [k.data]       extra data-attributen op het artikel
 */
/** '62- 58' → '62-58': de bond geeft opvulspaties door (zie mijnclub.js). */
export function netteUitslag(ruw) {
  const s = String(ruw ?? '').trim();
  const m = /^(\d+)\s*-\s*(\d+)$/.exec(s);
  return m ? `${Number(m[1])}-${Number(m[2])}` : s || null;
}

/** Wat 'doorsturen' doorgeeft (C55, 0.97.0): ploeg, uur en zaal. Nooit een naam, ook niet voor wie de kaart is. */
export function deelTekst(k) {
  const uitslag = netteUitslag(k.uitslag);
  const ploegen = !k.tegenstander ? k.ploeg : k.thuis === false ? `${k.tegenstander} – ${k.ploeg}` : `${k.ploeg} – ${k.tegenstander}`;
  return [`${ploegen}${uitslag ? ` ${uitslag}` : ''}`, `${dagTitel(k.datum)}${k.uur ? ` om ${k.uur}` : ''}`, k.locatie, k.locatie ? kaartlink(k.locatie) : null].filter(Boolean).join('\n');
}

export function kaart(k) {
  const d = dagVan(k.datum);
  const uitslag = netteUitslag(k.uitslag);
  const data = Object.entries({ soort: k.soort, toestand: k.toestand, ...(k.data ?? {}) })
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([s, v]) => ` data-${s}="${veilig(String(v))}"`)
    .join('');
  const labels = [
    k.label && k.soort ? `<span class="soort-label" data-soort="${veilig(k.soort)}">${veilig(SOORTEN[k.soort] ?? k.soort)}</span>` : '',
    k.voor ? `<span class="voor-label">${veilig(k.voor)}</span>` : '',
  ].join('');
  const plaats = typeof k.thuis === 'boolean' ? `<span class="thuisuit">${k.thuis ? 'thuis' : 'uit'}</span>` : '';
  // De thuisploeg staat vooraan, zoals bij de bond: de uitslag is altijd
  // thuis–uit. Tot 0.46.0 stond de eigen ploeg ook bij een uitwedstrijd
  // vooraan, en las '38-61' als een nederlaag terwijl de ploeg won.
  const eigen = `<span class="ploeg">${veilig(k.ploeg ?? '')}</span>`;
  let ploegen = eigen;
  if (k.tegenstander && k.thuis === false) ploegen = `<span class="tegen">${veilig(k.tegenstander)} –</span> ${eigen}`;
  else if (k.tegenstander) ploegen = `${eigen} <span class="tegen">– ${veilig(k.tegenstander)}</span>`;
  const meta = [
    k.cat ? `<span class="cat">${veilig(k.cat)}</span>` : '',
    plaats,
    k.locatie ? `<a href="${kaartlink(k.locatie)}" target="_blank" rel="noopener noreferrer">${veilig(k.locatie)} ↗</a>` : '',
    k.blad ? `<a class="blad" href="${veilig(k.blad)}" target="_blank" rel="noopener noreferrer">wedstrijdblad ↗</a>` : '',
    k.deel ? `<button type="button" class="alslink deelknop" data-doorsturen="${veilig(deelTekst(k))}" aria-label="Ploeg, uur en zaal doorsturen">doorsturen</button>` : '',
  ].filter(Boolean).join(' ');
  return `<article class="wed"${data}>
    <div class="wed-datum"><span class="dag">${d.dag}</span><span class="nr">${d.nr}</span>${k.uur ? `<span class="uur">${veilig(k.uur)}</span>` : ''}</div>
    <div class="wed-lijf">
      ${labels ? `<div class="wed-labels">${labels}</div>` : ''}
      <div class="wed-ploegen">${typeIcoon(typeVan(k))}${ploegen}${uitslag ? ` <span class="uitslag">${veilig(uitslag)}</span>` : ''}${k.forfait ? `<span class="forfait-label">${veilig(forfaitTekst(k.forfait))}</span>` : ''}</div>
      ${meta ? `<div class="wed-meta">${meta}</div>` : ''}
      ${k.inhoud ?? ''}
      ${k.acties ?? ''}
    </div>
  </article>`;
}

// De bond haalde de datum weg (S101). Dat is bij een wedstrijd de enige manier om 'afgelast' te worden.
const UITGESTELD = 'uitgesteld, nieuwe datum nog niet gekend';
const STATUS = { afgelast: 'afgelast', verplaatst: 'verplaatst', zaal_niet_beschikbaar: 'zaal niet beschikbaar' };

/** Gaat deze activiteit niet door? 'verplaatst' gaat wel door, op het nieuwe moment (0.56.0). Een forfait niet (0.103.0). */
export const gaatNietDoor = (a) => Boolean(a.forfait) || (Boolean(a.status) && a.status !== 'gepland' && a.status !== 'verplaatst');

/** De regel met de status, als HTML: 'verplaatst van di 5 januari — zaal bezet'. Leeg als alles gewoon doorgaat. */
export function statusRegel(a) {
  if (!a.status || a.status === 'gepland') return '';
  const van = a.status === 'verplaatst' && a.oorspronkelijke_datum && a.oorspronkelijke_datum !== a.datum
    ? ` van ${dagTitel(a.oorspronkelijke_datum)}` : '';
  const tekst = a.status === 'afgelast' && a.tegenstander !== undefined ? UITGESTELD : `${STATUS[a.status] ?? a.status}${van}`;
  return `<p class="${gaatNietDoor(a) ? 'gaat-niet-door' : 'verplaatst'}">${veilig(tekst)}${a.opmerking ? `<span translate="no"> — ${veilig(a.opmerking)}</span>` : ''}</p>`;
}

/** Hoe laat de ploeg er is en vertrekt (0.82.0). Leeg bij een wedstrijd die niet doorgaat. */
export function afspraakRegel(a) {
  if (!a.afspraak || gaatNietDoor(a) || a.forfait) return '';
  return `<p class="afspraak">${veilig(afspraakTekst(a.afspraak))}</p>`;
}

/** Wat de begeleiding erbij schreef (S52, 0.93.0), als HTML. Haar eigen woorden, dus niet vertaald. */
export const notaRegel = (a) => (a.nota ? `<p class="nota"><b>Nota:</b> <span translate="no">${veilig(a.nota)}</span></p>` : '');

/** De kop van een sectie, zoals in YOAssist: hoofdletters, een lijn, het aantal rechts. */
export function sectieKop(titel, aantal = null, uitleg = '', klasse = '') {
  return `<div class="sectie-kop${klasse ? ` ${klasse}` : ''}"><h3>${veilig(titel)}</h3>${aantal === null ? '' : `<span class="aantal">${aantal}</span>`}</div>
    ${uitleg ? `<p class="sectie-uitleg">${veilig(uitleg)}</p>` : ''}`;
}

/**
 * Kaarten gegroepeerd onder een kop per dag ('za 14 november') of per maand
 * ('november 2026'). `teken` maakt van één item een kaart; `extraKop` kan
 * onder de dagkop nog iets zetten (de bron van Regio).
 */
export function gegroepeerd(items, teken, { per = 'dag', extraKop = null } = {}) {
  const delen = [];
  let vorige = null;
  for (const it of items) {
    const sleutel = per === 'maand' ? it.datum.slice(0, 7) : it.datum;
    if (sleutel !== vorige) {
      delen.push(`<div class="dag-kop">${per === 'maand' ? veilig(maandLabel(sleutel)) : dagKop(it.datum)}${extraKop ? extraKop(it, items) : ''}</div>`);
      vorige = sleutel;
    }
    delen.push(teken(it));
  }
  return delen.join('');
}

/** Boven een groep: 'Vandaag za 14 november' (0.93.0), als HTML. Verder weg volstaat de dag zelf. */
export function dagKop(iso, vandaag = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' })) {
  const morgen = new Date(Date.parse(`${vandaag}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const dicht = iso === vandaag ? 'Vandaag' : iso === morgen ? 'Morgen' : '';
  return `${dicht ? `<span class="dag-dicht">${dicht}</span> ` : ''}<span>${veilig(dagTitel(iso))}</span>`;
}

/** '2026-11-14' → 'za 14 november' */
export function dagTitel(iso) {
  const d = dagVan(iso);
  return `${d.dag} ${d.nr} ${maandLabel(iso.slice(0, 7)).split(' ')[0]}`;
}

/**
 * Een tijdstip uit de databank als 'wo 18 november 14:36'. D1 schrijft UTC
 * zonder het te zeggen; op het scherm hoort de Brusselse tijd.
 */
export function momentTekst(sql) {
  const d = new Date(`${String(sql).replace(' ', 'T').replace(/Z$/, '')}Z`);
  if (Number.isNaN(d.getTime())) return String(sql ?? '');
  // sv-SE geeft 'jjjj-mm-dd uu:mm'.
  const lokaal = d.toLocaleString('sv-SE', { timeZone: 'Europe/Brussels', dateStyle: 'short', timeStyle: 'short' });
  return `${dagTitel(lokaal.slice(0, 10))} ${lokaal.slice(11, 16)}`;
}
