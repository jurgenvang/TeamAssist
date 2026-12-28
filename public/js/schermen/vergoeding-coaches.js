// Vergoeding van de coaches (S34, 0.88.0), bij Vergoedingen: per coach instellen, de
// tarieven, en een maand nakijken en afsluiten.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { maandLabel, naarCent } from '../officials-hulp.js';
import { bevestig } from '../vraag.js';

let staat = null;

const euro = (cent) => (cent === null || cent === undefined ? '' : (cent / 100).toFixed(2).replace('.', ',').replace(',00', ''));
const melding = (tekst, fout = false) => toon('coachmelding', tekst, fout);

/** Van twee maanden terug tot een jaar vooruit. */
export function maandKeuzes(nu, gekozen = nu) {
  const [j, m] = nu.split('-').map(Number);
  return Array.from({ length: 15 }, (_, i) => new Date(Date.UTC(j, m - 3 + i, 1)).toISOString().slice(0, 7))
    .map((x) => `<option value="${x}"${x === gekozen ? ' selected' : ''}>${maandLabel(x)}</option>`).join('');
}

const opties = (lijst, gekozen, leeg) => `<option value="">${leeg}</option>` +
  Object.entries(lijst).map(([k, naam]) => `<option value="${k}"${k === gekozen ? ' selected' : ''}>${veilig(naam)}</option>`).join('');

/** Het tarief dat in een maand geldt, in cent; null als er geen is. */
export function tariefIn(tarieven, functie, diploma, maand) {
  return tarieven.filter((t) => t.functie === functie && t.diploma === diploma && t.vanaf <= maand).at(-1)?.bedrag_cent ?? null;
}

export function coachHtml(c, { metKnop = true } = {}) {
  return `<li><div class="maandblok"><h3>${veilig(c.naam)} <span class="bedrag">${veilig(c.totaal)}</span></h3>
    ${c.regels.length ? `<ul>${c.regels.map((r) => `<li>${veilig(r.tekst)}: ${veilig(r.bedrag)}</li>`).join('')}</ul>` : ''}
    ${c.ontbreekt?.length ? `<p class="persoonsignaal">Nog in te vullen: ${veilig(c.ontbreekt.join(', '))}</p>` : ''}
    ${!c.regels.length && !c.ontbreekt?.length ? '<p class="klein">Krijgt geen vergoeding.</p>' : ''}
    ${metKnop ? `<button type="button" class="stil" data-coach="${veilig(c.persoon_id)}">Instellen</button><div data-coachvak="${veilig(c.persoon_id)}" hidden></div>` : ''}</div></li>`;
}

export function coachFormHtml(c, { diplomas, functies, maand }) {
  return `<form class="wijzigvak" data-coachform="${veilig(c.persoon_id)}">
    <div class="velden">
      <label class="veld"><span>Diploma</span><select name="diploma">${opties(diplomas, c.diploma, 'nog te kiezen')}</select></label>
      ${c.ploegen.map((p) => `<label class="veld"><span>Functie bij ${veilig(p.naam)}</span><select data-functie="${veilig(p.team_guid)}">${
        opties({ ...functies, geen: 'Geen vergoeding' }, p.functie, 'nog te kiezen')}</select></label>`).join('')}
      <label class="veld"><span>Vast bedrag per maand (optioneel)</span><input type="text" inputmode="decimal" name="vast" value="${euro(c.vast_cent)}" placeholder="volgens diploma"></label>
      <label class="veld"><span>Vast bedrag geldt vanaf</span><select name="vanaf">${maandKeuzes(maand)}</select></label>
    </div>
    <p class="klein">Een vast bedrag is voor alle ploegen samen en komt in de plaats van het tarief. Maak het vak leeg om weer volgens diploma te rekenen.</p>
    <div class="knoppen"><button type="submit">Bewaren</button><button type="button" class="stil" data-annuleer>Annuleren</button></div>
  </form>`;
}

export function tarievenHtml({ diplomas, functies, tarieven, maand }) {
  const later = tarieven.filter((t) => t.vanaf > maand);
  return `<table class="stapel"><thead><tr><th>Diploma</th>${Object.values(functies).map((f) => `<th>${veilig(f)}</th>`).join('')}</tr></thead><tbody>${
    Object.entries(diplomas).map(([d, naam]) => `<tr><td>${veilig(naam)}</td>${Object.entries(functies).map(([f, fnaam]) => {
      const nu = euro(tariefIn(tarieven, f, d, maand));
      return `<td data-kop="${veilig(fnaam)}"><input type="text" inputmode="decimal" size="7" data-functie="${f}" data-diploma="${d}" data-was="${nu}" value="${nu}" placeholder="geen" aria-label="${veilig(fnaam)}, ${veilig(naam)}"></td>`;
    }).join('')}</tr>`).join('')}</tbody></table>${
    later.length ? `<p class="klein">Al ingesteld voor later: ${later.map((t) => `${veilig(functies[t.functie])}, ${veilig(diplomas[t.diploma])}: € ${euro(t.bedrag_cent)} vanaf ${maandLabel(t.vanaf)}`).join('; ')}.</p>` : ''}`;
}

