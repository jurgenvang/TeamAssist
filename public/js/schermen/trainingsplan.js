// Trainingen plannen (S96, 0.101.0): een raster met alle zaalblokken, en blokjes van de ploegen
// die je erop sleept.
//
// Alles gebeurt in een ontwerp op de server; pas bij Toepassen verandert er iets voor de leden.
// Slepen werkt met de muis en met een vinger (lang drukken, want anders kan je niet meer scrollen).
// Tikken kan ook: eerst de ploeg, dan het blok. Zo werkt het ook met het toetsenbord.

import { api } from '../api.js';
import { el, meldKort, toon, veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';
import { bevestig } from '../vraag.js';
import { formulierHtml } from './zaalbeheer.js';

const DAGNAMEN = ['', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const PAD = '/api/admin/trainingsplan';
const DUREN = [45, 60, 75, 90, 105, 120, 150, 180];

// kies: wat er opgenomen is ({ ploeg } of { training }). dag: welke dag een telefoon toont.
// nazien: het overzicht voor het toepassen. blok: een zaalblok van volgend seizoen dat open staat.
const staat = { welk: 'nu', b: null, kies: null, dag: null, nazien: null, van: null, uur: false, blok: null };

const uren = (x) => `${x.begin}-${x.einde}`;
const keer = (n) => `${n} ${n === 1 ? 'training' : 'trainingen'}`;
const duurTekst = (m) => (m % 60 === 0 ? `${m / 60} uur` : m > 60 ? `${Math.floor(m / 60)} u ${m % 60}` : `${m} min`);

// --- Tekenen (zuiver, voor de tests) --------------------------------------------

/** Welk seizoen je invult. Staat bovenaan en blijft staan: een vergissing kost veel werk. */
export function seizoenHtml(b) {
  return b.seizoenen.map((s) => `<button type="button" class="planseizoen" data-seizoen="${s.welk}" aria-pressed="${s.welk === b.welk}"><strong>${veilig(s.naam)}</strong> <span>${s.welk === 'nu' ? 'loopt nu' : 'voorbereiding'}</span></button>`).join('');
}

export function balkHtml(b, nazien = false) {
  if (b.welk === 'volgend') {
    return `<p><strong>Je bereidt ${veilig(b.seizoen.naam)} voor.</strong> Leden zien hier niets van. Toepassen kan als dat seizoen gestart is, vanaf ${dagTitel(b.startbaar_vanaf)} ${b.startbaar_vanaf.slice(0, 4)}.</p>`;
  }
  const n = b.wijzigingen;
  return `<p><strong>Seizoen ${veilig(b.seizoen.naam)}.</strong> ${n ? `${n} ${n === 1 ? 'wijziging' : 'wijzigingen'}, nog niet toegepast. Leden zien ze nog niet.` : 'Wat hier staat, geldt nu.'}</p>
    ${n && !nazien ? '<button type="button" data-plan="nazien">Nakijken en toepassen</button>' : ''}`;
}

/** De blokjes die nog een plaats moeten krijgen: één per training die de ploeg nog mist. */
export function ploegenHtml(b, kies = null) {
  const nog = b.ploegen.filter((p) => p.geplaatst < p.aantal);
  const klaar = b.ploegen.length - nog.length;
  if (!b.ploegen.length) return '<p class="klein">De club volgt nog geen ploegen. Kies ze bij Ploegen.</p>';
  const blokje = (p) => {
    const n = p.aantal - p.geplaatst;
    const aan = kies?.ploeg === p.sleutel;
    return Array.from({ length: n }, (_, i) => `<li><button type="button" class="planploeg" data-ploeg="${veilig(p.sleutel)}" aria-pressed="${aan && !i}" aria-label="${veilig(`${p.naam}, nog ${n} te plaatsen`)}"><b>${veilig(p.naam)}</b> <span>${duurTekst(p.minuten)}</span></button></li>`).join('');
  };
  return `<h3>Nog te plaatsen in ${veilig(b.seizoen.naam)}${nog.length ? ` <span class="klein">${keer(nog.reduce((s, p) => s + p.aantal - p.geplaatst, 0))}</span>` : ''}</h3>
    ${nog.length ? `<ul class="planrij">${nog.map(blokje).join('')}</ul>` : '<p class="klein">Elke ploeg heeft al haar trainingen.</p>'}
    ${nog.length && klaar ? `<p class="klein">${klaar === 1 ? 'Eén ploeg heeft' : `${klaar} ploegen hebben`} al alle trainingen.</p>` : ''}`;
}

const zaalnaam = (b, id) => b.zalen.find((z) => z.id === id)?.naam ?? 'zaal verwijderd';

/** Wat er met het opgenomen blokje kan. */
export function kiesHtml(b, kies, uur = false) {
  if (!kies) return '<p class="klein">Sleep een ploeg naar een blok, of tik op allebei.</p>';
  if (kies.ploeg) {
    const p = b.ploegen.find((x) => x.sleutel === kies.ploeg);
    return `<p><strong>${veilig(p?.naam ?? '')}</strong> gekozen. Tik nu op een blok.</p><div class="blokknoppen"><button type="button" class="stil" data-plan="los">Annuleren</button></div>`;
  }
  const t = b.trainingen.find((x) => x.id === kies.training);
  if (!t) return '';
  const knoppen = uur
    ? `<form data-planuur="${veilig(t.id)}"><label class="veld">Van <input type="time" data-veld="begin" value="${t.begin}" required></label><label class="veld">Tot <input type="time" data-veld="einde" value="${t.einde}" required></label>
        <div class="blokknoppen"><button type="submit">Bewaren</button><button type="button" class="stil" data-plan="los">Annuleren</button></div></form>`
    : `<div class="blokknoppen"><button type="button" class="stil" data-plan="uur">Ander uur</button><button type="button" class="stil" data-plan="weg">Weghalen</button><button type="button" class="stil" data-plan="los">Annuleren</button></div>`;
  return `<p><strong>${veilig(t.naam)}</strong>, ${DAGNAMEN[t.weekdag]} ${uren(t)}, ${veilig(zaalnaam(b, t.zaal_id))}.${t.was ? ` <span class="klein">Nu nog ${DAGNAMEN[t.was.weekdag]} ${uren(t.was)}, ${veilig(zaalnaam(b, t.was.zaal_id))}.</span>` : ''}${uur ? '' : ' Tik op een blok om ze te verplaatsen.'}</p>${knoppen}`;
}

const SOORT = { nieuw: 'nieuw', verplaatst: 'verplaatst', vast: '' };

function trainingHtml(t, kies, volgend) {
  // Voor volgend seizoen is alles nieuw: dan zegt dat woord niets.
  const soort = t.onbekend ? 'ploeg bestaat niet meer' : volgend ? '' : SOORT[t.soort];
  const periode = t.van ? `vanaf ${dagTitel(t.van)}` : t.tot ? `tot ${dagTitel(t.tot)}` : '';
  return `<li><button type="button" class="planploeg${t.soort === 'vast' || volgend ? '' : ' anders'}${t.onbekend ? ' mis' : ''}" data-training="${veilig(t.id)}" aria-pressed="${kies?.training === t.id}"><b>${veilig(t.naam)}</b> <span>${uren(t)}</span>${[soort, periode].filter(Boolean).map((x) => ` <i>${veilig(x)}</i>`).join('')}</button></li>`;
}

function blokHtml(x, b, kies, wie) {
  const trainingen = x.trainingen.map((id) => b.trainingen.find((t) => t.id === id));
  const vrij = x.vrij.map((v) => `${uren(v)}${v.vrij > 1 ? ` (${v.vrij})` : ''}`).join(', ');
  const heelVrij = !trainingen.length && x.vrij.length === 1 && x.vrij[0].begin === x.begin && x.vrij[0].einde === x.einde;
  const volgend = b.welk === 'volgend';
  return `<div class="planblok${x.te_vol ? ' tevol' : ''}${x.vrij.length ? '' : ' volzet'}" data-blok="${x.id}">
    <div class="planblok-kop"><strong>${uren(x)}</strong>${x.terreinen > 1 ? ` <span>${x.terreinen} terreinen</span>` : ''}${volgend ? `<button type="button" class="alslink" data-blokwijzig="${x.id}" aria-label="${veilig(`Zaaluur ${uren(x)} wijzigen`)}">wijzig</button>` : ''}</div>
    ${trainingen.length ? `<ul>${trainingen.map((t) => trainingHtml(t, kies, volgend)).join('')}</ul>` : ''}
    <p class="planvrij">${x.te_vol ? 'te veel ploegen' : !x.vrij.length ? 'volzet' : heelVrij ? (x.vrij[0].vrij > 1 ? `${x.vrij[0].vrij} terreinen vrij` : 'vrij') : `vrij ${vrij}`}</p>
    ${kies ? `<button type="button" class="planhier" data-hier="${x.id}" aria-label="${veilig(`${wie} hier zetten: ${DAGNAMEN[x.weekdag]} ${uren(x)}, ${zaalnaam(b, x.zaal_id)}`)}">Hier zetten</button>` : ''}
  </div>`;
}

/** Zalen onder elkaar, dagen naast elkaar. Op een telefoon één dag tegelijk (`nu`). */
export function rasterHtml(b, { kies = null, dag = null, blok = null } = {}) {
  if (!b.blokken.length && b.welk === 'nu') return '<p class="klein">Er zijn nog geen zaaluren. Vul ze eerst in bij Zaalbeheer.</p>';
  const volgend = b.welk === 'volgend';
  const dagen = dagenVan(b);
  const wie = kies ? (b.ploegen.find((p) => p.sleutel === kies.ploeg) ?? b.trainingen.find((t) => t.id === kies.training))?.naam ?? '' : '';
  const rij = (z) => {
    const buiten = b.buiten.map((id) => b.trainingen.find((t) => t.id === id)).filter((t) => t.zaal_id === z.id);
    const op = (lijst, d) => lijst.filter((x) => x.weekdag === d);
    const eigen = b.blokken.filter((x) => x.zaal_id === z.id);
    if (!eigen.length && !buiten.length && !volgend) return '';
    const cellen = dagen.map((d) => {
      const open = blok && blok.zaal === z.id && blok.dag === d;
      return `<div class="plandag${d === dag ? ' nu' : ''}" role="group" aria-label="${veilig(`${z.naam}, ${DAGNAMEN[d]}`)}">${op(eigen, d).map((x) => blokHtml(x, b, kies, wie)).join('')}
        ${op(buiten, d).length ? `<div class="planblok buiten"><div class="planblok-kop"><strong>buiten de zaaluren</strong></div><ul>${op(buiten, d).map((t) => trainingHtml(t, kies, volgend)).join('')}</ul></div>` : ''}
        ${volgend && !open ? `<button type="button" class="alslink planerbij" data-bloknieuw="${veilig(z.id)}" data-dag="${d}" aria-label="${veilig(`Zaaluur toevoegen in ${z.naam} op ${DAGNAMEN[d]}`)}">+ zaaluur</button>` : ''}</div>`;
    }).join('');
    const open = blok?.zaal === z.id;
    const bestaand = open ? eigen.find((x) => x.id === blok.id) : null;
    return `<h3 class="planzaal${[...eigen, ...buiten].some((x) => x.weekdag === dag) || volgend ? ' nu' : ''}">${veilig(z.naam)}</h3>
      ${open ? `<div class="planform">${formulierHtml(bestaand && { ...bestaand, terreinen: bestaand.eigen_terreinen }, blok.dag, op(eigen, blok.dag).map((x) => x.einde).sort().pop(), z)}</div>` : ''}${cellen}`;
  };
  return b.zalen.map(rij).join('');
}

/** Enkel de dagen waarop er iets is. Voor volgend seizoen elke dag, want daar kan nog een uur bij. */
export function dagenVan(b) {
  const met = new Set([...b.blokken, ...b.trainingen].map((x) => x.weekdag));
  return [1, 2, 3, 4, 5, 6, 7].filter((d) => met.has(d) || (b.welk === 'volgend' && d < 6));
}

export const dagkoppenHtml = (b) => dagenVan(b).map((d) => `<div>${DAGNAMEN[d]}</div>`).join('');

export const dagkeuzeHtml = (b, dag) => dagenVan(b).map((d) => `<button type="button" data-dagkeuze="${d}" aria-pressed="${d === dag}" aria-label="${DAGNAMEN[d]}">${DAGNAMEN[d].slice(0, 2)}</button>`).join('');

/** Hoeveel keer per week en hoelang. */
export function nodigHtml(b) {
  const opties = (lijst, waarde, tekst) => [...new Set([...lijst, waarde])].sort((x, y) => x - y).map((n) => `<option value="${n}"${n === waarde ? ' selected' : ''}>${tekst(n)}</option>`).join('');
  const rij = (p) => `<tr><td>${veilig(p.naam)}</td><td><select data-nodig="aantal" data-voor="${veilig(p.sleutel)}" aria-label="${veilig(`Trainingen per week, ${p.naam}`)}">${opties([0, 1, 2, 3, 4, 5, 6, 7], p.aantal, (n) => `${n} per week`)}</select></td>
    <td><select data-nodig="minuten" data-voor="${veilig(p.sleutel)}" aria-label="${veilig(`Duur, ${p.naam}`)}">${opties(DUREN, p.minuten, duurTekst)}</select></td>
    <td class="klein">${p.geplaatst} geplaatst${p.elders ? `, waarvan ${p.elders} op een andere plaats` : ''}</td></tr>`;
  return b.ploegen.map(rij).join('');
}

/** Wat er gebeurt als je toepast. */
export function nazienHtml(p, vandaag) {
  const stukken = [`${keer(p.trainingen)} ${p.trainingen === 1 ? 'komt' : 'komen'} in de agenda's.`];
  if (p.vervallen) stukken.push(`${keer(p.vervallen)} op het oude uur ${p.vervallen === 1 ? 'verdwijnt' : 'verdwijnen'}.`);
  if (p.afgelast) stukken.push(`${keer(p.afgelast)} ${p.afgelast === 1 ? 'wordt' : 'worden'} afgelast, want er antwoordde al iemand.`);
  if (p.behouden) stukken.push(`${keer(p.behouden)} ${p.behouden === 1 ? 'blijft' : 'blijven'} staan, want iemand wijzigde ${p.behouden === 1 ? 'die' : 'ze'} met de hand.`);
  if (p.gesloten) stukken.push(`${p.gesloten} keer is de zaal gesloten.`);
  const let_op = [
    p.te_vol.length ? `Te veel ploegen samen op: ${p.te_vol.join(' · ')}.` : '',
    p.te_weinig.length ? `Nog niet alles geplaatst: ${p.te_weinig.map((x) => `${x.ploeg} (${x.nog})`).join(', ')}.` : '',
    p.over.length ? `Deze ploegen bestaan niet in de app en blijven in de planning staan: ${p.over.map((x) => `${x.ploeg} (${x.naar})`).join(', ')}.` : '',
  ].filter(Boolean);
  return `<h3>Toepassen op seizoen ${veilig(p.seizoen)}</h3>
    <label class="veld">Vanaf <input type="date" id="planvan" value="${p.van}" min="${vandaag}"></label>
    <ul class="lijst planregels">${p.regels.map((r) => `<li><b>${veilig(r.ploeg)}</b> ${r.wat === 'stopt' ? `stopt op ${veilig(r.was)}` : `${veilig(r.naar)}${r.was ? ` <span class="klein">nu ${veilig(r.was)}</span>` : ' <span class="klein">nieuw</span>'}`}${r.van !== p.van ? ` <span class="klein">vanaf ${dagTitel(r.van)}</span>` : ''}</li>`).join('')}</ul>
    <p>${veilig(stukken.join(' '))}</p>
    ${let_op.map((x) => `<p class="melding let">${veilig(x)}</p>`).join('')}
    <p class="klein">Er vertrekt geen bericht. Verwittig de ploegen zelf.</p>
    <div class="blokknoppen"><button type="button" data-plan="toepassen"${p.regels.length ? '' : ' disabled'}>Toepassen op ${veilig(p.seizoen)}</button><button type="button" class="stil" data-plan="terug">Verder plannen</button></div>`;
}

/** Tekent alles opnieuw, en zet het toetsenbord terug op de knop of keuze waar het stond. */
function teken() {
  const had = document.activeElement?.closest?.('#tab-planning') ? document.activeElement : null;
  const { b, kies } = staat;
  const tab = el('tab-planning');
  tab.classList.toggle('voorbereiding', b.welk === 'volgend');
  tab.classList.toggle('kiest', Boolean(kies));
  const dagen = dagenVan(b);
  if (!dagen.includes(staat.dag)) staat.dag = dagen[0] ?? null;
  el('planseizoenen').innerHTML = seizoenHtml(b);
  el('planbalk').innerHTML = balkHtml(b, Boolean(staat.nazien));
  el('plankies').innerHTML = kiesHtml(b, kies, staat.uur);
  el('planploegen').innerHTML = ploegenHtml(b, kies);
  el('plandagen').innerHTML = dagkeuzeHtml(b, staat.dag);
  const raster = el('planraster');
  raster.innerHTML = rasterHtml(b, staat);
  el('plandagkoppen').innerHTML = dagkoppenHtml(b);
  tab.style.setProperty('--dagen', dagen.length || 1);
  // Hoe hoog de balk van de app is, hangt af van het toestel en de tekstgrootte.
  tab.style.setProperty('--boven', `${document.querySelector('.topbalk').offsetHeight}px`);
  el('plannodiglijf').innerHTML = nodigHtml(b);
  el('plannodigkop').textContent = `Trainingen per week en duur, ${b.seizoen.naam}`;
  el('plannazien').hidden = !staat.nazien;
  el('planwerk').hidden = Boolean(staat.nazien);
  if (staat.nazien) el('plannazien').innerHTML = nazienHtml(staat.nazien, b.vandaag);
  el('planherbegin').textContent = b.welk === 'volgend' ? 'Opnieuw vertrekken van nu' : 'Wijzigingen weggooien';
  el('planherbegin').hidden = b.welk === 'volgend' ? !b.bewaard : !b.wijzigingen;
  if (had && !had.isConnected) {
    const zelfde = (x) => JSON.stringify({ ...x.dataset }) === JSON.stringify({ ...had.dataset });
    [...tab.querySelectorAll(had.tagName)].find((x) => zelfde(x) && x.getClientRects().length)?.focus({ preventScroll: true });
  }
}

// --- Praten met de server ---------------------------------------------------------

export async function laadPlanning() {
  const welk = staat.welk;
  const uit = await api(`${PAD}?seizoen=${welk}`);
  if (welk !== staat.welk) return;
  if (uit.status !== 200) {
    toon('planmelding', `De planning ophalen lukte niet: ${uit.body?.fout ?? 'geen verbinding'}.`, true);
    // Volgend seizoen kan al gestart zijn: dan terug naar wat wel kan.
    if (welk === 'volgend' && staat.b) staat.welk = staat.b.welk;
    return;
  }
  el('planmelding').hidden = true;
  Object.assign(staat, { b: uit.body, kies: null, nazien: null, uur: false, blok: null });
  teken();
}

let bezig = false;

async function doe(wat, body = {}, klaar = null) {
  if (bezig) return false;
  bezig = true;
  el('tab-planning').classList.add('bezig');
  const uit = await api(PAD, 'POST', { seizoen: staat.welk, doe: wat, ...body }).catch(() => ({ status: 0 }));
  bezig = false;
  el('tab-planning').classList.remove('bezig');
  if (uit.status !== 200) {
    meldKort(`Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
    return false;
  }
  const oud = new Map(staat.b.trainingen.map((t) => [t.id, `${t.zaal_id}${t.weekdag}${uren(t)}`]));
  Object.assign(staat, { b: uit.body, kies: null, uur: false, blok: null, nazien: null });
  teken();
  // Waar het blokje terechtkwam: daar gaat het toetsenbord verder, en het licht even op.
  const nieuw = wat === 'zet' && uit.body.trainingen.find((t) => oud.get(t.id) !== `${t.zaal_id}${t.weekdag}${uren(t)}`);
  const knop = nieuw && [...document.querySelectorAll('#planraster [data-training]')].find((x) => x.dataset.training === nieuw.id);
  if (knop) { knop.focus({ preventScroll: true }); knop.classList.add('vers'); }
  if (klaar) meldKort(typeof klaar === 'function' ? klaar(uit.body, nieuw) : klaar);
  return true;
}

const gezet = (b, t) => (t ? `${t.naam}: ${DAGNAMEN[t.weekdag]} ${uren(t)}, ${zaalnaam(b, t.zaal_id)}.` : 'Er is niets veranderd.');
const zetNeer = (kies, blokId) => doe('zet', { ...kies, blok_id: Number(blokId) }, gezet);

function neemOp(kies) {
  const zelfde = JSON.stringify(kies) === JSON.stringify(staat.kies);
  Object.assign(staat, { kies: zelfde ? null : kies, uur: false });
  const [veld, waarde] = Object.entries(kies)[0];
  teken();
  [...document.querySelectorAll(`#tab-planning [data-${veld}]`)].find((x) => x.dataset[veld] === waarde)?.focus({ preventScroll: true });
}

async function kijkNa(van) {
  const uit = await api(`${PAD}/toepassen`, 'POST', { versie: staat.b.versie, van }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) {
    meldKort(`Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
    if (uit.status === 409) await laadPlanning();
    return;
  }
  staat.nazien = uit.body;
  teken();
  el('plannazien').querySelector('h3').scrollIntoView({ block: 'center' });
}

async function pasToe(knop) {
  knop.disabled = true;
  const uit = await api(`${PAD}/toepassen`, 'POST', { versie: staat.b.versie, van: staat.nazien.van, uitvoeren: true }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) {
    knop.disabled = false;
    meldKort(`Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
    if (uit.status === 409) await laadPlanning();
    return;
  }
  await laadPlanning();
  meldKort(`Toegepast op ${uit.body.seizoen}: ${keer(uit.body.trainingen)} in de agenda's.`);
}

// --- Slepen -----------------------------------------------------------------------

const LANG = 260; // zo lang drukt een vinger voor het blokje loskomt; korter is scrollen
const RAND = 90; // zo dicht bij de rand schuift de pagina mee

function koppelSlepen(tab) {
  let s = null;
  const doel = (x, y) => document.elementFromPoint(x, y)?.closest('#planraster [data-blok], #planploegen, #plandagen [data-dagkeuze]') ?? null;
  const kiesVan = (knop) => (knop.dataset.training ? { training: knop.dataset.training } : { ploeg: knop.dataset.ploeg });

  const begin = () => {
    s.los = true;
    const r = s.knop.getBoundingClientRect();
    s.spook = s.knop.cloneNode(true);
    s.spook.className = 'planploeg planspook';
    s.spook.removeAttribute('data-training');
    s.spook.removeAttribute('data-ploeg');
    s.spook.setAttribute('aria-hidden', 'true');
    s.spook.style.width = `${r.width}px`;
    document.body.append(s.spook);
    s.knop.classList.add('opgenomen');
    tab.classList.add('sleept');
    navigator.vibrate?.(15);
    s.lus = setInterval(schuif, 16);
    volg();
  };
  const volg = () => {
    s.spook.style.transform = `translate(${s.x - s.spook.offsetWidth / 2}px, ${s.y - 22}px)`;
    const nu = doel(s.x, s.y);
    if (nu === s.op) return;
    s.op?.classList.remove('erop');
    s.op = nu;
    clearTimeout(s.wissel);
    // Boven een andere dag blijven hangen: dan toont de telefoon die dag.
    if (nu?.dataset.dagkeuze) s.wissel = setTimeout(() => toonDag(Number(nu.dataset.dagkeuze)), 350);
    nu?.classList.add('erop');
  };
  const schuif = () => {
    const boven = s.y < RAND + 60 ? s.y - RAND - 60 : 0;
    const onder = s.y > innerHeight - RAND ? s.y - innerHeight + RAND : 0;
    if (!boven && !onder) return;
    scrollBy(0, Math.max(-14, Math.min(14, (boven || onder) / 5)));
    volg();
  };
  const stop = () => {
    if (!s) return null;
    const uit = s;
    s = null;
    clearTimeout(uit.wacht);
    clearTimeout(uit.wissel);
    clearInterval(uit.lus);
    uit.spook?.remove();
    uit.op?.classList.remove('erop');
    uit.knop.classList.remove('opgenomen');
    tab.classList.remove('sleept');
    return uit;
  };

  tab.addEventListener('pointerdown', (e) => {
    const knop = e.target.closest('.planploeg');
    if (!knop || e.button || s || bezig) return;
    s = { knop, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, vinger: e.pointerType !== 'mouse' };
    if (s.vinger) s.wacht = setTimeout(() => { if (s && !s.los) begin(); }, LANG);
  });
  document.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return;
    [s.x, s.y] = [e.clientX, e.clientY];
    const ver = Math.hypot(s.x - s.x0, s.y - s.y0);
    if (s.los) volg();
    else if (ver > 8 && s.vinger) stop();
    else if (ver > 5 && !s.vinger) begin();
  });
  // Zonder dit neemt een telefoon de beweging over om te scrollen.
  document.addEventListener('touchmove', (e) => { if (s?.los) e.preventDefault(); }, { passive: false });
  tab.addEventListener('contextmenu', (e) => { if (s?.vinger && e.target.closest('.planploeg')) e.preventDefault(); });
  document.addEventListener('pointercancel', (e) => { if (e.pointerId === s?.id) stop(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && s) stop(); });
  document.addEventListener('pointerup', (e) => {
    if (!s || e.pointerId !== s.id) return;
    const uit = stop();
    if (!uit.los) return;
    // De tik die op het loslaten volgt, hoort bij het slepen.
    const slik = (k) => { k.stopPropagation(); k.preventDefault(); };
    document.addEventListener('click', slik, { capture: true, once: true });
    setTimeout(() => document.removeEventListener('click', slik, { capture: true }), 50);
    const op = doel(uit.x, uit.y);
    const kies = kiesVan(uit.knop);
    if (op?.dataset.blok) zetNeer(kies, op.dataset.blok);
    else if (op?.id === 'planploegen' && kies.training) doe('weg', kies, 'Van het raster gehaald.');
  });
}

/** Een andere dag op een telefoon, zonder alles opnieuw te tekenen: wie sleept, houdt zijn blokje vast. */
function toonDag(dag) {
  staat.dag = dag;
  const dagen = dagenVan(staat.b);
  for (const b of document.querySelectorAll('#plandagen [data-dagkeuze]')) b.setAttribute('aria-pressed', String(Number(b.dataset.dagkeuze) === dag));
  const vakje = document.createElement('div');
  vakje.innerHTML = rasterHtml(staat.b, staat);
  const oud = [...el('planraster').children];
  // Zelfde volgorde, dus de klassen volstaan.
  [...vakje.children].forEach((n, i) => oud[i]?.classList.toggle('nu', n.classList.contains('nu')));
  return dagen;
}

async function bewaarBlok(form) {
  const waarde = (veld) => form.querySelector(`[data-veld="${veld}"]`).value;
  const id = Number(form.dataset.blokformulier) || undefined;
  await doe('blok', { blok: { id, zaal_id: staat.blok.zaal, weekdag: Number(waarde('weekdag')), begin: waarde('begin'), einde: waarde('einde'), terreinen: Number(waarde('terreinen')) || undefined } }, `Zaaluur bewaard voor ${staat.b.seizoen.naam}.`);
}

export function koppelPlanning() {
  const tab = el('tab-planning');
  koppelSlepen(tab);
  tab.addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    const blok = e.target.closest('#planraster [data-blok]');
    if (!knop || knop.classList.contains('planhier')) {
      if (staat.kies && blok) await zetNeer(staat.kies, blok.dataset.blok);
      return;
    }
    const d = knop.dataset;
    if (d.seizoen && d.seizoen !== staat.welk) { staat.welk = d.seizoen; await laadPlanning(); }
    // Met een blokje in de hand is een ander blokje in het raster gewoon een plaats in dat blok.
    else if (d.training && staat.kies && staat.kies.training !== d.training && blok) await zetNeer(staat.kies, blok.dataset.blok);
    else if (d.training) neemOp({ training: d.training });
    else if (d.ploeg) neemOp({ ploeg: d.ploeg });
    else if (d.dagkeuze) toonDag(Number(d.dagkeuze));
    else if (d.blokwijzig) {
      const x = staat.b.blokken.find((y) => y.id === Number(d.blokwijzig));
      staat.blok = { id: x.id, zaal: x.zaal_id, dag: x.weekdag };
      teken();
      el('planraster').querySelector('form [data-veld="begin"]').focus();
    } else if (d.bloknieuw) {
      staat.blok = { zaal: d.bloknieuw, dag: Number(d.dag) };
      teken();
      el('planraster').querySelector('form [data-veld="begin"]').focus();
    } else if (knop.hasAttribute('data-annuleer')) { staat.blok = null; teken(); }
    else if (knop.hasAttribute('data-verwijder')) await doe('blok', { blok: { id: staat.blok.id, weg: true } }, `Zaaluur weg voor ${staat.b.seizoen.naam}.`);
    else if (d.plan === 'los') { Object.assign(staat, { kies: null, uur: false }); teken(); }
    else if (d.plan === 'uur') { staat.uur = true; teken(); el('plankies').querySelector('input').focus(); }
    else if (d.plan === 'weg') await doe('weg', staat.kies, 'Van het raster gehaald.');
    else if (d.plan === 'nazien') await kijkNa();
    else if (d.plan === 'terug') { staat.nazien = null; teken(); }
    else if (d.plan === 'toepassen') await pasToe(knop);
  });
  tab.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (e.target.dataset.blokformulier !== undefined) return bewaarBlok(e.target);
    if (e.target.dataset.planuur) {
      const t = staat.b.trainingen.find((x) => x.id === e.target.dataset.planuur);
      const blok = staat.b.blokken.find((b) => b.trainingen.includes(t.id));
      const waarde = (veld) => e.target.querySelector(`[data-veld="${veld}"]`).value;
      if (!blok) return meldKort('Zet de ploeg eerst op een blok.', true);
      return doe('zet', { training: t.id, blok_id: blok.id, begin: waarde('begin'), einde: waarde('einde') }, gezet);
    }
    return null;
  });
  tab.addEventListener('change', async (e) => {
    if (e.target.id === 'planvan') return kijkNa(e.target.value);
    const { nodig, voor } = e.target.dataset;
    if (nodig && !(await doe('nodig', { ploeg: voor, [nodig]: Number(e.target.value) }))) teken();
    return null;
  });
  el('planoveral').addEventListener('click', async () => {
    const [aantal, minuten] = [Number(el('planallesaantal').value), Number(el('planallesduur').value)];
    if (await bevestig(`Elke ploeg ${aantal} keer per week ${duurTekst(minuten)} in ${staat.b.seizoen.naam}? Wat al op het raster staat, verandert niet.`, { ja: 'Overal invullen' })) await doe('nodig', { ploeg: '*', aantal, minuten }, 'Overal ingevuld.');
  });
  el('planleeg').addEventListener('click', async () => {
    if (await bevestig(`Alle ploegen van het raster van ${staat.b.seizoen.naam} halen? ${staat.welk === 'nu' ? 'Hun trainingen blijven bestaan tot je toepast.' : 'Je begint dan met een leeg raster.'}`, { ja: 'Leegmaken' })) await doe('leeg', {}, 'Het raster is leeg.');
  });
  el('planherbegin').addEventListener('click', async () => {
    const vraag = staat.welk === 'volgend'
      ? `De voorbereiding van ${staat.b.seizoen.naam} weggooien? Je vertrekt dan opnieuw van de zaaluren en trainingen van nu.`
      : `Alle wijzigingen aan ${staat.b.seizoen.naam} weggooien? Je ziet dan weer de trainingen zoals ze nu zijn.`;
    if (await bevestig(vraag, { ja: 'Weggooien', gevaar: true })) await doe('herbegin', {}, 'Je vertrekt weer van nu.');
  });
}
