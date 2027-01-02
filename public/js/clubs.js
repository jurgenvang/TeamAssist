// Een club kiezen bij *Lid bij een andere club* (S117, S129), voor Mijn gegevens en voor de fiche.
//
// Alle clubs van de bond, een driehonderdtal. Een gewone keuzelijst is dan te lang, en een
// <datalist> toont op een iPhone maar een paar namen: daarom een eigen lijstje onder het vak, op
// naam of gemeente. Een naam die er niet bij staat, tik je gewoon in.

import { api } from './api.js';
import { el, veilig } from './hulp.js';

export const TOON_MAX = 8;
let bezig = null;

/** Lukt het niet, dan tik je de naam gewoon in: een foutmelding helpt dan niemand. */
function clubs() {
  bezig ??= api('/api/mij/clubs').then(({ status, body }) => (status === 200 ? body.lijst : Promise.reject(new Error('geen lijst')))).catch(() => { bezig = null; return []; });
  return bezig;
}

const plat = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Zuiver: de clubs waarin elk getikt woord voorkomt. Wie met de tekst begint, staat eerst. */
export function zoekClubs(lijst, tekst) {
  const vraag = plat(tekst);
  if (vraag.length < 2) return [];
  const woorden = vraag.split(' ');
  const treffers = lijst.filter((c) => { const t = plat(`${c.naam} ${c.plaats ?? ''}`); return woorden.every((w) => t.includes(w)); });
  const eerst = (c) => (plat(c.naam).startsWith(vraag) ? 0 : 1);
  return treffers.sort((a, b) => eerst(a) - eerst(b));
}

/** Het lijstje onder het vak `vak`. Kiezen vult de naam in. */
export function koppelClubkeuze(vakId, lijstId) {
  const vak = el(vakId);
  const lijst = el(lijstId);
  const sluit = () => { lijst.hidden = true; lijst.innerHTML = ''; };
  const toonLijst = async () => {
    const alle = await clubs();
    const treffers = zoekClubs(alle, vak.value);
    // Staat de naam er al volledig, dan is er niets meer te kiezen.
    if (!treffers.length || treffers.some((c) => c.naam === vak.value.trim())) return sluit();
    lijst.innerHTML = treffers.slice(0, TOON_MAX).map((c) => `<li><button type="button" class="stil" data-club="${veilig(c.naam)}">${veilig(c.naam)}${c.plaats ? ` <span class="klein">${veilig(c.plaats)}</span>` : ''}</button></li>`).join('')
      + (treffers.length > TOON_MAX ? `<li class="klein">+ ${treffers.length - TOON_MAX}</li>` : '');
    lijst.hidden = false;
  };
  // Bij het openen enkel vast ophalen: op een traag toestel komt 'toggle' soms pas na de eerste letters,
  // en dan mag het lijstje niet weer dicht.
  const deel = vak.closest('details');
  deel.addEventListener('toggle', () => (deel.open ? clubs() : sluit()));
  vak.addEventListener('input', toonLijst);
  lijst.addEventListener('click', (e) => {
    const naam = e.target.closest('[data-club]')?.dataset.club;
    if (naam === undefined) return;
    vak.value = naam;
    sluit();
  });
}
