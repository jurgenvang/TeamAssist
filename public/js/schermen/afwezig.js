// Een langere afwezigheid in Mijn agenda (0.72.0): vakantie of blessure van
// datum tot datum. Onder de agenda staat wat er loopt of nog komt; het formulier toont
// eerst wat het zou doen, en schrijft pas na Bevestigen.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { dagTitel } from '../kaart.js';
import { REDENEN, redenKeuzes, wieTekst, zonderPloegTekst } from './gezin.js';
import { bevestig } from '../vraag.js';

const keer = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const opsomming = (delen) => delen.filter(Boolean).join(' en ');

/** Eén periode, met de knoppen om ze te wijzigen. */
export function periodeHtml(p, { metNaam, open }) {
  const reden = p.toelichting || REDENEN[p.reden] || p.reden;
  return `<div class="afwezig-periode">
      <p><b>Afwezig van ${veilig(dagTitel(p.van))} tot en met ${veilig(dagTitel(p.tot))}</b>${metNaam ? ` <span class="voor-label">${veilig(wieTekst(p.voor))}</span>` : ''}<span class="klein samen-wat">${veilig(reden)}</span></p>
      <button type="button" class="alslink" data-periode-open="${Number(p.id)}" aria-expanded="${open}">${open ? 'sluiten' : 'wijzigen'}</button>
      ${open ? `<div class="afwezig-vorm">
        <label class="veld"><span>Tot en met</span><input type="date" data-periode-tot value="${veilig(p.tot)}" min="${veilig(p.van)}"></label>
        <button type="button" data-periode-bewaar="${Number(p.id)}">Bewaren</button>
        <button type="button" class="stil" data-periode-schrap="${Number(p.id)}">Schrappen</button>
      </div>` : ''}
    </div>`;
}

/** Het formulier. Met één speler in het gezin valt er niets te kiezen. */
export function vormHtml(spelers, vandaag, { gekozen = null, zonderPloeg = [] } = {}) {
  const wie = spelers.length > 1
    ? `<label class="veld"><span>Wie</span><select data-af-wie>${spelers.map((p) => `<option value="${veilig(p.id)}"${p.id === gekozen ? ' selected' : ''}>${p.ik ? 'Jij' : veilig(wieTekst(p))}</option>`).join('')}</select></label>`
    : '';
  return `<div class="samen" id="afwezigvorm">
      <p class="klein">Voor een vakantie of blessure. Alle trainingen en wedstrijden in die periode komen op afwezig, ook wat er later nog bijkomt.</p>
      ${wie}${zonderPloeg.map((p) => `<p class="klein">${veilig(zonderPloegTekst(p))}</p>`).join('')}
      <div class="tweekolom">
        <label class="veld"><span>Van</span><input type="date" data-af-van min="${veilig(vandaag)}" value="${veilig(vandaag)}"></label>
        <label class="veld"><span>Tot en met</span><input type="date" data-af-tot min="${veilig(vandaag)}"></label>
      </div>
      <label class="veld"><span>Reden</span><select data-af-reden>${redenKeuzes()}</select></label>
      <label class="veld"><span>Toelichting (bij een andere reden, niet verplicht)</span><input type="text" data-af-toelichting maxlength="200"></label>
      <button type="button" data-af-bekijk>Bekijken</button>
      <div id="afwezigproef" role="status"></div>
    </div>`;
}

/** Wat er zou gebeuren, als HTML. `naam`: 'jij' of een voornaam. */
export function proefHtml(o, voor) {
  const je = voor.ik;
  const wie = je ? 'Je' : veilig(wieTekst(voor));
  const n = o.trainingen + o.wedstrijden;
  const regels = [n
    ? `<b>${opsomming([o.trainingen && keer(o.trainingen, 'training', 'trainingen'), o.wedstrijden && keer(o.wedstrijden, 'wedstrijd', 'wedstrijden')])}</b> ${n === 1 ? 'komt' : 'komen'} op afwezig.`
    : 'Er staat in die periode nog niets te antwoorden. Wat er later bijkomt, komt vanzelf op afwezig.'];
  if (o.stond_aanwezig) regels.push(`${keer(o.stond_aanwezig, 'daarvan staat', 'daarvan staan')} nu op aanwezig, en ${o.stond_aanwezig === 1 ? 'verandert' : 'veranderen'} dus.`);
  if (o.al_afwezig) regels.push(`${keer(o.al_afwezig, 'stond', 'stonden')} al op afwezig en ${o.al_afwezig === 1 ? 'blijft' : 'blijven'} zo.`);
  const laat = o.te_laat ? `<p class="botsing">${keer(o.te_laat, 'activiteit kan', 'activiteiten kunnen')} hier niet (meer) afgezegd worden. Laat het de coach weten.</p>` : '';
  const nog = opsomming([o.ook_nog.fluiten && `${keer(o.ook_nog.fluiten, 'wedstrijd', 'wedstrijden')} te fluiten`, o.ook_nog.taken && keer(o.ook_nog.taken, 'taak bij een wedstrijd', 'taken bij een wedstrijd')]);
  const ook = nog ? `<p class="botsing">${wie} ${je ? 'hebt' : 'heeft'} in die periode ook ${nog}. Dat zeg je hiermee niet af: tik daar op Probleem melden.</p>` : '';
  return `<p>${regels.join(' ')}</p>${laat}${ook}<button type="button" data-af-bevestig>Bevestigen</button>`;
}

