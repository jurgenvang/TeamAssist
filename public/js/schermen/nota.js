// Een nota bij één training of wedstrijd (S52, 0.93.0), vanuit het Programma van de ploeg.
//
// Ze staat stil in Mijn agenda van de ploeg. Enkel met het vinkje erbij vertrekt er ook een
// bericht, en dan toont het scherm eerst wie het krijgt.

import { api } from '../api.js';
import { veilig } from '../hulp.js';
import { uitslag, voorbeeld } from './ploeg-bericht.js';

export const notaVorm = ({ tekst = '', bericht = false, was = '' }) => `<label class="veld"><span>Nota</span><textarea data-notatekst rows="3" maxlength="500">${veilig(tekst)}</textarea></label>
  <p class="klein">Iedereen van de ploeg ziet dit in Mijn agenda, bij deze activiteit.</p>
  <label class="vinkregel"><input type="checkbox" data-notabericht${bericht ? ' checked' : ''}> Ook als bericht sturen</label>
  <p class="gaat-niet-door" data-berichtfout hidden></p>
  <div class="knoppen"><button type="button" data-notabewaar>Bewaren</button>
    ${was ? '<button type="button" class="stil" data-notaweg>Nota weghalen</button>' : ''}
    <button type="button" class="stil" data-notadicht>Sluiten</button></div>`;

/** @param {HTMLElement} vak  @param {{soort, id, nota, klaar}} o  klaar: krijgt de melding voor bovenaan */
export function openNota(vak, { soort, id, nota, klaar }) {
  if (!vak.hidden) {
    vak.hidden = true;
    return;
  }
  const g = { tekst: nota, bericht: false, was: nota };
  const teken = () => { vak.innerHTML = notaVorm(g); };
  vak.onclick = async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    e.stopPropagation(); // de lijst erachter luistert ook
    const d = knop.dataset;
    if ('notadicht' in d) { vak.hidden = true; return; }
    if ('terug' in d) { teken(); return; }
    if ('notabewaar' in d) Object.assign(g, { tekst: vak.querySelector('[data-notatekst]').value, bericht: vak.querySelector('[data-notabericht]').checked });
    const weg = 'notaweg' in d;
    const versturen = 'verstuur' in d;
    for (const k of vak.querySelectorAll('button')) k.disabled = true;
    const uit = await api('/api/admin/ploeg/nota', 'POST', { soort, id, tekst: weg ? '' : g.tekst, bericht: !weg && g.bericht, uitvoeren: versturen });
    if (!knop.isConnected) return;
    if (uit.status !== 200) {
      for (const k of vak.querySelectorAll('button')) k.disabled = false;
      const p = vak.querySelector('[data-berichtfout]');
      p.textContent = `Dat lukte niet: ${uit.body?.fout ?? uit.status}.`;
      p.hidden = false;
    } else if (uit.body.droogloop) vak.innerHTML = voorbeeld({ ...uit.body, dringend: true }); // hier is er geen vinkje voor dringend
    else klaar(versturen ? `De nota is bewaard. ${uitslag(uit.body)}` : uit.body.nota ? 'De nota is bewaard.' : 'De nota is weg.');
  };
  teken();
  vak.hidden = false;
  vak.querySelector('textarea').focus();
}
