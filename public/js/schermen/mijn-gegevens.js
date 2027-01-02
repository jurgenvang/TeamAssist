// Mijn gegevens (0.62.0): aanpassen, inkijken en downloaden, ook voor je
// minderjarig kind. Wat er mag, beslist src/routes/mijngegevens.js.

import { api } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { bewaarAlsBestand } from '../bestand.js';
import { koppelToestemming, toonToestemming } from './toestemming.js';
import { koppelBondaccount, toonBondaccount } from './bondaccount.js';
import { koppelToestellen, sluitToestellen } from './toestellen.js';
import { koppelContactvelden } from '../contactvelden.js';
import { openPaneel } from '../paneel.js';
import { koppelClubkeuze } from '../clubs.js';

// [veld, naam, breedte, invoer, autocomplete]
const VELDEN = [
  ['voornaam', 'Voornaam', '', 'text', 'given-name'],
  ['achternaam', 'Achternaam', '', 'text', 'family-name'],
  ['geboortedatum', 'Geboortedatum', 'breed', 'date', 'bday'],
  ['tel_gsm', 'Gsm', '', 'tel', 'tel'],
  ['tel_vast', 'Vaste telefoon', '', 'tel', 'off'],
  ['straat', 'Straat', 'breed', 'text', 'off'],
  ['nummer', 'Nummer', '', 'text', 'off'],
  ['bus', 'Bus', '', 'text', 'off'],
  ['postcode', 'Postcode', 'derde', 'text', 'postal-code'],
  ['gemeente', 'Gemeente', 'rest', 'text', 'address-level2'],
];

let gegevens = null;
let ik = null;
let opgevraagd = null;

export function veldenHtml(velden, vast = []) {
  return VELDEN.map(([veld, naam, breedte, soort, vul]) =>
    `<label class="veld ${breedte}"><span>${naam}${vast.includes(veld) ? ' (via je ouder of de club)' : ''}</span>` +
    `<input type="${soort}" data-gegeven="${veld}"${soort === 'tel' ? ' placeholder="+32 470 12 34 56"' : ''} maxlength="100" autocomplete="${vul}" value="${veilig(velden[veld] ?? '')}"${vast.includes(veld) ? ' disabled' : ''}></label>`
  ).join('');
}

export const lidnrTekst = (nr, club = null) =>
  nr ? `Lidnummer bij Basketbal Vlaanderen: ${nr}${club ? ` (${club})` : ''}` : 'Nog geen lidnummer bij Basketbal Vlaanderen.';

/** Tijden staan in UTC in de databank ('jjjj-mm-dd uu:mm:ss'); wedstrijden en trainingen niet. */
function waardeTekst(waarde) {
  if (typeof waarde === 'string' && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(waarde)) {
    return new Date(`${waarde.replace(' ', 'T')}Z`).toLocaleString('nl-BE', { dateStyle: 'medium', timeStyle: 'short' });
  }
  return String(waarde);
}

export function inzageHtml(groepen) {
  const uitleg = '<p class="klein">Beheerders van de app kunnen ook via de databank en de reservekopie aan alles. ' +
    'Vulde je iets in voor een ander, of beheer je iets, dan staat daar bij dat jij het was. Een reservekopie die iemand bewaart, wordt niet mee opgeruimd.</p>';
  return uitleg + groepen.map((g) => {
    const rijen = g.rijen.map((rij) =>
      `<div class="inzagerij">${Object.entries(rij).map(([k, v]) => `<div><b>${veilig(k)}:</b> ${veilig(waardeTekst(v))}</div>`).join('')}</div>`).join('');
    const leeg = g.afgeschermd ? 'Enkel voor je kind zelf: er is afgesproken dat je zijn berichten niet meeleest.' : 'Niets bewaard.';
    return `<details><summary>${veilig(g.naam)} (${g.afgeschermd ? 'afgeschermd' : g.rijen.length})</summary>` +
      `<p class="klein">Wie ziet het: ${veilig(g.wie)}<br>Hoelang: ${veilig(g.hoelang)}</p>${rijen || `<p class="klein">${leeg}</p>`}</details>`;
  }).join('');
}

/** Je adres en je nummer, met wat er bevestigd is (S104, 0.108.0). Het nummer enkel als de club sms'en kan sturen. */
export function bevestigHtml({ email, velden, bevestigd, gsm_kan: gsm }) {
  if (!bevestigd) return '';
  const rij = (soort, waarde, stand) => `<li><span><span translate="no">${veilig(waarde)}</span><br><span class="klein">${
    stand === 'ja' ? 'Bevestigd' : stand === 'gevraagd' ? 'De club vraagt om dit te bevestigen' : 'Nog niet bevestigd'}</span></span>${
    stand === 'ja' ? '' : `<button type="button" class="stil" data-bevestig="${soort}">Bevestigen</button>`}</li>`;
  return [email && rij('email', email, bevestigd.email), gsm && rij('gsm', velden.tel_gsm, bevestigd.gsm)].filter(Boolean).join('');
}