/** Het hele blok. `staat`: { vorm: boolean, periode: id|null }. */
export function blokHtml({ spelers = [], afwezigheden = [], gezin, zonder_ploeg: zonderPloeg }, staat, vandaag) {
  if (!spelers.length && !afwezigheden.length) return '';
  return `${afwezigheden.map((p) => periodeHtml(p, { metNaam: gezin, open: staat.periode === p.id })).join('')}
    ${spelers.length ? `<button type="button" class="alslink" data-af-vorm aria-expanded="${staat.vorm}">${staat.vorm ? 'Langere afwezigheid sluiten' : 'Langere afwezigheid opgeven'}</button>` : ''}
    ${staat.vorm && spelers.length ? vormHtml(spelers, vandaag, { gekozen: staat.wie, zonderPloeg }) : ''}`;
}

const staat = { vorm: false, periode: null, wie: null };
let gegevens = {};
const vandaag = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' });

export function toonAfwezig(nieuw = gegevens) {
  gegevens = nieuw;
  el('afwezigblok').innerHTML = blokHtml(gegevens, staat, vandaag());
}

/** Vanaf een training waarbij iemand op Afwezig tikte. */
export function openAfwezig(wie) {
  Object.assign(staat, { vorm: true, wie });
  toonAfwezig();
  el('afwezigvorm').scrollIntoView({ block: 'center' });
}

const lees = (naam) => el('afwezigblok').querySelector(`[data-af-${naam}]`)?.value.trim() ?? '';
const gekozen = () => gegevens.spelers.find((p) => p.id === lees('wie')) ?? gegevens.spelers[0];

function vraag(uitvoeren) {
  return api('/api/aanwezigheid/afwezigheid', 'POST', {
    persoon_id: gekozen().id, van: lees('van'), tot: lees('tot'), reden: lees('reden'), toelichting: lees('toelichting') || null, uitvoeren,
  });
}

/** @param {() => Promise} herlaad  de agenda opnieuw ophalen */
export function koppelAfwezig(herlaad) {
  const blok = el('afwezigblok');
  const fouten = (uit) => `Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}.`;
  // Na een geslaagde wijziging: alles dicht, de melding tonen en opnieuw laden.
  const klaar = async (tekst) => {
    Object.assign(staat, { vorm: false, periode: null });
    await herlaad();
    toon('agendamelding', tekst);
    el('agendamelding').scrollIntoView({ block: 'center' });
  };
  const stuur = async (knop, pad, body, tekst) => {
    knop.disabled = true;
    const uit = await api(pad, 'POST', body).catch(() => ({ status: 0 }));
    knop.disabled = false;
    if (uit.status === 200) await klaar(tekst(uit.body));
    else toon('agendamelding', fouten(uit), true);
  };

  blok.addEventListener('click', async (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    const d = knop.dataset;
    if ('afVorm' in d) {
      Object.assign(staat, { vorm: !staat.vorm, wie: null });
      el('agendamelding').hidden = true;
      toonAfwezig();
    } else if (d.periodeOpen) {
      staat.periode = staat.periode === Number(d.periodeOpen) ? null : Number(d.periodeOpen);
      toonAfwezig();
    } else if (d.periodeBewaar) {
      const tot = knop.closest('.afwezig-vorm').querySelector('[data-periode-tot]').value;
      await stuur(knop, '/api/aanwezigheid/afwezigheid/einde', { id: Number(d.periodeBewaar), tot }, () => `Bewaard: afwezig tot en met ${dagTitel(tot)}.`);
    } else if (d.periodeSchrap) {
      if (!(await bevestig('Deze afwezigheid schrappen? Wat er nog moet komen, wacht dan weer op een antwoord.', { ja: 'Schrappen' }))) return;
      await stuur(knop, '/api/aanwezigheid/afwezigheid/schrappen', { id: Number(d.periodeSchrap) },
        ({ weg }) => `Geschrapt. ${weg ? `${keer(weg, 'activiteit wacht', 'activiteiten wachten')} weer op een antwoord.` : ''}`.trim());
    } else if ('afBekijk' in d || 'afBevestig' in d) {
      const proef = el('afwezigproef');
      knop.disabled = true;
      const uit = await vraag('afBevestig' in d).catch(() => ({ status: 0 }));
      knop.disabled = false;
      if (uit.status !== 200) proef.innerHTML = `<p class="melding fout">${veilig(fouten(uit))}</p>`;
      else if (uit.body.droogloop) proef.innerHTML = proefHtml(uit.body, gekozen());
      else await klaar(`Bewaard. ${uit.body.gezet ? `${keer(uit.body.gezet, 'activiteit staat', 'activiteiten staan')} op afwezig.` : 'Er stond nog niets om af te zeggen.'}`);
    }
  });
  // Wat getoond werd, klopt niet meer zodra er iets wijzigt.
  blok.addEventListener('input', (e) => {
    if (!e.target.closest('#afwezigvorm')) return;
    el('afwezigproef').innerHTML = '';
    if ('afVan' in e.target.dataset) blok.querySelector('[data-af-tot]').min = e.target.value;
  });
}
