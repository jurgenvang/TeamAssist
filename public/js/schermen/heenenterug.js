// Hoe gaat elk kind naar de training, en hoe komt het terug? (S119, 0.106.0) Bij Mijn voorkeuren.
//
// Dit is de standaard: ze geldt bij elke training, tot het gezin er bij één training iets anders
// kiest. Onder *Altijd* staat elk vast trainingsmoment (S126, 0.110.0): dat volgt *Altijd* tot je er iets
// anders kiest. Een moment is een dag én een zaal
// (S127, 0.111.0): in een andere zaal kiest het gezin opnieuw. Dat is hetzelfde als *Elke week op deze dag zo* bij een training. Zonder kind of ouder in de app valt er niets te kiezen, en dan staat dit er niet.
//
// Standaard staat dit uit (S122, 0.107.0), en dan vraagt Mijn agenda bij een training niets. Ieder zet het
// voor zichzelf aan: een ouder beslist niet voor de andere ouder of voor het kind.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';
import { bijSluitenVan } from '../paneel.js';
import { busTekst } from './bus.js';
import { keuzesHtml } from './vervoer.js';

const DAGEN = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

/** Wat er in de keuzelijst staat: leeg is zoals altijd, en een ouder staat er met zijn id. */
const waarde = (r) => (r ? (r.hoe === 'ouder' ? `ouder:${r.ouder_id}` : r.hoe) : '');

/** Eén trainingsmoment: twee keuzelijsten. Knoppen zoals bij *Altijd* zouden er per moment acht zijn. */
function momentHtml(p, m) {
  const lijst = (richting, woord) => {
    const nu = waarde(m[richting]);
    const keuze = (w, tekst, eigen = false) => `<option value="${veilig(w)}"${w === nu ? ' selected' : ''}${eigen ? ' translate="no"' : ''}>${tekst}</option>`;
    return `<label>${woord} <select data-moment="${richting}" data-kind="${veilig(p.id)}" data-team="${veilig(m.team_guid)}" data-weekdag="${Number(m.weekdag)}" data-zaal="${veilig(m.zaal)}">${
      keuze('', 'Zoals altijd')}${keuze('zelf', 'Zelf')}${p.ouders.map((o) => keuze(`ouder:${o.id}`, o.ik ? 'Ik' : veilig(o.naam), !o.ik)).join('')}${keuze('ander', 'Iemand anders')}</select></label>`;
  };
  const dag = DAGEN[m.weekdag - 1];
  const uren = m.uren.join(' / ');
  return `<div class="moment" role="group" aria-label="${dag} ${veilig(uren)}"><p><b>${dag}</b>${uren ? ` <b>${veilig(uren)}</b>` : ''} · <span translate="no">${veilig(m.ploeg)}</span></p>
    ${m.plaats || m.vanaf ? `<p class="klein">${m.plaats ? `<span translate="no">${veilig(m.plaats)}</span>` : ''}${m.plaats && m.vanaf ? ' · ' : ''}${m.vanaf ? `<span>vanaf ${dagTitel(m.vanaf)}</span>` : ''}</p>` : ''}
    <div class="momentkeuze">${lijst('heen', 'Heen')}${lijst('terug', 'Terug')}</div>${m.bussen.map((b) => `<p class="klein busregel"><span>${b.richting}</span> ${busTekst(b)}</p>`).join('')}</div>`;
}

const momentenHtml = (p) => (p.momenten?.length ? `<div class="momenten"><p class="deeltitel"><b>Per training</b></p>${p.momenten.map((m) => momentHtml(p, m)).join('')}</div>` : '');

/** Zuiver, zodat het zonder browser te testen is. Met meer dan één kind staat de naam erboven. */
export const standaardHtml = (gezin) =>
  gezin.map((p) => `<div class="gezinslid">${gezin.length > 1 ? `<p><b translate="no">${veilig(p.naam)}</b></p>` : ''}<p class="deeltitel"><b>Altijd</b></p>${keuzesHtml(p)}${momentenHtml(p)}</div>`).join('');

