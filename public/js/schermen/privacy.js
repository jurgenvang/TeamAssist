// Beheer → Configuratie → Privacyverklaring (0.65.0): het ontwerp nalezen en
// doorsturen. Invullen en publiceren gebeurt bij Instellingen.

import { api } from '../api.js';
import { el, toon } from '../hulp.js';
import { verklaringHtml } from '../privacy-tekst.js';

export function privacyStand({ gepubliceerd, contact }) {
  if (gepubliceerd) return 'Gepubliceerd: iedereen kan ze lezen.';
  return `Nog niet gepubliceerd: de leden zien ze niet. ${contact ? '' : 'Vul eerst het contactadres in bij Instellingen. '}` +
    'Laat de tekst nalezen door het bestuur, en publiceer ze dan bij Instellingen.';
}

export async function laadPrivacy() {
  const uit = await api('/api/admin/privacy');
  if (uit.status !== 200) return toon('privacymelding', `Laden lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  el('privacymelding').hidden = true;
  el('privacystand').textContent = privacyStand(uit.body);
  el('privacyontwerp').innerHTML = verklaringHtml(uit.body);
  return true;
}

export function koppelPrivacy() {
  el('privacykopie').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(el('privacyontwerp').innerText);
      toon('privacymelding', 'Gekopieerd. Plak de tekst in een mail of een document.');
    } catch {
      toon('privacymelding', 'Kopiëren lukte niet. Selecteer de tekst hieronder zelf.', true);
    }
  });
}
