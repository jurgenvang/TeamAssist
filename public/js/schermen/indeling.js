// De ploegen van volgend seizoen (C45, 0.93.0).
//
// Boven staan de ploegen, met hoeveel spelers erin staan. Daaronder wie je mag plaatsen,
// standaard één ploeg van nu tegelijk: zo denkt een club ("wie gaat er van de U12 naar de
// U14?"), en een lijst van vijfhonderd namen helpt niemand.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bevestig, vraagTekst, zeg } from '../vraag.js';
import { uitslag } from './activiteiten.js';
import { BLIJFT, blijfBeheerHtml, blijfVan, koppelBlijfBeheer } from './blijven-beheer.js';

const HOOGSTENS = 100;
let stand = null;
const filter = { nu: null, straks: '', blijft: '', zoek: '' };

const meervoud = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const zonderAccent = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Wie er in de lijst staat. `nu`: een ploeg van dit seizoen, 'geen' of '' (iedereen); `straks` hetzelfde voor volgend seizoen. */
export function gefilterd(spelers, { nu, straks, zoek, blijft = '' }, antwoorden = new Map()) {
  const woorden = zonderAccent(zoek ?? '').split(/\s+/).filter(Boolean);
  return spelers.filter((s) =>
    (nu === '' || (nu === 'geen' ? s.nu.length === 0 : s.nu.includes(nu)))
    && (straks === '' || (straks === 'geen' ? s.ploeg_id === null : s.ploeg_id === Number(straks)))
    && (blijft === '' || (antwoorden.has(s.id) && (antwoorden.get(s.id) ?? 'open') === blijft))
    && woorden.every((w) => zonderAccent(s.naam).includes(w)));
}

/** De ploegen van volgend seizoen. Knoppen enkel voor de clubbeheerder. */
export function ploegenHtml({ ploegen, beheren }) {
  if (!ploegen.length) return `<p class="klein">${beheren ? 'Er zijn nog geen ploegen voor volgend seizoen. Neem die van dit seizoen over, en pas daarna aan wat verandert.' : 'De clubbeheerder heeft nog geen ploegen voor volgend seizoen gemaakt.'}</p>`;
  return `<ul class="indelingploegen">${ploegen.map((p) => `<li><button type="button" class="alslink" data-ind-toon="${p.id}">${veilig(p.naam)}</button>
      <span class="klein">${p.aantal ? meervoud(p.aantal, 'speler', 'spelers') : 'nog leeg'}${p.bekend_op ? ' · <b>bekendgemaakt</b>' : ''}</span>
      ${beheren ? `<span class="vast-knoppen"><button type="button" data-ind-bekend="${p.id}" data-aan="${p.bekend_op ? '' : '1'}">${p.bekend_op ? 'Weer verbergen' : 'Bekendmaken'}</button><button type="button" data-ind-naam="${p.id}">Andere naam</button>${p.aantal ? '' : `<button type="button" data-ind-weg="${p.id}">Schrappen</button>`}</span>` : ''}</li>`).join('')}</ul>`;
}

/** Wie je samen in een ploeg zet: wie er nog geen heeft, en niet zei dat hij stopt (S77). */
export const teZetten = (rijen, antwoorden = new Map()) => rijen.filter((s) => s.ploeg_id === null && antwoorden.get(s.id) !== 'nee');

const keuzes = (ploegen, gekozen) => `<option value="">nog geen ploeg</option>${ploegen.map((p) => `<option value="${p.id}"${p.id === gekozen ? ' selected' : ''}>${veilig(p.naam)}</option>`).join('')}`;

/** Wie een coördinator niet meer mag verzetten: zijn ploeg is al bekend. */
const vast = (s, { ploegen, alles }) => !alles && ploegen.some((p) => p.id === s.ploeg_id && p.bekend_op);