const vanWie = () => (gegevens && gegevens.id !== ik ? gegevens.id : undefined);
const alsVraag = (voor) => (voor ? `?voor=${encodeURIComponent(voor)}` : '');

async function laad(voor) {
  const uit = await api(`/api/mij/gegevens${alsVraag(voor)}`);
  if (uit.status !== 200) {
    toon('gegevensmelding', `Laden lukte niet: ${uit.body?.fout}`, true);
    return false;
  }
  gegevens = uit.body;
  if (!voor) ik = gegevens.id;
  opgevraagd = null;
  el('gegevenslidnr').textContent = lidnrTekst(gegevens.lid_nr, gegevens.lid_club);
  toonAndereClub();
  el('gegevensvelden').innerHTML = veldenHtml(gegevens.velden, gegevens.vast);
  toonToestemming(gegevens, voor, () => laad(voor));
  el('emaildeel').hidden = !gegevens.email_aanpasbaar;
  el('bevestiglijst').innerHTML = bevestigHtml(gegevens);
  el('bevestigdeel').hidden = !el('bevestiglijst').innerHTML;
  // Enkel voor jezelf, nooit voor je kind.
  sluitToestellen(!voor);
  if (voor) el('mijnbonddeel').hidden = true;
  else toonBondaccount();
  el('inzagedeel').open = false;
  el('inzagelijst').innerHTML = '';
  el('inzagedownload').hidden = true;
  return true;
}

/** Lid bij een andere club: enkel voor wie niet via deze club aangesloten is. Een bevestigd nummer blijft staan. */
function toonAndereClub() {
  const { club, nummer } = gegevens.lid_zelf;
  el('mijnclubdeel').hidden = !club;
  el('mijnclubdeel').open = false;
  el('mijnclubmelding').hidden = true;
  el('mijnclubnaam').value = gegevens.lid_club ?? '';
  el('mijnclubnr').value = gegevens.lid_nr ?? '';
  el('mijnclubnr').disabled = !nummer;
  el('mijnclubzoek').hidden = !nummer;
}

