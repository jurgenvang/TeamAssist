// Mijn gegevens → aanmelden met Face ID of vingerafdruk (C61, 0.98.0)

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { momentTekst } from '../kaart.js';
import { kanSleutel, maakSleutel, vergeetSleutel } from '../passkey.js';
import { bevestig } from '../vraag.js';
import { onthoudSleutel } from './aanmelden.js';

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
}

async function stelIn() {
  const knop = el('sleutelnieuw');
  knop.disabled = true;
  el('sleutelmelding').hidden = true;
  try {
    const begin = await api('/api/mij/sleutels/begin', 'POST', {});
    if (begin.status !== 200) return toon('sleutelmelding', `Niet gelukt: ${begin.body?.fout}`, true);
    const uit = await api('/api/mij/sleutels', 'POST', await maakSleutel(begin.body));
    if (uit.status !== 200) return toon('sleutelmelding', `Niet gelukt: ${uit.body?.fout}`, true);
    onthoudSleutel(true);
    el('sleutellijst').innerHTML = sleutelsHtml(uit.body.sleutels);
    toon('sleutelmelding', 'Ingesteld. De volgende keer kies je op het aanmeldscherm „Aanmelden met Face ID of vingerafdruk”.');
  } catch (fout) {
    // InvalidStateError: dit toestel heeft er al een. Al de rest is meestal gewoon annuleren.
    toon('sleutelmelding', fout?.name === 'InvalidStateError' ? 'Op dit toestel staat het al ingesteld.' : 'Er is niets ingesteld. Je kan het opnieuw proberen.', fout?.name !== 'InvalidStateError');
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

/** Bij het openen van Mijn gegevens, voor jezelf: dicht, zoals de andere delen. */
export function sluitSleutels(tonen) {
  el('sleuteldeel').hidden = !tonen;
  el('sleuteldeel').open = false;
  el('sleutellijst').innerHTML = '';
  el('sleutelmelding').hidden = true;
}

export function koppelSleutels() {
  el('sleuteldeel').addEventListener('toggle', laad);
  el('sleutelnieuw').addEventListener('click', stelIn);
  el('sleutellijst').addEventListener('click', klik);
}
