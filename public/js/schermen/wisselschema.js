// Het wisselschema bij een wedstrijd van de U10 (C56, 0.98.0). Het blijft op dit toestel: het is
// het blaadje van de coach, en aan de zaal is er niet altijd internet. Bewaard worden enkel
// nummers van leden, geen namen.

import { drukAf } from '../afdruk.js';
import { el, toon, veilig } from '../hulp.js';
import { OP_HET_VELD, beurten, metWissel, slang } from '../slang.js';

const OPSLAG = 'teamassist.slang';
const HOEVEEL = 5; // wedstrijden die we onthouden

let nu = null; // { wedstrijd, spelers, titel, volgorde, wissels, weg, open }

const lees = () => { try { return JSON.parse(localStorage.getItem(OPSLAG) || 'null') ?? []; } catch { return []; } };

function bewaar() {
  const { wedstrijd, volgorde, wissels, weg } = nu;
  const lijst = [{ wedstrijd, volgorde, wissels, weg }, ...lees().filter((x) => x.wedstrijd !== wedstrijd)].slice(0, HOEVEEL);
  try { localStorage.setItem(OPSLAG, JSON.stringify(lijst)); } catch { /* dan tot je de app sluit */ }
}

/** Wie speelt er mee, als de coach nog niets koos? De selectie, anders wie er is, anders wie niet afmeldde. */
export function deelnemers(spelers, selectie) {
  const kan = spelers.filter((s) => !s.uitgesloten);
  if (selectie?.aan && selectie.geselecteerd.length) return kan.filter((s) => selectie.geselecteerd.includes(s.id)).map((s) => s.id);
  const er = kan.filter((s) => ['aanwezig', 'te_laat'].includes(s.vaststelling_status));
  return (er.length ? er : kan.filter((s) => s.opgave_status !== 'afwezig' && s.vaststelling_status !== 'afwezig')).map((s) => s.id);
}

/** Voornamen, met een letter erbij als er twee dezelfde zijn: het schema moet op een telefoon passen. */
export function kortNamen(spelers) {
  const keer = (v) => spelers.filter((s) => s.voornaam === v).length;
  return new Map(spelers.map((s) => [s.id, keer(s.voornaam) > 1 ? `${s.voornaam} ${(s.achternaam ?? '').slice(0, 1)}.` : s.voornaam]));
}

function paneelHtml(p, id, namen) {
  const wie = veilig(namen.get(id));
  const vraag = (soort, tekst) => `<button type="button" class="stil" data-slangdoe="${soort}">${tekst}</button>`;
  const inval = p.volgende ? `<p><span translate="no">${veilig(namen.get(p.volgende))}</span> is de volgende in de slang. Hoelang speelt de invaller?</p>
    ${vraag('lang', 'Meer dan 2 minuten')}${vraag('kort', '2 minuten of minder')}` : '<p>Er is niemand om in te vallen.</p>';
  return `<div class="slangpaneel" data-periode="${p.periode}" data-persoon="${veilig(id)}"><p><b translate="no">${wie}</b> vervangen in periode ${p.periode}</p>
    ${inval}${p.uit === id ? vraag('terug', 'Toch niet vervangen') : ''}${vraag('weg', 'Speelt vanaf deze periode niet meer mee')}<button type="button" class="alslink" data-slangdoe="sluit">Sluiten</button></div>`;
}

export function schemaHtml(schema, namen, open = null) {
  return [1, 2, 3, 4].map((q) => `<section class="slangquarter"><h4>Quarter ${q}</h4>${schema.filter((p) => p.quarter === q).map((p) => `<div class="slangperiode"><p class="klein">Periode ${p.periode}</p>
    <div class="slangrij">${p.op.map((id) => `<button type="button" class="filterknop${p.uit === id ? ' gewisseld' : ''}" data-slangspeler="${veilig(id)}" data-periode="${p.periode}" aria-expanded="${open?.periode === p.periode && open.id === id}" translate="no">${veilig(namen.get(id))}</button>`).join('')}</div>
    ${p.in ? `<p class="klein"><span translate="no">${veilig(namen.get(p.uit))} → <b>${veilig(namen.get(p.in))}</b></span> ${p.lang ? 'meer dan 2 minuten' : '2 minuten of minder'}</p>` : ''}
    ${open?.periode === p.periode ? paneelHtml(p, open.id, namen) : ''}</div>`).join('')}</section>`).join('');
}

