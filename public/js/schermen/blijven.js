// Blijf je volgend seizoen (S77, 0.99.0)?
//
// Voor een lid: één vraag op het Overzicht, per persoon in het gezin en per rol. Bovenaan
// zolang er iemand niet antwoordde; daarna één regel onderaan, met Wijzigen tot de laatste dag.
// Wat de club ervan ziet, staat in blijven-beheer.js.

import { api } from '../api.js';
import { dagTitel } from '../kaart.js';
import { el, toon, veilig } from '../hulp.js';

const ANDER = { ja: 'blijft', nee: 'stopt', twijfel: 'weet het nog niet' };
const IK = { ja: 'Je blijft', nee: 'Je stopt', twijfel: 'Je weet het nog niet' };

const staat = { blijf: null, wijzig: false };

const knop = (w, waarde, tekst) => `<button type="button" class="keuze" data-keuze="${waarde}" data-blijf="${veilig(w.id)}" data-als="${w.als}" aria-pressed="${w.antwoord === waarde}">${tekst}</button>`;

/** De vraag met drie knoppen, voor iedereen in het gezin die ze krijgt. */
export function blijfHtml(b) {
  return `<p class="klein">Zo weet de club op tijd hoeveel ploegen ze kan maken. Wijzigen kan tot en met ${veilig(dagTitel(b.tot))}. Van de club zien enkel de beheerders en de coördinatoren je antwoord.</p>
    ${b.wie.map((w, i) => `<div class="blijfrij" role="group" aria-labelledby="blijfwie${i}">
      <p id="blijfwie${i}">${w.ik ? '<b>Jij</b>' : `<b translate="no">${veilig(w.naam)}</b>`} <span class="klein">${w.als === 'coach' ? 'als coach' : 'als speler'}</span></p>
      <div class="blijfknoppen">${knop(w, 'ja', w.ik ? 'Ik blijf' : 'Blijft')}${knop(w, 'nee', w.ik ? 'Ik stop' : 'Stopt')}${knop(w, 'twijfel', 'Weet het nog niet')}</div>
    </div>`).join('')}`;
}

/** Eens iedereen antwoordde: één regel per persoon. */
export function blijfKlaarHtml(b) {
  return `<h2>Blijf je volgend seizoen?</h2>${b.wie.map((w) => `<p>${w.ik ? IK[w.antwoord] : `<b translate="no">${veilig(w.naam)}</b> <span>${ANDER[w.antwoord]}</span>`} <span class="klein">${w.als === 'coach' ? 'als coach' : 'als speler'}</span></p>`).join('')}
    <p><button type="button" class="alslink" id="blijfwijzig">Wijzigen</button> <span class="klein">Dat kan tot en met ${veilig(dagTitel(b.tot))}.</span></p>`;
}

function teken() {
  const b = staat.blijf;
  const vraagt = Boolean(b) && (staat.wijzig || b.wie.some((w) => !w.antwoord));
  el('blijfvraag').hidden = !vraagt;
  el('blijflijst').innerHTML = vraagt ? blijfHtml(b) : '';
  el('blijfklaar').hidden = !b || vraagt;
  el('blijfklaar').innerHTML = b && !vraagt ? blijfKlaarHtml(b) : '';
}

/** Met wat /api/mij/agenda geeft; null als er geen vraag open staat. */
export function toonBlijf(blijf) {
  staat.blijf = blijf ?? null;
  teken();
}

export function koppelBlijven() {
  el('blijflijst').addEventListener('click', async (e) => {
    const k = e.target.closest('[data-blijf]');
    if (!k) return;
    const { blijf: id, als, keuze } = k.dataset;
    const w = staat.blijf.wie.find((x) => x.id === id && x.als === als);
    if (w.antwoord === keuze) return;
    const uit = await api('/api/mij/blijf', 'POST', { persoon_id: id, als, antwoord: keuze }).catch(() => ({ status: 0 }));
    if (uit.status !== 200) return toon('blijfmelding', uit.body?.fout ?? 'Bewaren lukte niet: geen verbinding.', true);
    w.antwoord = keuze;
    // Blijft staan tot je weggaat: anders verdwijnt de vraag onder je vinger, ook bij een vergissing.
    staat.wijzig = true;
    teken();
    toon('blijfmelding', staat.blijf.wie.every((x) => x.antwoord) ? 'Bewaard. Bedankt voor je antwoord.' : 'Bewaard.');
    el('blijflijst').querySelector(`[data-blijf="${CSS.escape(id)}"][data-als="${als}"][data-keuze="${keuze}"]`)?.focus({ preventScroll: true });
  });
  el('blijfklaar').addEventListener('click', (e) => {
    if (e.target.id !== 'blijfwijzig') return;
    staat.wijzig = true;
    el('blijfmelding').hidden = true;
    teken();
    el('blijfvraag').scrollIntoView({ block: 'start' });
    el('blijfkop').focus({ preventScroll: true });
  });
}