export function maandenHtml({ open, afgesloten }) {
  return `<ul class="lijst-rijen">${open.map((m) => `<li><span>${veilig(maandLabel(m.maand))}<br><span class="klein">${m.mag ? 'nog niet afgesloten' : 'loopt nog'}</span></span>
      <button type="button" class="stil" data-maand="${m.maand}">Bekijken</button></li>`).join('')}
    ${afgesloten.map((m) => `<li><span>${veilig(maandLabel(m.maand))}<br><span class="klein">afgesloten, ${veilig(m.totaal)}</span></span>
      <button type="button" class="stil" data-maand="${m.maand}">Bekijken</button></li>`).join('')}</ul>`;
}

export async function laadCoaches() {
  const uit = await api('/api/admin/coachvergoeding');
  if (uit.status !== 200) return melding(`Laden lukte niet: ${uit.body?.fout ?? uit.status}`, true);
  staat = uit.body;
  el('coachlijst').innerHTML = staat.coaches.length ? staat.coaches.map((c) => coachHtml(c)).join('') : '<li class="klein">Er zijn dit seizoen nog geen coaches.</li>';
  el('coachtotaal').textContent = staat.coaches.length ? `${maandLabel(staat.maand)}: ${staat.coaches.length === 1 ? '1 coach' : `${staat.coaches.length} coaches`}, samen ${staat.totaal}` : '';
  el('coachmaanden').innerHTML = maandenHtml(staat);
  el('coachtarieven').innerHTML = tarievenHtml(staat);
  el('coachtariefvanaf').innerHTML = maandKeuzes(staat.maand);
  el('coachontvangers').value = staat.ontvangers;
  return undefined;
}

async function doe(pad, body, gelukt) {
  const uit = await api(pad, 'POST', body).catch(() => ({ status: 0 }));
  if (uit.status !== 200) { melding(`Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}.`, true); return null; }
  await laadCoaches();
  melding(typeof gelukt === 'function' ? gelukt(uit.body) : gelukt);
  return uit.body;
}

async function toonMaand(maand) {
  const uit = await api(`/api/admin/coachvergoeding/maand?maand=${maand}`);
  const vak = el('coachmaand');
  vak.hidden = false;
  if (uit.status !== 200) { vak.innerHTML = `<p class="melding fout">${veilig(uit.body?.fout ?? uit.status)}</p>`; return; }
  const b = uit.body;
  vak.innerHTML = `<h3>${veilig(maandLabel(maand))}: ${veilig(b.totaal)}</h3>
    ${b.onvolledig ? `<p class="melding fout">Bij ${b.onvolledig} ${b.onvolledig === 1 ? 'coach' : 'coaches'} ontbreekt nog iets. Vul dat eerst in.</p>` : ''}
    <ul class="lijst-kaarten">${b.coaches.map((c) => coachHtml(c, { metKnop: false })).join('') || '<li class="klein">Geen coaches in dat seizoen.</li>'}</ul>
    <div class="knoppenrij">
      ${b.afgesloten ? '<button type="button" class="stil" data-heropen>Heropenen</button>' : `<button type="button" data-sluitaf ${b.kan_afsluiten ? '' : 'disabled'}>Afsluiten en versturen</button>`}
      <button type="button" class="stil" data-dicht>Sluiten</button></div>`;
  vak.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const dicht = () => { vak.hidden = true; vak.innerHTML = ''; };
  vak.querySelector('[data-dicht]').addEventListener('click', dicht);
  vak.querySelector('[data-sluitaf]')?.addEventListener('click', async (e) => {
    if (!(await bevestig(`${maandLabel(maand)} afsluiten?\n\nDe bedragen liggen daarna vast en elke coach krijgt zijn overzicht.`, { ja: 'Bevestigen' }))) return;
    e.target.disabled = true;
    if (await doe('/api/admin/coachvergoeding/afsluiten', { maand }, (r) => `${maandLabel(maand)} is afgesloten: ${r.coaches === 1 ? '1 coach' : `${r.coaches} coaches`}, ${r.totaal}.`)) dicht();
    else e.target.disabled = false;
  });
  vak.querySelector('[data-heropen]')?.addEventListener('click', async () => {
    if (!(await bevestig(`${maandLabel(maand)} heropenen?\n\nDe bewaarde bedragen vervallen. Bij het afsluiten rekent de app opnieuw en krijgt elke coach een nieuw overzicht.`, { ja: 'Bevestigen' }))) return;
    if (await doe('/api/admin/coachvergoeding/heropenen', { maand }, `${maandLabel(maand)} staat weer open.`)) dicht();
  });
}

