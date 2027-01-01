// Lidgeld beheren (C64 tot C67, 0.104.0): aanzetten, bedragen per ploeg, wie betaalde, en het bankbestand.
//
// Het bankbestand blijft op dit toestel: bankbestand.js leest het, en enkel wat de beheerder bevestigt
// gaat naar de server, zonder naam of rekening van wie betaalde.

import { api } from '../api.js';
import { alsTekst, kenmerkVan, koppel, leesBankbestand } from '../bankbestand.js';
import { bewaarAlsBestand } from '../bestand.js';
import { el, toon, veilig } from '../hulp.js';
import { alsBedrag, naarCent } from '../officials-hulp.js';
import { qrSvg } from '../qr.js';
import { bevestig, vraagKeuze, vraagTekst } from '../vraag.js';
import { dagTekst } from './lidgeld.js';

const PAD = '/api/admin/lidgeld';
const STATUS = { open: 'open', deels: 'deels betaald', betaald: 'betaald', teveel: 'te veel betaald', niets: 'niets te betalen', geen: 'geen bedrag' };

let stand = null;
let bank = null; // wat er in het bankbestand stond; weg zodra je het scherm opnieuw opent
const keuze = { status: '', ploeg: '', zoek: '' };
const gekozen = new Set();
const openRijen = new Set();

const leden = (n) => (n === 1 ? '1 lid' : `${n} leden`);
const stuks = (n) => (n === 1 ? '1 storting' : `${n} stortingen`);
const som = (lijst, wat) => lijst.reduce((t, x) => t + (wat(x) ?? 0), 0);
const openVan = (l) => Math.max(0, (l.bedrag_cent ?? 0) - l.betaald_cent);
const veldBedrag = (cent) => (cent === null || cent === undefined ? '' : alsBedrag(cent).replace('€ ', ''));
const kaal = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Wie er in de lijst staat, volgens de filters. */
export function gefilterd(lijst, { status, ploeg, zoek }) {
  const woorden = kaal(zoek).split(/\s+/).filter(Boolean);
  return lijst.filter((l) => (!status || l.status === status) && (!ploeg || (l.ploegen ?? '').split(', ').includes(ploeg)) && woorden.every((w) => kaal(`${l.naam} ${l.mededeling}`).includes(w)));
}

export function standHtml(s) {
  return `<label class="veld"><span>Rekeningnummer van de club</span><input type="text" id="lidgeldiban" autocomplete="off" spellcheck="false" maxlength="42" value="${veilig(s.iban)}"></label>
    <label class="veld"><span>Op naam van</span><input type="text" id="lidgeldnaam" autocomplete="off" maxlength="70" value="${veilig(s.begunstigde)}"></label>
    <div class="knoppenrij"><button type="button" id="lidgeldrekening">Rekening bewaren</button><button type="button" class="stil" id="lidgeldaanuit">${s.aan ? 'Lidgeld uitzetten' : 'Lidgeld aanzetten'}</button></div>
    ${s.proefcode ? `<details class="deel"><summary>De QR-code eerst zelf proberen</summary><p class="klein">Scan deze code met je eigen bankapp en kijk of rekening, naam en mededeling juist staan. Je hoeft de cent niet te betalen. Probeer het ook eens met de app van een andere bank.</p>${qrSvg(s.proefcode, 'Proefcode')}</details>` : ''}`;
}

export const bedragenHtml = (ploegen) => ploegen.map((p) => `<tr><td>${veilig(p.naam)}</td><td data-kop="Spelers">${p.spelers === 1 ? '1 speler' : `${p.spelers} spelers`}</td>
    <td data-kop="Bedrag"><label class="veld-rij">€ <input type="text" class="lidgeldbedrag" inputmode="decimal" autocomplete="off" data-ploeg="${veilig(p.guid)}" aria-label="Bedrag voor ${veilig(p.naam)}" value="${veldBedrag(p.bedrag_cent)}"></label></td></tr>`).join('')
  || '<tr><td colspan="3">Er zijn dit seizoen nog geen ploegen.</td></tr>';

