// Vervoer naar een uitwedstrijd (S3, 0.88.0): wie rijdt, en wie rijdt met wie mee.
//
// Het vak staat onder de kaart van de wedstrijd, in Mijn agenda en bij het programma
// van een ploeg. De ouders regelen het zelf; de begeleiding ziet er ook wie nog
// niets heeft.
//
// Het vak heeft twee delen (S100, 0.103.0): *Voor je gezin*, dat enkel het kind en zijn
// ouders zien, en *Voor de ploeg*. Bij elk deel staat wie het ziet: dat is precies waarin
// ze verschillen. In het gezin spreek je heen en terug apart af, met een symbool (S114,
// 0.105.0). Dat kan ook bij een training, en daar kan het elke week zo zijn, of altijd (S119,
// 0.106.0). De standaard per kind staat ook in Mijn voorkeuren: zie heenenterug.js. Wie zelf gaat, kan er
// bij een training een bus bij kiezen (S120, 0.107.0): zie bus.js.

import { api } from '../api.js';
import { veilig } from '../hulp.js';
import { icoon } from '../iconen.js';
import { bevestig } from '../vraag.js';
import { busHtml, busKlik, buslijnen } from './bus.js';

const plaatsen = (n) => `${n} ${n === 1 ? 'plaats' : 'plaatsen'}`;

/** Hoe je kan gaan: het symbool en het woord erbij. Een ouder staat er met zijn naam. */
const WIJZEN = { zelf: ['zelf', 'Zelf'], ander: ['mensen', 'Iemand anders'] };

/** De knop op de kaart, met wat er al is. Rijdt er iemand, dan volstaat het icoon, zoals bij de taken (0.99.3). */
export function vervoerKnop(it) {
  if (!it.vervoer) return '';
  // Waar het over de ploeg gaat (begeleiding), zegt de knop niets over het eigen gezin.
  return `<div class="vervoer"><button type="button" class="stil" data-vervoer="${Number(it.id)}" data-soort="${it.soort === 'training' ? 'training' : 'wedstrijd'}"${it.vervoer.gezin ? ' data-met-gezin' : ''} aria-expanded="false">${standHtml(it.vervoer)}</button>${buslijnen(it)}<div data-vervoervak hidden></div></div>`;
}

/** Eén richting op de kaart: het symbool, en bij een ouder zijn naam. Een schermlezer krijgt het woord. */
const ritHtml = (r) => (r.hoe === 'ouder' ? `${icoon('auto')}${r.ik ? '<b>Jij</b>' : `<b translate="no">${veilig(r.wie)}</b>`}`
  : r.bus ? `<span class="ritwijze">${icoon('bus')}<span class="alleen-voorlezen">met de bus</span> <b translate="no">${veilig(r.bus.lijn)}</b></span>`
  : `<span class="ritwijze" title="${WIJZEN[r.hoe][1]}">${icoon(WIJZEN[r.hoe][0])}<span class="alleen-voorlezen">${WIJZEN[r.hoe][1]}</span></span>`);

const richtingHtml = (woord, r) => (r ? `<span class="rit"><span>${woord}</span> ${ritHtml(r)}</span>` : '');

/** 'Max heen [zelf] terug [auto] Mia', in het klein. */
const afspraakHtml = (g) => `<span class="ritten">${g.kind ? `<b translate="no">${veilig(g.kind)}</b>` : ''}${richtingHtml('heen', g.heen)}${richtingHtml('terug', g.terug)}</span>`;

/** Wat er al is, in enkele woorden (S93): 'geregeld' zei niet wat er geregeld was. */
export function standHtml({ thuis = false, gezin = [], ...ploeg }) {
  const klaar = gezin.filter((g) => g.heen || g.terug);
  const open = gezin.filter((g) => !g.heen && !g.terug);
  const delen = klaar.map(afspraakHtml);
  if (thuis) delen.push(...open.map((g) => `<span>${g.kind ? `Hoe gaat ${veilig(g.kind)}?` : 'Hoe ga je?'}</span>`));
  const thuisdeel = delen.length ? `${icoon('gezin')}<span class="alleen-voorlezen">Vervoer</span><span class="afspraken">${delen.join('')}</span>` : '';
  // Gaat iedereen van het gezin op zijn manier, dan is er bij de ploeg niets meer te zoeken.
  if (thuis || (klaar.length && !gezin.some((g) => !g.heen) && !ploeg.ik && !ploeg.met)) return thuisdeel;
  // Allebei: onder elkaar, elk met zijn icoon.
  return thuisdeel ? `<span class="regels"><span>${thuisdeel}</span><span>${ploegHtml(ploeg)}</span></span>` : ploegHtml(ploeg);
}

