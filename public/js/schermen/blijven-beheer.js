// Wie blijft er volgend seizoen (S77, 0.99.0)? Bij de ploegen van volgend seizoen: de aantallen,
// en voor de clubbeheerder de vraag zelf. Wat een lid ziet, staat in blijven.js.

import { api } from '../api.js';
import { dagTitel } from '../kaart.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig, zeg } from '../vraag.js';
import { uitslag } from './activiteiten.js';

const meervoud = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
export const BLIJFT = { ja: 'blijft', nee: 'stopt', twijfel: 'weet het nog niet', open: 'nog geen antwoord' };

/** Per speler zijn antwoord (null: nog geen). Wie de vraag niet kreeg, staat er niet in. */
export const blijfVan = (blijf) => new Map((blijf?.mensen ?? []).filter((m) => m.als === 'speler').map((m) => [m.id, m.antwoord]));

export function telAntwoorden(mensen) {
  const uit = { ja: 0, nee: 0, twijfel: 0, open: 0 };
  for (const m of mensen) uit[m.antwoord ?? 'open'] += 1;
  return uit;
}

const datumveld = (b, waarde, vroegst) => `<label>Antwoorden kan tot en met <input type="date" id="blijftot" min="${b[vroegst]}" max="${b.laatst}" value="${waarde}"></label>`;

export function blijfBeheerHtml(b, { beheren, nu }) {
  if (!b.gesteld) {
    if (!beheren) return '';
    return `<h3>Wie blijft er?</h3>
      <p class="klein">Vraag aan elke speler en elke coach of hij volgend seizoen blijft. Voor een kind kunnen ook de ouders antwoorden. Wie niet antwoordt, krijgt een week voor de laatste dag één herinnering.</p>
      <div class="blijfinstel">${datumveld(b, '', 'vroegst')} <button type="button" data-blijfdoe="stellen">Vraag stellen</button></div>`;
  }
  const tel = telAntwoorden(b.mensen);
  const cel = (mensen) => { const t = telAntwoorden(mensen); return ['ja', 'nee', 'twijfel', 'open'].map((k) => `<td>${t[k] || ''}</td>`).join(''); };
  const spelers = b.mensen.filter((m) => m.als === 'speler');
  const coaches = b.mensen.filter((m) => m.als === 'coach');
  const ploegen = nu.map((t) => ({ ...t, mensen: spelers.filter((m) => m.ploegen.includes(t.guid)) })).filter((t) => t.mensen.length);
  const namen = new Map(nu.map((t) => [t.guid, t.naam]));
  return `<h3>Wie blijft er?</h3>
    <p>${tel.ja} ${tel.ja === 1 ? 'blijft' : 'blijven'}, ${tel.nee} ${tel.nee === 1 ? 'stopt' : 'stoppen'}, ${tel.twijfel} ${tel.twijfel === 1 ? 'weet' : 'weten'} het nog niet, ${tel.open} ${tel.open === 1 ? 'antwoordde' : 'antwoordden'} niet.</p>
    <p class="klein">${b.open ? `Antwoorden kan tot en met ${veilig(dagTitel(b.tot))}.` : 'De vraag is gesloten.'}${b.herinnerd_op ? ` Laatste herinnering: ${veilig(dagTitel(b.herinnerd_op))}.` : ''}</p>
    ${beheren ? `<div class="blijfinstel">${datumveld(b, b.open ? b.tot : '', 'vandaag')} <button type="button" class="stil" data-blijfdoe="datum">${b.open ? 'Datum bewaren' : 'Weer openen'}</button>${b.open ? `${tel.open ? '<button type="button" class="stil" data-blijfdoe="herinneren">Nu herinneren</button>' : ''}<button type="button" class="stil" data-blijfdoe="sluiten">Sluiten</button>` : ''}</div>` : ''}
    ${ploegen.length ? `<details><summary>Spelers per ploeg van nu</summary><div class="breed"><table class="blijftabel"><thead><tr><th scope="col">Ploeg</th><th scope="col">Blijft</th><th scope="col">Stopt</th><th scope="col">Weet niet</th><th scope="col">Geen antwoord</th></tr></thead>
      <tbody>${ploegen.map((t) => `<tr><th scope="row">${veilig(t.naam)}</th>${cel(t.mensen)}</tr>`).join('')}</tbody></table></div></details>` : ''}
    ${coaches.length ? `<details><summary>Coaches (${coaches.length})</summary><ul class="indelinglijst">${coaches.map((c) => `<li><span><b>${veilig(c.naam)}</b> <span class="klein">${veilig(c.ploegen.map((g) => namen.get(g)).filter(Boolean).join(', '))}</span></span><span class="blijfteken" data-blijft="${c.antwoord ?? 'open'}">${BLIJFT[c.antwoord ?? 'open']}</span></li>`).join('')}</ul></details>` : ''}`;
}

const VRAAG = {
  stellen: (p, tot) => [`De vraag gaat naar ${meervoud(p.mensen, 'persoon', 'personen')}: ${meervoud(p.spelers, 'speler', 'spelers')} en ${meervoud(p.coaches, 'coach', 'coaches')}. Elk krijgt een bericht, bij een kind ook de ouders. Antwoorden kan tot en met ${dagTitel(tot)}.`, 'Vraag stellen', 'De vraag is gesteld.'],
  herinneren: (p) => [`${meervoud(p.mensen, 'persoon antwoordde', 'personen antwoordden')} nog niet, en ${p.mensen === 1 ? 'krijgt' : 'krijgen'} een herinnering. Bij een kind ook de ouders.`, 'Herinneren', 'Herinnering verstuurd.'],
};

export function koppelBlijfBeheer(laad) {
  el('blijfbeheer').addEventListener('click', async (e) => {
    const doe = e.target.closest('button')?.dataset.blijfdoe;
    if (!doe) return;
    const tot = el('blijftot').value;
    if (['stellen', 'datum'].includes(doe) && !tot) return zeg('Kies eerst een laatste dag.');
    const vraag = (extra) => api('/api/admin/indeling/vraag', 'POST', { doe, tot, ...extra }).catch(() => ({ status: 0 }));
    if (doe === 'sluiten' && !(await bevestig('De vraag nu al sluiten? Niemand kan dan nog antwoorden. De antwoorden blijven staan, en je kan ze later weer openen.', { ja: 'Sluiten' }))) return;
    let klaar = doe === 'datum' ? `Antwoorden kan tot en met ${dagTitel(tot)}.` : 'De vraag is gesloten.';
    if (VRAAG[doe]) {
      const plan = await vraag({});
      if (plan.status !== 200) return zeg(plan.body?.fout ?? 'Dat lukte niet: geen verbinding.');
      const [tekst, ja, gedaan] = VRAAG[doe](plan.body, tot);
      if (!(await bevestig(tekst, { ja }))) return;
      klaar = gedaan;
    }
    const uit = await vraag({ uitvoeren: true });
    if (uit.status !== 200) return zeg(uit.body?.fout ?? 'Dat lukte niet: geen verbinding.');
    await laad();
    toon('indelingmelding', uitslag(uit.body, klaar));
  });
}