async function zoekLidnummer() {
  const voor = vanWie();
  el('mijnclubzoek').disabled = true;
  toon('mijnclubmelding', 'Even zoeken bij de bond…');
  const uit = await api('/api/mij/andere-club/zoeken', 'POST', { lid_club: el('mijnclubnaam').value, ...(voor ? { voor } : {}) }).catch(() => ({ status: 0 }));
  el('mijnclubzoek').disabled = false;
  if (uit.status !== 200) return toon('mijnclubmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  await laad(voor);
  el('mijnclubdeel').open = true;
  toon('mijnclubmelding', 'Gevonden en bewaard.');
}

async function bewaarAndereClub(e) {
  e.preventDefault();
  const voor = vanWie();
  const uit = await api('/api/mij/andere-club', 'POST', { lid_club: el('mijnclubnaam').value, lid_nr: el('mijnclubnr').value, ...(voor ? { voor } : {}) });
  if (uit.status !== 200) return toon('mijnclubmelding', `Niet bewaard: ${uit.body?.fout}`, true);
  await laad(voor);
  el('mijnclubdeel').open = true;
  toon('mijnclubmelding', 'Bewaard.');
}

export async function toonMijnGegevens() {
  openPaneel('gegevensscherm');
  for (const id of ['gegevensmelding', 'bevestigmelding', 'emailmelding', 'mijnbondmelding', 'vraagmelding']) el(id).hidden = true;
  el('emailcodeform').hidden = true;
  el('bevestigcodeform').hidden = true;
  if (!(await laad())) return;
  el('gegevenswieblok').hidden = !gegevens.kinderen.length;
  el('gegevenswie').innerHTML = [{ id: '', naam: 'mezelf' }, ...gegevens.kinderen]
    .map((k) => `<option value="${veilig(k.id)}">${veilig(k.naam)}</option>`).join('');
}

async function bewaar(e) {
  e.preventDefault();
  const velden = {};
  for (const vak of el('gegevensvelden').querySelectorAll('input:not(:disabled)')) velden[vak.dataset.gegeven] = vak.value;
  const voor = vanWie();
  const uit = await api('/api/mij/gegevens', 'POST', { ...velden, ...(voor ? { voor } : {}) });
  if (uit.status !== 200) return toon('gegevensmelding', `Niet bewaard: ${uit.body?.fout}`, true);
  await laad(voor);
  toon('gegevensmelding', uit.body.gewijzigd.length ? 'Bewaard.' : 'Er was niets gewijzigd.');
  if (!voor) el('topbalknaam').textContent = `${gegevens.velden.voornaam} ${gegevens.velden.achternaam}`;
}

// Hiermee werkt de code uit de mail enkel hier.
let codeGeheim = null;

async function vraagCode(e) {
  e.preventDefault();
  const email = el('nieuwemail').value.trim().toLowerCase();
  const uit = await api('/api/mij/email/code', 'POST', { email });
  if (uit.status !== 200) return toon('emailmelding', uit.body?.fout, true);
  el('emailcodeform').hidden = false;
  codeGeheim = uit.body.poging;
  el('emailcode').value = '';
  el('emailcode').focus();
  toon('emailmelding', `Er is een mail met een code onderweg naar ${email}. Typ de code hierboven.\nKwam er niets aan, kijk dan na of het adres juist is. Misschien staat het al bij iemand anders in de club.`);
}

async function bevestig(e) {
  e.preventDefault();
  const code = el('emailcode').value.replace(/\D/g, '');
  const uit = await api('/api/mij/email', 'POST', { code, pogingen: [codeGeheim] });
  if (uit.status !== 200) return toon('emailmelding', `Niet gewijzigd: ${uit.body?.fout}`, true);
  location.reload();
}

// Wat er nu bevestigd wordt: { soort, geheim }.
let teBewijzen = null;

async function vraagBewijs(e) {
  const soort = e.target.closest('[data-bevestig]')?.dataset.bevestig;
  if (!soort) return;
  e.target.disabled = true;
  const uit = soort === 'gsm' ? await api('/api/mij/gsm/code', 'POST', {}) : await api('/api/mij/email/code', 'POST', { email: gegevens.email.toLowerCase() });
  e.target.disabled = false;
  if (uit.status !== 200) return toon('bevestigmelding', `Niet gelukt: ${uit.body?.fout}`, true);
  teBewijzen = { soort, geheim: uit.body.poging };
  el('bevestigcodeform').hidden = false;
  el('bevestigcode').value = '';
  el('bevestigcode').focus();
  toon('bevestigmelding', soort === 'gsm' ? 'Er is een sms met een code onderweg. Typ de code hierboven.' : 'Er is een mail met een code onderweg. Typ de code hierboven.');
}

async function stuurBewijs(e) {
  e.preventDefault();
  const code = el('bevestigcode').value.replace(/\D/g, '');
  const uit = await api(`/api/mij/${teBewijzen.soort}`, 'POST', { code, pogingen: [teBewijzen.geheim] });
  if (uit.status !== 200) return toon('bevestigmelding', `Niet gelukt: ${uit.body?.fout}`, true);
  el('bevestigcodeform').hidden = true;
  await laad();
  toon('bevestigmelding', 'Bevestigd.');
}

async function haalInzage() {
  if (!el('inzagedeel').open || opgevraagd) return;
  el('inzagelijst').innerHTML = '<p class="klein">Bezig …</p>';
  const voor = vanWie();
  const uit = await api(`/api/mij/inzage${alsVraag(voor)}`);
  // Intussen iemand anders gekozen: dit antwoord hoort niet bij wat er nu staat.
  if (voor !== vanWie()) return;
  if (uit.status !== 200) {
    el('inzagelijst').innerHTML = `<p class="klein">Laden lukte niet: ${veilig(uit.body?.fout)}</p>`;
    return;
  }
  opgevraagd = uit.body;
  el('inzagelijst').innerHTML = inzageHtml(opgevraagd.groepen);
  el('inzagedownload').hidden = false;
}

function download() {
  bewaarAlsBestand(JSON.stringify(opgevraagd, null, 2), `teamassist-gegevens-${opgevraagd.opgemaakt.slice(0, 10)}.json`, 'application/json;charset=utf-8');
}

async function verstuurVraag(e) {
  e.preventDefault();
  const uit = await api('/api/mij/gegevens/vraag', 'POST', { tekst: el('vraagtekst').value, voor: vanWie() });
  if (uit.status !== 200) return toon('vraagmelding', `Niet verstuurd: ${uit.body?.fout}`, true);
  el('vraagtekst').value = '';
  toon('vraagmelding', 'Verstuurd naar de beheerders van de club.');
}

export function koppelMijnGegevens() {
  koppelToestemming();
  koppelBondaccount();
  koppelToestellen();
  el('gegevenswie').addEventListener('change', () => {
    el('gegevensmelding').hidden = true;
    el('vraagmelding').hidden = true;
    laad(el('gegevenswie').value || undefined);
  });
  el('gegevensform').addEventListener('submit', bewaar);
  koppelClubkeuze('mijnclubnaam', 'mijnclubnaamlijst');
  el('mijnclubzoek').addEventListener('click', zoekLidnummer);
  el('mijnclubform').addEventListener('submit', bewaarAndereClub);
  koppelContactvelden(el('gegevensvelden'), (vak) => vak.dataset.gegeven);
  el('bevestiglijst').addEventListener('click', vraagBewijs);
  el('bevestigcodeform').addEventListener('submit', stuurBewijs);
  el('emailform').addEventListener('submit', vraagCode);
  el('emailcodeform').addEventListener('submit', bevestig);
  el('inzagedeel').addEventListener('toggle', haalInzage);
  el('inzagedownload').addEventListener('click', download);
  el('vraagform').addEventListener('submit', verstuurVraag);
}
