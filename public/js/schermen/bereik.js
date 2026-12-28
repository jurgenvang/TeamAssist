// Wie mist zijn berichten? (S11 en S26, 0.88.0), bij Personen.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { toonPersoon } from './persoon.js';

const KANAAL = { mail: 'mail', push: 'meldingen', beide: 'mail en meldingen' };
const dag = (t) => new Date(`${t.replace(' ', 'T')}Z`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' });

/** 'Mozilla/5.0 (iPhone; …)' wordt 'iPhone': meer moet een beheerder niet weten. */
export function toestelNaam(agent) {
  const a = String(agent ?? '');
  for (const [patroon, naam] of [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows-pc'], [/Macintosh/, 'Mac'], [/Linux/, 'Linux-pc']]) if (patroon.test(a)) return naam;
  return 'toestel';
}

let personen = [];

export function bereikHtml(lijst, { alles = false, zoek = '' } = {}) {
  const term = zoek.trim().toLowerCase();
  const toe = lijst.filter((p) => (alles || p.mist.length) && (!term || p.naam.toLowerCase().includes(term)));
  if (!toe.length) return `<p class="klein">${term ? 'Niemand gevonden.' : 'Iedereen is te bereiken, voor zover de app het weet.'}</p>`;
  return `<ul class="lijst-rijen">${toe.map((p) => `<li><span><button type="button" class="alslink" data-persoon="${veilig(p.id)}">${veilig(p.naam || 'Zonder naam')}</button>
      ${p.mist.map((m) => `<br>${veilig(m)}`).join('')}
      ${p.mail ? `<br><span class="klein">Mail '${veilig(p.mail.onderwerp ?? 'zonder onderwerp')}' op ${dag(p.mail.tijdstip)}${p.mail.uitleg ? `: ${veilig(p.mail.uitleg)}` : ''}</span>` : ''}
      <br><span class="klein">Kiest ${KANAAL[p.kanaal] ?? 'mail'}${p.toestellen.map((t) => `; ${veilig(toestelNaam(t.toestel))}, ${t.laatst_ok ? `laatst gelukt op ${dag(t.laatst_ok)}` : 'nog nooit een melding gekregen'}${t.mislukt ? `, ${t.mislukt} keer mislukt` : ''}`).join('')}</span></span></li>`).join('')}</ul>`;
}

const teken = () => { el('bereiklijst').innerHTML = bereikHtml(personen, { alles: el('bereikalles').checked, zoek: el('bereikzoek').value }); };

async function laad() {
  if (!el('bereik').open) return;
  const uit = await api('/api/admin/personen/bereik');
  if (uit.status !== 200) { toon('bereikmelding', `Laden lukte niet: ${uit.body?.fout ?? uit.status}`, true); return; }
  personen = uit.body.personen;
  const n = personen.filter((p) => p.mist.length).length;
  el('bereiktitel').textContent = `Wie mist zijn berichten?${n ? ` (${n})` : ''}`;
  teken();
}

export function koppelBereik() {
  el('bereik').addEventListener('toggle', laad);
  el('bereikalles').addEventListener('change', teken);
  el('bereikzoek').addEventListener('input', teken);
  el('bereiklijst').addEventListener('click', (e) => { const id = e.target.closest('[data-persoon]')?.dataset.persoon; if (id) toonPersoon(id); });
}
