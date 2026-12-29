// Documenten en contactpersonen van de club zelf, bij Configuratie (S82, 0.97.0).

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

let info = { documenten: [], contacten: [] };

const knoppen = (soort, x) => `<span class="rijknoppen"><button type="button" class="alslink" data-clubwijzig="${soort}" data-id="${veilig(x.id)}" aria-label="${veilig(x.naam)}: wijzigen">Wijzigen</button>
  <button type="button" class="alslink" data-clubweg="${soort}" data-id="${veilig(x.id)}" aria-label="${veilig(x.naam)}: weghalen">Weghalen</button></span>`;

export function clubinfoLijstHtml({ documenten, contacten }) {
  const docs = documenten.map((d) => `<li><strong>${veilig(d.naam)}</strong>${d.voor === 'begeleiding' ? ' <span class="chip">enkel begeleiding</span>' : ''}
    <span class="klein">${veilig(d.uitleg || d.url)}</span>${knoppen('document', d)}</li>`);
  const wie = contacten.map((c) => `<li><strong>${veilig(c.waarvoor)}</strong>${c.integriteit ? ' <span class="chip">vertrouwelijk</span>' : ''}
    <span class="klein">${veilig([c.naam, c.telefoon, c.email].filter(Boolean).join(' · '))}</span>${knoppen('contact', c)}</li>`);
  const lijst = (rijen, leeg) => (rijen.length ? `<ul class="lijst-rijen clublijst">${rijen.join('')}</ul>` : `<p class="klein">${leeg}</p>`);
  return { documenten: lijst(docs, 'Nog geen eigen documenten.'), contacten: lijst(wie, 'Nog niemand ingevuld.') };
}

const vorm = (soort) => el(soort === 'document' ? 'clubdocumentvorm' : 'clubcontactvorm');

function teken() {
  const uit = clubinfoLijstHtml(info);
  el('clubdocumenten').innerHTML = uit.documenten;
  el('clubcontacten').innerHTML = uit.contacten;
}

export async function laadClubinfo() {
  const uit = await api('/api/admin/clubinfo');
  if (uit.status !== 200) return;
  info = uit.body;
  teken();
}

/** Vult het formulier, of maakt het leeg voor een nieuwe. */
function zetVorm(soort, x = null) {
  const f = vorm(soort);
  for (const v of f.querySelectorAll('[data-veld]')) {
    if (v.type === 'checkbox') v.checked = Boolean(x?.[v.dataset.veld]);
    else v.value = x?.[v.dataset.veld] ?? (v.tagName === 'SELECT' ? 'iedereen' : '');
  }
  f.dataset.id = x?.id ?? '';
  f.querySelector('button[type="submit"]').textContent = x ? 'Wijziging bewaren' : 'Toevoegen';
  f.querySelector('[data-nietwijzigen]').hidden = !x;
}

async function bewaar(e) {
  e.preventDefault();
  const f = e.target;
  const soort = f.dataset.soort;
  const knop = f.querySelector('button[type="submit"]');
  const velden = Object.fromEntries([...f.querySelectorAll('[data-veld]')].map((v) => [v.dataset.veld, v.type === 'checkbox' ? v.checked : v.value]));
  knop.disabled = true;
  const uit = await api('/api/admin/clubinfo', 'POST', { soort, id: f.dataset.id || undefined, ...velden });
  knop.disabled = false;
  if (uit.status !== 200) return toon(`club${soort}melding`, `Niet bewaard: ${uit.body?.fout ?? 'probeer opnieuw'}`, true);
  zetVorm(soort);
  await laadClubinfo();
  toon(`club${soort}melding`, 'Bewaard.');
}

export function koppelClubinfo() {
  for (const soort of ['document', 'contact']) {
    vorm(soort).addEventListener('submit', bewaar);
    vorm(soort).querySelector('[data-nietwijzigen]').addEventListener('click', () => zetVorm(soort));
  }
  el('clubinfoblok').addEventListener('click', async (e) => {
    const k = e.target.closest('[data-clubwijzig], [data-clubweg]');
    if (!k) return;
    const soort = k.dataset.clubwijzig ?? k.dataset.clubweg;
    const x = info[soort === 'document' ? 'documenten' : 'contacten'].find((y) => y.id === k.dataset.id);
    if (!x) return;
    if (k.dataset.clubwijzig) {
      zetVorm(soort, x);
      vorm(soort).querySelector('[data-veld]').focus();
      return;
    }
    if (!(await bevestig(`${x.naam} weghalen? Leden zien dit dan niet meer.`))) return;
    const uit = await api('/api/admin/clubinfo/weghalen', 'POST', { soort, id: x.id });
    if (uit.status !== 200) return toon(`club${soort}melding`, `Niet weggehaald: ${uit.body?.fout ?? 'probeer opnieuw'}`, true);
    // Wat net weg is, mag niet nog als wijziging openstaan.
    if (vorm(soort).dataset.id === x.id) zetVorm(soort);
    await laadClubinfo();
    toon(`club${soort}melding`, 'Weggehaald.');
  });
}
