// Mails (0.69.0), bij Dagelijks beheer: hoeveel er vertrokken, en wat wacht.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';

const moment = (t) => new Date(`${t.replace(' ', 'T')}Z`).toLocaleString('nl-BE', { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function misHtml(n) {
  if (!n) return '';
  if (!n.gevolgd && !n.mails) return '<p class="klein">Of een mail aankomt, volgt de app nog niet op. Hoe je dat aanzet, staat in de README bij <code>RESEND_WEBHOOK_SECRET</code>.</p>';
  if (!n.mails) return '<p class="klein">In de laatste 30 dagen kwam elke mail aan.</p>';
  return `<p><strong>${n.mails === 1 ? '1 mail kwam' : `${n.mails} mails kwamen`} niet aan</strong> in de laatste 30 dagen, bij ${n.adressen === 1 ? '1 adres' : `${n.adressen} adressen`}. Bij wie, zie je bij Personen, onder 'Wie mist zijn berichten?'.</p>`;
}

export function mailsHtml(b) {
  const stand = `<p><strong>${b.gebruikt} van ${b.grens}</strong> mails in de laatste 24 uur.</p>` +
    `<p class="klein">Gewone berichten vertrekken tot ${b.gewoon}, dringende tot ${b.dringend}. De rest blijft vrij voor aanmeldcodes. De grens pas je aan bij Configuratie.</p>${misHtml(b.niet_aangekomen)}`;
  if (!b.wacht) return `${stand}<p class="klein">Er wacht niets.</p>`;
  const rijen = b.onderwerpen
    .map((o) => `<li>${veilig(o.onderwerp)}<br><span class="klein"><strong>${o.aantal} ${o.aantal === 1 ? 'mail' : 'mails'}</strong>, ${o.dringend ? 'dringend, ' : ''}heeft zin tot ${moment(o.geldig_tot)}</span></li>`)
    .join('');
  return `${stand}<p>${b.wacht === 1 ? 'Er wacht 1 mail' : `Er wachten ${b.wacht} mails`}. Ze vertrekken vanzelf, elk uur tussen 7 en 20 uur, zodra er plaats is.</p><ul class="lijst-rijen">${rijen}</ul>`;
}

export async function laadMails() {
  const uit = await api('/api/admin/mails');
  el('mailslijf').innerHTML = uit.status === 200 ? mailsHtml(uit.body) : `<p class="klein">Laden lukte niet: ${veilig(uit.body?.fout ?? uit.status)}</p>`;
}
