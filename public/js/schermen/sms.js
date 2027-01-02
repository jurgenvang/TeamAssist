// Techniek → Codes per sms (S123, 0.108.0): staat het aan, hoeveel vertrokken er, en een test.

import { api } from '../api.js';
import { el, stappen, toon } from '../hulp.js';

const DIENST = { spryng: 'Spryng', brevo: 'Brevo' };

export function smsHtml({ aan, sleutel, dienst, per_dag: grens, dag, maand, cent }) {
  if (!aan) {
    return `<p>Staat uit. ${sleutel ? 'De sleutel is er al. Kies nog de dienst bij Instellingen, Codes per sms.' : `Je hebt een account nodig bij een sms-dienst. ${stappen('sms')}`}</p>
      <p class="klein">Staat het aan, dan kan een lid zonder e-mailadres zich de eerste keer aanmelden met zijn gsm-nummer, en kan iedereen zijn nummer bevestigen.</p>`;
  }
  return `<p>Staat aan, via ${DIENST[dienst]}. Laatste 24 uur: ${Number(dag)} van hoogstens ${Number(grens)}. Laatste 30 dagen: ${Number(maand)}, ongeveer ${(cent / 100).toFixed(2).replace('.', ',')} euro.</p>`;
}

async function laad() {
  if (!el('smsblok').open) return;
  const uit = await api('/api/admin/sms');
  if (uit.status !== 200) return toon('smsmelding', `Laden lukte niet: ${uit.body?.fout}`, true);
  el('smslijf').innerHTML = smsHtml(uit.body);
  el('smstest').hidden = !uit.body.aan;
}

async function test() {
  el('smstest').disabled = true;
  const uit = await api('/api/admin/sms/test', 'POST', {}).catch(() => ({ status: 0 }));
  el('smstest').disabled = false;
  await laad();
  toon('smsmelding', uit.status === 200 ? `De dienst nam de sms aan. Kijk of ze aankomt op ${uit.body.naar}. De code erin opent niets.` : `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, uit.status !== 200);
}

export function koppelSms() {
  el('smsblok').addEventListener('toggle', laad);
  el('smstest').addEventListener('click', test);
}