export function spelersHtml(rijen, { ploegen, nu, alles }, antwoorden = new Map()) {
  if (!rijen.length) return '<p class="klein">Niemand gevonden met deze keuze.</p>';
  const namen = new Map(nu.map((t) => [t.guid, t.naam]));
  // Een coördinator kiest enkel uit wat nog niet bekend is.
  const open = alles ? ploegen : ploegen.filter((p) => !p.bekend_op);
  const meer = rijen.length - HOOGSTENS;
  return `<ul class="indelinglijst">${rijen.slice(0, HOOGSTENS).map((s) => {
    const dicht = vast(s, { ploegen, alles });
    const waar = s.nu.map((g) => namen.get(g)).filter(Boolean).join(', ');
    return `<li><span><b>${veilig(s.naam)}</b> <span class="klein">${[s.jaar, waar && `nu ${waar}`].filter(Boolean).map(veilig).join(' · ')}</span>${antwoorden.has(s.id) ? ` <span class="blijfteken" data-blijft="${antwoorden.get(s.id) ?? 'open'}">${BLIJFT[antwoorden.get(s.id) ?? 'open']}</span>` : ''}</span>
      ${dicht ? `<span class="klein">${veilig(ploegen.find((p) => p.id === s.ploeg_id).naam)}, al bekend</span>` : ploegen.length ? `<select data-ind-plaats="${veilig(s.id)}" aria-label="Ploeg voor ${veilig(s.naam)}">${keuzes(open, s.ploeg_id)}</select>` : ''}</li>`;
  }).join('')}</ul>${meer > 0 ? `<p class="klein">En nog ${meer}. Kies een ploeg of zoek op naam.</p>` : ''}`;
}

export function bekendTekst(p) {
  const delen = [`${p.ploegen.join(', ')} bekendmaken? ${meervoud(p.mensen, 'speler ziet', 'spelers zien')} dan zelf bij welke ploeg ${p.mensen === 1 ? 'hij of zij' : 'ze'} volgend seizoen ${p.mensen === 1 ? 'speelt' : 'spelen'}, en ${p.mensen === 1 ? 'krijgt' : 'krijgen'} een bericht. Bij een kind ook de ouders.`];
  if (p.leeg.length) delen.push(p.ploegen.includes(p.leeg[0]) ? 'Er staat nog niemand in.' : `Nog leeg, en dus niet mee: ${p.leeg.join(', ')}.`);
  if (p.zonder) delen.push(`${meervoud(p.zonder, 'speler van dit seizoen staat', 'spelers van dit seizoen staan')} nog nergens. Wie nergens staat, krijgt niets te zien.`);
  return delen.join('\n\n');
}

function teken() {
  const { seizoen, ploegen, nu, spelers, alles, beheren } = stand;
  el('indelingkop').textContent = `Ploegen voor ${seizoen.naam}`;
  el('indelingploegen').innerHTML = ploegenHtml(stand);
  tekenBlijf();
  el('indelingbeheer').hidden = !beheren;
  el('indelingalles').hidden = !ploegen.some((p) => !p.bekend_op && p.aantal);
  if (filter.nu === null) filter.nu = nu[0]?.guid ?? '';
  const kies = (id, opties) => {
    el(id).innerHTML = opties.map(([k, t]) => `<option value="${veilig(k)}"${String(filter[id === 'indnu' ? 'nu' : 'straks']) === String(k) ? ' selected' : ''}>${veilig(t)}</option>`).join('');
  };
  kies('indnu', [['', alles ? 'Iedereen' : 'Al mijn ploegen'], ...nu.map((t) => [t.guid, t.naam]), ...(alles ? [['geen', 'In geen ploeg']] : [])]);
  kies('indstraks', [['', 'Maakt niet uit'], ['geen', 'Nog geen ploeg'], ...ploegen.map((p) => [p.id, p.naam])]);
  // Wie blijft en wie nog niet antwoordde, wil je ook al zien voor de ploegen er zijn (S77).
  el('indelingspelers').hidden = !ploegen.length && !stand.blijf.gesteld;
  tekenLijst();
}

