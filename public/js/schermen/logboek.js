// Logboek (0.48.0, uit YOAssist): wat er gebeurde, en wat nog openstaat.
// Bovenaan de geplande taken, met de hartslag: die staan niet als regels
// in het logboek, omdat een geslaagde run elk uur de rest zou verdringen.

import { api } from '../api.js';
import { el, veilig } from '../hulp.js';
import { momentTekst, dagTitel } from '../kaart.js';
import { bevestig } from '../vraag.js';

const SOORT = {
  beheer: 'Beheer', sync: 'Synchronisatie', officials: 'Officials', taak: 'Taken', fout: 'Fouten', aanmelding: 'Aanmelden',
};
const TAAK = {
  hartslag: 'Het uurwerk van de geplande taken',
  'wedstrijden-sync': 'Wedstrijden ophalen', 'officials-sync': 'Wedstrijden voor de officials ophalen',
  'teams-sync': 'Ploegen ophalen', 'leden-sync': 'Leden ophalen', 'regio-sync': 'Regio ophalen',
  bondcontrole: 'Nakijken of de bond iets wijzigde',
  'bond-sync': 'Aanduidingen van de bond ophalen',
  'vakanties-sync': 'Schoolvakanties ophalen', 'feestdagen-sync': 'Feestdagen ophalen',
  'opkuis-logboek': 'Logboek opkuisen', 'opkuis-taak_runs': 'Oude taakruns opkuisen',
  'opkuis-berichten': 'Berichten opkuisen', 'opkuis-personen': 'Inactieve personen opkuisen',
  mails: 'Wachtende mails versturen', reistijden: 'Rijtijd naar uitwedstrijden opzoeken',
  'opkuis-redenen': 'Redenen van afwezigheid opkuisen', afwezigheden: 'Langere afwezigheden aanvullen', 'opkuis-bondaccounts': 'Accounts van de bond opkuisen', 'opkuis-wachtrij': 'Onbekende aanmeldingen opkuisen', 'opkuis-sessies': 'Oude aanmeldingen opkuisen',
  woensdagregel: 'Woensdagregel', 'woensdag-terugval': 'Woensdag: terugval', avondcontrole: 'Avondcontrole',
  'herinnering-avond': 'Herinnering avond', 'herinnering-ochtend': 'Herinnering ochtend', weekoverzicht: 'Weekoverzicht',
  'ploegen-woensdag': 'Ploegen verwittigen (woensdag)', 'ploegen-donderdag': 'Ploegen verwittigen (donderdag)',
};
const PERIODES = [[7, '7 dagen'], [30, '30 dagen'], [90, '90 dagen'], [365, 'een jaar']];
const STATUS = { ok: 'gelukt', deels: 'deels gelukt', fout: 'mislukt', bezig: 'bezig', stil: 'loopt niet meer' };

const filter = { soort: '', dagen: 30, open: false, zoek: '' };
// De nieuwste regel die op het scherm staat, voor Alles afvinken.
let nieuwste = 0;
// Wie snel van filter wisselt, mag geen ouder antwoord over het nieuwe krijgen.
let beurt = 0;

/**
 * Een sync bewaart haar antwoord als JSON, ingekort op 500 tekens — dus vaak
 * niet meer te ontleden. Enkel de getallen vooraan zeggen iets op een lijst.
 */
