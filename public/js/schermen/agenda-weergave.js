// Mijn agenda als week of als maand (S21, 0.88.0), naast de lijst.
//
// Week: zeven dagen, één regel per activiteit; een tik op de regel toont de kaart.
// Maand: een rooster met een stip per soort; een tik op een dag toont de kaarten.
//
// Zuivere functies die HTML teruggeven; de toestand en de tikken zitten in agenda.js.

import { veilig } from '../hulp.js';
import { SOORTEN, dagTitel, gaatNietDoor } from '../kaart.js';
import { dagVan, maandLabel } from '../officials-hulp.js';

export const WEERGAVEN = [['lijst', 'Lijst'], ['week', 'Week'], ['maand', 'Maand']];

export const plus = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** De maandag van deze week. */
export const maandagVan = (iso) => plus(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));
export const maandPlus = (maand, n) => {
  const [j, m] = maand.split('-').map(Number);
  return new Date(Date.UTC(j, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/** De items per dag; een stage van drie dagen staat op elk van de drie. */
export function perDag(items) {
  const uit = new Map();
  for (const it of items) {
    // Een jaar is al veel; zonder grens zou een verkeerde einddatum de pagina doen hangen.
    for (let d = it.datum, n = 0; d <= (it.tot ?? it.datum) && n < 366; d = plus(d, 1), n += 1) uit.set(d, [...(uit.get(d) ?? []), it]);
  }
  return uit;
}

export const keuzeHtml = (gekozen) => `<div class="keuzeknoppen" role="group" aria-label="Weergave">${WEERGAVEN.map(([k, t]) =>
  `<button type="button" data-weergave="${k}" aria-pressed="${k === gekozen}">${t}</button>`).join('')}</div>`;

const balk = (titel, eerste) => `<div class="weekbalk"><button type="button" class="stil" data-blader="-1" aria-label="Vorige"${eerste ? ' disabled' : ''}>‹</button>
  <strong aria-live="polite">${veilig(titel)}</strong><button type="button" class="stil" data-blader="1" aria-label="Volgende">›</button></div>`;

const soortVan = (it) => (it.bond ? 'bond' : it.soort);

/** Wat er op de regel staat: 'Training U14 A', 'Diest – U14 A'. */
export function korteTitel(it) {
  if (it.soort === 'training') return `Training ${it.ploeg}`;
  if (it.soort === 'activiteit') return it.ploeg;
  const duel = it.thuis === false ? `${it.tegenstander ?? '?'} – ${it.ploeg}` : `${it.ploeg} – ${it.tegenstander ?? '?'}`;
  return it.soort === 'taak' ? `${it.taak_naam}: ${duel}` : duel;
}

const regel = (it, wie) => `<span class="uur">${veilig(it.uur)}</span><span class="stip" data-soort="${soortVan(it)}"></span>
  <span class="week-wat">${veilig(korteTitel(it))}${wie ? ` <span class="voor-label">${veilig(wie)}</span>` : ''}${gaatNietDoor(it) ? ' <strong>gaat niet door</strong>' : ''}</span>`;

/**
 * @param {string} o.maandag  @param {string} o.vandaag
 * @param {Set} o.open        de sleutels waarvan de kaart openstaat
 * @param {function} o.wie    de naam bij een item, of null
 */
export function weekHtml(items, { maandag, vandaag, teken, open = new Set(), wie = () => null }) {
  const dagen = perDag(items);
  const rijen = [0, 1, 2, 3, 4, 5, 6].map((n) => plus(maandag, n)).map((dag) => {
    const hier = dagen.get(dag) ?? [];
    return `<li${dag === vandaag ? ' aria-current="date"' : ''}><h4>${veilig(dagTitel(dag))}</h4>${hier.length
      ? hier.map((it) => `<details class="weekitem" data-weekitem="${veilig(it.sleutel)}"${open.has(it.sleutel) ? ' open' : ''}><summary>${regel(it, wie(it))}</summary>${teken(it)}</details>`).join('')
      : `<p class="klein">${dag < vandaag ? 'voorbij' : 'niets'}</p>`}</li>`;
  });
  return `${balk(`${dagTitel(maandag)} – ${dagTitel(plus(maandag, 6))}`, maandag <= maandagVan(vandaag))}<ul class="weeklijst">${rijen.join('')}</ul>`;
}

/** Het rooster begint altijd op maandag, en toont enkel de dagen van de maand zelf. */
export function maandHtml(items, { maand, vandaag, dag = null, teken }) {
  const dagen = perDag(items);
  const eerste = `${maand}-01`;
  const einde = plus(`${maandPlus(maand, 1)}-01`, -1);
  const leeg = '<td></td>';
  const cel = (d) => {
    if (d < eerste || d > einde) return leeg;
    const hier = dagen.get(d) ?? [];
    const { nr } = dagVan(d);
    if (!hier.length) return `<td${d === vandaag ? ' aria-current="date"' : ''}><span class="maanddag">${nr}</span></td>`;
    const soorten = [...new Set(hier.map(soortVan))];
    return `<td${d === vandaag ? ' aria-current="date"' : ''}><button type="button" class="maanddag" data-dag="${d}" aria-pressed="${d === dag}" aria-label="${veilig(dagTitel(d))}: ${hier.length} ${hier.length === 1 ? 'activiteit' : 'activiteiten'}">${nr}<span class="stippen">${
      soorten.map((s) => `<span class="stip" data-soort="${s}"></span>`).join('')}</span></button></td>`;
  };
  const weken = [];
  for (let m = maandagVan(eerste); m <= einde; m = plus(m, 7)) weken.push(`<tr>${[0, 1, 2, 3, 4, 5, 6].map((n) => cel(plus(m, n))).join('')}</tr>`);
  const inMaand = [...new Set([...dagen].filter(([d]) => d.startsWith(maand)).flatMap(([, l]) => l.map(soortVan)))];
  const onder = dag?.startsWith(maand) && dagen.has(dag)
    ? `<div class="dag-kop">${veilig(dagTitel(dag))}</div>${dagen.get(dag).map(teken).join('')}`
    : `<p class="klein">${inMaand.length ? 'Tik op een dag met een stip.' : 'Er staat deze maand niets gepland.'}</p>`;
  return `${balk(maandLabel(maand), maand <= vandaag.slice(0, 7))}
    <table class="maandrooster"><thead><tr>${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((d) => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${weken.join('')}</tbody></table>
    ${inMaand.length ? `<p class="klein legende">${inMaand.map((s) => `<span><span class="stip" data-soort="${s}"></span> ${veilig(SOORTEN[s])}</span>`).join(' ')}</p>` : ''}
    <div id="maanddagkaarten">${onder}</div>`;
}
