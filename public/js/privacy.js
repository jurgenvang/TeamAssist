// De pagina /privacy.html (0.65.0), te lezen zonder aan te melden.

import { pasDonkereModusToe } from './schermen/voorkeuren.js';
import { pasHuisstijlToe } from './huisstijl.js';
import { standaardTaal, startTaal } from './taal.js';
import { haalPrivacy } from './api.js';
import { verklaringHtml } from './privacy-tekst.js';

pasDonkereModusToe();
await startTaal();
pasHuisstijlToe().then((h) => standaardTaal(h?.taal));

const vak = document.getElementById('privacytekst');
try {
  const p = await haalPrivacy();
  vak.innerHTML = p.gepubliceerd ? verklaringHtml(p) : '<p>De club heeft nog geen privacyverklaring gepubliceerd.</p>';
} catch {
  vak.innerHTML = '<p>De privacyverklaring laden lukt nu even niet. Probeer het straks opnieuw.</p>';
}
