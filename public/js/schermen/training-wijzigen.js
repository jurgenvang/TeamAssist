// Eén training afgelasten, verplaatsen of toch laten doorgaan (0.56.0).
//
// Sinds 0.83.0 ook een losse training toevoegen: hetzelfde vak, zonder kaart.
//
// Het vak staat onder de kaart van de training zelf, zodat je blijft zien
// waarover het gaat. Twee stappen: eerst bekijken wat er verandert en wie
// bericht krijgt, dan pas uitvoeren. Wie na het bekijken nog iets aanpast,
// moet opnieuw bekijken: het voorbeeld vervangt het formulier.

import { api } from '../api.js';
import { veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';

const meervoud = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const moment = (m) => `${dagTitel(m.datum)}, ${m.begin}–${m.einde}${m.plaats ? `, ${m.plaats}` : ''}`;

/** Het formulier. Zuiver, zodat het zonder browser te testen is. */
export function formulier(t, zalen, vandaag = '', nieuw = false) {
  const opties = zalen.map((z) => `<option value="${veilig(z.id)}"${z.id === t.zaal_id ? ' selected' : ''}>${veilig(z.naam)}</option>`).join('');
  const afgelast = t.status === 'afgelast';
  // Een zaal die niet meer gebruikt wordt, staat niet in de lijst. Dan niet stil
  // de eerste zaal kiezen, maar een plaats vragen.
  const inLijst = zalen.some((z) => z.id === t.zaal_id);
  return `<div class="velden">
      <label>Dag <input type="date" data-veld="datum" value="${veilig(t.datum)}" min="${veilig(vandaag)}"></label>
      <label>Van <input type="time" data-veld="begin" value="${veilig(t.begin)}"></label>
      <label>Tot <input type="time" data-veld="einde" value="${veilig(t.einde)}"></label>
      <label>Zaal <select data-veld="zaal_id">${opties}<option value=""${inLijst ? '' : ' selected'}>— andere plaats —</option></select></label>
      <label data-vrij${inLijst ? ' hidden' : ''}>Plaats <input type="text" data-veld="locatie_tekst" maxlength="200" value="${veilig(t.locatie_tekst ?? (inLijst ? '' : t.zaal ?? ''))}"></label>
      <label>Reden (niet verplicht) <input type="text" data-veld="reden" maxlength="200"></label>
    </div>
    ${nieuw ? '' : '<p class="klein">Om af te gelasten hoef je de dag, het uur en de zaal niet te wijzigen.</p>'}
    <p class="gaat-niet-door" data-wijzigfout hidden></p>
    <div class="knoppen">
      ${nieuw ? '<button type="button" data-bekijk="toevoegen">Bekijken</button>' : `${afgelast
        ? '<button type="button" data-bekijk="herstellen">Toch laten doorgaan</button>'
        : '<button type="button" data-bekijk="afgelasten">Afgelasten</button>'}
      <button type="button" data-bekijk="verplaatsen">Verplaatsen</button>`}
      <button type="button" class="stil" data-sluit>Sluiten</button>
    </div>
    <p class="klein">Je ziet eerst wie bericht krijgt. Er vertrekt nog niets.</p>`;
}

/** Wat er zal gebeuren, uit het antwoord van de droogloop. */
export function voorbeeld(p) {
  const { spelers, begeleiding, ouders, onbereikbaar, zaalbeheer = [] } = p.ontvangers;
  const wat = {
    toevoegen: () => `<b>Komt erbij:</b> ${veilig(moment(p.na))}`,
    afgelasten: () => `<b>Afgelast:</b> ${veilig(moment(p.voor))}`,
    herstellen: () => `<b>Gaat toch door:</b> ${veilig(moment(p.na))}`,
    verplaatsen: () => `<b>Was:</b> ${veilig(moment(p.voor))}<br><b>Wordt:</b> ${veilig(moment(p.na))}`,
  }[p.actie]();
  const wie = [
    spelers.length ? meervoud(spelers.length, 'speler', 'spelers') : '',
    begeleiding.length ? meervoud(begeleiding.length, 'begeleider', 'begeleiders') : '',
    ouders ? meervoud(ouders, 'ouder die meeleest', 'ouders die meelezen') : '',
  ].filter(Boolean).join(', ');
  return `<p>${wat}</p>
    ${p.waarschuwingen.map((w) => `<p class="botsing">Let op: ${veilig(w)}</p>`).join('')}
    ${p.antwoorden_vervallen ? `<p class="botsing">${meervoud(p.antwoorden_vervallen, 'antwoord vervalt', 'antwoorden vervallen')}: het is een andere dag, dus iedereen antwoordt opnieuw.</p>` : ''}
    <p><b>Bericht aan:</b> ${wie || 'niemand'}</p>
    ${wie ? `<details><summary>Namen</summary><p class="klein">${veilig([...spelers, ...begeleiding].join(', '))}</p></details>` : ''}
    ${onbereikbaar.length ? `<p class="botsing">Krijgt geen mail, want er is geen adres: ${veilig(onbereikbaar.join(', '))}.</p>` : ''}
    ${zaalbeheer.length ? `<p class="klein">Voor de zalen krijgt ook bericht: ${veilig(zaalbeheer.join(', '))}.</p>` : ''}
    <div class="bericht"><b>${veilig(p.bericht.onderwerp)}</b>\n${veilig(p.bericht.inhoud)}</div>
    <p class="gaat-niet-door" data-wijzigfout hidden></p>
    <div class="knoppen">
      <button type="button" data-voeruit>${p.actie === 'toevoegen' ? 'Toevoegen en verwittigen' : 'Uitvoeren en verwittigen'}</button>
      <button type="button" class="stil" data-terug>Terug</button>
    </div>`;
}

/** Wat er gebeurd is, als één zin. */
export function uitslag(b) {
  const wat = { afgelasten: 'De training is afgelast.', verplaatsen: 'De training is verplaatst.', herstellen: 'De training gaat toch door.', toevoegen: 'De training staat erbij.' }[b.actie];
  const { verstuurd, uitgesteld, omgeleid, niet, reden } = b.berichten;
  const delen = [wat];
  if (verstuurd) delen.push(`${meervoud(verstuurd, 'persoon is', 'personen zijn')} verwittigd.`);
  if (uitgesteld) delen.push(`Bij ${uitgesteld === 1 ? '1 persoon' : `${uitgesteld} personen`} vertrekt minstens één mail later, want de daggrens is bereikt. Is het dringend, bel dan.`);
  if (omgeleid) delen.push(`${meervoud(omgeleid, 'bericht ging', 'berichten gingen')} naar het testadres, niet naar de mensen zelf.`);
  if (niet) delen.push(`${meervoud(niet, 'persoon kreeg', 'personen kregen')} geen bericht${reden ? ` (${reden})` : ''}: verwittig hen zelf.`);
  return delen.join(' ');
}

/** @param {string} [opties.team]  een nieuwe training voor deze ploeg; `training` is dan wat er vooraf ingevuld staat */
export function openWijzigen(vak, training, { zalen, klaar, team = null }) {
  if (!vak || !training) return;
  // Een tweede tik op de knop sluit het vak.
  if (!vak.hidden) {
    vak.hidden = true;
    vak.innerHTML = '';
    return;
  }
  let gevraagd = null;
  vak.className = 'wijzigvak';
  vak.hidden = false;
  const teken = () => {
    vak.innerHTML = formulier(training, zalen, new Date().toLocaleDateString('sv-SE'), Boolean(team));
    // Wat al ingevuld was, komt terug na 'Terug'.
    for (const [k, v] of Object.entries(gevraagd ?? {})) {
      const veld = vak.querySelector(`[data-veld="${k}"]`);
      if (veld) veld.value = v;
    }
    vak.querySelector('[data-vrij]').hidden = vak.querySelector('[data-veld="zaal_id"]').value !== '';
  };
  const meld = (tekst) => {
    const p = vak.querySelector('[data-wijzigfout]');
    p.textContent = tekst;
    p.hidden = false;
  };
  const stuur = (uitvoeren) => api(`/api/admin/trainingen/${team ? 'toevoegen' : 'wijzigen'}`, 'POST', { ...gevraagd, uitvoeren });

  vak.onchange = (e) => {
    if (e.target.dataset.veld === 'zaal_id') vak.querySelector('[data-vrij]').hidden = e.target.value !== '';
  };
  vak.onclick = async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if ('sluit' in knop.dataset) {
      vak.hidden = true;
      vak.innerHTML = '';
    } else if ('terug' in knop.dataset) teken();
    else if (knop.dataset.bekijk) {
      gevraagd = team ? { team } : { id: training.id, actie: knop.dataset.bekijk };
      for (const v of vak.querySelectorAll('[data-veld]')) gevraagd[v.dataset.veld] = v.value;
      knop.disabled = true;
      const uit = await stuur(false);
      knop.disabled = false;
      if (uit.status !== 200) return meld(`Dat lukte niet: ${uit.body?.fout ?? uit.status}.`);
      vak.innerHTML = voorbeeld(uit.body);
    } else if ('voeruit' in knop.dataset) {
      // Meteen uit: twee keer tikken mag geen twee berichten geven.
      for (const k of vak.querySelectorAll('button')) k.disabled = true;
      const uit = await stuur(true);
      if (uit.status !== 200) {
        for (const k of vak.querySelectorAll('button')) k.disabled = false;
        return meld(`Dat lukte niet: ${uit.body?.fout ?? uit.status}.`);
      }
      await klaar(uitslag(uit.body));
    }
    return undefined;
  };
  teken();
}