export function leesbareMelding(melding) {
  const tekst = String(melding ?? '').trim();
  if (!tekst.startsWith('{')) return tekst;
  const vlak = tekst.slice(1).split(/[[{]/)[0];
  const delen = [...vlak.matchAll(/"([^"]+)":(\d+)(?=[,}])/g)]
    .filter(([, , n]) => Number(n) > 0)
    .map(([, naam, n]) => `${naam.replace(/_/g, ' ')}: ${n}`);
  return delen.slice(0, 4).join(', ');
}

const statusHtml = (status) =>
  `<span class="log-status" data-status="${veilig(status)}">${veilig(STATUS[status] ?? status)}</span>`;

export function taakHtml(t) {
  const [laatste] = t.runs;
  // De laatste run zegt dan niets over vandaag, ook als hij lukte.
  const uitleg = t.stil ? `laatst gelopen op ${momentTekst(laatste.tijdstip)}` : t.mislukt && t.mislukt.aantal > 1
    ? `${t.mislukt.aantal} keer na elkaar, sinds ${momentTekst(t.mislukt.sinds)}`
    : momentTekst(laatste.tijdstip);
  const melding = leesbareMelding(laatste.melding);
  return `<details class="log-taak"><summary><b>${veilig(TAAK[t.taak] ?? t.taak)}</b> ${statusHtml(t.stil ? 'stil' : laatste.status)}
      <span class="log-meta">${veilig(uitleg)}${melding ? ` &middot; ${veilig(melding)}` : ''}</span></summary>
    <ul class="lijst">${t.runs.map((r) => {
    const m = leesbareMelding(r.melding);
    return `<li>${veilig(momentTekst(r.tijdstip))} ${statusHtml(r.status)}${m ? ` <span class="log-meta">${veilig(m)}</span>` : ''}</li>`;
  }).join('')}</ul></details>`;
}

export function takenHtml({ stil, taken }) {
  if (!taken.length) return '<p class="klein">Nog geen enkele geplande taak gelopen.</p>';
  const fout = taken.filter((t) => t.mislukt || t.stil).length;
  return `${stil ? '<p class="melding fout">De geplande taken lopen niet meer: al meer dan drie uur is er niets gebeurd. Kijk bij Cloudflare na of de cron van de Worker nog aanstaat.</p>' : ''}
    <details class="log-taken"${fout || stil ? ' open' : ''}><summary>Geplande taken
      <span class="aantal">${fout ? `${fout} mislukt of stilgevallen` : `alle ${taken.length} gelukt`}</span></summary>
      ${taken.map(taakHtml).join('')}</details>`;
}

export function regelHtml(r) {
  const w = r.wedstrijd;
  const match = w && (w.thuis ? `${w.ploeg} – ${w.tegenstander ?? '?'}` : `${w.tegenstander ?? '?'} – ${w.ploeg}`);
  // De GUID zegt niemand iets zodra de ploegen gekend zijn.
  const wat = match ? `${r.wat.split(':')[0]}: ${match} (${dagTitel(w.datum)})` : r.wat;
  return `<article class="log-regel" data-soort="${veilig(r.soort)}" data-open="${r.open ? 1 : 0}">
    <div class="log-kop"><span class="log-soort">${veilig(SOORT[r.soort] ?? r.soort)}</span> ${veilig(wat)}</div>
    <div class="log-tijd">${veilig(momentTekst(r.tijdstip).slice(-5))}</div>
    ${r.details ? `<div class="log-details">${veilig(r.details)}</div>` : ''}
    <div class="log-meta">${veilig(r.wie ?? 'systeem')}${r.open
    ? ` <button type="button" class="stil" data-vinkaf="${r.id}">Vink af</button>` : ''}</div>
  </article>`;
}

/** De regels, met een kop per dag in Brusselse tijd: 00:30 hoort bij de nieuwe dag. */
export function regelsHtml(regels) {
  let vorige = null;
  return regels.map((r) => {
    const dag = momentTekst(r.tijdstip).slice(0, -6);
    const kop = dag === vorige ? '' : `<div class="dag-kop">${veilig(dag)}</div>`;
    vorige = dag;
    return kop + regelHtml(r);
  }).join('');
}

function balkHtml(tellers) {
  const som = (veld) => Object.values(tellers).reduce((s, t) => s + (t[veld] ?? 0), 0);
  const knop = (soort, naam, aantal) =>
    `<button type="button" class="stil" data-soort="${soort}" aria-pressed="${filter.soort === soort}">${naam} <span class="aantal">${aantal}</span></button>`;
  const veld = filter.open ? 'open' : 'aantal';
  return `${knop('', 'Alles', som(veld))}
    ${Object.entries(SOORT).filter(([s]) => tellers[s]?.[veld] || filter.soort === s)
    .map(([s, naam]) => knop(s, naam, tellers[s]?.[veld] ?? 0)).join('')}
    <button type="button" class="stil" data-open aria-pressed="${filter.open}">Enkel open <span class="aantal">${som('open')}</span></button>`;
}

async function laadRegels() {
  const mijn = ++beurt;
  const vraag = new URLSearchParams({ dagen: filter.dagen, soort: filter.soort, zoek: filter.zoek, ...(filter.open ? { open: '1' } : {}) });
  const uit = await api(`/api/admin/logboek?${vraag}`);
  if (mijn !== beurt) return;
  if (uit.status !== 200) {
    el('logregels').innerHTML = `<p class="melding fout">${veilig(uit.body?.fout ?? `Fout ${uit.status}`)}</p>`;
    return;
  }
  const { regels, tellers, meer } = uit.body;
  el('logfilters').innerHTML = balkHtml(tellers);
  const open = filter.soort ? tellers[filter.soort]?.open ?? 0 : Object.values(tellers).reduce((s, t) => s + t.open, 0);
  // Enkel in de lijst van wat openstaat, zonder zoekterm: alles wat verdwijnt,
  // hoort op het scherm te staan.
  el('logalles').hidden = !(filter.open && !filter.zoek && open > 0);
  el('logdagen').disabled = filter.open;
  nieuwste = regels[0]?.id ?? 0;
  el('logregels').innerHTML = regels.length
    ? `${regelsHtml(regels)}${meer ? `<p class="klein">Enkel de recentste ${regels.length} regels. Verfijn met een filter.</p>` : ''}`
    : `<p class="klein">${filter.open ? 'Niets dat nog openstaat.' : 'Geen regels voor deze keuze.'}</p>`;
}

async function laadTaken() {
  const uit = await api('/api/admin/taken');
  el('logtaken').innerHTML = uit.status === 200
    ? takenHtml(uit.body)
    : `<p class="melding fout">${veilig(uit.body?.fout ?? `Fout ${uit.status}`)}</p>`;
}

/** De geplande taken zijn er enkel voor wie de techniek doet (0.75.0). */
export async function laadLogboek(metTaken) {
  await Promise.all([metTaken ? laadTaken() : el('logtaken').replaceChildren(), laadRegels()]);
}

async function vinkAf(pad, body) {
  const uit = await api(pad, 'POST', body);
  if (uit.status === 200) return laadRegels();
  el('logregels').insertAdjacentHTML('afterbegin', `<p class="melding fout">${veilig(uit.body?.fout ?? `Fout ${uit.status}`)}</p>`);
}

export function koppelLogboek() {
  el('logdagen').innerHTML = PERIODES.map(([d, naam]) => `<option value="${d}"${d === filter.dagen ? ' selected' : ''}>${naam}</option>`).join('');
  el('logdagen').addEventListener('change', (e) => { filter.dagen = Number(e.target.value); laadRegels(); });
  el('logfilters').addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if ('open' in knop.dataset) filter.open = !filter.open;
    else filter.soort = knop.dataset.soort;
    laadRegels();
  });
  el('logzoekformulier').addEventListener('submit', (e) => {
    e.preventDefault();
    filter.zoek = el('logzoek').value.trim();
    laadRegels();
  });
  el('logregels').addEventListener('click', (e) => {
    const knop = e.target.closest('[data-vinkaf]');
    if (!knop) return;
    knop.disabled = true;
    vinkAf('/api/admin/logboek/afvinken', { id: Number(knop.dataset.vinkaf) });
  });
  el('logalles').addEventListener('click', async () => {
    if (!(await bevestig('Alle openstaande regels van deze keuze afvinken?', { ja: 'Afvinken' }))) return;
    vinkAf('/api/admin/logboek/alles-afvinken', { tot: nieuwste, ...(filter.soort ? { soort: filter.soort } : {}) });
  });
}
