// De bus naar en van de training (S120, 0.107.0): kiezen in het vak van een training, en op de
// kaart tonen hoe het ermee staat. Enkel bij *Zelf*, en enkel voor het gezin.
//
// Een ouder zoekt zijn halte op naam en tikt op de bus. De uren komen van De Lijn, zodat
// niemand een haltenummer moet overtypen.

import { api } from '../api.js';
import { veilig } from '../hulp.js';
import { icoon } from '../iconen.js';

const VOORAF = 60;
const NADIEN = 30;
const ELKE = 60_000;

/** 'Lijn 3 om 17:42, Kerkplein' */
export const busTekst = (b) => `${icoon('bus')}<span><span>Lijn ${veilig(b.lijn)} om ${veilig(b.uur)}</span> · <span translate="no">${veilig(b.halte)}</span>${b.bestemming ? ` <span class="klein" translate="no">→ ${veilig(b.bestemming)}</span>` : ''}</span>`;

/** Onder de keuze heen of terug: de bus die er al is, of de knop om er een te kiezen. */
export function busHtml(p, richting) {
  const { hoe, bus } = p[richting] ?? {};
  if (hoe !== 'zelf') return '';
  const knop = (wat, tekst) => `<button type="button" class="stil" data-${wat}="${richting}" data-kind="${veilig(p.id)}">${tekst}</button>`;
  return `<div class="buskeuze">${bus
    ? `<p class="busregel">${busTekst(bus)}</p><p class="klein">Dit geldt elke week op deze dag, in deze zaal.</p><div class="busknoppen">${knop('bus-kies', 'Andere bus')}${knop('bus-weg', 'Geen bus meer')}</div>`
    : `<div class="busknoppen">${knop('bus-kies', 'Met de bus?')}</div>`}<div data-busvak hidden></div></div>`;
}

const haltelijst = (titel, haltes) => (haltes?.length ? `<p class="klein">${titel}</p><div class="busknoppen">${haltes.map((h) => `<button type="button" class="stil" data-bus-haltes="${veilig(h.nummers.join(','))}" data-naam="${veilig(h.naam)}" translate="no">${veilig(h.naam)}</button>`).join('')}</div>` : '');

/** De halte kiezen: eerst wat er voor de hand ligt, en altijd kunnen zoeken. */
export function haltesHtml({ eerder = [], bij_zaal: bijZaal = [] }) {
  return `${haltelijst('Eerder gekozen', eerder)}${haltelijst('Dicht bij de zaal', bijZaal)}
    <div class="buszoek"><label>Zoek de halte waar je opstapt <input type="text" maxlength="60" autocomplete="off" data-bus-tekst placeholder="bv. Kerkplein Leuven"></label><button type="button" data-bus-zoek>Zoeken</button></div>
    <div data-bus-uit role="status"></div>`;
}

export const gevondenHtml = (haltes) => (haltes.length ? haltelijst('Kies je halte', haltes) : '<p class="klein">Geen halte gevonden. Probeer het met de straat of de gemeente erbij.</p>');

/** De bussen rond de training. Aan welke kant van de straat je staat, volgt uit de bestemming. */
export function rittenHtml({ uren, ritten }, naam, richting) {
  if (!ritten.length) {
    return `<p class="klein">${!uren ? 'De Lijn heeft voor die dag nog geen uren aan deze halte. Probeer het bij een training die dichterbij is.'
      : richting === 'heen' ? 'In de twee uur voor de training rijdt er hier geen bus.' : 'Na de training rijdt er hier geen bus.'}</p>`;
  }
  return `<p class="klein"><span translate="no"><b>${veilig(naam)}</b></span>: <span>kies je bus</span></p><div class="busritten">${ritten.map((r) => `<button type="button" class="stil" data-bus-rit="${veilig(JSON.stringify(r))}" data-naam="${veilig(naam)}"><b>${veilig(r.uur)}</b> <span>lijn ${veilig(r.lijn_publiek)}</span>${r.bestemming ? ` <span class="klein" translate="no">→ ${veilig(r.bestemming)}</span>` : ''}</button>`).join('')}</div>`;
}

/**
 * Een klik in het vak van een training. Geeft true als hij over de bus ging. `stuur` bewaart
 * en tekent het hele vak opnieuw.
 */
export function busKlik(b, { training, stuur }) {
  const d = b.dataset;
  if ('busWeg' in d) stuur('/api/vervoer/bus', { training_id: training, kind_id: d.kind, richting: d.busWeg, halte: null });
  else if ('busKies' in d) kies(b, training);
  else if ('busZoek' in d) zoek(b.closest('[data-busvak]'), training);
  else if ('busHaltes' in d) toonRitten(b, training);
  else if ('busRit' in d) {
    const vak = b.closest('[data-busvak]');
    stuur('/api/vervoer/bus', { training_id: training, kind_id: vak.dataset.kind, richting: vak.dataset.richting, halte_naam: d.naam, ...JSON.parse(d.busRit) });
  } else return false;
  return true;
}

const vraag = (pad, training, { kind, richting }, extra = {}) => api(`/api/vervoer/${pad}?${new URLSearchParams({ training, kind, richting, ...extra })}`).catch(() => ({ status: 0 }));
const mis = (uit) => `<p class="melding fout">Dat lukte niet: ${veilig(uit.body?.fout ?? 'geen verbinding')}</p>`;

