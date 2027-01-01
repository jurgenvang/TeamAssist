// Lidgeld betalen (C65 en C66, 0.104.0): voor jezelf als je achttien bent, en voor je kinderen.
//
// De QR-code vult rekening, bedrag en mededeling in de bankapp in. Ze wordt hier getekend, zonder
// dienst van buitenaf. Wie op dezelfde telefoon betaalt, kan zijn eigen scherm niet scannen: daarom
// staat naast elk gegeven een knop om het te kopiëren.

import { api } from '../api.js';
import { el, meldKort, veilig } from '../hulp.js';
import { alsBedrag } from '../officials-hulp.js';
import { openPaneel } from '../paneel.js';
import { qrSvg } from '../qr.js';

export const dagTekst = (iso) => String(iso).split('-').reverse().join('/');

const STATUS = {
  open: () => 'Nog te betalen',
  deels: (l) => `Nog te betalen, ${alsBedrag(l.betaald_cent)} is al betaald`,
  betaald: () => 'Betaald',
  teveel: (l) => `Betaald, en ${alsBedrag(l.betaald_cent - l.bedrag_cent)} te veel. Neem contact op met de club.`,
  niets: () => 'Niets te betalen',
  geen: () => 'De club vulde nog geen bedrag in',
};

const regel = (naam, toont, kopieer, label) =>
  `<div><dt>${naam}</dt><dd><span translate="no">${veilig(toont)}</span>${kopieer === undefined ? '' : ` <button type="button" class="stil mini" data-lidgeldkopie="${veilig(kopieer)}" aria-label="${label}">Kopiëren</button>`}</dd></div>`;

export function lidgeldHtml({ aan, seizoen, begunstigde, iban, leden }) {
  if (!aan || !leden.length) return '<p>Er is nu geen lidgeld om te tonen.</p><p class="klein">Ben je jonger dan 18, dan zien je ouders het in hun app.</p>';
  return leden.map((l) => `<article class="lidkaart lidgeldkaart">
      <h3 translate="no">${veilig(l.naam)}</h3>
      <p class="klein" translate="no">${veilig([l.ploegen, seizoen].filter(Boolean).join(' · '))}</p>
      <p class="lidgeldstatus ${l.status}">${l.qr ? `<b>${alsBedrag(l.open_cent)}</b> ` : ''}<span>${STATUS[l.status](l)}</span></p>
      ${l.qr ? `${qrSvg(l.qr, 'QR-code om te betalen')}
      <p class="klein">Open je bankapp op een ander toestel, kies om een QR-code te scannen, en kijk na wat er staat voor je bevestigt. Betaal je op dit toestel, kopieer dan de gegevens.</p>
      <dl>${regel('Op naam van', begunstigde)}${regel('Rekening', iban, iban.replace(/\s/g, ''), 'Rekening kopiëren')}
        ${regel('Bedrag', alsBedrag(l.open_cent), alsBedrag(l.open_cent).replace('€ ', ''), 'Bedrag kopiëren')}${regel('Mededeling', l.mededeling, l.mededeling, 'Mededeling kopiëren')}</dl>
      <p class="klein">Gebruik deze mededeling zoals ze er staat: zo weet de club voor wie je betaalt.</p>` : ''}
      ${l.betalingen.length ? `<h4>Ontvangen</h4><ul class="lijst-rijen" translate="no">${l.betalingen.map((b) => `<li>${dagTekst(b.datum)}: ${alsBedrag(b.cent)}</li>`).join('')}</ul>` : ''}
    </article>`).join('')
    + '<p class="klein">Een betaling staat hier pas als de club ze verwerkt heeft. Dat kan enkele dagen duren: betaal dus geen tweede keer.</p><p class="klein">De app zet het rekeningnummer van de club nooit in een mail. Vertrouw een mail met een rekeningnummer niet, en kijk het hier na.</p>';
}

export async function toonLidgeld() {
  openPaneel('lidgeldscherm');
  el('lidgeldkaarten').innerHTML = '<p class="klein">Ophalen…</p>';
  const uit = await api('/api/lidgeld');
  el('lidgeldkaarten').innerHTML = uit.status === 200 ? lidgeldHtml(uit.body) : `<p class="melding fout">Dat lukte niet: ${veilig(uit.body?.fout)}</p>`;
}

export function koppelLidgeld() {
  el('lidgeldkaarten').addEventListener('click', async (e) => {
    const knop = e.target.closest('[data-lidgeldkopie]');
    if (!knop) return;
    try {
      await navigator.clipboard.writeText(knop.dataset.lidgeldkopie);
      meldKort('Gekopieerd');
    } catch {
      getSelection().selectAllChildren(knop.previousElementSibling);
      meldKort('Kopiëren lukte niet vanzelf. De tekst is geselecteerd: kopieer hem zelf.', true);
    }
  });
}
