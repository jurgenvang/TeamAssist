// Afdrukken (C36, 0.88.0): zwart op wit, zonder iets van het scherm eromheen.
//
// Geen nieuw venster: op een telefoon houdt de browser dat vaak tegen. De lijst komt
// in #afdruk, en de stijl toont bij het afdrukken enkel dat.

import { el, veilig } from './hulp.js';

export function drukAf(html) {
  el('afdruk').innerHTML = html;
  document.body.classList.add('drukt');
  window.print();
}

export function koppelAfdruk() {
  window.addEventListener('afterprint', () => document.body.classList.remove('drukt'));
}

const kop = (titel, onder) => `<h1>${veilig(titel)}</h1><p>${veilig(onder)}</p>`;
const naam = (s) => `${s.voornaam ?? ''} ${s.achternaam ?? ''}`.trim();
const nummers = (s) => (s.nummers ?? []).map((n) => `${n.ouder ? `${veilig(n.ouder)}: ` : ''}${veilig(n.gsm)}`).join('<br>');

export function spelersAfdruk({ ploeg, spelers, staf, vandaag }) {
  const metGsm = spelers.some((s) => s.nummers);
  return `${kop(ploeg, `Spelerslijst van ${vandaag}. ${metGsm ? 'Er staan telefoonnummers op: laat de lijst niet rondslingeren.' : ''}`)}
    <table><thead><tr><th>Nr.</th><th>Naam</th>${metGsm ? '<th>Telefoon</th>' : ''}<th>Foto's</th></tr></thead><tbody>${spelers.map((s) =>
      `<tr><td>${veilig(s.rugnummer ?? '')}</td><td>${veilig(naam(s))}</td>${metGsm ? `<td>${nummers(s)}</td>` : ''}<td>${s.foto === 1 ? 'ja' : s.foto === 0 ? 'NEE' : '?'}</td></tr>`).join('')}</tbody></table>
    ${staf.length ? `<h2>Begeleiding</h2><table><tbody>${staf.map((s) => `<tr><td>${veilig(naam(s))}</td><td>${nummers(s)}</td></tr>`).join('')}</tbody></table>` : ''}`;
}

/** Lege vakjes om met een pen in te vullen; de datums van de eerstvolgende trainingen staan er al boven. */
export function aanwezigheidAfdruk({ ploeg, spelers, dagen, vandaag }, kolommen = 10) {
  const koppen = Array.from({ length: kolommen }, (_, i) => (dagen[i] ? `${Number(dagen[i].slice(8))}/${Number(dagen[i].slice(5, 7))}` : ''));
  return `${kop(ploeg, `Aanwezigheden, gemaakt op ${vandaag}`)}
    <table class="vakjes"><thead><tr><th>Nr.</th><th>Naam</th>${koppen.map((k) => `<th>${k}</th>`).join('')}</tr></thead><tbody>${spelers.map((s) =>
      `<tr><td>${veilig(s.rugnummer ?? '')}</td><td>${veilig(naam(s))}</td>${koppen.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>`;
}
