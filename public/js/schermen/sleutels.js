// Mijn voorkeuren → aanmelden met Face ID of vingerafdruk (C61, 0.98.0)

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { momentTekst } from '../kaart.js';
import { kanSleutel, maakSleutel, vergeetSleutel } from '../passkey.js';
import { bevestig } from '../vraag.js';
import { onthoudSleutel } from './aanmelden.js';
import { metGrens } from './meldingen.js';

// De server houdt een getal vijf minuten bij. Het ligt klaar voor iemand tikt: dan opent Face ID
// meteen uit de tik, en hangt de knop niet af van een verzoek dat blijft hangen (0.98.2).
const BRUIKBAAR = 4 * 60_000;
let klaar = null;

async function haalBegin() {
  const uit = await metGrens(api('/api/mij/sleutels/begin', 'POST', {}), 20);
  if (uit.status !== 200) throw Object.assign(new Error(uit.body?.fout), { uitleg: uit.body?.fout });
  return uit.body;
}
export async function legKlaar() {
  if (klaar?.tot > Date.now()) return;
  klaar = null;
  try {
    klaar = { body: await haalBegin(), tot: Date.now() + BRUIKBAAR };
  } catch { /* Dan vraagt de knop het zelf, en zegt die wat er misging. */ }
}

export function sleutelsHtml(sleutels) {
  if (!sleutels.length) return '';
  return `<ul class="lijst-rijen">${sleutels.map((s) => `<li><strong>${s.toestel ? `<span translate="no">${veilig(s.toestel)}</span>` : 'Onbekend toestel'}</strong><br>
    <span class="klein">Ingesteld op ${veilig(momentTekst(s.sinds))}${s.laatst ? `<br>Laatst gebruikt op ${veilig(momentTekst(s.laatst))}` : ''}</span>
    <br><button type="button" class="stil" data-sleutel="${veilig(s.id)}">Weghalen</button></li>`).join('')}</ul>`;
}

async function laad() {
  if (!el('sleuteldeel').open) return;
  const [uit, kan] = await Promise.all([api('/api/mij/sleutels'), kanSleutel()]);
  if (uit.status !== 200) return toon('sleutelmelding', `Laden lukte niet: ${uit.body?.fout}`, true);
  el('sleutellijst').innerHTML = sleutelsHtml(uit.body.sleutels);
  el('sleutelnieuw').hidden = !kan;
  el('sleutelniet').hidden = kan;
  if (kan) legKlaar();
}

const GEANNULEERD = 'Er is niets ingesteld. Annuleerde je het niet zelf? Kijk dan op een iPhone bij Instellingen, je naam, iCloud, Wachtwoorden: dat moet aanstaan. Probeer het daarna opnieuw.';

/**
 * @param {HTMLElement} knop  die van Mijn voorkeuren, of die van aanvullen.js
 * @param {(tekst: string, foutief?: boolean) => void} zeg  waar de uitleg komt
 * @returns {Promise<boolean>} gelukt, of het stond er al
 */
export async function stelSleutelIn(knop = el('sleutelnieuw'), zeg = (tekst, foutief) => toon('sleutelmelding', tekst, foutief)) {
  knop.disabled = true;
  zeg('Bezig … Volg wat je toestel vraagt.');
  let stap = 'voorbereiden';
  try {
    const begin = klaar?.tot > Date.now() ? klaar.body : await haalBegin();
    klaar = null; // Een getal werkt één keer.
    stap = 'toestel';
    const nieuw = await maakSleutel(begin);
    stap = 'bewaren';
    const uit = await metGrens(api('/api/mij/sleutels', 'POST', nieuw), 20);
    if (uit.status !== 200) throw Object.assign(new Error(uit.body?.fout), { uitleg: uit.body?.fout });
    onthoudSleutel(true);
    el('sleutellijst').innerHTML = sleutelsHtml(uit.body.sleutels);
    zeg('Ingesteld. De volgende keer kies je op het aanmeldscherm „Aanmelden met Face ID of vingerafdruk”.');
    return true;
  } catch (fout) {
    // InvalidStateError: dit toestel heeft er al een.
    if (fout?.name === 'InvalidStateError') {
      onthoudSleutel(true);
      zeg('Op dit toestel staat het al ingesteld.');
      return true;
    }
    zeg(fout?.uitleg ? `Niet gelukt: ${fout.uitleg}` : stap === 'toestel' ? GEANNULEERD : 'Er kwam geen antwoord. Probeer het opnieuw.', true);
    api('/api/mij/toestelfout', 'POST', { wat: 'sleutel', uitleg: `bij ${stap}: ${[fout?.name, fout?.message].filter(Boolean).join(': ')}` }).catch(() => {});
    return false;
  } finally {
    knop.disabled = false;
  }
}

async function klik(e) {
  const id = e.target.closest('[data-sleutel]')?.dataset.sleutel;
  if (!id || !(await bevestig('Weghalen? Aanmelden doe je daar dan weer met een code uit een mail.', { ja: 'Weghalen' }))) return;
  const uit = await api('/api/mij/sleutels/weg', 'POST', { id });
  if (uit.status !== 200) return toon('sleutelmelding', `Niet gelukt: ${uit.body?.fout}`, true);
  vergeetSleutel(id);
  if (!uit.body.sleutels.length) onthoudSleutel(false);
  el('sleutellijst').innerHTML = sleutelsHtml(uit.body.sleutels);
  toon('sleutelmelding', 'Weggehaald.');
}

/** Bij het openen van Mijn voorkeuren, voor jezelf: dicht, zoals de andere delen. */
export function sluitSleutels(tonen) {
  el('sleuteldeel').hidden = !tonen;
  el('sleuteldeel').open = false;
  el('sleutellijst').innerHTML = '';
  el('sleutelmelding').hidden = true;
}

export function koppelSleutels() {
  el('sleuteldeel').addEventListener('toggle', laad);
  el('sleutelnieuw').addEventListener('click', () => stelSleutelIn());
  el('sleutellijst').addEventListener('click', klik);
}
