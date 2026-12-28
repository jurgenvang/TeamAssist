// Twee fiches van dezelfde persoon samenvoegen (S24, 0.88.0), onderaan de fiche. De fiche
// die open staat blijft; de andere gaat erin op.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig } from '../vraag.js';

const AANTAL = { ploegen: ['ploeg', 'ploegen'], rollen: ['rol', 'rollen'], familie: ['familieband', 'familiebanden'], aanwezigheden: ['aanwezigheid', 'aanwezigheden'], account: ['aanmelding', 'aanmeldingen'] };

export function vergelijkHtml({ houd, weg, velden, verhuist }) {
  const mee = Object.entries(AANTAL).filter(([k]) => verhuist[k]).map(([k, [een, meer]]) => `${verhuist[k]} ${verhuist[k] === 1 ? een : meer}`);
  const keuze = (v, wie, tekst) => `<label class="vinkje"><input type="radio" name="sv-${v.veld}" value="${wie}"${v.keuze === wie ? ' checked' : ''}> ${tekst ? veilig(tekst) : '<span class="klein">leeg laten</span>'}</label>`;
  return `<p><strong>${veilig(weg.naam)}</strong> gaat op in <strong>${veilig(houd.naam)}</strong>. ${mee.length ? `Dit verhuist mee: ${mee.join(', ')}.` : 'Er is niets te verhuizen.'}</p>
    ${velden.length ? `<p>Kies per gegeven wat blijft:</p>${velden.map((v) => `<fieldset class="keuzevak"><legend>${veilig(v.naam)}</legend>${keuze(v, 'houd', v.houd)}${keuze(v, 'weg', v.weg)}</fieldset>`).join('')}` : '<p class="klein">De gegevens zijn dezelfde.</p>'}
    <p class="klein">Dit kan je niet terugdraaien. Een agendalink van de dubbele fiche werkt daarna niet meer.</p>
    <div class="knoppenrij"><button type="button" data-voegsamen>Samenvoegen</button><button type="button" class="stil" data-niet>Annuleren</button></div>`;
}

/** @param {() => object|null} huidige  @param {(id: string, tekst: string) => void} klaar */
export function koppelSamenvoegen(huidige, klaar) {
  const vak = () => el('samenvoegvak');
  const mis = (uit) => toon('persoonmelding', `Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}.`, true);
  el('samenvoegform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const uit = await api(`/api/admin/personen?zoek=${encodeURIComponent(el('samenvoegzoek').value.trim())}`);
    if (uit.status !== 200) { mis(uit); return; }
    const treffers = uit.body.personen.filter((p) => p.id !== huidige().id);
    vak().innerHTML = treffers.length ? `<ul class="lijst-rijen koppelrijen">${treffers.map((p) => `<li><span>${veilig(`${p.voornaam} ${p.achternaam}`.trim() || p.email || 'Zonder naam')}<br><span class="klein">${
      veilig([p.geboortedatum, p.email, ...(p.ploegen ?? [])].filter(Boolean).join(', ') || 'geen gegevens')}</span></span><button type="button" class="stil" data-dubbel="${veilig(p.id)}">Dit is de dubbele</button></li>`).join('')}</ul>` : '<p class="klein">Niemand gevonden.</p>';
  });
  let weg = null;
  vak().addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (Object.hasOwn(knop.dataset, 'niet')) { vak().innerHTML = ''; return; }
    if (knop.dataset.dubbel) {
      weg = knop.dataset.dubbel;
      const uit = await api(`/api/admin/persoon/samenvoegen?houd=${encodeURIComponent(huidige().id)}&weg=${encodeURIComponent(weg)}`);
      if (uit.status !== 200) { mis(uit); return; }
      vak().innerHTML = vergelijkHtml(uit.body);
      return;
    }
    if (!Object.hasOwn(knop.dataset, 'voegsamen') || !(await bevestig('Deze twee fiches samenvoegen? Dit kan je niet terugdraaien.', { ja: 'Samenvoegen', gevaar: true }))) return;
    knop.disabled = true;
    const uit_weg = [...vak().querySelectorAll('input[value="weg"]:checked')].map((x) => x.name.slice(3));
    const uit = await api('/api/admin/persoon/samenvoegen', 'POST', { houd: huidige().id, weg, uit_weg }).catch(() => ({ status: 0 }));
    knop.disabled = false;
    if (uit.status !== 200) { mis(uit); return; }
    klaar(uit.body.id, 'De twee fiches zijn nu één.');
  });
}