/** De vraag zelf, met de aantallen, en het filter zodra er iets te filteren is. */
function tekenBlijf() {
  const { blijf, beheren, nu } = stand;
  const html = blijfBeheerHtml(blijf, { beheren, nu });
  el('blijfbeheer').hidden = !html;
  el('blijfbeheer').innerHTML = html;
  el('indblijfveld').hidden = !blijf.gesteld;
  if (!blijf.gesteld) filter.blijft = '';
  el('indblijf').innerHTML = [['', 'Maakt niet uit'], ...Object.entries(BLIJFT)].map(([k, t]) => `<option value="${k}"${filter.blijft === k ? ' selected' : ''}>${t}</option>`).join('');
}

function tekenLijst() {
  const wie = blijfVan(stand.blijf);
  const rijen = gefilterd(stand.spelers, filter, wie);
  el('indelinglijst').innerHTML = spelersHtml(rijen, stand, wie);
  const open = teZetten(rijen, wie);
  el('indsamen').hidden = open.length < 2 || !stand.ploegen.length;
  el('indsamentekst').textContent = open.length > HOOGSTENS ? `De eerste ${HOOGSTENS} hieronder zonder ploeg naar` : `De ${open.length} hieronder zonder ploeg naar`;
  el('indsamenploeg').innerHTML = `<option value="">Kies een ploeg</option>${stand.ploegen.filter((p) => stand.alles || !p.bekend_op).map((p) => `<option value="${p.id}">${veilig(p.naam)}</option>`).join('')}`;
}

