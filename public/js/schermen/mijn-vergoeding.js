// Mijn vergoeding (0.38.0, uit YOAssist): per maand wat je verdiende, met de
// wedstrijden erbij. De lopende maand staat er ook, met de vermelding dat er
// nog niets vastligt. Een ouder ziet die van zijn kind.

import { api } from '../api.js';
import { openPaneel } from '../paneel.js';
import { el, veilig } from '../hulp.js';
import { maandLabel, wedstrijdTekst } from '../officials-hulp.js';
import { mijnCoachHtml } from './vergoeding-coaches.js';
import { huidigNamens, namensKeuzeHtml } from './aanduidingen.js';

function regelTekst(r) {
  const wat = `${r.aantal > 0 && r.soort === 'correctie' ? '+' : ''}${r.aantal} × ${r.cat_label ?? r.cat_code}`;
  return r.soort === 'correctie' ? `correctie ${maandLabel(r.betreft_maand)}: ${wat}` : wat;
}

export async function toonMijnVergoeding(namens = huidigNamens()) {
  openPaneel('vergoedingscherm');
  el('vergoedingnamens').innerHTML = namensKeuzeHtml('vergoedingvoor');
  const keuze = el('vergoedingvoor');
  if (keuze) keuze.addEventListener('change', () => toonMijnVergoeding(keuze.value || null));

  const uit = await api(`/api/officials/vergoeding${namens ? `?namens=${encodeURIComponent(namens)}` : ''}`);
  const doel = el('vergoedinglijst');
  // Als coach (S34): enkel van jezelf, niet van een kind. Staat de module uit, dan antwoordt de route met een fout.
  const coach = namens ? null : await api('/api/coachvergoeding').catch(() => null);
  const coachDeel = coach?.status === 200 ? mijnCoachHtml(coach.body) : '';
  // Een coach die niet fluit: enkel zijn eigen deel.
  if (coachDeel && (uit.status !== 200 || !uit.body.maanden.length)) {
    doel.innerHTML = coachDeel;
    return;
  }
  if (uit.status !== 200) {
    doel.innerHTML = `<p class="melding fout">${veilig(uit.body?.fout ?? `Fout ${uit.status}`)}</p>`;
    return;
  }
  const b = uit.body;
  if (!b.maanden.length) {
    doel.innerHTML = '<p class="melding">Nog niets gefloten dit seizoen.</p>';
    return;
  }
  doel.innerHTML =
    (coachDeel ? `${coachDeel}<h3>Als official</h3>` : '') +
    `<p>Dit seizoen afgesloten: <b>${veilig(b.seizoen_totaal)}</b></p>` +
    b.maanden
      .map(
        (m) => `<div class="maandblok">
          <h3>${veilig(maandLabel(m.maand))} <span class="klein">${m.afgesloten ? 'afgesloten' : 'nog niet afgesloten — kan nog wijzigen'}</span></h3>
          <ul>${m.regels.map((r) => `<li>${veilig(regelTekst(r))} — ${veilig(r.bedrag)}</li>`).join('')}</ul>
          <p><b>Totaal: ${veilig(m.totaal)}</b></p>
          ${m.wedstrijden.length ? `<details><summary>Wedstrijden (${m.wedstrijden.length})</summary><ul class="klein">${m.wedstrijden
            .map((w) => `<li>${veilig(wedstrijdTekst(w))}</li>`)
            .join('')}</ul></details>` : ''}
        </div>`
      )
      .join('');
}