export function tegelsHtml(lijst, status) {
  const tegel = (k, naam) => {
    const n = lijst.filter((l) => l.status === k).length;
    return n || k === status ? `<button type="button" class="tegel${k === 'teveel' || k === 'geen' ? ' let' : ''}" data-status="${k}" aria-pressed="${k === status}"><b>${n}</b><span>${naam}</span></button>` : '';
  };
  return `<div class="tegels">${Object.entries(STATUS).map(([k, naam]) => tegel(k, naam)).join('')}</div>
    <p>Ontvangen: <strong>${alsBedrag(som(lijst, (l) => l.betaald_cent))}</strong>. Nog te ontvangen: <strong>${alsBedrag(som(lijst, openVan))}</strong>.</p>`;
}

function rijHtml(l, vandaag) {
  const open = openVan(l);
  return `<li class="lidgeldrij" data-id="${l.id}">
    <div class="lidgeldkop">${open ? `<input type="checkbox" data-kies="${l.id}" aria-label="${veilig(l.naam)} kiezen"${gekozen.has(l.id) ? ' checked' : ''}>` : '<span class="geenvink"></span>'}
      <button type="button" class="alslink" data-open="${l.id}" aria-expanded="${openRijen.has(l.id)}">${veilig(l.naam)}</button>
      <span class="klein">${veilig(l.ploegen ?? 'niet meer in een ploeg')}</span>
      <span class="lidgeldbedragen"><span class="lidgeldvlag ${l.status}">${STATUS[l.status]}</span> ${l.status === 'deels' || l.status === 'teveel' ? `${alsBedrag(l.betaald_cent)} van ` : ''}${l.bedrag_cent === null ? '' : alsBedrag(l.bedrag_cent)}</span></div>
    ${openRijen.has(l.id) ? `<div class="wijzigvak">
      <p>Mededeling: <strong>${veilig(l.mededeling)}</strong>${l.eigen ? '. Dit lid heeft een eigen bedrag.' : ''}</p>
      ${l.ziet === 'niemand' ? '<p class="klein">Dit lid ziet zijn lidgeld niet in de app: het is jonger dan 18 of de geboortedatum ontbreekt, en er is geen ouder gekoppeld.</p>' : ''}
      ${l.betalingen.length ? `<ul class="lijst-rijen">${l.betalingen.map((b) => `<li>${dagTekst(b.datum)}: ${alsBedrag(b.cent)} <span class="klein">${b.bron === 'bank' ? 'uit een bankbestand' : 'met de hand'}</span> <button type="button" class="alslink" data-weg="${b.id}">Weghalen</button></li>`).join('')}</ul>` : ''}
      <div class="velden"><label>Bedrag<input type="text" inputmode="decimal" data-bedrag value="${veldBedrag(open || null)}"></label><label>Betaald op<input type="date" data-datum max="${vandaag}" value="${vandaag}"></label></div>
      <div class="knoppen"><button type="button" data-noteer="${l.id}">Betaling noteren</button><button type="button" class="stil" data-eigen="${l.id}">Ander bedrag voor dit lid</button></div>
    </div>` : ''}</li>`;
}

export const lijstHtml = (lijst, vandaag) => (lijst.length ? `<ul class="lijst-kaarten">${lijst.map((l) => rijHtml(l, vandaag)).join('')}</ul>` : '<p>Niemand in deze lijst.</p>');

const stortingHtml = (s) => `${dagTekst(s.datum)}: <strong>${alsBedrag(s.cent)}</strong>${s.naam ? ` van ${veilig(s.naam)}` : ''}${s.tekst ? ` <span class="klein">${veilig(s.tekst)}</span>` : ''}`;