function ploegHtml({ autos, vrij, ik, met }) {
  if (!autos) return `${icoon('auto')}<span><span>Vervoer</span> <span class="stand">nog niemand</span></span>`;
  const plek = `<span class="stand">${vrij ? `${plaatsen(vrij)} vrij` : 'alles bezet'}</span>`;
  const wat = ik ? `<b>Jij rijdt</b> · ${plek}`
    : met ? `<span>Mee met</span> <b translate="no">${veilig(met)}</b>`
      : `<span>${autos === 1 ? '1 auto' : `${Number(autos)} auto's`}</span> · ${plek}`;
  return `${icoon('auto')}<span class="alleen-voorlezen">Vervoer</span><span>${wat}</span>`;
}

/** Hetzelfde, uit wat het open vak toont: na een wijziging klopt de knop erboven dan meteen (S92). */
export function standVan({ ploeg = true, gezin = [], autos, eigen }) {
  const rit = (r) => r && { hoe: r.hoe, wie: r.wie, ik: r.ik, ...(r.bus ? { bus: r.bus } : {}) };
  const kort = gezin.map((p) => ({ kind: p.ik ? null : p.naam, heen: rit(p.heen), terug: rit(p.terug) }));
  if (!ploeg) return { thuis: true, gezin: kort };
  const plek = eigen.find((p) => p.auto_id)?.auto_id;
  return { autos: autos.length, vrij: autos.reduce((n, a) => n + a.vrij, 0), ik: autos.some((a) => a.ik), met: autos.find((a) => a.id === plek)?.wie ?? null, gezin: kort };
}

const deel = (wat, titel, wie, inhoud) => `<div class="vervoerdeel" data-deel="${wat}"><p class="deeltitel">${icoon(wat === 'gezin' ? 'gezin' : 'auto')}<b>${titel}</b> <span class="klein">${wie}</span></p>${inhoud}</div>`;

const isZelfde = (a, b) => (a?.hoe ?? null) === (b?.hoe ?? null) && (a?.ouder_id ?? null) === (b?.ouder_id ?? null);

/** Eén richting: een rij knoppen met een symbool. Nog eens tikken haalt de keuze weg, zoals een vinkje. */
function keuzeRij(p, richting) {
  const nu = p[richting];
  const knop = (hoe, symbool, tekst, ouder = null) => {
    const aan = isZelfde(nu, { hoe, ouder_id: ouder?.id ?? null });
    return `<button type="button" class="keuze" data-keuze="ja" data-rit="${richting}" data-kind="${veilig(p.id)}" data-hoe="${aan ? '' : hoe}" data-ouder="${veilig(ouder?.id ?? '')}" aria-pressed="${aan}">${icoon(symbool)}<span${ouder && !ouder.ik ? ' translate="no"' : ''}>${tekst}</span></button>`;
  };
  const vraag = richting === 'heen' ? (p.ik ? 'Hoe ga je?' : `Hoe gaat ${veilig(p.naam)}?`) : p.ik ? 'En terug?' : `En ${veilig(p.naam)} terug?`;
  return `<div class="ritkeuze" role="group" aria-label="${vraag}"><p>${vraag}</p><div class="knoppen">${
    knop('zelf', ...WIJZEN.zelf)}${p.ouders.map((o) => knop('ouder', 'auto', o.ik ? 'Ik' : veilig(o.naam), o)).join('')}${knop('ander', ...WIJZEN.ander)}</div></div>`;
}

/** Heen en terug voor één kind, met *Terug op dezelfde manier*. Ook voor de standaard in Mijn voorkeuren; daar is er geen bus, want die hangt aan het uur van de training. */
export function keuzesHtml(p, { bus = false } = {}) {
  const terugOok = p.heen && !p.terug ? `<p><button type="button" class="stil" data-terug-ook data-rit="terug" data-kind="${veilig(p.id)}" data-hoe="${veilig(p.heen.hoe)}" data-ouder="${veilig(p.heen.ouder_id ?? '')}">Terug op dezelfde manier</button></p>` : '';
  return ['heen', 'terug'].map((r) => `${keuzeRij(p, r)}${bus || p[r]?.bus ? busHtml(p, r) : ''}`).join('') + terugOok;
}