export async function laadIndeling() {
  const uit = await api('/api/admin/indeling').catch(() => ({ status: 0 }));
  if (uit.status !== 200) return toon('indelingmelding', `Ophalen lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  stand = uit.body;
  teken();
}

/** Iemand (of een groep) in een ploeg zetten. Een bekendgemaakte ploeg vraagt eerst of het bericht mag vertrekken. */
async function plaats(ids, ploegId) {
  const doel = stand.ploegen.find((p) => p.id === ploegId);
  if (doel?.bekend_op && !(await bevestig(`${doel.naam} is al bekendgemaakt. ${meervoud(ids.length, 'speler krijgt', 'spelers krijgen')} meteen bericht.`, { ja: 'Zetten en verwittigen' }))) return tekenLijst();
  const uit = await api('/api/admin/indeling/plaats', 'POST', { personen: ids, ploeg_id: ploegId }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) {
    await zeg(uit.body?.fout ?? 'Dat lukte niet: geen verbinding.');
    return laadIndeling();
  }
  for (const s of stand.spelers) if (ids.includes(s.id)) s.ploeg_id = ploegId;
  stand.ploegen = uit.body.ploegen;
  // Wie je net zette, blijft staan: anders springt de lijst weg onder je vinger.
  el('indelingploegen').innerHTML = ploegenHtml(stand);
  el('indelingalles').hidden = !stand.ploegen.some((p) => !p.bekend_op && p.aantal);
  if (ids.length > 1) tekenLijst();
  const naam = ids.length === 1 ? stand.spelers.find((s) => s.id === ids[0]).naam : meervoud(ids.length, 'speler', 'spelers');
  toon('indelingmelding', uitslag(uit.body, `${naam}: ${doel?.naam ?? 'geen ploeg'}.`));
}

async function ploegen(body) {
  const uit = await api('/api/admin/indeling/ploegen', 'POST', body).catch(() => ({ status: 0 }));
  if (uit.status !== 200) return zeg(uit.body?.fout ?? 'Dat lukte niet: geen verbinding.');
  stand.ploegen = uit.body.ploegen;
  teken();
}

async function bekend(vraag) {
  const plan = await api('/api/admin/indeling/bekend', 'POST', vraag).catch(() => ({ status: 0 }));
  if (plan.status !== 200) return zeg(plan.body?.fout ?? 'Dat lukte niet: geen verbinding.');
  const aan = vraag.bekend;
  const tekst = aan ? bekendTekst(plan.body) : `${plan.body.ploegen.join(', ')} weer verbergen? De spelers zien hun ploeg dan niet meer. Er vertrekt geen bericht.`;
  if (!(await bevestig(tekst, { ja: aan ? 'Bekendmaken' : 'Verbergen' }))) return;
  const uit = await api('/api/admin/indeling/bekend', 'POST', { ...vraag, uitvoeren: true }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) await zeg(uit.body?.fout ?? 'Dat lukte niet: geen verbinding.');
  await laadIndeling();
  if (uit.status === 200) toon('indelingmelding', uitslag(uit.body, aan ? 'Bekendgemaakt.' : 'Weer verborgen.'));
}

export function koppelIndeling() {
  el('indelingbeheer').addEventListener('click', async (e) => {
    const doe = e.target.closest('button')?.dataset.indDoe;
    if (doe === 'overnemen') await ploegen({ doe });
    if (doe === 'nieuw') {
      const naam = await vraagTekst('Hoe heet de nieuwe ploeg?', { ja: 'Toevoegen', max: 60 });
      if (naam?.trim()) await ploegen({ doe, naam });
    }
    if (doe === 'bekend') await bekend({ alles: true, bekend: true });
  });
  el('indelingploegen').addEventListener('click', async (e) => {
    const { indToon, indBekend, aan, indNaam, indWeg } = e.target.closest('button')?.dataset ?? {};
    const naamVan = (id) => stand.ploegen.find((p) => p.id === Number(id))?.naam;
    if (indToon) {
      Object.assign(filter, { nu: '', straks: indToon, blijft: '', zoek: '' });
      el('indzoek').value = '';
      teken();
      el('indelingspelers').scrollIntoView({ block: 'start' });
    } else if (indBekend) await bekend({ id: Number(indBekend), bekend: Boolean(aan) });
    else if (indNaam) {
      const naam = await vraagTekst(`Nieuwe naam voor ${naamVan(indNaam)}`, { ja: 'Bewaren', standaard: naamVan(indNaam), max: 60 });
      if (naam?.trim()) await ploegen({ doe: 'naam', id: Number(indNaam), naam });
    } else if (indWeg && (await bevestig(`${naamVan(indWeg)} schrappen?`, { ja: 'Schrappen', gevaar: true }))) await ploegen({ doe: 'weg', id: Number(indWeg) });
  });
  el('indnu').addEventListener('change', (e) => { filter.nu = e.target.value; tekenLijst(); });
  el('indstraks').addEventListener('change', (e) => { filter.straks = e.target.value; tekenLijst(); });
  el('indblijf').addEventListener('change', (e) => { filter.blijft = e.target.value; tekenLijst(); });
  koppelBlijfBeheer(laadIndeling);
  el('indzoek').addEventListener('input', (e) => {
    filter.zoek = e.target.value;
    // Wie op naam zoekt, weet vaak niet in welke ploeg: dan telt de hele lijst.
    if (filter.zoek && filter.nu) { filter.nu = ''; el('indnu').value = ''; }
    tekenLijst();
  });
  el('indelinglijst').addEventListener('change', (e) => {
    const id = e.target.dataset.indPlaats;
    if (id) plaats([id], e.target.value ? Number(e.target.value) : null);
  });
  el('indsamenknop').addEventListener('click', async () => {
    const naar = Number(el('indsamenploeg').value);
    if (!naar) return zeg('Kies eerst een ploeg.');
    await plaats(teZetten(gefilterd(stand.spelers, filter, blijfVan(stand.blijf)), blijfVan(stand.blijf)).slice(0, HOOGSTENS).map((s) => s.id), naar);
  });
}