/** Zoals het stramien van de bond: S speelt, V valt in. */
export function schemaAfdruk(titel, volgorde, schema, namen) {
  return `<h1>Wisselschema</h1><p>${veilig(titel)}</p><table class="vakjes"><thead><tr><th>Speler</th>${schema.map((p) => `<th>Q${p.quarter}<br>P${p.periode}</th>`).join('')}</tr></thead><tbody>${
    volgorde.map((id) => `<tr><td translate="no">${veilig(namen.get(id))}</td>${schema.map((p) => `<td>${p.in === id ? 'V' : p.op.includes(id) ? 'S' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table><p>S: speelt. V: valt in.</p>`;
}

function lijstHtml(namen) {
  const rest = nu.spelers.filter((s) => !nu.volgorde.includes(s.id));
  const rij = (id, i) => `<li data-persoon="${veilig(id)}"><label class="vinkregel"><input type="checkbox" checked> <span>${i + 1}. <span translate="no">${veilig(namen.get(id))}</span>${
    nu.weg[id] ? ` <span class="klein">tot en met periode ${nu.weg[id] - 1}</span>` : ''}</span></label>${nu.weg[id] ? '<button type="button" class="stil" data-slangterug>Speelt weer mee</button>' : ''}<button type="button" class="stil" data-slangop ${i ? '' : 'disabled'} aria-label="Eerder">↑</button><button type="button" class="stil" data-slangneer ${i < nu.volgorde.length - 1 ? '' : 'disabled'} aria-label="Later">↓</button></li>`;
  return `${nu.volgorde.map(rij).join('')}${rest.map((s) => `<li data-persoon="${veilig(s.id)}"><label class="vinkregel"><input type="checkbox"> <span translate="no">${veilig(namen.get(s.id))}</span></label></li>`).join('')}`;
}

function teken() {
  const namen = kortNamen(nu.spelers);
  const schema = slang(nu.volgorde, nu);
  const keer = beurten(nu.volgorde, schema);
  el('slanglijst').innerHTML = lijstHtml(namen);
  const genoeg = nu.volgorde.length >= OP_HET_VELD;
  el('slangschema').innerHTML = genoeg ? schemaHtml(schema, namen, nu.open) : `<p class="klein">Er zijn minstens ${OP_HET_VELD} spelers nodig.</p>`;
  el('slangbeurten').innerHTML = genoeg ? `Aantal periodes: <span translate="no">${nu.volgorde.map((id) => `${veilig(namen.get(id))} ${keer[id]}`).join(', ')}</span>` : '';
  el('slangafdrukken').hidden = !genoeg;
}

/** Bij een wedstrijd van de U10; bij een andere verdwijnt het blok. */
export function toonWisselschema({ wedstrijd, spelers, selectie, titel, aan }) {
  el('slangblok').hidden = !aan || !spelers.length;
  if (el('slangblok').hidden) return;
  // Dezelfde wedstrijd die opnieuw laadt (iemand uitgesloten, selectie bewaard) houdt haar schema.
  const bewaard = lees().find((x) => x.wedstrijd === wedstrijd);
  const bekend = new Set(spelers.map((s) => s.id));
  nu = {
    wedstrijd, spelers, titel, open: null,
    volgorde: (bewaard?.volgorde ?? deelnemers(spelers, selectie)).filter((id) => bekend.has(id)),
    wissels: bewaard?.wissels ?? {}, weg: bewaard?.weg ?? {},
    van: deelnemers(spelers, selectie),
  };
  teken();
}

function verander(wat) {
  Object.assign(nu, wat);
  bewaar();
  teken();
}

export function koppelWisselschema() {
  el('slanglijst').addEventListener('change', (e) => {
    const id = e.target.closest('[data-persoon]').dataset.persoon;
    const { [id]: _, ...weg } = nu.weg;
    verander({ volgorde: e.target.checked ? [...nu.volgorde, id] : nu.volgorde.filter((x) => x !== id), weg, open: null });
  });
  el('slanglijst').addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    const id = knop.closest('[data-persoon]').dataset.persoon;
    if ('slangterug' in knop.dataset) {
      const { [id]: _, ...weg } = nu.weg;
      return verander({ weg });
    }
    const [soort, stap] = 'slangop' in knop.dataset ? ['op', -1] : ['neer', 1];
    const volgorde = [...nu.volgorde];
    const i = volgorde.indexOf(id);
    [volgorde[i], volgorde[i + stap]] = [volgorde[i + stap], volgorde[i]];
    verander({ volgorde, open: null });
    // De lijst is opnieuw getekend: zonder dit is wie met het toetsenbord werkt zijn plaats kwijt.
    const rij = [...el('slanglijst').querySelectorAll('[data-persoon]')].find((r) => r.dataset.persoon === id);
    (rij.querySelector(`[data-slang${soort}]:not([disabled])`) ?? rij.querySelector('button:not([disabled])'))?.focus();
  });
  el('slangschema').addEventListener('click', (e) => {
    const speler = e.target.closest('[data-slangspeler]');
    if (speler) {
      const keuze = { periode: Number(speler.dataset.periode), id: speler.dataset.slangspeler };
      nu.open = nu.open?.periode === keuze.periode && nu.open.id === keuze.id ? null : keuze;
      return teken();
    }
    const doe = e.target.closest('[data-slangdoe]')?.dataset.slangdoe;
    if (!doe) return;
    const { periode, id } = nu.open;
    nu.open = null;
    if (doe === 'sluit') return teken();
    if (doe === 'weg') return verander({ weg: { ...nu.weg, [id]: periode } });
    verander({ wissels: metWissel(nu.wissels, periode, doe === 'terug' ? null : { uit: id, lang: doe === 'lang' }) });
  });
  el('slangopnieuw').addEventListener('click', () => {
    verander({ volgorde: nu.van, wissels: {}, weg: {}, open: null });
    toon('slangmelding', 'Het schema begint opnieuw.');
  });
  el('slangafdrukken').addEventListener('click', () => drukAf(schemaAfdruk(nu.titel, nu.volgorde, slang(nu.volgorde, nu), kortNamen(nu.spelers))));
}
