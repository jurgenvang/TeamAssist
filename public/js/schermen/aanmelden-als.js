// Aanmelden als iemand anders (T12, 0.51.0).
//
// De keuze zit in api.js en geldt voor dit venster, tot je afmeldt. De
// beveiliging zit aan de andere kant: de backend kijkt de keuze bij elk verzoek
// na.

import { api, alsKeuze, bewaarAls, testrol } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { dagTijd } from './meekijken.js';

/** Moet er eerst gekozen worden? Niet tijdens *Kijken als …*. */
export function moetKiezen(gegevens) {
  return gegevens.aanmelden_als?.aan === true && !alsKeuze() && !testrol();
}

export function toonAlsbalk(gegevens) {
  const bezig = gegevens.aanmelden_als?.bezig === true;
  el('alsbalk').hidden = !bezig;
  // De platformbeheerder die meekijkt (0.86.0) koos dat niet zelf, en kan niets wijzigen.
  const tot = gegevens.meekijken_tot;
  el('alsstop').hidden = Boolean(tot);
  if (bezig) {
    const naam = `${gegevens.persoon.voornaam} ${gegevens.persoon.achternaam}`.trim();
    if (tot) {
      el('alsbalktekst').textContent = `Je kijkt mee met ${naam}, tot ${dagTijd(tot)}. Wijzigen kan niet. Wat je opent, weet de club.`;
      return;
    }
    el('alsbalktekst').textContent = `Je bent aangemeld als ${naam}. Wat je wijzigt, is echt; anderen krijgen er geen bericht van.`;
  }
}

function kies(keuze) {
  bewaarAls(keuze);
  location.reload();
}

const knop = (p) =>
  `<li><button type="button" class="stil" data-als="${veilig(p.id)}"><strong>${veilig(p.naam)}</strong>` +
  `<span class="klein">${veilig(p.rollen.join(', ') || 'geen rol')}</span></button></li>`;

async function haal(zoek = '') {
  const uit = await api(`/api/mij/als?zoek=${encodeURIComponent(zoek)}`);
  if (uit.status !== 200) {
    toon('alsmelding', `Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
    return;
  }
  el('alsmelding').hidden = true;
  const { testpersoon, personen } = uit.body;
  el('alstest').innerHTML = testpersoon ? knop(testpersoon) : '';
  el('alstestinstellen').textContent = testpersoon ? 'Testpersoon instellen' : 'Testpersoon maken';
  el('alslijst').innerHTML = personen.map(knop).join('');
  el('alsniemand').hidden = zoek.length < 2 || personen.length > 0;
}

export async function toonAlsKeuze() {
  el('aanmelden').hidden = true;
  el('app').hidden = true;
  el('alskeuze').hidden = false;
  await haal();
}

/** De schakelaar bij Mijn voorkeuren, enkel voor wie het mag. */
export function toonAlsSchakelaar(stand) {
  el('alsblok').hidden = stand?.mogelijk !== true;
  el('alsaan').checked = stand?.aan === true;
  el('alsschakelmelding').hidden = true;
}

/** @param {{naSchakelen: (aan: boolean) => void}} doe */
export function koppelAanmeldenAls({ naSchakelen }) {
  el('alszelf').addEventListener('click', () => kies({ zelf: true }));
  el('alszoekform').addEventListener('submit', (e) => {
    e.preventDefault();
    haal(el('alszoek').value.trim());
  });
  el('alskeuze').addEventListener('click', async (e) => {
    const id = e.target.closest('[data-als]')?.dataset.als;
    if (!id) return;
    const uit = await api('/api/mij/als', 'POST', { persoon_id: id });
    if (uit.status !== 200) return toon('alsmelding', `Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
    kies({ id });
  });
  // De fiche van de testpersoon staat in de app zelf: daar krijgt hij zijn
  // rollen en ploegen, zoals iedereen.
  el('alstestinstellen').addEventListener('click', async () => {
    const uit = await api('/api/mij/als/testpersoon', 'POST', {});
    if (uit.status !== 200) return toon('alsmelding', `Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
    kies({ zelf: true, fiche: uit.body.id });
  });
  for (const id of ['alsstop', 'naammenu-als']) el(id).addEventListener('click', () => kies(null));
  el('alsaan').addEventListener('change', async () => {
    const aan = el('alsaan').checked;
    const uit = await api('/api/mij/als/schakelaar', 'POST', { aan });
    if (uit.status !== 200) {
      el('alsaan').checked = !aan;
      return toon('alsschakelmelding', `Dat lukte niet: ${uit.body?.fout ?? uit.status}`, true);
    }
    toon('alsschakelmelding', aan ? 'Bewaard. Kies een profiel via Aanmelden als … in het menu.' : 'Bewaard.');
    naSchakelen(aan);
  });
}
