// Vragen aan de club (S81, 0.98.0), bij Dagelijks beheer: wat leden vroegen, en het antwoord.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { dagTitel, momentTekst } from '../kaart.js';
import { bevestig } from '../vraag.js';

export function clubvraagHtml(v) {
  const kop = `<strong translate="no">${veilig(v.naam)}</strong>${v.over ? ` over <strong translate="no">${veilig(v.over)}</strong>` : ''}
    <br><span class="klein">${veilig([momentTekst(v.aangemaakt), v.ploegen].filter(Boolean).join(' · '))}</span>`;
  const vraag = `<p class="meldtekst">${veilig(v.tekst)}</p>`;
  if (v.afgehandeld_op) {
    return `<li>${kop}${vraag}${v.antwoord ? `<p class="meldtekst antwoord">${veilig(v.antwoord)}</p>` : ''}
      <p class="klein">${v.antwoord ? 'Beantwoord' : 'Afgehandeld zonder antwoord'} op ${veilig(momentTekst(v.afgehandeld_op))}${v.door ? ` door <span translate="no">${veilig(v.door)}</span>` : ''}</p></li>`;
  }
  return `<li>${kop}${v.soort === 'gegevens' ? `<p class="klein"><strong>Vraag over bewaarde gegevens.</strong> Antwoord voor ${veilig(dagTitel(v.voor))}: dat is wettelijk verplicht.</p>` : ''}${vraag}
    <form class="gegevensform" data-clubvraag="${Number(v.id)}">
      <label class="veld"><span>Je antwoord</span><textarea rows="3" maxlength="2000" required></textarea></label>
      <div class="knoppenrij"><button type="submit">Antwoorden</button><button type="button" class="stil" data-klaar>Afgehandeld zonder antwoord</button></div></form></li>`;
}

export async function laadClubvragen() {
  const alles = el('clubvragenfilter').value === 'alles';
  const uit = await api(`/api/admin/vragen${alles ? '?alles=1' : ''}`).catch(() => ({ status: 0 }));
  if (uit.status !== 200) {
    el('clubvragenlijf').innerHTML = '<p class="klein">Laden lukte niet.</p>';
    return;
  }
  const { vragen } = uit.body;
  el('clubvragenlijf').innerHTML = vragen.length ? `<ul class="lijst-rijen">${vragen.map(clubvraagHtml).join('')}</ul>` : `<p class="klein">${alles ? 'Nog geen vragen.' : 'Er wacht niets op antwoord.'}</p>`;
}

async function handelAf(form, body, gelukt) {
  const knoppen = form.querySelectorAll('button');
  for (const k of knoppen) k.disabled = true;
  const uit = await api('/api/admin/vragen', 'POST', { id: Number(form.dataset.clubvraag), ...body }).catch(() => ({ status: 0 }));
  // Bij een gewone fout blijft staan wat iemand schreef. Was een andere beheerder sneller, dan niet: dan is er niets meer te doen.
  if (uit.status !== 200 && uit.status !== 409) for (const k of knoppen) k.disabled = false;
  else await laadClubvragen();
  toon('clubvragenmelding', uit.status === 200 ? gelukt(uit.body) : `Niet verstuurd: ${uit.body?.fout ?? 'geen verbinding'}`, uit.status !== 200);
  el('clubvragenmelding').scrollIntoView({ block: 'center' });
}

export function koppelClubvragen() {
  el('clubvragenfilter').addEventListener('change', laadClubvragen);
  el('clubvragenlijf').addEventListener('submit', (e) => {
    e.preventDefault();
    handelAf(e.target, { antwoord: e.target.querySelector('textarea').value }, (b) => (b.verwittigd ? 'Verstuurd. Het lid kreeg bericht.' : 'Bewaard. Het lid ziet het antwoord in de app.'));
  });
  el('clubvragenlijf').addEventListener('click', async (e) => {
    const knop = e.target.closest('[data-klaar]');
    if (!knop || !(await bevestig('Deze vraag afsluiten zonder antwoord? Het lid krijgt geen bericht.', { ja: 'Afsluiten' }))) return;
    handelAf(knop.closest('form'), { klaar: true }, () => 'Afgehandeld.');
  });
}
