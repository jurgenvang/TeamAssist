// Een bericht van de coach aan zijn ploeg (0.70.0), het deel Bericht van een ploeg.
//
// Twee stappen, zoals bij een training afgelasten: eerst zien wie het krijgt en
// hoe het eruitziet, dan pas versturen.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { momentTekst } from '../kaart.js';

const meervoud = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const GROEPEN = [['iedereen', 'De hele ploeg'], ['spelers', 'Enkel de spelers'], ['begeleiding', 'Enkel de begeleiding']];

export function formulier(v = {}) {
  return `<label class="veld"><span>Aan</span><select data-veld="groep">${GROEPEN.map(([k, t]) => `<option value="${k}"${v.groep === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="veld"><span>Onderwerp</span><input type="text" data-veld="onderwerp" maxlength="80" value="${veilig(v.onderwerp ?? '')}"></label>
    <label class="veld"><span>Bericht</span><textarea data-veld="tekst" rows="6" maxlength="1500">${veilig(v.tekst ?? '')}</textarea></label>
    <label class="vinkregel"><input type="checkbox" data-veld="dringend"${v.dringend ? ' checked' : ''}> Dit is dringend</label>
    <p class="klein">Er kan maar een aantal mails per dag weg. Een dringend bericht gaat voor. Gaat een training niet door, gebruik dan <b>Afgelasten of verplaatsen</b> bij Programma.</p>
    <p class="gaat-niet-door" data-berichtfout hidden></p>
    <div class="knoppen"><button type="button" data-bekijk>Bekijken</button></div>
    <p class="klein">Je ziet eerst wie het krijgt. Er vertrekt nog niets.</p>`;
}

export function voorbeeld(p) {
  const { spelers, begeleiding, ouders, onbereikbaar } = p.ontvangers;
  const wie = [
    spelers.length ? meervoud(spelers.length, 'speler', 'spelers') : '',
    begeleiding.length ? meervoud(begeleiding.length, 'begeleider', 'begeleiders') : '',
    ouders ? meervoud(ouders, 'ouder die meeleest', 'ouders die meelezen') : '',
  ].filter(Boolean).join(', ');
  return `<p><b>Bericht aan:</b> ${wie}</p>
    <details><summary>Namen</summary><p class="klein">${veilig([...spelers, ...begeleiding].join(', '))}</p></details>
    ${onbereikbaar.length ? `<p class="botsing">Krijgt geen mail, want er is geen adres: ${veilig(onbereikbaar.join(', '))}.</p>` : ''}
    ${p.later ? `<p class="botsing">Er kunnen vandaag niet genoeg mails meer weg: een deel vertrekt later. In de app staat het bericht meteen.${p.dringend ? '' : ' Kan het niet wachten, ga dan terug en vink <b>Dit is dringend</b> aan.'}</p>` : ''}
    ${p.antwoord_aan ? `<p class="klein">Wie op de mail antwoordt, schrijft naar jou: ${veilig(p.antwoord_aan)}. De ploeg ziet dat adres dus.</p>` : ''}
    <div class="bericht"><b>${veilig(p.bericht.onderwerp)}</b>\n${veilig(p.bericht.inhoud)}</div>
    <p class="gaat-niet-door" data-berichtfout hidden></p>
    <div class="knoppen">
      <button type="button" data-verstuur>Versturen</button>
      <button type="button" class="stil" data-terug>Terug</button>
    </div>`;
}

/** Wat er al naar de ploeg vertrok (S57, 0.93.0): nalezen, en opnieuw gebruiken. */
export function vorigeHtml(berichten) {
  if (!berichten.length) return '';
  return `<details class="vorige-berichten"><summary>Verstuurd dit seizoen <span class="aantal">${berichten.length}</span></summary>${berichten.map((b) => `<details class="vorig-bericht">
      <summary><span translate="no">${veilig(b.onderwerp)}</span> <span class="klein">${veilig(momentTekst(b.verstuurd))}</span></summary>
      <div class="bericht" translate="no">${veilig(b.tekst)}</div>
      <p class="klein">${(GROEPEN.find(([k]) => k === b.groep) ?? GROEPEN[0])[1]}: ${meervoud(b.ontvangers, 'persoon', 'personen')}${b.wie ? ` · <span translate="no">${veilig(b.wie)}</span>` : ''}</p>
      <div class="knoppen"><button type="button" class="stil" data-opnieuw="${Number(b.id)}">Opnieuw gebruiken</button></div>
    </details>`).join('')}</details>`;
}

/** Wat er gebeurd is, als één zin. */
export function uitslag({ berichten: b }) {
  if (b.omgeleid) return 'Het bericht ging naar het testadres, niet naar de mensen zelf.';
  if (b.reden === 'modus uit') return 'De club verstuurt nog geen berichten. Er is niets vertrokken.';
  const delen = [];
  if (b.verstuurd) delen.push(`${meervoud(b.verstuurd, 'persoon is', 'personen zijn')} verwittigd.`);
  if (b.uitgesteld) delen.push(`Bij ${meervoud(b.uitgesteld, 'persoon', 'personen')} vertrekt een mail later, want de daggrens is bereikt.`);
  if (b.niet) delen.push(`${meervoud(b.niet, 'persoon kreeg', 'personen kregen')} geen bericht${b.reden ? ` (${b.reden})` : ''}${b.namen?.length ? `: ${b.namen.join(', ')}` : ''}.`);
  return delen.join(' ');
}

/** Een leeg formulier voor deze ploeg. */
export function toonBericht(team) {
  const vak = el('ploegbericht');
  let gevraagd = { groep: 'iedereen' };
  let vorige = [];
  const teken = () => { vak.innerHTML = formulier(gevraagd) + vorigeHtml(vorige); };
  const haalVorige = async () => {
    const uit = await api(`/api/admin/ploeg/berichten?team=${encodeURIComponent(team)}`);
    vorige = uit.body?.berichten ?? [];
    // Enkel de lijst: wie al aan het typen is, mag niets kwijtraken.
    vak.querySelector('.vorige-berichten')?.remove();
    if (vak.dataset.team === team && vak.querySelector('[data-bekijk]')) vak.insertAdjacentHTML('beforeend', vorigeHtml(vorige));
  };
  const meld = (tekst) => {
    const p = vak.querySelector('[data-berichtfout]');
    p.textContent = tekst;
    p.hidden = false;
  };
  const stuur = (uitvoeren) => api('/api/admin/ploeg/bericht', 'POST', { ...gevraagd, team, uitvoeren });
  vak.onclick = async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return undefined;
    if ('terug' in knop.dataset) teken();
    else if ('nieuw' in knop.dataset) toonBericht(team);
    else if (knop.dataset.opnieuw) {
      const b = vorige.find((x) => x.id === Number(knop.dataset.opnieuw));
      gevraagd = { groep: b.groep, onderwerp: b.onderwerp, tekst: b.tekst, dringend: b.dringend };
      teken();
      vak.querySelector('[data-veld="onderwerp"]').focus();
    }
    else {
      const uitvoeren = 'verstuur' in knop.dataset;
      if (!uitvoeren) {
        gevraagd = {};
        for (const v of vak.querySelectorAll('[data-veld]')) gevraagd[v.dataset.veld] = v.type === 'checkbox' ? v.checked : v.value;
      }
      // Meteen uit: twee keer tikken mag geen twee berichten geven.
      for (const k of vak.querySelectorAll('button')) k.disabled = true;
      const uit = await stuur(uitvoeren);
      if (!knop.isConnected) return undefined; // intussen een andere ploeg
      if (uit.status !== 200) {
        for (const k of vak.querySelectorAll('button')) k.disabled = false;
        return meld(`Dat lukte niet: ${uit.body?.fout ?? uit.status}.`);
      }
      vak.innerHTML = uitvoeren
        ? `<p class="melding">${veilig(uitslag(uit.body))}</p><div class="knoppen"><button type="button" class="stil" data-nieuw>Nog een bericht</button></div>`
        : voorbeeld(uit.body);
    }
    return undefined;
  };
  vak.dataset.team = team;
  teken();
  haalVorige();
}
