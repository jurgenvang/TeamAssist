// Mijn club (T7): de wedstrijden van de gevolgde ploegen, van maandagmiddag tot
// maandagmiddag (S132), als de gedeelde kaart (kaart.js) per dag. Bovenaan en
// onderaan een knop naar de vorige en de volgende.
//
// Welke ploegen je ziet en welke je 'op de hoogte houdt', kies je op twee
// plaatsen met dezelfde vinkjes (beslist met Jurgen, 20 november 2026): de
// knop *Ploegen kiezen* bovenaan het tabblad, en *Mijn club* bij Mijn
// voorkeuren. Beide gebruiken `toonKiezer`, zodat ze niet uit elkaar groeien.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { kaart, gaatNietDoor, gegroepeerd, dagTitel, momentTekst, statusRegel } from '../kaart.js';

/** De toestand voor de rand: een gespeelde wedstrijd groen, een forfait of afgelaste grijs. */
export function toestandMijnClub(w) {
  if (w.forfait || (w.status && w.status !== 'gepland')) return 'weg';
  if (w.uitslag) return 'ja';
  return null;
}

/** Wat er onder *Wedstrijden* staat. */
export function wedstrijdenHtml(gegevens) {
  const getoond = gegevens.ploegen.filter((p) => p.tonen).length;
  // Wie niets koos, ziet zijn eigen ploegen — of alle, als hij aan geen
  // enkele hangt: dan klopt 'je eigen ploegen' niet.
  const heeftEigen = gegevens.ploegen.some((p) => p.eigen);
  const uitleg = gegevens.gekozen ? '' : heeftEigen ? ' (je eigen ploegen)' : ' (je hangt aan geen ploeg: je ziet ze allemaal)';
  const kop = `<p class="klein">${veilig(dagTitel(gegevens.van))} 12 uur tot ${veilig(dagTitel(gegevens.tot))} 12 uur — ${getoond} van ${gegevens.ploegen.length} ploegen${uitleg}.</p>`;
  if (!gegevens.ploegen.length) {
    return '<p class="melding">De club volgt nog geen enkele ploeg in TeamAssist.</p>';
  }
  if (!getoond) {
    return `${kop}<p class="melding">Je toont geen enkele ploeg. Kies ploegen met de knop hierboven.</p>`;
  }
  const knop = (welke, tekst) => (gegevens[welke] ? `<p class="meerweken"><button type="button" class="stil" data-${welke}="${veilig(gegevens[welke])}">${tekst}</button></p>` : '');
  const lijst = !gegevens.wedstrijden.length ? '<p class="melding">Geen wedstrijden van je ploegen in deze periode.</p>' : gegroepeerd(gegevens.wedstrijden, (w) => kaart({
    soort: 'wedstrijd',
    datum: w.datum,
    uur: w.uur,
    ploeg: w.ploeg,
    tegenstander: w.tegenstander,
    thuis: w.thuis,
    locatie: w.locatie,
    blad: w.wedstrijdblad,
    uitslag: w.uitslag,
    forfait: w.forfait,
    toestand: toestandMijnClub(w),
    inhoud: statusRegel(w),
  }));
  return `${kop}${knop('eerder', 'Vorige wedstrijden')}${lijst}${knop('later', 'Volgende wedstrijden')}`;
}

let weergave = 'wedstrijden';

const saldo = (n) => (n > 0 ? `+${n}` : String(n));

