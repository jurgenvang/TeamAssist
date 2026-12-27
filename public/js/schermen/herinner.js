// Herinner wie nog niet antwoordde (0.71.0), bij de aanwezigheid van een ploeg.
// Eerst zien wie het krijgt, dan pas versturen.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { uitslag } from './ploeg-bericht.js';

export const knop = (n) => `<div class="knoppen"><button type="button" class="stil" data-herinner>Herinner wie nog niet antwoordde</button></div>
  <p class="klein">${n === 1 ? '1 speler antwoordde' : `${n} spelers antwoordden`} nog niet. Je ziet eerst wie het zijn.</p>`;

export const vraag = (p) => `<p><b>Een herinnering aan:</b> ${veilig(p.namen.join(', '))}</p>
  <p class="klein">De ouders die meelezen, krijgen ze ook. In de mail staan knoppen om meteen te antwoorden. Dit kan één keer per dag.</p>
  ${p.later ? '<p class="botsing">Er kunnen vandaag niet genoeg mails meer weg: een deel vertrekt later. In de app staat het bericht meteen.</p>' : ''}
  <div class="knoppen"><button type="button" data-herinner="ja">Versturen</button> <button type="button" class="stil" data-herinner="nee">Terug</button></div>`;

/** `n`: hoeveel spelers nog niet antwoordden; 0 = niets aan te bieden. */
export function toonHerinner(soort, activiteit_id, n) {
  const vak = el('herinnerblok');
  vak.hidden = !n;
  vak.innerHTML = n ? knop(n) : '';
  vak.onclick = async (e) => {
    const k = e.target.closest('[data-herinner]');
    if (!k) return;
    if (k.dataset.herinner === 'nee') {
      vak.innerHTML = knop(n);
      return;
    }
    const uitvoeren = k.dataset.herinner === 'ja';
    // Meteen uit: twee keer tikken mag geen twee berichten geven.
    for (const b of vak.querySelectorAll('button')) b.disabled = true;
    const uit = await api('/api/admin/aanwezigheid/herinneren', 'POST', { soort, activiteit_id, uitvoeren }).catch(() => ({ status: 0 }));
    if (!k.isConnected) return; // intussen een andere activiteit
    if (uit.status !== 200) vak.innerHTML = `<p class="gaat-niet-door">Dat lukte niet: ${veilig(uit.body?.fout ?? (uit.status || 'geen verbinding'))}.</p>`;
    else vak.innerHTML = uitvoeren ? `<p class="melding">${veilig(uitslag(uit.body))}</p>` : vraag(uit.body);
  };
}