function bewaarCoach(e) {
  const form = e.target.closest('[data-coachform]');
  if (!form) return;
  e.preventDefault();
  const vast = form.vast.value.trim();
  const vast_cent = vast ? naarCent(vast) : null;
  if (vast && vast_cent === null) { melding('Geef een bedrag in euro, bijvoorbeeld 150 of 17,50.', true); return; }
  doe('/api/admin/coachvergoeding/coach', {
    persoon_id: form.dataset.coachform, diploma: form.diploma.value || null, vast_cent, vanaf: form.vanaf.value,
    functies: [...form.querySelectorAll('[data-functie]')].map((s) => ({ team_guid: s.dataset.functie, functie: s.value || null })),
  }, 'Bewaard.');
}

function bewaarTarieven() {
  const gewijzigd = [...el('coachtarieven').querySelectorAll('input')].filter((v) => v.value.trim() !== v.dataset.was);
  if (!gewijzigd.length) { melding('Er is niets gewijzigd.'); return; }
  const tarieven = gewijzigd.map((v) => ({ functie: v.dataset.functie, diploma: v.dataset.diploma, cent: naarCent(v.value) }));
  if (tarieven.some((t) => t.cent === null)) { melding('Geef bedragen in euro, bijvoorbeeld 150 of 17,50. Vul 0 in voor geen vergoeding.', true); return; }
  doe('/api/admin/coachvergoeding/tarieven', { vanaf: el('coachtariefvanaf').value, tarieven }, 'De tarieven zijn bewaard.');
}

export function koppelCoaches() {
  el('coachlijst').addEventListener('click', (e) => {
    const id = e.target.closest('[data-coach]')?.dataset.coach;
    const dicht = e.target.closest('[data-annuleer]');
    if (dicht) { const vak = dicht.closest('[data-coachvak]'); vak.hidden = true; vak.innerHTML = ''; return; }
    if (!id) return;
    const vak = el('coachlijst').querySelector(`[data-coachvak="${CSS.escape(id)}"]`);
    vak.innerHTML = coachFormHtml(staat.coaches.find((c) => c.persoon_id === id), staat);
    vak.hidden = false;
    vak.querySelector('select').focus();
  });
  el('coachlijst').addEventListener('submit', bewaarCoach);
  el('coachmaanden').addEventListener('click', (e) => { const m = e.target.closest('[data-maand]')?.dataset.maand; if (m) toonMaand(m); });
  el('coachtarievenbewaar').addEventListener('click', bewaarTarieven);
  el('coachontvangersbewaar').addEventListener('click', () => doe('/api/admin/coachvergoeding/ontvangers', { ontvangers: el('coachontvangers').value }, (b) => `Bewaard: ${b.ontvangers.join(', ') || 'niemand'}.`));
}

/** Het deel van de coach zelf in Mijn vergoeding. Leeg voor wie geen coach is of was. */
export function mijnCoachHtml({ nu, maand, maanden }) {
  if (!nu && !maanden.length) return '';
  const nuHtml = nu ? `<div class="maandblok"><h3>${veilig(maandLabel(maand))} <span class="klein">nog niet afgesloten</span></h3>${
    nu.regels.length ? `<ul>${nu.regels.map((r) => `<li>${veilig(r.tekst)}: ${veilig(r.bedrag)}</li>`).join('')}</ul><p><strong>Totaal: ${veilig(nu.totaal)}</strong></p>` : '<p class="klein">Er is nog geen bedrag ingesteld.</p>'}</div>` : '';
  return `<h3>Als coach</h3>${nuHtml}${maanden.filter((m) => m.maand !== maand || !nu).map((m) => `<div class="maandblok"><h3>${veilig(maandLabel(m.maand))} <span class="klein">afgesloten</span></h3>
    <ul>${m.regels.map((r) => `<li>${veilig(r.tekst)}: ${veilig(r.bedrag)}</li>`).join('')}</ul><p><strong>Totaal: ${veilig(m.totaal)}</strong></p></div>`).join('')}`;
}
