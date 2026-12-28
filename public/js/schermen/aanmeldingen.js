// Wie raakt niet binnen? (0.68.0) Bij Personen: een onbekend adres aan een lid koppelen.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

const dag = (t) => new Date(`${t.replace(' ', 'T')}Z`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' });

export function keuzesHtml(personen) {
  return personen.map((p) => `<li><span>${veilig(p.naam)}<br><span class="klein">${p.email ? `heeft nu ${veilig(p.email)}` : 'nog geen adres'}</span></span>` +
    `<button type="button" class="stil" data-koppel="${veilig(p.id)}" data-naam="${veilig(p.naam)}" data-vorig="${veilig(p.email ?? '')}">Koppelen</button></li>`).join('');
}

function rijHtml(a) {
  const kop = `<strong>${veilig(a.naam || a.email)}</strong>${a.naam ? `<br>${veilig(a.email)}` : ''}` +
    `<br><span class="klein">${a.naam ? 'vroeg hulp' : 'meldde zich aan zonder hulp te vragen'}, laatst op ${dag(a.laatst)}${a.bevestigd ? ' · adres bevestigd' : ''}</span>`;
  const weg = '<button type="button" class="alslink" data-weg>Uit de lijst halen</button>';
  if (a.gekend) {
    const uitleg = a.gekend.actief
      ? `Dit adres staat al bij ${veilig(a.gekend.naam)}. Aanmelden kan. Laat eerst bij ongewenste mail kijken.`
      : `Dit adres hoort bij ${veilig(a.gekend.naam)}, en die staat op te verwijderen.`;
    return `<li data-email="${veilig(a.email)}">${kop}<p class="klein">${uitleg}</p>${weg}</li>`;
  }
  return `<li data-email="${veilig(a.email)}">${kop}
    <form class="aanmeldzoek"><input type="text" value="${veilig(a.naam ?? '')}" placeholder="naam van het lid" aria-label="Lid zoeken voor ${veilig(a.email)}"><button type="submit" class="stil">Lid zoeken</button></form>
    <ul class="lijst-rijen" data-keuzes>${keuzesHtml(a.voorstellen)}</ul>
    <p class="klein" data-uitleg>${a.voorstellen.length ? '' : 'Geen lid met precies deze naam. Zoek op een deel ervan.'}</p>${weg}</li>`;
}

export function aanmeldingenHtml(lijst) {
  if (!lijst.length) return '<p class="klein">Niemand vroeg hulp.</p>';
  return `<ul class="aanmeldingen">${lijst.map(rijHtml).join('')}</ul>`;
}

export async function laadAanmeldingen() {
  const uit = await api('/api/admin/aanmeldingen');
  if (uit.status !== 200) return toon('aanmeldingenmelding', `Laden lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  const lijst = uit.body.aanmeldingen;
  el('aanmeldingentitel').textContent = `Wie raakt niet binnen?${lijst.length ? ` (${lijst.length})` : ''}`;
  el('aanmeldingenlijst').innerHTML = aanmeldingenHtml(lijst);
}

async function zoek(rij) {
  const uit = await api(`/api/admin/personen?zoek=${encodeURIComponent(rij.querySelector('input').value.trim())}`);
  const gevonden = (uit.body?.personen ?? []).filter((p) => p.actief);
  rij.querySelector('[data-keuzes]').innerHTML = keuzesHtml(gevonden.map((p) => ({ id: p.id, naam: `${p.voornaam} ${p.achternaam}`.trim(), email: p.email })));
  rij.querySelector('[data-uitleg]').textContent = uit.status !== 200 ? uit.body?.fout ?? `Fout ${uit.status}`
    : !gevonden.length ? 'Niemand gevonden. Een ouder die nog niet in de app staat, voeg je toe met Persoon toevoegen.'
      : uit.body.meer ? 'Er zijn er nog meer. Verfijn je zoekterm.' : '';
}

async function koppel(email, knop) {
  const { koppel: persoon_id, naam, vorig } = knop.dataset;
  const vraag = `${email} koppelen aan ${naam}?\n\nWie dit adres heeft, ziet daarna alles van ${naam}. Ben je zeker dat het klopt? Bel anders eerst.` +
    (vorig ? `\n\nHet oude adres ${vorig} werkt dan niet meer.` : '');
  if (!(await bevestig(vraag))) return;
  knop.disabled = true;
  const uit = await api('/api/admin/aanmeldingen/koppelen', 'POST', { email, persoon_id, vorig: vorig || null });
  if (uit.status !== 200) {
    knop.disabled = false;
    return toon('aanmeldingenmelding', `Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  }
  await laadAanmeldingen();
  toon('aanmeldingenmelding', `${naam} kan zich nu aanmelden met ${email}. ${uit.body.bericht ? 'Er vertrok een mail.' : uit.body.later ? 'De mail vertrekt later: de daggrens is bereikt.' : 'Er vertrok geen mail: laat het zelf weten.'}`);
}

async function haalWeg(email) {
  if (!(await bevestig(`${email} uit de lijst halen? Aan de leden verandert er niets.`, { ja: 'Weghalen' }))) return;
  const uit = await api('/api/admin/aanmeldingen/weg', 'POST', { email });
  await laadAanmeldingen();
  toon('aanmeldingenmelding', uit.status === 200 ? 'Uit de lijst gehaald.' : `Dat lukte niet: ${uit.body?.fout ?? uit.status}`, uit.status !== 200);
}

export function koppelAanmeldingen() {
  const lijst = el('aanmeldingenlijst');
  lijst.addEventListener('submit', (e) => { e.preventDefault(); zoek(e.target.closest('[data-email]')); });
  lijst.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    const email = knop?.closest('[data-email]')?.dataset.email;
    if (!email) return;
    if (knop.dataset.koppel) koppel(email, knop);
    else if (Object.hasOwn(knop.dataset, 'weg')) haalWeg(email);
  });
}
