// De balk als er geen internet is (C23 en C34, 0.88.0).

import { kijkNet, netstand, stuurDoor } from '../api.js';
import { el, veilig } from '../hulp.js';
import { misluktGezien } from '../offline.js';

const tijd = (op) => new Date(op).toLocaleString('nl-BE', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
const aantal = (n) => (n === 1 ? '1 aanduiding wacht en vertrekt' : `${n} aanduidingen wachten en vertrekken`);

export function balkHtml({ net, traag, getoondVan, wacht, mislukt }) {
  if (mislukt.length) return `<span>${mislukt.length === 1 ? 'Een aanduiding is' : `${mislukt.length} aanduidingen zijn`} niet bewaard: ${mislukt.map(veilig).join('; ')}.</span> <button type="button" data-gezien>Oké</button>`;
  if (net && traag) return '<span>Nog bezig. Is je internet traag, dan kan dit even duren.</span>';
  if (net) return wacht ? `<span>${aantal(wacht)} zo dadelijk.</span>` : '';
  return `<span>Geen internet.${getoondVan ? ` Dit is wat er ${tijd(getoondVan)} stond.` : ''}${wacht ? ` ${aantal(wacht)} vanzelf zodra je weer internet hebt.` : ''}</span>`;
}

function teken() {
  const html = balkHtml(netstand());
  el('offlinebalk').innerHTML = html;
  el('offlinebalk').hidden = !html;
}

/** @param {() => void} ververs  weer verbinding: haal op wat er intussen veranderde */
export function koppelOffline(ververs) {
  window.addEventListener('teamassist-net', teken);
  // Meteen, en niet pas bij de volgende tik (vraag van Jurgen, 0.95.1).
  window.addEventListener('offline', kijkNet);
  window.addEventListener('online', async () => {
    await kijkNet();
    await stuurDoor();
    if (netstand().net) ververs();
  });
  el('offlinebalk').addEventListener('click', (e) => {
    if (!('gezien' in e.target.dataset)) return;
    misluktGezien();
    teken();
  });
}