/** Bij een training: gaat het altijd zo, of elke week op deze dag? `gewoonte` en `standaard` zijn er enkel daar. */
function gewoonteHtml(p) {
  if (p.gewoonte === undefined) return '';
  const knop = (wat, tekst) => `<button type="button" class="stil" data-gewoonte="${wat}" data-kind="${veilig(p.id)}">${tekst}</button>`;
  // Wat hier vanzelf staat: eerst wat elke week op deze dag geldt, dan de standaard.
  const vast = (r) => p.gewoonte?.[r] ?? p.standaard?.[r] ?? null;
  const zo = isZelfde(p.heen, vast('heen')) && isZelfde(p.terug, vast('terug'));
  if (p.gewoonte && zo) return `<div class="gewoonte"><p class="klein">Dit geldt elke week op deze dag, in deze zaal.</p>${knop('uit', 'Niet meer elke week')}</div>`;
  if (p.standaard && zo) return '<div class="gewoonte"><p class="klein">Zo gaat het bij elke training. Dat wijzig je in Mijn voorkeuren.</p></div>';
  const anders = p.gewoonte || p.standaard ? `<p class="klein"><span>Anders dan gewoonlijk:</span> ${afspraakHtml({ heen: vast('heen'), terug: vast('terug') })}</p>` : '';
  return p.heen || p.terug ? `<div class="gewoonte">${anders}${knop('altijd', 'Altijd zo')}${knop('aan', 'Elke week op deze dag zo')}</div>` : anders ? `<div class="gewoonte">${anders}</div>` : '';
}

/** Hoe iedereen van het gezin gaat en terugkomt. */
function gezinHtml({ gezin, ploeg, wijzigen, bus }) {
  if (!gezin.length) return '';
  const rij = (p) => {
    if (!wijzigen) return `<p>${p.heen || p.terug ? afspraakHtml({ kind: p.ik ? null : p.naam, ...p }) : 'Niets afgesproken.'}</p>`;
    return `<div class="gezinslid">${keuzesHtml(p, { bus })}${gewoonteHtml(p)}</div>`;
  };
  // Enkel voor een ouder die zelf kan brengen: een kind heeft geen auto, en wie al rijdt weet het.
  const kanRijden = ploeg && wijzigen && gezin.some((p) => !p.heen && p.ouders.some((o) => o.ik));
  return deel('gezin', 'Voor je gezin', 'enkel jullie zien dit', gezin.map(rij).join('')
    + (kanRijden ? '<p class="klein">Is er plaats voor andere spelers? Zet je auto dan hieronder, voor de ploeg.</p>' : ''));
}

/** Zuiver, zodat het zonder browser te testen is. */
export function vervoerHtml({ gezin = [], ploeg = true, bus = false, ...rest }) {
  return gezinHtml({ gezin, ploeg, wijzigen: rest.gezin_wijzigen, bus })
    + (ploeg ? deel('ploeg', 'Voor de ploeg', 'iedereen van de ploeg ziet dit', ploegdeelHtml({ ...rest, metGezin: gezin.length > 0 })) : '')
    + '<p class="melding fout" data-vervoerfout role="alert" hidden></p>';
}

function ploegdeelHtml({ autos, eigen, zonder, reed, wijzigen, metGezin }) {
  const mee = eigen.filter((p) => p.komt || p.auto_id);
  // Wie al meerijdt, haal je weg met het kruisje bij zijn naam: een grote knop trok te veel aandacht (Jurgen, S92).
  const weg = (m) => {
    const p = wijzigen && m.id && eigen.find((x) => x.id === m.id);
    if (!p) return veilig(m.naam);
    const zin = p.ik ? 'Ik rijd niet mee' : `${veilig(p.naam)} rijdt niet mee`;
    return `<span class="meerijder">${veilig(m.naam)}<button type="button" class="kruisje" data-plaats="${veilig(p.id)}" data-auto="" aria-label="${zin}" title="${zin}">×</button></span>`;
  };
  const knoppen = (a) => (!wijzigen ? '' : mee.map((p) => (p.auto_id !== a.id && a.vrij > 0 && !(p.ik && a.ik) ? `<button type="button" data-plaats="${veilig(p.id)}" data-auto="${Number(a.id)}">${p.ik ? 'Plaats voor mij' : `Plaats voor ${veilig(p.naam)}`}</button>` : '')).join(''));
  const lijst = autos.map((a) => `<li><p><b>${a.ik ? 'Jij rijdt' : veilig(a.wie)}</b> · <span>${a.vrij ? `nog ${plaatsen(a.vrij)} vrij` : 'vol'}</span>${a.vertrek ? ` <span>· vertrekt om ${veilig(a.vertrek)}</span>` : ''}</p>
      ${a.nota ? `<p class="klein" translate="no">${veilig(a.nota)}</p>` : ''}
      ${a.mee.length ? `<p class="klein">Rijdt mee: ${a.mee.map(weg).join(', ')}</p>` : ''}
      <div class="knoppen">${knoppen(a)}</div></li>`).join('');
  const mijn = autos.find((a) => a.ik);
  const vorm = !wijzigen ? '' : `<details${autos.length || metGezin ? '' : ' open'}><summary>${mijn ? 'Mijn auto aanpassen' : 'Ik kan rijden'}</summary>
      <div class="velden">
        <label>Plaatsen voor spelers <input type="number" inputmode="numeric" min="1" max="8" data-veld="plaatsen" value="${mijn ? Number(mijn.plaatsen) : 3}"></label>
        <label>Vertrek (niet verplicht) <input type="time" data-veld="vertrek" value="${veilig(mijn?.vertrek ?? '')}"></label>
        <label>Uitleg (niet verplicht) <input type="text" maxlength="120" data-veld="nota" placeholder="bv. vertrek aan de sporthal" value="${veilig(mijn?.nota ?? '')}"></label>
      </div>
      <p class="klein">Je eigen kind telt mee in de plaatsen.</p>
      <div class="knoppen"><button type="button" data-auto-bewaar>Bewaren</button>${mijn ? '<button type="button" class="stil" data-auto-weg>Ik rijd niet meer</button>' : ''}</div></details>`;
  return `${lijst ? `<ul class="autos">${lijst}</ul>` : '<p class="klein">Er rijdt nog niemand.</p>'}
    ${zonder?.length ? `<p class="klein"><b>Nog geen vervoer:</b> ${zonder.map(veilig).join(', ')}</p>` : ''}
    ${zonder && !zonder.length ? '<p class="klein">Iedereen die komt, heeft vervoer.</p>' : ''}
    ${reed?.length ? `<p class="klein"><b>Reden dit seizoen al:</b> ${reed.map((r) => `${veilig(r.naam)} (${Number(r.keer)} keer)`).join(', ')}</p>` : ''}
    ${vorm}`;
}

