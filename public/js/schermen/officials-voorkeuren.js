// De voorkeuren van een official, bij Mijn voorkeuren (0.38.0): de
// herinneringen, het gsm-nummer delen met wie samen fluit, en de agendalink.
// Een ouder stelt ze in voor zijn kind.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { huidigNamens, namensKeuzeHtml } from './aanduidingen.js';

let namens = null;
let agendaUrl = null;

export async function toonOfficialsVoorkeuren(zichtbaar) {
  el('officialsvoorkeuren').hidden = !zichtbaar;
  if (!zichtbaar) return;
  namens = huidigNamens();
  el('officialsvoorkeurennamens').innerHTML = namensKeuzeHtml('officialsvoorkeurenvoor');
  const keuze = el('officialsvoorkeurenvoor');
  if (keuze) {
    keuze.addEventListener('change', () => {
      namens = keuze.value || null;
      laad();
    });
  }
  await laad();
}

async function laad() {
  el('agendalink').hidden = true;
  const uit = await api(`/api/officials/voorkeuren${namens ? `?namens=${encodeURIComponent(namens)}` : ''}`);
  if (uit.status !== 200) {
    toon('officialsvoorkeurenmelding', uit.body?.fout ?? `Fout ${uit.status}`, true);
    return;
  }
  el('herinneravond').checked = uit.body.herinner_avond;
  el('herinnerochtend').checked = uit.body.herinner_ochtend;
  el('gsmdelen').checked = uit.body.gsm_delen;
  el('bondagenda').checked = uit.body.bond_agenda;
  el('bondnaam').value = uit.body.bond_naam ?? '';
  el('bondnaam').placeholder = uit.body.bond_naam_standaard;
}

async function bewaar() {
  const uit = await api('/api/officials/voorkeuren', 'POST', {
    namens,
    herinner_avond: el('herinneravond').checked,
    herinner_ochtend: el('herinnerochtend').checked,
    gsm_delen: el('gsmdelen').checked,
    bond_agenda: el('bondagenda').checked,
    bond_naam: el('bondnaam').value,
  });
  toon('officialsvoorkeurenmelding', uit.status === 200 ? 'Bewaard.' : uit.body?.fout ?? `Fout ${uit.status}`, uit.status !== 200);
}

async function agenda(vernieuw) {
  if (vernieuw && !confirm('Een nieuwe link maken? De oude stopt dan te werken, ook in je agenda-app.')) return;
  const uit = await api('/api/officials/agenda', 'POST', { namens, vernieuw });
  if (uit.status !== 200) {
    toon('officialsvoorkeurenmelding', uit.body?.fout ?? `Fout ${uit.status}`, true);
    return;
  }
  agendaUrl = `${location.origin}${uit.body.pad}`;
  el('agendalink').hidden = false;
  el('agendalinktekst').innerHTML = `<code>${veilig(agendaUrl)}</code>`;
  await kopieer(false);
}

/**
 * De link op het klembord. Na het ophalen lukt dat niet overal: Safari laat het
 * enkel toe rechtstreeks uit een tik, en dan zit de oproep naar de server
 * ertussen. Daarom is er ook een eigen knop (0.54.0). Lukt die ook niet, dan
 * staat de link geselecteerd, klaar om zelf te kopiëren.
 */
async function kopieer(viaKnop) {
  try {
    await navigator.clipboard.writeText(agendaUrl);
    toon('officialsvoorkeurenmelding', 'De link staat op je klembord. Voeg hem toe als agenda-abonnement.');
  } catch {
    if (!viaKnop) return; // de link en de knop staan er
    getSelection().selectAllChildren(el('agendalinktekst'));
    toon('officialsvoorkeurenmelding', 'Kopiëren lukte niet vanzelf. De link is geselecteerd: kopieer hem zelf.', true);
  }
}

export function koppelOfficialsVoorkeuren() {
  el('officialsvoorkeurenbewaren').addEventListener('click', bewaar);
  el('agendalinkknop').addEventListener('click', () => agenda(false));
  el('agendalinkkopieer').addEventListener('click', () => kopieer(true));
  el('agendalinknieuw').addEventListener('click', () => agenda(true));
}
