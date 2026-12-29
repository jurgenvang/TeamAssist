// Zaalbeheer: hoe ver zijn de zalen waar we op verplaatsing spelen (0.82.0)?

import { api } from '../api.js';
import { el, stappen, toon, veilig } from '../hulp.js';

/** Wat ontbreekt er nog voor de app zelf kan opzoeken? Als HTML. */
export function standTekst({ vertrekplaats, sleutel }) {
  if (!vertrekplaats) return 'Vul eerst de vertrekplaats in bij Configuratie → Instellingen.';
  return `Vertrekplaats: ${veilig(vertrekplaats)}.${sleutel ? '' : ' De app kan nog niet zelf opzoeken: daarvoor is een sleutel nodig. Zelf invullen kan wel.'}${sleutel ? '' : ` ${stappen('rijtijd', 'Zo vraag je een sleutel')}`}`;
}

export function lijstHtml(zalen) {
  if (!zalen.length) return '<p class="klein">Nog geen zalen. Ze komen erbij als de app de wedstrijden ophaalt.</p>';
  return `<ul class="reistijden">${zalen.map((z) => `<li><form data-acc="${veilig(z.acc_guid)}">
      <span><b>${veilig(z.naam ?? z.acc_guid)}</b>
        <span class="klein">${veilig(z.adres ?? 'adres nog niet gekend')}${z.melding ? ` · ${veilig(z.melding)}` : ''}${z.bron === 'club' ? ' · zelf ingevuld' : ''}</span></span>
      <label><input type="number" inputmode="numeric" min="0" max="600" value="${z.minuten ?? ''}" aria-label="${veilig(`Minuten rijden naar ${z.naam ?? z.acc_guid}`)}"> min</label>
      <button type="submit" class="stil">Bewaren</button>
    </form></li>`).join('')}</ul>`;
}

export async function laadReistijden() {
  const uit = await api('/api/admin/reistijden');
  if (uit.status !== 200) {
    toon('reistijdmelding', `Dat lukte niet: ${uit.body?.fout}`, true);
    return;
  }
  el('reistijdstand').innerHTML = standTekst(uit.body);
  el('reistijdopzoeken').disabled = !uit.body.sleutel || !uit.body.vertrekplaats;
  el('reistijdlijst').innerHTML = lijstHtml(uit.body.zalen);
}

export function koppelReistijden() {
  // Pas ophalen als iemand het opent.
  el('reistijddeel').addEventListener('toggle', () => {
    if (el('reistijddeel').open) laadReistijden();
  });
  el('reistijdopzoeken').addEventListener('click', async () => {
    el('reistijdopzoeken').disabled = true;
    toon('reistijdmelding', 'Bezig met opzoeken…');
    const uit = await api('/api/admin/reistijden/opzoeken', 'POST');
    toon('reistijdmelding', uit.status === 200 ? `Klaar: ${uit.body.uitslag}.` : `Dat lukte niet: ${uit.body?.fout}`, uit.status !== 200);
    await laadReistijden();
  });
  el('reistijdlijst').addEventListener('submit', async (e) => {
    e.preventDefault();
    const veld = e.target.querySelector('input');
    const uit = await api('/api/admin/reistijden', 'POST', { acc_guid: e.target.dataset.acc, minuten: veld.value === '' ? null : Number(veld.value) });
    toon('reistijdmelding', uit.status === 200 ? 'Bewaard.' : `Dat lukte niet: ${uit.body?.fout}`, uit.status !== 200);
    if (uit.status === 200) await laadReistijden();
  });
}
