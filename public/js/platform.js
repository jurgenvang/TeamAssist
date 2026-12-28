// Het platformbeheer (S32, 0.86.0): de clubs, hun modules en de mails samen.
//
// Aanmelden gebeurt in de app zelf; deze pagina gebruikt dezelfde sessie. Of iemand hier
// mag zijn, beslist de server: voor een ander bestaat /api/platform niet.

import { api, haalConfig, herneemSessie } from './api.js';
import { el, toon } from './hulp.js';
import { beheerderHtml, clubHtml, logHtml } from './platform-tekst.js';
import { pasDonkereModusToe } from './schermen/voorkeuren.js';
import { bevestig } from './vraag.js';

function teken(p) {
  el('topbalkversie').textContent = `v${p.versie}`;
  // Wat openstond, blijft open: elke klik tekent alles opnieuw.
  const open = [...document.querySelectorAll('#platformclubs details')].map((d) => d.open);
  el('platformclubs').innerHTML = p.clubs.map(clubHtml).join('');
  document.querySelectorAll('#platformclubs details').forEach((d, i) => { d.open = open[i] ?? false; });
  el('platformmails').textContent = `${p.mails.gebruikt} van de ${p.mails.grens} mails verstuurd in de laatste 24 uur.`;
  el('daggrens').value = p.mails.grens;
  el('platformbeheerders').innerHTML = p.beheerders.map((b) => beheerderHtml(b, p.ik)).join('');
  el('platformlogboek').innerHTML = p.logboek.map(logHtml).join('') || '<li class="klein">Nog niets.</li>';
  el('platform').hidden = false;
}

async function doe(pad, body, gelukt) {
  const uit = await api(pad, 'POST', body).catch(() => ({ status: 0 }));
  if (uit.status !== 200) {
    toon('platformmelding', `Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}`, true);
    return false;
  }
  teken(uit.body);
  toon('platformmelding', gelukt);
  return true;
}

async function laad() {
  await haalConfig();
  const sessie = await herneemSessie();
  if (sessie === 'weg') return 'Meld je eerst aan in de app, en kom dan terug.';
  if (sessie === 'storing') return 'Het aanmeldsysteem is even niet bereikbaar. Probeer het straks opnieuw.';
  const uit = await api('/api/platform');
  if (uit.status === 404) return 'Deze pagina is enkel voor wie het platform beheert.';
  if (uit.status !== 200) return `De app antwoordde met ${uit.status}: ${uit.body?.fout ?? 'geen uitleg'}.`;
  teken(uit.body);
  return '';
}

pasDonkereModusToe();

el('platformclubs').addEventListener('change', async (e) => {
  const vak = e.target.closest('[data-module]');
  if (!vak) return;
  const beschikbaar = vak.checked;
  if (!beschikbaar && !(await bevestig('Niet meer beschikbaar maken? De schermen verdwijnen voor iedereen in de club. De gegevens blijven bewaard.', { ja: 'Uitzetten' }))) {
    vak.checked = true;
    return;
  }
  vak.disabled = true;
  if (!(await doe('/api/platform/module', { club: vak.dataset.club, code: vak.dataset.module, beschikbaar }, beschikbaar ? 'De club kan deze module weer gebruiken.' : 'De club kan deze module niet meer gebruiken.'))) {
    vak.checked = !beschikbaar;
    vak.disabled = false;
  }
});
el('daggrensform').addEventListener('submit', (e) => {
  e.preventDefault();
  doe('/api/platform/daggrens', { aantal: Number(el('daggrens').value) }, 'Bewaard.');
});
el('beheerderform').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (await doe('/api/platform/beheerder', { email: el('beheerderadres').value }, 'Toegevoegd. Diegene kan zich nu aanmelden met dat adres.')) el('beheerderadres').value = '';
});
el('platformbeheerders').addEventListener('click', async (e) => {
  const adres = e.target.closest('[data-weg]')?.dataset.weg;
  if (adres && (await bevestig(`${adres} wegnemen als platformbeheerder?`, { ja: 'Wegnemen' }))) doe('/api/platform/beheerder/weg', { email: adres }, 'Weggenomen.');
});

try {
  const tekst = await laad();
  el('platformwacht').textContent = tekst;
  el('platformwacht').hidden = !tekst;
} catch {
  el('platformwacht').textContent = 'Laden lukte niet. Kijk je verbinding na en open de pagina opnieuw.';
}
