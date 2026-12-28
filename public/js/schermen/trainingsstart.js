// Vanaf welke dag elke ploeg traint (S36, 0.87.0): één dag voor allemaal, en daarna
// aan te passen per ploeg. Dezelfde stap staat bij de instellingen van een ploeg.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';
import { bevestig } from '../vraag.js';

let bekend = new Map();

const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;

export const startRij = (p, grenzen) => `<tr>
    <td>${veilig(p.naam)}</td>
    <td><input type="date" data-start="${veilig(p.guid)}" aria-label="Eerste training van ${veilig(p.naam)}" value="${veilig(p.datum ?? '')}" min="${grenzen.van}" max="${grenzen.tot}"></td>
    <td class="klein">${p.reeksen ? aantal(p.reeksen, 'vaste training', 'vaste trainingen') : 'nog geen vaste trainingen'}</td>
  </tr>`;

/** Wat er per ploeg gebeurt, als gewone tekst voor het bevestigen. */
export function startTekst(ploegen) {
  return ploegen
    .map((p) => {
      if (p.fout) return `${p.naam}: lukt niet, ${p.fout}.`;
      const wat = [
        p.vervallen && `${aantal(p.vervallen, 'training', 'trainingen')} weg`,
        p.afgelast && `${aantal(p.afgelast, 'training', 'trainingen')} afgelast, want er is al op geantwoord`,
        p.erbij && `${aantal(p.erbij, 'training', 'trainingen')} erbij`,
        p.behouden && `${p.behouden} eerder zelf gewijzigd, ${p.behouden === 1 ? 'blijft' : 'blijven'} staan`,
        p.later && `${aantal(p.later, 'vaste training begint', 'vaste trainingen beginnen')} bewust later en ${p.later === 1 ? 'blijft' : 'blijven'} zo`,
      ].filter(Boolean);
      return `${p.naam}: vanaf ${dagTitel(p.datum)}${wat.length ? ` (${wat.join('; ')})` : ''}.`;
    })
    .join('\n');
}

/** Droogloop, bevestigen, uitvoeren. Geeft true als er iets bewaard is. */
export async function bewaarStarts(starts, meldingId) {
  const pad = '/api/admin/trainingen/start';
  const mis = (uit) => toon(meldingId, `Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}`, true);
  const proef = await api(pad, 'POST', { starts }).catch(() => ({ status: 0 }));
  if (proef.status !== 200) { mis(proef); return false; }
  const tekst = startTekst(proef.body.ploegen);
  if (proef.body.ploegen.every((p) => p.fout)) { toon(meldingId, tekst, true); return false; }
  if (!(await bevestig(`${tekst}\n\nEr vertrekt geen bericht. Bewaren?`, { ja: 'Bewaren' }))) return false;
  const uit = await api(pad, 'POST', { starts, uitvoeren: true }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) { mis(uit); return false; }
  toon(meldingId, `Bewaard.\n${startTekst(uit.body.ploegen)}`);
  return true;
}

export async function laadTrainingsstart() {
  const uit = await api('/api/admin/trainingen/start');
  if (uit.status !== 200) return;
  const { ploegen, grenzen } = uit.body;
  bekend = new Map(ploegen.map((p) => [p.guid, p.datum]));
  el('startleeg').hidden = ploegen.length > 0;
  el('startblok').hidden = !ploegen.length;
  el('startlijf').innerHTML = ploegen.map((p) => startRij(p, grenzen)).join('');
  Object.assign(el('startalle'), { min: grenzen.van, max: grenzen.tot });
}

const velden = () => [...el('startlijf').querySelectorAll('[data-start]')];

export function koppelTrainingsstart() {
  el('startinvullen').addEventListener('click', () => {
    const dag = el('startalle').value;
    if (!dag) return toon('startmelding', 'Kies eerst een dag.', true);
    for (const v of velden()) v.value = dag;
    toon('startmelding', 'Ingevuld bij elke ploeg. Pas aan waar het anders is, en bewaar.');
  });
  el('startbewaren').addEventListener('click', async () => {
    const starts = velden().filter((v) => v.value && v.value !== bekend.get(v.dataset.start)).map((v) => ({ team: v.dataset.start, datum: v.value }));
    if (!starts.length) return toon('startmelding', 'Er is niets gewijzigd.');
    el('startbewaren').disabled = true;
    if (await bewaarStarts(starts, 'startmelding')) await laadTrainingsstart();
    el('startbewaren').disabled = false;
  });
}
