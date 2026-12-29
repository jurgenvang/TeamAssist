// De voorkeuren van een official, bij Mijn voorkeuren (0.38.0): de
// herinneringen, het gsm-nummer delen met wie samen fluit, en de agendalink.
// Een ouder stelt ze in voor zijn kind.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { koppelAgendalink } from './agendalink.js';
import { huidigNamens, namensKeuzeHtml } from './aanduidingen.js';

let namens = null;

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

export function koppelOfficialsVoorkeuren() {
  el('officialsvoorkeurenbewaren').addEventListener('click', bewaar);
  koppelAgendalink(
    { knop: 'agendalinkknop', blok: 'agendalink', tekst: 'agendalinktekst', kopieer: 'agendalinkkopieer', nieuw: 'agendalinknieuw', weg: 'agendalinkweg', melding: 'officialsvoorkeurenmelding' },
    '/api/officials/agenda',
    () => ({ namens })
  );
}
