// Het scherm Zalen: de zalen, hun blokken en hun sluitingen.
//
// Sinds 0.61.0 (vraag van Jurgen): alle zalen onder elkaar om te kijken, en één
// gekozen zaal om te wijzigen. Zo staan er geen verwijderkruisjes in een lange
// lijst, en hoeft niemand de zaal nog eens te kiezen bij een nieuw blok.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';
import { ploegenHtml, planTekst, vrijTekst, wegTekst } from './zaaltoekennen.js';
import { bevestig } from '../vraag.js';

const DAGNAMEN = ['', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const DAGEN = [1, 2, 3, 4, 5, 6, 7];

// gekozen: het id van de zaal, of '' voor allemaal. open: het blok dat bewerkt
// wordt ({ id, reeks }) of de dag die er een bij krijgt ({ dag }). toekennen: de ploegen
// en het seizoen, of null voor wie de trainingen niet plant.
const staat = { zalen: [], sluitingen: [], gekozen: '', open: null, toekennen: null };

const wie = (b) => b.ploegen.join(' · ');
const uren = (b) => `${veilig(b.begin)}-${veilig(b.einde)}`;

/** Is er nog een terrein vrij? Zonder stand (één terrein): als er niemand op zit. */
const heeftPlaats = (b) => (b.stand ? b.stand.vrij > 0 : !b.bezet);

/**
 * Een blok waar nog plaats is, valt op (T18): een eigen kleur en het woord 'vrij',
 * met hoeveel terreinen als er meer zijn (S38). Wie erop zit, staat er ook bij.
 */
function blokHtml(b, wijzigbaar) {
  const vrij = vrijTekst(b);
  const inhoud = `${uren(b)} ${b.bezet ? `<span class="blok-wie">${veilig(wie(b))}</span> ` : ''}${vrij ? `<span class="${vrij === 'volzet' ? 'klein' : 'blok-vrij'}">${vrij}</span>` : ''}${wijktAf(b) && !/\d/.test(vrij) ? ` <span class="klein">(${velden(b.terreinen)})</span>` : ''}`;
  return `<li class="${heeftPlaats(b) ? 'vrij' : 'bezet'}">${wijzigbaar
    ? `<button type="button" data-blok="${b.id}" aria-label="${veilig(`Blok ${b.begin}-${b.einde} wijzigen`)}">${inhoud}</button>`
    : inhoud}</li>`;
}

/** Elk blok als een los blokje, per weekdag (T17). */
function dagHtml(dag, blokken, wijzigbaar, onder = '') {
  return `<div class="dagblokken">
    <span class="dagblokken-label">${DAGNAMEN[dag]}</span>
    <ul class="blokjes">${blokken.map((b) => blokHtml(b, wijzigbaar)).join('')}
      ${wijzigbaar ? `<li class="blok-nieuw"><button type="button" data-nieuw="${dag}" aria-label="Blok toevoegen op ${DAGNAMEN[dag]}">+ blok</button></li>` : ''}</ul>
    ${onder}</div>`;
}

const opDag = (z, dag) => z.blokken.filter((b) => b.weekdag === dag);

function telling(z) {
  if (!z.blokken.length) return 'nog geen blokken';
  const vrij = z.blokken.filter(heeftPlaats).length;
  const alle = `${z.blokken.length} ${z.blokken.length === 1 ? 'blok' : 'blokken'}`;
  return vrij ? `${alle}, waarvan ${vrij} ${z.blokken.some((b) => b.stand?.terreinen > 1) ? 'met plaats' : 'vrij'}` : `${alle}, allemaal bezet`;
}

const velden = (n) => `${n} ${n === 1 ? 'terrein' : 'terreinen'}`;
const AANTALLEN = [1, 2, 3, 4, 5, 6];

/** Eén aantal voor de zaal; de blokken volgen (S89). Ook in de lijst, zodat ze allemaal na elkaar in te vullen zijn. */
const terreinenHtml = (z) => `<label class="veld-rij">Terreinen <select data-terreinen="${veilig(z.id)}" aria-label="${veilig(`Aantal terreinen in ${z.naam}`)}">${
  z.terreinen ? '' : '<option value="" selected>kies</option>'}${AANTALLEN.map((n) => `<option value="${n}"${n === z.terreinen ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;

/** Wijkt dit blok af van zijn zaal? Dan staat het erbij, tenzij 'nog 1 van 2 vrij' het al zegt. */
const wijktAf = (b) => b.zaal_terreinen && b.terreinen !== b.zaal_terreinen;

function overzichtHtml(z) {
  return `<section class="zaal">
    <div class="zaal-kop"><b>${veilig(z.naam)}</b> <span class="klein">${telling(z)}${z.open_op_feestdagen ? ' · open op feestdagen' : ''}</span>
      ${terreinenHtml(z)}<button type="button" class="stil" data-zaal="${veilig(z.id)}" aria-label="${veilig(z.naam)} wijzigen">Wijzigen</button></div>
    ${DAGEN.filter((d) => opDag(z, d).length).map((d) => dagHtml(d, opDag(z, d), false)).join('')}
  </section>`;
}

export function formulierHtml(blok, dag, begin = '', zaal = null) {
  const eigen = blok && blok.terreinen !== (zaal?.terreinen ?? 1) ? blok.terreinen : null;
  return `<form class="blokformulier" data-blokformulier="${blok?.id ?? ''}">
    <label class="veld">Dag <select data-veld="weekdag">${DAGEN.map((d) =>
    `<option value="${d}"${d === dag ? ' selected' : ''}>${DAGNAMEN[d]}</option>`).join('')}</select></label>
    <label class="veld">Van <input type="time" data-veld="begin" value="${veilig(blok?.begin ?? begin)}"></label>
    <label class="veld">Tot <input type="time" data-veld="einde" value="${veilig(blok?.einde ?? '')}"></label>
    <label class="veld">Terreinen <select data-veld="terreinen"><option value="">zoals de zaal (${zaal?.terreinen ?? 1})</option>${AANTALLEN.map((n) =>
    `<option value="${n}"${n === eigen ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="blokknoppen"><button type="submit">${blok ? 'Bewaren' : 'Toevoegen'}</button>
      ${blok ? '<button type="button" class="stil" data-verwijder>Verwijderen</button>' : ''}
      <button type="button" class="stil" data-annuleer>Annuleren</button></div>
  </form>`;
}

/** Eerst wie er traint, dan de uren van het blok zelf: die zijn van iedereen erop. */
function blokpaneel(blok, dag, zalen, toekennen, reeks, zaal) {
  if (!toekennen) return formulierHtml(blok, dag, '', zaal);
  return `${ploegenHtml(blok, zalen, toekennen, reeks)}<details class="deel blokzelf"><summary>Uur en terreinen wijzigen</summary>
    <p class="klein">De trainingsuren van een ploeg veranderen hier niet door.</p>${formulierHtml(blok, dag, '', zaal)}</details>`;
}

function wijzigHtml(z, open, zalen, toekennen) {
  return `<section class="zaal">
    ${terreinenHtml(z)}
    <p class="klein">Elk blok krijgt dat aantal. Kan er op een bepaald uur maar een deel gebruikt worden, wijzig het dan bij dat blok.</p>
    <p class="klein">${toekennen ? 'Tik op een blok om er een ploeg op te zetten, of om het blok zelf te wijzigen.' : 'Tik op een blok om het te wijzigen. De trainingsuren van een ploeg veranderen daar niet door.'}</p>
    ${DAGEN.map((d) => {
    const blokken = opDag(z, d);
    const blok = open?.id ? blokken.find((b) => b.id === open.id) : null;
    // Een nieuw blok sluit meestal aan op het vorige.
    const onder = blok ? blokpaneel(blok, d, zalen, toekennen, open.reeks, z)
      : open?.dag === d ? formulierHtml(null, d, blokken.map((b) => b.einde).sort().pop(), z) : '';
    return dagHtml(d, blokken, true, onder);
  }).join('')}
    <label class="veld-vink"><input type="checkbox" id="zaalfeestdagen"${z.open_op_feestdagen ? ' checked' : ''}> Open op feestdagen</label>
  </section>`;
}

export function zalenHtml({ zalen, gekozen, open, toekennen = null }) {
  if (!zalen.length) return '<p class="klein">Nog geen zalen. Voeg er hieronder een toe.</p>';
  const zaal = zalen.find((z) => z.id === gekozen);
  return zaal ? wijzigHtml(zaal, open, zalen, toekennen) : zalen.map(overzichtHtml).join('');
}

const optie = (z, gekozen) => `<option value="${veilig(z.id)}"${z.id === gekozen ? ' selected' : ''}>${veilig(z.naam)}</option>`;

function teken() {
  const { zalen, gekozen } = staat;
  el('zaalfilter').innerHTML = `<option value="">Alle zalen (${zalen.length})</option>${zalen.map((z) => optie(z, gekozen)).join('')}`;
  el('zalenlijf').innerHTML = zalenHtml(staat);

  // Het sluiten volgt de gekozen zaal, maar een ander kiezen kan nog.
  el('sluitingzaal').innerHTML = zalen.map((z) => optie(z, gekozen)).join('');
  const naam = (id) => zalen.find((z) => z.id === id)?.naam ?? id;
  const sluitingen = staat.sluitingen.filter((s) => !gekozen || s.zaal_id === gekozen);
  el('sluitingenlijf').innerHTML = sluitingen.length
    ? sluitingen.map((s) => `<tr><td>${veilig(naam(s.zaal_id))}</td><td>${veilig(s.van)} — ${veilig(s.tot)}</td><td>${veilig(s.reden ?? '')}</td><td><button type="button" class="stil" data-intrekken="${s.id}">Intrekken</button></td></tr>`).join('')
    : `<tr><td colspan="4" class="klein">Geen sluiting gemeld${gekozen ? ' voor deze zaal' : ''}.</td></tr>`;
}

export async function laadZalen() {
  const uit = await api('/api/admin/zalen');
  if (uit.status !== 200) {
    toon('zalenmelding', `De zalen ophalen lukte niet: ${uit.body?.fout}`, true);
    return;
  }
  staat.zalen = uit.body.zalen;
  staat.sluitingen = uit.body.sluitingen ?? [];
  staat.toekennen = uit.body.toekennen ?? null;
  if (!staat.zalen.some((z) => z.id === staat.gekozen)) staat.gekozen = '';
  teken();

  // De zaalkeuze van het reeksformulier bij Ploegen. Wat daar al gekozen was,
  // blijft staan.
  const reeks = el('reekszaal');
  reeks.innerHTML = `<option value="">— vrije locatie —</option>${staat.zalen.map((z) => optie(z, reeks.value)).join('')}`;
}

function kies(id) {
  staat.gekozen = id;
  staat.open = null;
  el('zalenmelding').hidden = true;
  teken();
}

function meld(tekst, foutief) {
  toon('zalenmelding', tekst, foutief);
}

/** Verstuurt, meldt het en herlaadt. Bij een fout blijft het formulier staan. */
async function doe(pad, body, klaar) {
  const uit = await api(pad, 'POST', body);
  const gelukt = uit.status === 200;
  meld(gelukt ? klaar(uit.body) : `Dat lukte niet: ${uit.body?.fout}`, !gelukt);
  if (gelukt) {
    staat.open = null;
    await laadZalen();
  }
  return gelukt;
}

export function bewaardTekst({ los = [] }) {
  if (!los.length) return 'Blok bewaard.';
  return `Blok bewaard. Let op: ${los.join(', ')} ${los.length === 1 ? 'traint' : 'trainen'} nog op het oude uur. ` +
    'Pas de trainingsuren aan bij Ploegen als die mee veranderen.';
}

async function bewaarBlok(form) {
  const waarde = (veld) => form.querySelector(`[data-veld="${veld}"]`).value;
  const body = { weekdag: Number(waarde('weekdag')), begin: waarde('begin'), einde: waarde('einde'), terreinen: Number(waarde('terreinen')) || null };
  if (!body.begin || !body.einde) {
    meld('Vul in van wanneer tot wanneer.', true);
    return;
  }
  const id = Number(form.dataset.blokformulier);
  if (id) await doe('/api/admin/zalen/blok/wijzigen', { id, ...body }, bewaardTekst);
  else await doe('/api/admin/zalen/blok', { zaal_id: staat.gekozen, ...body }, () => 'Blok toegevoegd.');
}

/** Toekennen, verplaatsen of weghalen: eerst tonen wat er gebeurt. Het blok blijft open. */
async function plan(pad, body, tekst, vraag, klaar) {
  const mis = (uit) => meld(`Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  const proef = await api(pad, 'POST', body).catch(() => ({ status: 0 }));
  if (proef.status !== 200) return mis(proef);
  if (!(await bevestig(`${tekst(proef.body)}\n\n${vraag}`))) return;
  const uit = await api(pad, 'POST', { ...body, uitvoeren: true }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) return mis(uit);
  // Verhuisde de ploeg, dan is het blok van bestemming het volgende om te bekijken.
  const blok = body.blok_id ?? staat.open?.id;
  staat.gekozen = staat.zalen.find((z) => z.blokken.some((b) => b.id === blok))?.id ?? staat.gekozen;
  staat.open = { id: blok };
  await laadZalen();
  return meld(klaar(uit.body));
}

function bewaarPloeg(form) {
  const waarde = (veld) => form.querySelector(`[data-veld="${veld}"]`)?.value;
  const body = { begin: waarde('begin'), einde: waarde('einde'), van: waarde('van'), tot: waarde('tot') };
  const reeks = Number(form.dataset.verplaatsen);
  if (reeks) {
    return plan('/api/admin/trainingsreeksen/toekennen', { ...body, blok_id: Number(waarde('blok')), reeks_id: reeks }, planTekst, 'Wijzigen?', (b) => `${b.ploeg} staat op het nieuwe uur.`);
  }
  return plan('/api/admin/trainingsreeksen/toekennen', { ...body, blok_id: Number(form.dataset.toekennen), team_guid: waarde('ploeg') }, planTekst, 'Toekennen?',
    (b) => `${b.ploeg} toegekend: ${b.trainingen} ${b.trainingen === 1 ? 'training' : 'trainingen'} erbij.`);
}

/** Een ander blok: even lang trainen als nu, vanaf het begin van dat blok. */
function volgBlok(form) {
  const blokken = staat.zalen.flatMap((z) => z.blokken);
  const naar = blokken.find((b) => b.id === Number(form.querySelector('[data-veld="blok"]').value));
  const reeks = blokken.flatMap((b) => b.reeksen).find((r) => r.id === Number(form.dataset.verplaatsen));
  const min = (u) => Number(u.slice(0, 2)) * 60 + Number(u.slice(3, 5));
  const einde = Math.min(min(naar.begin) + min(reeks.einde) - min(reeks.begin), min(naar.einde));
  form.querySelector('[data-veld="begin"]').value = naar.begin;
  form.querySelector('[data-veld="einde"]').value = `${String(Math.floor(einde / 60)).padStart(2, '0')}:${String(einde % 60).padStart(2, '0')}`;
}

async function verwijderBlok(id) {
  const blok = staat.zalen.flatMap((z) => z.blokken).find((b) => b.id === id);
  const gevolg = blok?.bezet ? ` ${wie(blok)} blijft op dat uur trainen.` : '';
  if (!(await bevestig(`Dit blok verwijderen?${gevolg}`, { ja: 'Verwijderen', gevaar: true }))) return;
  await doe('/api/admin/zalen/blok/verwijderen', { id }, () => 'Blok verwijderd.');
}

export async function maakSluiting() {
  const body = {
    zaal_id: el('sluitingzaal').value,
    van: el('sluitingvan').value,
    tot: el('sluitingtot').value,
    reden: el('sluitingreden').value.trim(),
  };
  if (!body.zaal_id || !body.van || !body.tot) {
    toon('sluitingmelding', 'Kies een zaal en vul van en tot in.', true);
    return;
  }
  if (await bevestigSluiting('/api/admin/zalen/sluiting', body, true)) {
    for (const veld of ['van', 'tot', 'reden']) el(`sluiting${veld}`).value = '';
    await laadZalen();
  }
}

const mensen = (n) => `${n} ${n === 1 ? 'persoon' : 'mensen'}`;
const lijst = (rijen, regel) => rijen.slice(0, 12).map(regel).join('\n') + (rijen.length > 12 ? `\n… en nog ${rijen.length - 12}` : '');

/** Wat er gebeurt, als gewone tekst voor het bevestigen. */
export function sluitingTekst(plan, dicht) {
  const delen = [];
  if (!plan.trainingen.length) delen.push(dicht ? 'Er staat geen training in die zaal. Er vertrekt geen bericht.' : 'Geen enkele training verandert. Er vertrekt geen bericht.');
  else {
    delen.push(`${dicht ? 'Gaat niet door' : 'Gaat weer door'}:\n${lijst(plan.trainingen, (t) => `${dagTitel(t.datum)} ${t.begin}, ${t.ploeg}`)}`);
    delen.push(`${mensen(plan.mensen)} ${plan.mensen === 1 ? 'krijgt' : 'krijgen'} bericht (de ouders volgen vanzelf).`);
  }
  if (dicht && plan.wedstrijden.length) {
    delen.push(`Let op, er staan ook thuiswedstrijden. Die verplaats je bij de bond:\n${lijst(plan.wedstrijden, (w) => `${dagTitel(w.datum)} ${w.begin}, ${w.ploeg} tegen ${w.tegenstander ?? '?'}`)}`);
  }
  return delen.join('\n\n');
}

async function bevestigSluiting(pad, body, dicht) {
  const mis = (uit) => toon('sluitingmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  const proef = await api(pad, 'POST', body).catch(() => ({ status: 0 }));
  if (proef.status !== 200) { mis(proef); return false; }
  if (!(await bevestig(`${sluitingTekst(proef.body, dicht)}\n\n${dicht ? 'De zaal sluiten?' : 'De sluiting intrekken?'}`, { ja: 'Bevestigen' }))) return false;
  const uit = await api(pad, 'POST', { ...body, uitvoeren: true }).catch(() => ({ status: 0 }));
  if (uit.status !== 200) { mis(uit); return false; }
  const b = uit.body.berichten;
  const bericht = uit.body.mensen ? ` ${b.omgeleid ? 'De berichten gingen naar het testadres.' : `${mensen(b.verstuurd ?? 0)} verwittigd${b.niet ? `, ${b.niet} niet` : ''}.`}` : '';
  toon('sluitingmelding', `${dicht ? 'Sluiting gemeld.' : 'Sluiting ingetrokken.'}${bericht}`);
  return true;
}

async function maakZaal() {
  const naam = el('nieuwezaalnaam').value.trim();
  if (!naam) return;
  // Meteen de nieuwe zaal openen: ze heeft nog geen blokken.
  const gelukt = await doe('/api/admin/zalen', { naam }, (b) => {
    staat.gekozen = b.id;
    return 'Zaal toegevoegd. Voeg nu haar blokken toe.';
  });
  if (gelukt) el('nieuwezaalnaam').value = '';
}

export function koppelZaalbeheer() {
  el('zaalfilter').addEventListener('change', (e) => kies(e.target.value));
  el('zaalformulier').addEventListener('submit', (e) => {
    e.preventDefault();
    maakZaal();
  });
  el('sluitingmaken').addEventListener('click', maakSluiting);
  el('sluitingenlijf').addEventListener('click', async (e) => {
    const id = Number(e.target.closest('[data-intrekken]')?.dataset.intrekken);
    if (id && (await bevestigSluiting('/api/admin/zalen/sluiting/intrekken', { id }, false))) await laadZalen();
  });

  const lijf = el('zalenlijf');
  lijf.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop || knop.type === 'submit') return;
    if (knop.dataset.zaal) {
      kies(knop.dataset.zaal);
      el('zaalfilter').scrollIntoView({ block: 'center' });
      return;
    }
    if (knop.hasAttribute('data-verwijder')) {
      verwijderBlok(Number(knop.closest('form').dataset.blokformulier));
      return;
    }
    if (knop.dataset.reeksweg) {
      const vanaf = knop.closest('form').querySelector('[data-veld="van"]').value;
      plan('/api/admin/trainingsreeksen/weghalen', { reeks_id: Number(knop.dataset.reeksweg), vanaf }, wegTekst, 'Weghalen?', (b) => `${b.ploeg} staat niet meer op dit blok.`);
      return;
    }
    if (knop.dataset.reeks) staat.open.reeks = knop.dataset.reeks === 'nieuw' ? 'nieuw' : Number(knop.dataset.reeks);
    else if (knop.hasAttribute('data-reeksdicht')) staat.open.reeks = null;
    else if (knop.hasAttribute('data-annuleer')) staat.open = null;
    else if (knop.dataset.blok) staat.open = { id: Number(knop.dataset.blok) };
    else if (knop.dataset.nieuw) staat.open = { dag: Number(knop.dataset.nieuw) };
    teken();
    lijf.querySelector('.blokploegen form [data-veld], .blokploegen button, form [data-veld="begin"]')?.focus();
  });
  lijf.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.dataset.blokformulier === undefined) bewaarPloeg(e.target);
    else bewaarBlok(e.target);
  });
  lijf.addEventListener('change', async (e) => {
    if (e.target.dataset.veld === 'blok') volgBlok(e.target.form);
    if (e.target.dataset.terreinen && e.target.value) {
      const zaal = staat.zalen.find((z) => z.id === e.target.dataset.terreinen);
      const gelukt = await doe('/api/admin/zalen/terreinen', { zaal_id: zaal.id, terreinen: Number(e.target.value) }, (b) =>
        `${zaal.naam}: ${velden(b.terreinen)}.${b.anders ? ` ${b.anders === 1 ? 'Eén blok heeft' : `${b.anders} blokken hebben`} een ander aantal.` : ''}`);
      if (!gelukt) teken();
      return;
    }
    if (e.target.id !== 'zaalfeestdagen') return;
    const open = e.target.checked;
    if (!(await doe('/api/admin/zalen/feestdagen', { zaal_id: staat.gekozen, open }, () => (open ? 'De zaal is open op feestdagen.' : 'De zaal is dicht op feestdagen.')))) {
      e.target.checked = !open;
    }
  });
}
