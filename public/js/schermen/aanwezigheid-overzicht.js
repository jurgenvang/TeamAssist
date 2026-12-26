// Het overzicht per speler (0.57.0): hoe vaak kwam iemand dit seizoen, naar
// training en naar wedstrijden. Pas opgehaald als iemand het openklapt.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';

let team = null;
let geladen = null;

/** Eén telling als zin: '12 van 15', met eronder wat er bijzonder aan is. */
export function telling(t) {
  if (!t.gekend && !t.onbekend) return '<span class="klein">nog geen</span>';
  const extra = [
    t.te_laat ? `${t.te_laat} te laat` : '',
    t.verwittigd ? `${t.verwittigd} afwezig, verwittigd` : '',
    t.niet_verwittigd ? `${t.niet_verwittigd} afwezig zonder verwittigen` : '',
    t.uitgesloten ? `${t.uitgesloten} uitgesloten` : '',
    t.niet_geselecteerd ? `${t.niet_geselecteerd} niet geselecteerd` : '',
    t.onbekend ? `${t.onbekend} niets ingevuld` : '',
  ].filter(Boolean);
  return `<b>${t.gekend ? `${t.aanwezig} van ${t.gekend}` : '—'}</b>${extra.length ? `<span class="klein overzicht-extra">${extra.join(', ')}</span>` : ''}`;
}

export function overzichtTabel(spelers) {
  if (!spelers.length) return '<p class="melding">Deze ploeg heeft geen spelers.</p>';
  return `<table class="stapel"><thead><tr><th>Naam</th><th>Trainingen</th><th>Wedstrijden</th></tr></thead><tbody>${spelers
    .map((s) => `<tr><td>${veilig(s.naam)}</td><td data-kop="Trainingen">${telling(s.training)}</td><td data-kop="Wedstrijden">${telling(s.wedstrijd)}</td></tr>`)
    .join('')}</tbody></table>`;
}

async function laad() {
  if (!team || geladen === team) return;
  const voor = team;
  const uit = await api(`/api/admin/aanwezigheid/overzicht?team=${encodeURIComponent(voor)}`);
  if (voor !== team) return; // intussen een andere ploeg gekozen
  geladen = uit.status === 200 ? voor : null;
  el('aanwezigheidoverzichtlijst').innerHTML = uit.status === 200
    ? overzichtTabel(uit.body.spelers)
    : `<p class="melding fout">Dat lukte niet: ${veilig(String(uit.body?.fout ?? uit.status))}</p>`;
}

/** Een andere ploeg, of nieuwe gegevens: opnieuw ophalen zodra het openstaat. */
export function overzichtVoor(nieuw) {
  if (team !== nieuw) el('aanwezigheidoverzichtlijst').innerHTML = '';
  team = nieuw;
  geladen = null;
  if (el('aanwezigheidoverzicht').open) laad();
}

export function koppelOverzicht() {
  el('aanwezigheidoverzicht').addEventListener('toggle', () => {
    if (el('aanwezigheidoverzicht').open) laad();
  });
}
