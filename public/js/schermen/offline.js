// De balk als er geen internet is (C23 en C34, 0.88.0).

import { kijkNet, netstand, stuurDoor, vergeetGemist } from '../api.js';
import { el, veilig } from '../hulp.js';
import { misluktGezien } from '../offline.js';

const tijd = (op) => new Date(op).toLocaleString('nl-BE', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
const aantal = (n) => (n === 1 ? '1 aanduiding wacht en vertrekt' : `${n} aanduidingen wachten en vertrekken`);

const OPNIEUW = ' <button type="button" data-opnieuw>Opnieuw proberen</button>';

export function balkHtml({ net, traag, laat, getoondVan, wacht, mislukt, gemist }) {
  if (mislukt.length) return `<span>${mislukt.length === 1 ? 'Een aanduiding is' : `${mislukt.length} aanduidingen zijn`} niet bewaard: ${mislukt.map(veilig).join('; ')}.</span> <button type="button" data-gezien>Oké</button>`;
  // Bewust niet 'je internet is traag': dat weten we niet, en het klopte ook niet (0.98.2).
  if (net && laat) return `<span>Er komt nog geen antwoord. Dit is wat er ${tijd(getoondVan)} stond.</span>`;
  if (net && traag) return '<span>Nog bezig. Er komt nog geen antwoord.</span>';
  if (net && gemist) return `<span>Niet alles kon opgehaald worden. Dat ligt aan de app, niet aan jou.</span>${OPNIEUW}`;
  if (net) return wacht ? `<span>${aantal(wacht)} zo dadelijk.</span>` : '';
  return `<span>Geen internet.${getoondVan ? ` Dit is wat er ${tijd(getoondVan)} stond.` : ''}${wacht ? ` ${aantal(wacht)} vanzelf zodra je weer internet hebt.` : ''}</span>${gemist ? OPNIEUW : ''}`;
}

function teken() {
  const html = balkHtml(netstand());
  el('offlinebalk').innerHTML = html;
  el('offlinebalk').hidden = !html;
}

/** @param {(status?: number) => void} ververs  weer verbinding, een laat antwoord, of iemand tikt op 'Opnieuw proberen': haal het scherm opnieuw op */
export function koppelOffline(ververs) {
  window.addEventListener('teamassist-net', teken);
  window.addEventListener('teamassist-laat', (e) => ververs(e.status));
  // Meteen, en niet pas bij de volgende tik (vraag van Jurgen, 0.95.1).
  window.addEventListener('offline', kijkNet);
  window.addEventListener('online', async () => {
    await kijkNet();
    await stuurDoor();
    if (netstand().net) ververs();
  });
  el('offlinebalk').addEventListener('click', async (e) => {
    if ('opnieuw' in e.target.dataset) {
      e.target.disabled = true;
      await kijkNet();
      if (!netstand().net) return teken();
      vergeetGemist();
      return ververs();
    }
    if (!('gezien' in e.target.dataset)) return;
    misluktGezien();
    teken();
  });
}
