// Mijn gegevens → account van Basketbal Vlaanderen (0.73.0).
//
// Niet verplicht, en dat staat er meteen bij. Het wachtwoord komt nooit terug
// van de server: het vak is altijd leeg.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { momentTekst } from '../kaart.js';
import { bevestig } from '../vraag.js';

/** Hoe het ervoor staat, als HTML. */
export function standHtml({ account, kan }) {
  if (!account) return kan ? '' : '<p>Dit is op deze installatie nog niet ingesteld.</p>';
  const wie = account.gebruiker ? ` voor <b>${veilig(account.gebruiker)}</b>` : '';
  const stand = account.geweigerd_op
    ? `<p class="melding fout">Basketbal Vlaanderen aanvaardde dit account niet meer op ${veilig(momentTekst(account.geweigerd_op))}. Lukt het aanmelden op hun website wel, klik dan op Opnieuw testen. Vul anders je wachtwoord opnieuw in.</p>`
    : `<p>Account bewaard${wie}. Laatst getest op ${veilig(momentTekst(account.getest_op))}.</p>`;
  return `${stand}<p class="knoppenrij"><button type="button" class="stil" data-bond-test>Opnieuw testen</button>
    <button type="button" class="stil" data-bond-wis>Wissen</button></p>`;
}

export async function toonBondaccount() {
  const uit = await api('/api/mij/bond').catch(() => ({ status: 0 }));
  const zichtbaar = uit.status === 200 && uit.body.tonen;
  el('mijnbonddeel').hidden = !zichtbaar;
  if (!zichtbaar) return;
  el('mijnbondstand').innerHTML = standHtml(uit.body);
  el('mijnbondform').hidden = !uit.body.kan;
  el('mijnbondwachtwoord').value = '';
  el('mijnbondbewaar').textContent = uit.body.account ? 'Testen en vervangen' : 'Testen en bewaren';
}

const reden = (uit) => uit.body?.fout ?? (uit.status ? `fout ${uit.status}` : 'geen verbinding');

async function doe(knop, pad, body, gelukt) {
  const tekst = knop.textContent;
  knop.disabled = true;
  knop.textContent = 'Bezig …';
  const uit = await api(pad, 'POST', body).catch(() => ({ status: 0 }));
  knop.disabled = false;
  knop.textContent = tekst;
  const goed = uit.status === 200;
  if (goed || pad.endsWith('/test')) await toonBondaccount();
  toon('mijnbondmelding', goed ? gelukt(uit.body) : `Dat lukte niet: ${reden(uit)}.`, !goed);
}

export function koppelBondaccount() {
  el('mijnbondform').addEventListener('submit', (e) => {
    e.preventDefault();
    doe(el('mijnbondbewaar'), '/api/mij/bond', { gebruiker: el('mijnbondgebruiker').value, wachtwoord: el('mijnbondwachtwoord').value },
      ({ ander_lid: ander }) => {
        el('mijnbondgebruiker').value = '';
        return `Het aanmelden bij Basketbal Vlaanderen is gelukt. Je account is versleuteld bewaard, en je krijgt hiervan ook een bericht.${
          ander ? '\nLet op: dit account heeft bij de bond een ander lidnummer dan jij in TeamAssist. Is het wel van jou?' : ''}`;
      });
  });
  el('mijnbondstand').addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if ('bondTest' in knop.dataset) doe(knop, '/api/mij/bond/test', {}, () => 'Het account werkt nog.');
    else if ('bondWis' in knop.dataset && (await bevestig('Je account van Basketbal Vlaanderen uit TeamAssist wissen?', { ja: 'Wissen', gevaar: true }))) {
      doe(knop, '/api/mij/bond/wissen', {}, () => 'Gewist.');
    }
  });
}