let laatste = { gezin: [], aan: false };

function zet(stand) {
  laatste = stand;
  const { gezin, aan } = stand;
  el('heenterugdeel').hidden = !gezin.length;
  el('heenterugaan').checked = aan;
  el('heenterug').innerHTML = aan ? standaardHtml(gezin) : '';
}

export async function toonHeenEnTerug() {
  el('heenterugmelding').hidden = true;
  const uit = await api('/api/vervoer/standaard').catch(() => ({ status: 0 }));
  zet(uit.status === 200 ? uit.body : { gezin: [], aan: false });
}

/** `ververs` haalt de agenda opnieuw op: de trainingen daar volgen wat hier gekozen is. Eén keer, bij het sluiten. */
export function koppelHeenEnTerug(ververs) {
  let gewijzigd = false;
  bijSluitenVan('voorkeuren', () => {
    if (gewijzigd) ververs?.();
    gewijzigd = false;
  });
  el('heenterugaan').addEventListener('change', async () => {
    const vak = el('heenterugaan');
    const wil = vak.checked;
    vak.disabled = true;
    const uit = await api('/api/mij/voorkeuren', 'POST', { vervoer_training: wil }).catch(() => ({ status: 0 }));
    vak.disabled = false;
    if (uit.status !== 200) {
      vak.checked = !wil;
      return toon('heenterugmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
    }
    gewijzigd = true;
    await toonHeenEnTerug();
    toon('heenterugmelding', 'Bewaard.');
  });
  el('heenterug').addEventListener('click', async (e) => {
    const knop = e.target.closest('[data-rit]');
    if (!knop) return;
    const { kind, rit, hoe, ouder } = knop.dataset;
    for (const k of el('heenterug').querySelectorAll('button')) k.disabled = true;
    const uit = await api('/api/vervoer/standaard', 'POST', { kind_id: kind, richting: rit, hoe: hoe || null, ouder_id: ouder || null }).catch(() => ({ status: 0 }));
    for (const k of el('heenterug').querySelectorAll('button')) k.disabled = false;
    if (uit.status !== 200) return toon('heenterugmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
    gewijzigd = true;
    zet(uit.body);
    toon('heenterugmelding', 'Bewaard.');
    // Dezelfde knop, opnieuw getekend: wie met het toetsenbord werkt, is zijn plaats niet kwijt.
    [...el('heenterug').querySelectorAll(`[data-rit="${rit}"]`)].find((k) => k.dataset.kind === kind && k.getAttribute('aria-pressed') === String(Boolean(hoe)))?.focus({ preventScroll: true });
  });
  el('heenterug').addEventListener('change', async (e) => {
    const { moment: richting, kind, team, weekdag, zaal } = e.target.dataset;
    if (!richting) return;
    const [hoe, ouder] = e.target.value.split(/:(.*)/s);
    for (const k of el('heenterug').querySelectorAll('button, select')) k.disabled = true;
    const uit = await api('/api/vervoer/standaard', 'POST', { kind_id: kind, team_guid: team, weekdag: Number(weekdag), zaal, richting, hoe: hoe || null, ouder_id: ouder || null }).catch(() => ({ status: 0 }));
    // Lukte het niet, dan toont de lijst weer wat er echt geldt.
    zet(uit.status === 200 ? uit.body : laatste);
    if (uit.status === 200) gewijzigd = true;
    toon('heenterugmelding', uit.status === 200 ? 'Bewaard.' : `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, uit.status !== 200);
    [...el('heenterug').querySelectorAll(`[data-moment="${richting}"]`)].find((k) => k.dataset.kind === kind && k.dataset.team === team && k.dataset.weekdag === weekdag && k.dataset.zaal === zaal)?.focus({ preventScroll: true });
  });
}
