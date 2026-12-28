// De pagina /antwoord.html (0.66.0). Wat erop staat, komt uit de link in de
// mail; er is geen aanmelding. Er wordt pas iets bewaard na Bevestigen.

import { antwoordLink } from './api.js';
import { startTaal, zetTaal } from './taal.js';
import { el, toon } from './hulp.js';
import { pasDonkereModusToe } from './schermen/voorkeuren.js';
import { pasHuisstijlToe } from './huisstijl.js';
import { redenKeuzes } from './schermen/gezin.js';
import { leesAdres, titel, watHtml, klaarTekst } from './antwoord-tekst.js';

pasDonkereModusToe();
await startTaal();
pasHuisstijlToe();

const NIET = 'Dat lukt nu even niet. Probeer het straks opnieuw, of antwoord in de app.';
let adres = null;
let wat = null;
let keuze = null;

function kies(status) {
  keuze = status;
  for (const k of document.querySelectorAll('[data-keuze]')) k.setAttribute('aria-pressed', String((k.dataset.keuze === 'ja') === (status === 'aanwezig')));
  el('antwoordafwezig').hidden = status !== 'afwezig';
  el('antwoordknop').disabled = false;
}

const toonToelichting = () => { el('antwoordtoelichtingblok').hidden = el('antwoordreden').value !== 'ander'; };

async function laad() {
  adres = leesAdres(location.hash);
  el('antwoordform').hidden = true;
  el('antwoordmelding').hidden = true;
  const uit = adres ? await antwoordLink('/bekijken', { link: adres.link }).catch(() => null) : { status: 404 };
  if (uit?.status !== 200) {
    el('antwoordwat').innerHTML = '';
    toon('antwoordmelding', uit?.status === 404 ? 'Deze link werkt niet meer. Antwoord in de app.' : NIET, true);
    return;
  }
  wat = uit.body;
  await zetTaal(wat.taal);
  el('antwoordtitel').textContent = titel(wat);
  el('antwoordwat').innerHTML = watHtml(wat);
  el('antwoordform').hidden = !wat.kan;
  if (wat.kan) kies(adres.keuze);
}

el('antwoordreden').innerHTML = redenKeuzes();
el('antwoordreden').value = 'ander';
toonToelichting();
el('antwoordreden').addEventListener('change', toonToelichting);
for (const k of document.querySelectorAll('[data-keuze]')) k.addEventListener('click', () => kies(k.dataset.keuze === 'ja' ? 'aanwezig' : 'afwezig'));

el('antwoordform').addEventListener('submit', async (e) => {
  e.preventDefault();
  el('antwoordknop').disabled = true;
  const status = keuze;
  const uit = await antwoordLink('', {
    link: adres.link, status, ...(status === 'afwezig' ? { reden: el('antwoordreden').value, toelichting: el('antwoordtoelichting').value } : {}),
  }).catch(() => null);
  el('antwoordknop').disabled = false;
  if (uit?.status !== 200) return toon('antwoordmelding', uit?.body?.fout ? `Niet bewaard: ${uit.body.fout}` : NIET, true);
  if (!uit.body.test) {
    wat.antwoord = status;
    el('antwoordwat').innerHTML = watHtml(wat);
  }
  toon('antwoordmelding', klaarTekst(wat, status, uit.body.test));
});

// Een tweede knop uit dezelfde mail opent soms in hetzelfde tabblad.
window.addEventListener('hashchange', laad);
await laad();