/** Opent of sluit het vak bij deze knop. `klaar` ververst de lijst eromheen, bij het sluiten na een wijziging. */
export async function schakelVervoer(knop, klaar = () => {}) {
  const vak = knop.parentElement.querySelector('[data-vervoervak]');
  const id = Number(knop.dataset.vervoer);
  const { soort } = knop.dataset;
  if (!vak.hidden) {
    vak.hidden = true;
    knop.setAttribute('aria-expanded', 'false');
    if (vak.dataset.gewijzigd) klaar();
    return;
  }
  const toon = (uit) => {
    if (uit.status === 200) {
      vak.innerHTML = vervoerHtml(uit.body);
      return;
    }
    const tekst = `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`;
    const p = vak.querySelector('[data-vervoerfout]');
    if (!p) vak.innerHTML = `<p class="melding fout">${veilig(tekst)}</p>`;
    else {
      p.textContent = tekst;
      p.hidden = false;
    }
  };
  const stuur = async (pad, body) => {
    for (const k of vak.querySelectorAll('button')) k.disabled = true;
    const uit = await api(pad, 'POST', body).catch(() => ({ status: 0 }));
    for (const k of vak.querySelectorAll('button')) k.disabled = false;
    if (uit.status === 200) vak.dataset.gewijzigd = '1';
    toon(uit);
    if (uit.status === 200) {
      const stand = standVan(uit.body);
      knop.innerHTML = standHtml('metGezin' in knop.dataset ? stand : { ...stand, gezin: [] });
    }
  };
  vak.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    // Het vak hangt in een lijst met een eigen luisteraar.
    e.stopPropagation();
    if (busKlik(b, { training: id, stuur })) return;
    if ('plaats' in b.dataset) stuur('/api/vervoer/plaats', { wedstrijd_id: id, persoon_id: b.dataset.plaats, auto_id: b.dataset.auto ? Number(b.dataset.auto) : null });
    else if ('rit' in b.dataset) stuur('/api/vervoer/gezin', { soort, id, kind_id: b.dataset.kind, richting: b.dataset.rit, hoe: b.dataset.hoe || null, ouder_id: b.dataset.ouder || null });
    else if ('gewoonte' in b.dataset) stuur('/api/vervoer/gewoonte', { training_id: id, kind_id: b.dataset.kind, aan: b.dataset.gewoonte !== 'uit', altijd: b.dataset.gewoonte === 'altijd' });
    else if ('autoWeg' in b.dataset) {
      if ((await bevestig('Je rijdt niet meer? Wie bij jou meereed, krijgt daar bericht van.', { ja: 'Ik rijd niet meer' }))) stuur('/api/vervoer/auto', { wedstrijd_id: id, plaatsen: 0 });
    } else if ('autoBewaar' in b.dataset) {
      const v = (n) => vak.querySelector(`[data-veld="${n}"]`).value;
      stuur('/api/vervoer/auto', { wedstrijd_id: id, plaatsen: Number(v('plaatsen')) || -1, vertrek: v('vertrek'), nota: v('nota') });
    }
  };
  vak.innerHTML = '<p class="klein">Laden…</p>';
  vak.hidden = false;
  knop.setAttribute('aria-expanded', 'true');
  toon(await api(`/api/vervoer?${soort}=${id}`).catch(() => ({ status: 0 })));
}