async function kies(knop, training) {
  const vak = knop.closest('.buskeuze').querySelector('[data-busvak]');
  vak.hidden = !vak.hidden;
  knop.setAttribute('aria-expanded', String(!vak.hidden));
  if (vak.hidden) return;
  Object.assign(vak.dataset, { kind: knop.dataset.kind, richting: knop.dataset.busKies });
  vak.innerHTML = '<p class="klein">Laden…</p>';
  const uit = await vraag('haltes', training, vak.dataset);
  vak.innerHTML = uit.status === 200 ? haltesHtml(uit.body) : mis(uit);
  const veld = vak.querySelector('[data-bus-tekst]');
  // Enter zoekt: er is geen formulier om te versturen.
  if (veld) veld.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); zoek(vak, training); } };
}

async function toonIn(vak, oproep, teken) {
  const plek = vak.querySelector('[data-bus-uit]');
  plek.innerHTML = '<p class="klein">Laden…</p>';
  const uit = await oproep;
  plek.innerHTML = uit.status === 200 ? teken(uit.body) : mis(uit);
  plek.scrollIntoView({ block: 'nearest' });
}

const zoek = (vak, training) => toonIn(vak, vraag('haltes', training, vak.dataset, { zoek: vak.querySelector('[data-bus-tekst]').value }), (x) => gevondenHtml(x.haltes));

function toonRitten(knop, training) {
  const vak = knop.closest('[data-busvak]');
  const { naam, busHaltes } = knop.dataset;
  toonIn(vak, vraag('ritten', training, vak.dataset, { haltes: busHaltes }), (x) => rittenHtml(x, naam, vak.dataset.richting));
}

// --- Op de kaart --------------------------------------------------------------

/** Een lege regel per bus onder de knop van de training; `volgBussen` vult hem als het zover is. */
export function buslijnen(it) {
  if (it.soort !== 'training') return '';
  return (it.vervoer.gezin ?? []).flatMap((g) => ['heen', 'terug'].map((r) => [g.kind, g[r]?.bus])).filter(([, b]) => b)
    .map(([wie, b]) => `<p class="buslijn" data-buslijn="${veilig(b.sleutel)}" data-datum="${veilig(it.datum)}" data-uur="${veilig(b.uur)}" data-lijn="${veilig(b.lijn)}" data-wie="${veilig(wie ?? '')}" role="status" hidden></p>`).join('');
}

/** 'Lijn 3 van 17:42: 6 minuten later, rond 17:48'. `null`: De Lijn zegt niets, en dan is het enkel het gewone uur. Niet gekend: nog niet gevraagd. */
export function standRegel({ lijn, uur, wie }, stand) {
  const hoe = stand === null ? '<span>enkel het gewone uur, nog niets gemeld</span>'
    : stand === undefined ? ''
    : stand.soort === 'op_tijd' ? '<b class="bus-goed">op tijd</b>'
      : stand.soort === 'later' ? `<b class="bus-laat">${stand.minuten === 1 ? '1 minuut later' : `${Number(stand.minuten)} minuten later`}</b>, <span>rond ${veilig(stand.uur)}</span>`
        : stand.soort === 'vroeger' ? `<b class="bus-laat">${stand.minuten === 1 ? '1 minuut vroeger' : `${Number(stand.minuten)} minuten vroeger`}</b>, <span>rond ${veilig(stand.uur)}</span>`
          : stand.soort === 'geschrapt' ? '<b class="bus-weg">rijdt niet</b>'
            : '<b class="bus-weg">rijdt waarschijnlijk niet</b>';
  return `${icoon('bus')}<span>${wie ? `<b translate="no">${veilig(wie)}</b> · ` : ''}<span>lijn ${veilig(lijn)} van ${veilig(uur)}</span>${hoe ? `: ${hoe}` : ''}</span>`;
}

/** Is deze bus nu in de buurt? `nu` is 'jjjj-mm-dd uu:mm' in België, ook voor wie op reis is. */
export function inDeBuurt({ datum, uur }, nu) {
  if (datum !== nu.slice(0, 10)) return false;
  const min = (u) => Number(u.slice(0, 2)) * 60 + Number(u.slice(3, 5));
  const over = min(uur) - min(nu.slice(11, 16));
  return over <= VOORAF && over >= -NADIEN;
}
const nuHier = () => new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Brussels' }).slice(0, 16);

let klok = null;
let bekend = new Map();
let gevraagd = 0;

function vul() {
  const nu = nuHier();
  const lijnen = [...document.querySelectorAll('[data-buslijn]')].filter((p) => {
    p.hidden = !inDeBuurt(p.dataset, nu);
    return !p.hidden;
  });
  for (const p of lijnen) p.innerHTML = standRegel(p.dataset, bekend.get(p.dataset.buslijn));
  return lijnen.length > 0;
}

/** De agenda wordt bij elke tik hertekend: dan volstaat wat we al weten. De server vragen we hoogstens één keer per minuut iets. */
async function rond() {
  if (document.hidden || !vul() || Date.now() - gevraagd < ELKE - 5000) return;
  gevraagd = Date.now();
  const uit = await api('/api/vervoer/bus').catch(() => ({ status: 0 }));
  // Zonder antwoord geen oude stand: 'op tijd' van tien minuten geleden is erger dan niets.
  const kwam = uit.status === 200 ? uit.body.bussen.map((b) => [b.sleutel, b.stand]) : [...bekend.keys()].map((k) => [k, null]);
  bekend = new Map(kwam);
  vul();
}

/** Na elke keer dat de agenda getekend is. Zolang er een bus op een kaart staat, elke minuut opnieuw. */
export function volgBussen() {
  if (!document.querySelector('[data-buslijn]')) {
    clearInterval(klok);
    klok = null;
    return;
  }
  klok ??= setInterval(rond, ELKE);
  rond();
}

/** Wie de app weer opent, wil meteen het juiste uur. */
export const koppelBussen = () => document.addEventListener('visibilitychange', () => { if (klok) rond(); });