/** Wat er in het bankbestand stond, voor er iets gebeurt. */
export function bankHtml(b) {
  const rij = (s, i, soort) => {
    const open = openVan(s.lid);
    const verschil = soort === 'nieuw' && s.cent !== open ? ` <span class="klein">(er staat ${alsBedrag(open)} open)</span>` : '';
    return `<li><label class="vinkje"><input type="checkbox" data-storting="${soort}-${i}"${s.vink ? ' checked' : ''}> <span><strong>${veilig(s.lid.naam)}</strong>${verschil}<br>${stortingHtml(s)}</span></label></li>`;
  };
  const aan = [...b.nieuw, ...b.volledig].filter((s) => s.vink);
  return `<p>In dit bestand (${b.soort}) ${b.totaal === 1 ? 'staat' : 'staan'} ${stuks(b.totaal)}. Er is nog niets bewaard.</p>
    ${b.nieuw.length ? `<h4>Herkend (${b.nieuw.length})</h4><ul class="lijst-rijen">${b.nieuw.map((s, i) => rij(s, i, 'nieuw')).join('')}</ul>` : '<p>Er is geen nieuwe storting met een mededeling van de app.</p>'}
    ${b.volledig.length ? `<h4>Al betaald (${b.volledig.length})</h4><p class="klein">Bij deze leden stond niets meer open. Misschien noteerde je de betaling al met de hand. Vink enkel aan wat echt nog niet geteld is.</p><ul class="lijst-rijen">${b.volledig.map((s, i) => rij(s, i, 'volledig')).join('')}</ul>` : ''}
    ${b.alVerwerkt ? `<p class="klein">${b.alVerwerkt === 1 ? '1 storting was' : `${b.alVerwerkt} stortingen waren`} al eerder verwerkt uit een bankbestand, en tellen niet opnieuw.</p>` : ''}
    ${b.onbekend.length ? `<details class="deel"${b.nieuw.length ? '' : ' open'}><summary>Andere stortingen (${b.onbekend.length})</summary><p class="klein">Zonder een mededeling die de app kent. Is het toch lidgeld, zeg dan van wie.</p><ul class="lijst-rijen">${b.onbekend.map((s, i) => `<li>${stortingHtml(s)} <button type="button" class="alslink" data-toewijzen="${i}">Van wie?</button></li>`).join('')}</ul></details>` : ''}
    <div class="knoppenrij"><button type="button" id="lidgeldbankdoe"${aan.length ? '' : ' disabled'}>${aan.length ? `${stuks(aan.length)} verwerken, samen ${alsBedrag(som(aan, (s) => s.cent))}` : 'Niets gekozen'}</button><button type="button" class="stil" id="lidgeldbankweg">Sluiten</button></div>`;
}

/** Voor wie iets toewijst: eerst de leden van wie de naam in de storting staat. */
export function kandidaten(storting, lijst) {
  const tekst = ` ${kaal(`${storting.naam} ${storting.tekst}`).replace(/[^a-z0-9]+/g, ' ')} `;
  const punten = (l) => (tekst.includes(` ${kaal(l.achternaam).replace(/[^a-z0-9]+/g, ' ')} `) ? 2 : 0) + (tekst.includes(` ${kaal(l.voornaam).replace(/[^a-z0-9]+/g, ' ')} `) ? 1 : 0);
  return lijst.map((l) => ({ l, p: punten(l) })).sort((a, b) => b.p - a.p);
}

