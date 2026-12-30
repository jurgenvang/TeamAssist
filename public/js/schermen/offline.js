// De balk als er geen internet is (C23 en C34, 0.88.0).

import { kijkNet, netstand, stuurDoor, vergeetGemist } from '../api.js';
import { el, veilig } from '../hulp.js';
import { misluktGezien } from '../offline.js';

const tijd = (op, nu = new Date()) => {
  const d = new Date(op);
  const uur = d.toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
  return `${d.toDateString() === nu.toDateString() ? 'vandaag' : d.toLocaleDateString('nl-BE', { weekday: 'long' })} ${uur}`;
};
const aantal = (n) => (n === 1 ? '1 aanduiding wacht en vertrekt' : `${n} aanduidingen wachten en vertrekken`);

const OPNIEUW = ' <button type="button" data-opnieuw>Opnieuw proberen</button>';

// Elke regel zegt drie dingen: wat je nu ziet, wat de app doet, en of jij iets moet doen (0.98.3).
export function balkHtml({ net, zonderInternet, traag, laat, getoondVan, wacht, mislukt, gemist }) {
  if (mislukt.length) return `<span>${mislukt.length === 1 ? 'Een aanduiding is' : `${mislukt.length} aanduidingen zijn`} niet bewaard: ${mislukt.map(veilig).join('; ')}.</span> <button type="button" data-gezien>Oké</button>`;
  // Bewust niet 'je internet is traag': dat weten we niet, en het klopte ook niet (0.98.2).
  const van = getoondVan ? ` Je ziet de gegevens van ${tijd(getoondVan)}.` : '';
  if (net && laat && !traag) return `<span>Vernieuwen …${van}</span>`;
  if (net && laat) return `<span>Vernieuwen lukt nog niet.${van} De app blijft het proberen.</span>${OPNIEUW}`;
  if (net && traag) return '<span>Dit duurt langer dan gewoonlijk. Je hoeft niets te doen.</span>';
  if (net && gemist) return `<span>Niet alles kon opgehaald worden. Dat ligt aan de app, niet aan jou.</span>${OPNIEUW}`;
  if (net) return wacht ? `<span>${aantal(wacht)} zo dadelijk.</span>` : '';
  return `<span>${zonderInternet ? 'Geen internet.' : 'Geen verbinding met de app.'}${van}${wacht ? ` ${aantal(wacht)} vanzelf zodra je weer internet hebt.` : ''}</span>${gemist ? OPNIEUW : ''}`;
}

/** Rood is voor wat misging. Vernieuwen, wachten of iets dat nog vertrekt is dat niet (0.98.3). */
export const isRustig = ({ net, mislukt, gemist }) => net && !mislukt.length && !gemist;

function teken() {
  const stand = netstand();
  const html = balkHtml(stand);
  el('offlinebalk').classList.toggle('rustig', isRustig(stand));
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
