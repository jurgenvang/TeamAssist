// Mijn gegevens → waar ben je aangemeld? (S69, 0.96.0)

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { momentTekst } from '../kaart.js';
import { bevestig } from '../vraag.js';

export function toestellenHtml(toestellen) {
  const rijen = toestellen.map((t) => `<li><strong>${t.toestel ? `<span translate="no">${veilig(t.toestel)}</span>` : 'Onbekend toestel'}</strong>${t.dit ? ' (dit toestel)' : ''}<br>
    <span class="klein">Aangemeld op ${veilig(momentTekst(t.sinds))}${t.dit ? '' : `<br>Laatst gebruikt op ${veilig(momentTekst(t.laatst))}`}${t.meldingen ? '<br>Krijgt meldingen' : ''}</span>
    ${t.dit ? '' : `<br><button type="button" class="stil" data-toestel="${veilig(t.id)}">Afmelden</button>`}</li>`).join('');
  const alles = toestellen.filter((t) => !t.dit).length > 1 ? '<button type="button" class="stil" data-toestel-alle>Overal elders afmelden</button>' : '';
  return `<ul class="lijst-rijen">${rijen}</ul>${alles}`;
}

async function laad() {
  if (!el('toestellendeel').open) return;
  const uit = await api('/api/mij/toestellen');
  if (uit.status !== 200) return toon('toestellenmelding', `Laden lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  el('toestellenlijst').innerHTML = toestellenHtml(uit.body.toestellen);
}

async function klik(e) {
  const knop = e.target.closest('button');
  if (!knop) return;
  const { toestel: id } = knop.dataset;
  if (!(await bevestig(id ? 'Dit toestel afmelden? Wie de app daar opent, moet zich opnieuw aanmelden. De meldingen stoppen er ook.' : 'Overal afmelden, behalve op dit toestel? De meldingen stoppen daar ook.', { ja: 'Afmelden' }))) return;
  const uit = await api('/api/mij/toestellen/afmelden', 'POST', id ? { id } : { andere: true });
  if (uit.status !== 200) return toon('toestellenmelding', `Niet gelukt: ${uit.body?.fout ?? uit.status}`, true);
  await laad();
  toon('toestellenmelding', 'Afgemeld.');
}

/** Bij het openen van Mijn gegevens, voor jezelf: dicht, zoals de andere delen. */
export function sluitToestellen(tonen) {
  el('toestellendeel').hidden = !tonen;
  el('toestellendeel').open = false;
  el('toestellenlijst').innerHTML = '';
  el('toestellenmelding').hidden = true;
}

export function koppelToestellen() {
  el('toestellendeel').addEventListener('toggle', laad);
  el('toestellenlijst').addEventListener('click', klik);
}
