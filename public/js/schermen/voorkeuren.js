// Mijn voorkeuren: dark mode en het communicatiekanaal.
//
// De donkere modus wordt op twee plaatsen bewaard: in localStorage voor de
// allereerste weergave (vóór /api/mij ooit geantwoord heeft, om een zichtbare
// flits van het verkeerde kleurenschema te vermijden), en in de databank als
// echte bron van waarheid — zodat de voorkeur meereist naar een ander
// toestel. Bij een verschil wint de databank; localStorage is enkel een
// snelle eerste gok.

import { zetTaal } from '../taal.js';
import { openPaneel } from '../paneel.js';
import { alsKeuze, api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { toonMeldingenstatus } from './meldingen.js';
import { toonMeelezen } from './meelezen.js';
import { koppelHeenEnTerug, toonHeenEnTerug } from './heenenterug.js';
import { koppelSleutels, sluitSleutels } from './sleutels.js';

const OPSLAG_MODUS = 'teamassist.donkere_modus';

/** Zet het kleurenschema toe, vóór of los van het aanmelden. */
export function pasDonkereModusToe(modus) {
  const gekozen = modus ?? localStorage.getItem(OPSLAG_MODUS) ?? 'systeem';
  document.documentElement.dataset.modus = gekozen;
  // Het stuk naast het uur en de batterij van het toestel volgt de pagina (0.71.0).
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--achtergrond').trim() || '#ffffff');
}

export function bewaarLokaleModus(modus) {
  try {
    localStorage.setItem(OPSLAG_MODUS, modus);
  } catch {
    // Geen opslag beschikbaar (privénavigatie e.d.) — de databank blijft de
    // bron van waarheid, dit is enkel een sneller eerste beeld.
  }
}

// Wie er aangemeld is, zoals /api/mij hem gaf. Een bewaarde keuze komt hier
// terug in: tot 0.59.0 toonde het scherm na heropenen weer de oude waarde.
let ik = null;

export function toonVoorkeuren(persoon) {
  ik = persoon;
  vulKeuzes();
  for (const id of ['voorkeurkanaalmelding', 'voorkeurmodusmelding', 'voorkeurtaalmelding']) el(id).hidden = true;
  openPaneel('voorkeuren');
  toonMeldingenstatus();
  // Wie als iemand anders werkt, stelt voor die persoon niets in op zijn eigen toestel.
  sluitSleutels(!alsKeuze()?.id);
  toonMeelezen();
  toonHeenEnTerug();
}

function vulKeuzes() {
  el('voorkeurmodus').value = ik.donkere_modus ?? 'systeem';
  el('voorkeurkanaal').value = ik.kanaal_voorkeur ?? 'mail';
  el('voorkeurtaal').value = el('topbalktaalkeuze').value = ik.taal ?? 'nl';
  el('topbalktaalkort').textContent = (ik.taal ?? 'nl').toUpperCase();
}

/** De taal in de kopbalk (S99, 0.102.0). Niet voor wie als iemand anders werkt: het is zijn taal niet. */
export function toonTaalInBalk(persoon, tonen) {
  ik = persoon;
  vulKeuzes();
  el('topbalktaal').hidden = !tonen;
}

/**
 * Kiezen is bewaren (0.60.0), zoals bij de tabbladen en Mijn club. Er stond één
 * knop Bewaren voor twee van de tien keuzes op dit scherm; wie de andere
 * wijzigde, wist niet of hij die ook nodig had. Lukt het niet, dan springt de
 * keuze terug: wat er staat, is wat er bewaard is.
 */
async function bewaar(veld, waarde, melding) {
  const uit = await api('/api/mij/voorkeuren', 'POST', { [veld]: waarde });
  if (uit.status !== 200) {
    vulKeuzes();
    toon(melding, `Dat lukte niet: ${uit.body?.fout}`, true);
    return false;
  }
  ik[veld] = waarde;
  vulKeuzes(); // De taal staat op twee plaatsen.
  toon(melding, 'Bewaard.');
  return true;
}

export function koppelVoorkeuren({ ververs } = {}) {
  koppelSleutels();
  koppelHeenEnTerug(ververs);
  el('voorkeurkanaal').addEventListener('change', () => bewaar('kanaal_voorkeur', el('voorkeurkanaal').value, 'voorkeurkanaalmelding'));
  el('voorkeurmodus').addEventListener('change', async () => {
    const modus = el('voorkeurmodus').value;
    if (!(await bewaar('donkere_modus', modus, 'voorkeurmodusmelding'))) return;
    pasDonkereModusToe(modus);
    bewaarLokaleModus(modus);
  });
  for (const id of ['voorkeurtaal', 'topbalktaalkeuze']) {
    el(id).addEventListener('change', async () => {
      const taal = el(id).value;
      if (await bewaar('taal', taal, 'voorkeurtaalmelding')) await zetTaal(taal);
    });
  }
}

/**
 * De tabbladen aan en uit (0.42.0). `tabs` zijn enkel die waar iemand recht
 * op heeft; een vinkje dat aangaat, toont het tabblad meteen weer.
 */
export function toonTabbladkeuze(tabs, verborgen, naBewaren) {
  el('tabbladenblok').hidden = tabs.length === 0;
  el('tabbladenmelding').hidden = true;
  el('tabbladenkeuze').innerHTML = tabs
    .map((t) => `<label class="vinkje"><input type="checkbox" data-tab="${t.id}" ${verborgen.includes(t.id) ? '' : 'checked'}> ${veilig(t.naam)}</label>`)
    .join('');
  for (const vak of el('tabbladenkeuze').querySelectorAll('[data-tab]')) {
    vak.addEventListener('change', async () => {
      const uitgevinkt = [...el('tabbladenkeuze').querySelectorAll('[data-tab]')].filter((v) => !v.checked).map((v) => v.dataset.tab);
      // Een tabblad waar iemand geen recht op heeft, staat hier niet, maar
      // kan wel verborgen zijn (bv. Regio voor wie later YOADM wordt): dat
      // blijft zoals het was.
      const nietGetoond = verborgen.filter((id) => !tabs.some((t) => t.id === id));
      const nieuw = [...nietGetoond, ...uitgevinkt];
      const uit = await api('/api/mij/voorkeuren', 'POST', { verborgen_tabs: nieuw });
      if (uit.status !== 200) {
        toon('tabbladenmelding', `Dat lukte niet: ${uit.body?.fout}`, true);
        return;
      }
      verborgen = uit.body.verborgen_tabs;
      naBewaren(verborgen);
    });
  }
}