/** Excel voert een veld uit dat met = begint; een naam kiest iemand zelf. */
const veld = (w) => {
  const t = String(w ?? '');
  const tekst = /^[=@+\t-]/.test(t) && !/^\+\+\+\d/.test(t) ? `'${t}` : t;
  return /[";\r\n]/.test(tekst) ? `"${tekst.replace(/"/g, '""')}"` : tekst;
};
export function alsCsv(lijst) {
  const kop = ['Achternaam', 'Voornaam', 'Ploegen', 'Te betalen', 'Betaald', 'Stand', 'Laatste betaling', 'Mededeling'];
  const rijen = lijst.map((l) => [l.achternaam, l.voornaam, l.ploegen, veldBedrag(l.bedrag_cent), veldBedrag(l.betaald_cent), STATUS[l.status], l.betalingen.length ? dagTekst(l.betalingen.at(-1).datum) : '', l.mededeling.replace(/\+/g, '')]);
  return `\uFEFF${[kop, ...rijen].map((r) => r.map(veld).join(';')).join('\r\n')}\r\n`;
}

const zichtbaar = () => gefilterd(stand.leden, keuze);

function tekenLijst() {
  const lijst = zichtbaar();
  el('lidgeldtegels').innerHTML = tegelsHtml(stand.leden, keuze.status);
  el('lidgeldlijst').innerHTML = lijstHtml(lijst, stand.vandaag);
  const teKiezen = lijst.filter(openVan);
  el('lidgeldalles').hidden = !teKiezen.length;
  el('lidgeldalles').textContent = teKiezen.length && teKiezen.every((l) => gekozen.has(l.id)) ? 'Niemand kiezen' : `Iedereen in de lijst kiezen (${teKiezen.length})`;
  tekenSamen();
}

function tekenSamen() {
  const wie = stand.leden.filter((l) => gekozen.has(l.id));
  el('lidgeldsamen').hidden = !wie.length;
  el('lidgeldsamenknop').textContent = `${leden(wie.length)} op betaald zetten, samen ${alsBedrag(som(wie, openVan))}`;
}

function tekenBank() {
  el('lidgeldbankuit').innerHTML = bank ? bankHtml(bank) : '';
}

function teken() {
  el('lidgeldseizoen').textContent = stand.seizoen;
  el('lidgeldaan').innerHTML = stand.aan ? 'Lidgeld staat <strong>aan</strong>: leden en ouders zien het in het menu onder hun naam.' : 'Lidgeld staat <strong>uit</strong>: niemand ziet er iets van. Je kan hieronder alles klaarzetten.';
  el('lidgeldstand').innerHTML = standHtml(stand);
  el('lidgeldbedragen').innerHTML = bedragenHtml(stand.ploegen);
  const ploegen = stand.ploegen.map((p) => p.naam);
  if (!ploegen.includes(keuze.ploeg)) keuze.ploeg = '';
  el('lidgeldploeg').innerHTML = `<option value="">Alle ploegen</option>${ploegen.map((n) => `<option${n === keuze.ploeg ? ' selected' : ''}>${veilig(n)}</option>`).join('')}`;
  const blind = stand.leden.filter((l) => l.ziet === 'niemand');
  el('lidgeldblind').hidden = !blind.length;
  el('lidgeldblind').innerHTML = `<summary>${blind.length === 1 ? '1 lid ziet zijn lidgeld niet' : `${blind.length} leden zien hun lidgeld niet`}</summary><p class="klein">Jonger dan 18 of zonder geboortedatum, en geen ouder gekoppeld. Vul dat aan bij <strong>Personen</strong>.</p><p>${blind.map((l) => veilig(l.naam)).join(', ')}</p>`;
  for (const id of [...gekozen]) if (!stand.leden.some((l) => l.id === id && openVan(l))) gekozen.delete(id);
  el('lidgeldwerk').hidden = !stand.leden.length;
  el('lidgeldleeg').hidden = stand.leden.length > 0;
  tekenLijst();
}

export async function laadLidgeldBeheer({ vers = true } = {}) {
  if (vers) { bank = null; tekenBank(); }
  const uit = await api(PAD);
  el('lidgeldlijf').hidden = uit.status !== 200;
  if (uit.status !== 200) return void toon('lidgeldmelding', `Het lidgeld ophalen lukte niet: ${uit.body?.fout}`, true);
  if (vers) el('lidgeldmelding').hidden = true;
  stand = uit.body;
  stand.ploegen.sort((a, b) => a.naam.localeCompare(b.naam, 'nl', { numeric: true })); // U8 voor U10
  // Staat alles ingesteld, dan kom je hier voor wie betaalde.
  if (vers) for (const id of ['lidgelddeelrekening', 'lidgelddeelbedragen']) el(id).open = !stand.aan;
  if (!el('lidgeldsamendatum').value) el('lidgeldsamendatum').value = stand.vandaag;
  el('lidgeldsamendatum').max = stand.vandaag;
  teken();
}

/** Stuurt iets, zegt wat ervan kwam, en haalt de lijst opnieuw op. */
async function doe(pad, body, gelukt) {
  const uit = await api(`${PAD}/${pad}`, 'POST', body);
  if (uit.status === 200) await laadLidgeldBeheer({ vers: false });
  toon('lidgeldmelding', uit.status === 200 ? (typeof gelukt === 'function' ? gelukt(uit.body) : gelukt) : `Dat lukte niet: ${uit.body?.fout}`, uit.status !== 200);
  return uit.status === 200;
}

const genoteerd = ({ aantal, overgeslagen }) => `${aantal === 1 ? '1 betaling genoteerd' : `${aantal} betalingen genoteerd`}.${overgeslagen ? ` ${overgeslagen} niet: daar was intussen al iets gewijzigd. De lijst is bijgewerkt.` : ''}`;
const lidVan = (id) => stand.leden.find((l) => l.id === Number(id));

async function bewaarRekening(aan) {
  const nieuw = { aan, iban: el('lidgeldiban').value, begunstigde: el('lidgeldnaam').value };
  const plat = (t) => t.replace(/\s/g, '').toUpperCase();
  const andere = stand.iban && plat(nieuw.iban) !== plat(stand.iban);
  if (andere && !(await bevestig(`De rekening wijzigen naar ${nieuw.iban.trim() || 'geen rekening'}? Elke beheerder van het lidgeld krijgt hier een bericht van.`, { ja: 'Wijzigen' }))) return;
  if (aan && !stand.aan && !(await bevestig('Lidgeld aanzetten? Leden van 18 en ouder en ouders zien dan hun bedrag, met een QR-code om te betalen. Er vertrekt geen bericht.', { ja: 'Aanzetten' }))) return;
  if (!aan && stand.aan && !(await bevestig('Lidgeld uitzetten? Niemand ziet het dan nog in de app. Wat je noteerde, blijft bewaard.', { ja: 'Uitzetten' }))) return;
  await doe('instellen', nieuw, aan && !stand.aan ? 'Lidgeld staat aan.' : !aan && stand.aan ? 'Lidgeld staat uit.' : 'De rekening is bewaard.');
}

async function bewaarBedragen() {
  const gewijzigd = [];
  for (const vak of el('lidgeldbedragen').querySelectorAll('[data-ploeg]')) {
    const cent = vak.value.trim() === '' ? null : naarCent(vak.value);
    if (cent === null && vak.value.trim() !== '') { vak.focus(); return void toon('lidgeldmelding', `"${vak.value}" is geen bedrag. Schrijf bijvoorbeeld 250 of 250,50.`, true); }
    if (cent !== stand.ploegen.find((p) => p.guid === vak.dataset.ploeg).bedrag_cent) gewijzigd.push({ team_guid: vak.dataset.ploeg, cent });
  }
  if (!gewijzigd.length) return void toon('lidgeldmelding', 'Er is niets gewijzigd.');
  await doe('bedragen', { bedragen: gewijzigd }, 'De bedragen zijn bewaard.');
}

async function leesBestand(bestand) {
  if (!bestand) return;
  if (bestand.size > 20_000_000) return void toon('lidgeldmelding', 'Dit bestand is te groot. Download een kortere periode bij je bank.', true);
  const gelezen = leesBankbestand(alsTekst(new Uint8Array(await bestand.arrayBuffer())));
  el('lidgeldbestand').value = '';
  if (!gelezen) { bank = null; tekenBank(); return void toon('lidgeldmelding', 'Dit is geen CODA- of CAMT.053-bestand. Kies bij je bank een van die twee, en pak een zip-bestand eerst uit.', true); }
  const stortingen = await Promise.all(gelezen.stortingen.map(async (s) => ({ ...s, kenmerk: await kenmerkVan(s.sleutel) })));
  const k = koppel(stortingen, stand.leden);
  bank = { soort: gelezen.soort, totaal: stortingen.length, ...k, nieuw: k.nieuw.map((s) => ({ ...s, vink: true })), volledig: k.volledig.map((s) => ({ ...s, vink: false })) };
  el('lidgeldmelding').hidden = true;
  tekenBank();
}

async function verwerkBank() {
  const aan = [...bank.nieuw, ...bank.volledig].filter((s) => s.vink);
  const betalingen = aan.map((s) => ({ id: s.lid.id, cent: s.cent, datum: s.datum, al: s.lid.betaald_cent, kenmerk: s.kenmerk }));
  if (await doe('betaald', { bron: 'bank', betalingen }, genoteerd)) { bank = null; tekenBank(); }
}

async function wijsToe(i) {
  const s = bank.onbekend[i];
  const wie = kandidaten(s, stand.leden);
  // Herkent de app geen naam, dan staat er niemand klaar: zo wijs je niet per ongeluk de eerste van de lijst toe.
  const leeg = wie[0].p ? [] : [{ id: '', naam: 'Kies een lid' }];
  const id = await vraagKeuze(`Van wie is deze storting van ${alsBedrag(s.cent)}?`, [...leeg, ...wie.map(({ l }) => ({ id: l.id, naam: `${l.naam} (${openVan(l) ? `nog ${alsBedrag(openVan(l))}` : STATUS[l.status]})` }))], { ja: 'Toewijzen' });
  if (!id) return;
  bank.onbekend.splice(i, 1);
  bank.nieuw.push({ ...s, lid: lidVan(id), vink: true });
  tekenBank();
}

async function bijLijst(e) {
  const d = e.target.closest('button')?.dataset;
  if (!d) return;
  if (d.open) {
    const id = Number(d.open);
    if (!openRijen.delete(id)) openRijen.add(id);
    tekenLijst();
    el('lidgeldlijst').querySelector(`[data-open="${id}"]`)?.focus({ preventScroll: true });
  } else if (d.noteer) {
    const rij = e.target.closest('li.lidgeldrij');
    const cent = naarCent(rij.querySelector('[data-bedrag]').value);
    const datum = rij.querySelector('[data-datum]').value;
    if (!cent) return void toon('lidgeldmelding', 'Vul een bedrag in, bijvoorbeeld 250 of 250,50.', true);
    if (!datum) return void toon('lidgeldmelding', 'Vul in op welke dag er betaald is.', true);
    await doe('betaald', { bron: 'manueel', betalingen: [{ id: Number(d.noteer), cent, datum, al: lidVan(d.noteer).betaald_cent }] }, genoteerd);
  } else if (d.eigen) {
    const l = lidVan(d.eigen);
    const tekst = await vraagTekst(`Hoeveel betaalt ${l.naam}? Laat leeg voor het bedrag van de ploeg, en schrijf 0 als er niets te betalen is.`, { standaard: l.eigen ? veldBedrag(l.bedrag_cent) : '', max: 12 });
    if (tekst === null) return;
    const cent = tekst.trim() === '' ? null : naarCent(tekst);
    if (cent === null && tekst.trim() !== '') return void toon('lidgeldmelding', `"${tekst}" is geen bedrag.`, true);
    await doe('lid', { id: l.id, cent }, `Het bedrag van ${l.naam} is bewaard.`);
  } else if (d.weg) {
    if (await bevestig('Deze betaling weghalen? Het bedrag staat daarna weer open.', { ja: 'Weghalen', gevaar: true })) await doe('betaling-weg', { id: Number(d.weg) }, 'De betaling is weggehaald.');
  }
}

export function koppelLidgeldBeheer() {
  el('lidgeldstand').addEventListener('click', (e) => {
    if (e.target.id === 'lidgeldrekening') bewaarRekening(stand.aan);
    if (e.target.id === 'lidgeldaanuit') bewaarRekening(!stand.aan);
  });
  el('lidgeldoveral').addEventListener('click', () => {
    const cent = naarCent(el('lidgeldalle').value);
    if (cent === null) return void toon('lidgeldmelding', 'Vul eerst een bedrag in.', true);
    for (const vak of el('lidgeldbedragen').querySelectorAll('[data-ploeg]')) vak.value = veldBedrag(cent);
    toon('lidgeldmelding', 'Overal ingevuld, nog niet bewaard.');
  });
  el('lidgeldbedragbewaar').addEventListener('click', bewaarBedragen);
  el('lidgeldtegels').addEventListener('click', (e) => {
    const knop = e.target.closest('[data-status]');
    if (!knop) return;
    keuze.status = keuze.status === knop.dataset.status ? '' : knop.dataset.status;
    tekenLijst();
    el('lidgeldtegels').querySelector(`[data-status="${knop.dataset.status}"]`)?.focus({ preventScroll: true });
  });
  el('lidgeldploeg').addEventListener('change', () => { keuze.ploeg = el('lidgeldploeg').value; tekenLijst(); });
  el('lidgeldzoek').addEventListener('input', () => { keuze.zoek = el('lidgeldzoek').value; tekenLijst(); });
  el('lidgeldlijst').addEventListener('click', bijLijst);
  el('lidgeldlijst').addEventListener('change', (e) => {
    const id = Number(e.target.dataset.kies);
    if (!id) return;
    if (e.target.checked) gekozen.add(id); else gekozen.delete(id);
    tekenSamen();
  });
  el('lidgeldalles').addEventListener('click', () => {
    const ids = zichtbaar().filter(openVan).map((l) => l.id);
    const alle = ids.every((id) => gekozen.has(id));
    for (const id of ids) if (alle) gekozen.delete(id); else gekozen.add(id);
    tekenLijst();
  });
  el('lidgeldsamenknop').addEventListener('click', async () => {
    const wie = stand.leden.filter((l) => gekozen.has(l.id));
    const datum = el('lidgeldsamendatum').value;
    if (!datum) return void toon('lidgeldmelding', 'Vul in op welke dag er betaald is.', true);
    if (!(await bevestig(`${leden(wie.length)} op betaald zetten, samen ${alsBedrag(som(wie, openVan))}, met datum ${dagTekst(datum)}?`, { ja: 'Op betaald zetten' }))) return;
    await doe('betaald', { bron: 'manueel', betalingen: wie.map((l) => ({ id: l.id, cent: openVan(l), datum, al: l.betaald_cent })) }, genoteerd);
  });
  el('lidgeldcsv').addEventListener('click', () => bewaarAlsBestand(alsCsv(zichtbaar()), `lidgeld-${stand.vandaag}.csv`));
  el('lidgeldbestand').addEventListener('change', (e) => leesBestand(e.target.files[0]));
  el('lidgeldbankuit').addEventListener('change', (e) => {
    const [soort, i] = (e.target.dataset.storting ?? '').split('-');
    if (!soort) return;
    bank[soort][i].vink = e.target.checked;
    tekenBank();
    el('lidgeldbankuit').querySelector(`[data-storting="${soort}-${i}"]`)?.focus({ preventScroll: true });
  });
  el('lidgeldbankuit').addEventListener('click', (e) => {
    if (e.target.id === 'lidgeldbankdoe') verwerkBank();
    if (e.target.id === 'lidgeldbankweg') { bank = null; tekenBank(); }
    if (e.target.dataset.toewijzen) wijsToe(Number(e.target.dataset.toewijzen));
  });
}