/** De rangschikking van één reeks, met de ploegen van de club in het vet. */
export function standHtml(stand) {
  const wij = new Set(stand.ploegen.map((p) => p.guid));
  const gelijk = stand.rijen.some((x) => x.gelijk);
  const begonnen = stand.rijen.some((x) => x.rang);
  const plaats = (p) => {
    const rang = stand.rijen.find((x) => x.guid === p.guid)?.rang;
    return `<span>${veilig(p.naam)}${rang ? `: ${rang}e van ${stand.rijen.length}` : begonnen ? '' : ': nog niet begonnen'}</span>`;
  };
  return `<article class="reeks">
    <h5>${stand.ploegen.map(plaats).join(' ')} <span class="klein">${veilig(stand.naam ?? '')}</span></h5>
    <div class="breed"><table class="standtabel">
      <thead><tr><th scope="col">#</th><th scope="col">Ploeg</th><th scope="col"><abbr title="gespeeld">G</abbr></th><th scope="col"><abbr title="gewonnen">W</abbr></th>${gelijk ? '<th scope="col"><abbr title="gelijk">=</abbr></th>' : ''}<th scope="col"><abbr title="verloren">V</abbr></th><th scope="col"><abbr title="verschil tussen gemaakte en gekregen punten">+/−</abbr></th><th scope="col"><abbr title="punten in de rangschikking">Ptn</abbr></th></tr></thead>
      <tbody>${stand.rijen.map((x) => `<tr${wij.has(x.guid) ? ' class="wij"' : ''}><td>${x.rang ?? '-'}</td><td>${veilig(x.naam)}</td><td>${x.gespeeld}</td><td>${x.gewonnen}</td>${gelijk ? `<td>${x.gelijk}</td>` : ''}<td>${x.verloren}</td><td>${saldo(x.voor - x.tegen)}</td><td>${x.punten}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="klein">Opgehaald bij Basketbal Vlaanderen: ${veilig(momentTekst(stand.opgehaald))}.</p>
  </article>`;
}

/** Alles meteen open, de huidige en daaronder de voorbije (S132, gevraagd door Jurgen). */
export function standenHtml({ huidig, voorbij, getoond }) {
  if (!getoond) return '<p class="melding">Je toont geen enkele ploeg. Kies ploegen met de knop hierboven.</p>';
  if (!huidig.length && !voorbij.length) return '<p class="melding">Er is nog geen rangschikking voor je ploegen. Bij de U8, U10 en U12 houdt Basketbal Vlaanderen er geen bij.</p>';
  return `${huidig.length ? `<h4>Huidige rangschikking</h4>${huidig.map(standHtml).join('')}` : ''}${voorbij.length ? `<h4>Voorbije rangschikkingen</h4>${voorbij.map(standHtml).join('')}` : ''}`;
}

async function laadStanden() {
  const uit = await api('/api/mijnclub/standen');
  el('mijnclublijst').innerHTML = uit.status === 200 ? standenHtml(uit.body) : `<p class="melding fout">${veilig(uit.body?.fout)}</p>`;
}

/** Zonder venster: de week van nu. Zo staat er na een week niet nog altijd de vorige. */
export async function laadMijnClub(venster = null) {
  if (weergave === 'standen') return laadStanden();
  const uit = await api(`/api/mijnclub${venster ? `?van=${venster.van}&tot=${venster.tot}` : ''}`);
  if (uit.status !== 200) {
    el('mijnclublijst').innerHTML = `<p class="melding fout">${veilig(uit.body?.fout)}</p>`;
    return;
  }
  const doel = el('mijnclublijst');
  doel.innerHTML = wedstrijdenHtml(uit.body);
  const { van, tot, eerder, later } = uit.body;
  // Wat er al stond, blijft staan: de andere weken komen erbij.
  doel.querySelector('[data-eerder]')?.addEventListener('click', () => laadMijnClub({ van: eerder, tot }));
  doel.querySelector('[data-later]')?.addEventListener('click', () => laadMijnClub({ van, tot: later }));
}

/**
 * De vinkjes: per gevolgde ploeg *tonen* en *op de hoogte houden*. Bewaren
 * stuurt altijd de volledige lijst: daarna is het een gemaakte keuze, geen
 * standaard meer.
 */
export async function toonKiezer(doelId, naBewaren = () => {}) {
  const doel = el(doelId);
  const uit = await api('/api/mijnclub/ploegen');
  if (uit.status !== 200) {
    doel.innerHTML = `<p class="melding fout">${veilig(uit.body?.fout)}</p>`;
    return;
  }
  const { ploegen, gekozen } = uit.body;
  if (!ploegen.length) {
    doel.innerHTML = '<p class="klein">De club volgt nog geen enkele ploeg.</p>';
    return;
  }
  doel.innerHTML = `
    <p class="klein">${gekozen ? 'Je eigen keuze.' : 'Nog niets gekozen: je ziet je eigen ploegen, of alle als je aan geen enkele hangt.'}
      'Op de hoogte' stuurt je na elke ophaling één bericht als er iets veranderde: datum, uur, zaal of een uitslag.</p>
    <table class="kiezer">
      <thead><tr><th>Ploeg</th><th>Tonen</th><th>Op de hoogte</th></tr></thead>
      <tbody>${ploegen.map((p) => `<tr data-ploeg="${veilig(p.guid)}">
        <td>${veilig(p.naam_kort || p.naam)}${p.eigen ? ' <span class="klein">(jouw ploeg)</span>' : ''}</td>
        <td><input type="checkbox" data-tonen ${p.tonen ? 'checked' : ''} aria-label="${veilig(p.naam_kort || p.naam)} tonen"></td>
        <td><input type="checkbox" data-hoogte ${p.op_de_hoogte ? 'checked' : ''} aria-label="${veilig(p.naam_kort || p.naam)} op de hoogte houden"></td>
      </tr>`).join('')}</tbody>
    </table>
    <form><button type="button" data-bewaar>Bewaren</button></form>
    <div class="melding" data-melding hidden></div>`;
  doel.querySelector('[data-bewaar]').addEventListener('click', async () => {
    const keuze = [...doel.querySelectorAll('tr[data-ploeg]')].map((rij) => ({
      team_guid: rij.dataset.ploeg,
      tonen: rij.querySelector('[data-tonen]').checked,
      op_de_hoogte: rij.querySelector('[data-hoogte]').checked,
    }));
    const r = await api('/api/mijnclub/keuze', 'POST', { ploegen: keuze });
    const melding = doel.querySelector('[data-melding]');
    melding.hidden = false;
    melding.classList.toggle('fout', r.status !== 200);
    melding.textContent = r.status === 200 ? 'Bewaard.' : r.body?.fout;
    if (r.status === 200) naBewaren();
  });
}

export function koppelMijnClub() {
  for (const knop of document.querySelectorAll('[data-mijnclub]')) {
    knop.addEventListener('click', () => {
      weergave = knop.dataset.mijnclub;
      for (const k of document.querySelectorAll('[data-mijnclub]')) k.setAttribute('aria-pressed', String(k === knop));
      laadMijnClub();
    });
  }
  el('mijnclubkies').addEventListener('click', async () => {
    const blok = el('mijnclubkiezer');
    blok.hidden = !blok.hidden;
    el('mijnclubkies').setAttribute('aria-expanded', String(!blok.hidden));
    if (!blok.hidden) {
      await toonKiezer('mijnclubkiezer', () => {
        el('mijnclubkiezer').hidden = true;
        el('mijnclubkies').setAttribute('aria-expanded', 'false');
        laadMijnClub();
      });
    }
  });
}
