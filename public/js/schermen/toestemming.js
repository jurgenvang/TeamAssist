// Bij Mijn gegevens (0.88.0): foto's (C27), de contactlijst van de ploeg (C8) en de
// andere ouder laten toevoegen (C29). Kiezen is bewaren, zoals bij Mijn voorkeuren.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';

let stand = null;

const dag = (t) => new Date(`${t.replace(' ', 'T')}Z`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' });

export function fotoTekst({ ja, op, zelf }) {
  if (!zelf) return `${ja === null ? 'Er is nog niets gekozen.' : ja ? 'Foto\'s mogen.' : 'Geen foto\'s.'} Je ouder beslist hierover.`;
  return ja === null ? 'Je koos nog niet. Zolang je niets zegt, geldt dat niet als ja.' : `Gekozen op ${dag(op)}. Je kan dit altijd wijzigen.`;
}

/** @param {object} gegevens  het antwoord van /api/mij/gegevens  @param {string} [voor]  een kind, of niets voor jezelf */
export function toonToestemming(gegevens, voor, opnieuw) {
  stand = { voor, opnieuw };
  el('fotokeuze').value = gegevens.foto.ja === null ? '' : gegevens.foto.ja ? 'ja' : 'nee';
  el('fotokeuze').disabled = !gegevens.foto.zelf;
  el('fotouitleg').textContent = fotoTekst(gegevens.foto);
  el('contactlijstblok').hidden = gegevens.contactlijst === null;
  el('contactlijstkeuze').checked = gegevens.contactlijst === true;
  el('ouderdeel').hidden = gegevens.ouders === null;
  el('oudervraagform').hidden = true;
  el('oudervraagknop').hidden = false;
  el('oudervraagmelding').hidden = true;
  if (gegevens.ouders === null) return;
  el('ouderlijst').innerHTML = gegevens.ouders.map((n) => `<li>${veilig(n)}</li>`).join('') +
    gegevens.ouder_gevraagd.map((n) => `<li>${veilig(n)} <span class="klein">gevraagd, de club bekijkt het</span></li>`).join('');
}

async function kies(veld, waarde) {
  const uit = await api('/api/mij/toestemming', 'POST', { [veld]: waarde, ...(stand.voor ? { voor: stand.voor } : {}) }).catch(() => ({ status: 0 }));
  // Eerst opnieuw laden: lukte het niet, dan springt de keuze zo terug.
  await stand.opnieuw();
  toon('toestemmingmelding', uit.status === 200 ? 'Bewaard.' : `Niet bewaard: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}`, uit.status !== 200);
}

async function vraag(e) {
  e.preventDefault();
  const form = el('oudervraagform');
  const knop = form.querySelector('[type=submit]');
  knop.disabled = true;
  const uit = await api('/api/mij/oudervraag', 'POST', { ...Object.fromEntries(new FormData(form)), voor: stand.voor }).catch(() => ({ status: 0 }));
  knop.disabled = false;
  if (uit.status !== 200) return toon('oudervraagmelding', `Niet verstuurd: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}`, true);
  form.reset();
  await stand.opnieuw();
  toon('oudervraagmelding', 'Verstuurd naar de club. Je krijgt bericht zodra iemand beslist.');
}

export function koppelToestemming() {
  el('fotokeuze').addEventListener('change', () => el('fotokeuze').value && kies('foto', el('fotokeuze').value === 'ja'));
  el('contactlijstkeuze').addEventListener('change', () => kies('contactlijst', el('contactlijstkeuze').checked));
  el('oudervraagknop').addEventListener('click', () => {
    el('oudervraagknop').hidden = true;
    el('oudervraagform').hidden = false;
    el('oudervraagform').querySelector('input').focus();
  });
  el('oudervraagform').addEventListener('submit', vraag);
}
