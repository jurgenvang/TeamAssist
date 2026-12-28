// Eigen wedstrijden (0.52.0): oefenwedstrijden en toernooien die niet bij de
// bond staan. Een blok in Dagelijks beheer, voor wie de officials beheert.
//
// Hetzelfde formulier voegt toe en wijzigt. De ploeg en thuis/uit liggen vast
// zodra de wedstrijd bestaat: de taken en de officials hangen eraan.

import { api, apiRuw } from '../api.js';
import { el, veilig } from '../hulp.js';
import { kaart, gegroepeerd, sectieKop } from '../kaart.js';
import { downloadCsv, leesBestand } from './trainingen.js';
import { bevestig } from '../vraag.js';

const PAD = '/api/admin/eigen-wedstrijden';
const VELDEN = ['ploeg', 'datum', 'uur', 'thuis', 'tegenstander', 'zaal'];
const veld = (naam) => el(`eigen${naam}`);

let lijst = [];
let bezigMet = null; // de id die gewijzigd wordt, of null bij toevoegen

const meld = (tekst, foutief = false) => {
  el('eigenmelding').innerHTML = tekst ? `<p class="melding${foutief ? ' fout' : ''}">${veilig(tekst)}</p>` : '';
};
const foutTekst = (uit) => uit.body?.fout ?? `Dat lukte niet (${uit.status}).`;
const metVerwittigd = (tekst, n) => `${tekst}${n ? ` ${n} ${n === 1 ? 'persoon' : 'personen'} verwittigd.` : ''}`;

export function eigenKaart(w, vandaag) {
  const lijstTekst = w.thuis !== 1 ? '' : w.aangeduid
    ? `${w.aangeduid} official${w.aangeduid === 1 ? '' : 's'} aangeduid`
    : w.in_lijst ? 'in de aanduidingslijst' : 'niet in de aanduidingslijst';
  return kaart({
    datum: w.datum, uur: w.begin, ploeg: w.naam_kort || w.ploeg_naam, tegenstander: w.tegenstander,
    thuis: w.thuis === 1, locatie: w.locatie_tekst, toestand: w.datum < vandaag ? 'weg' : null,
    inhoud: lijstTekst ? `<p class="klein">${lijstTekst}</p>` : '',
    acties: `<div class="vast"><span class="vast-knoppen">
      <button type="button" class="stil" data-eigenwijzig="${w.id}">Wijzigen</button>
      <button type="button" class="stil" data-eigenweg="${w.id}">Verwijderen</button></span></div>`,
  });
}

/** Eén leesbare samenvatting van de droogloop van een CSV-bestand. */
export function planTekst(plan) {
  const rij = (w) => `  regel ${w.regel}: ${w.ploeg} ${w.thuis ? 'thuis' : 'uit'} tegen ${w.tegenstander}, ${w.datum} om ${w.begin}`;
  return [
    `${plan.nieuw.length} nieuw${plan.nieuw.length ? `:\n${plan.nieuw.map(rij).join('\n')}` : ''}`,
    plan.bestaat.length ? `${plan.bestaat.length} overgeslagen, de ploeg speelt dan al:\n${plan.bestaat.map(rij).join('\n')}` : '',
    plan.rijfouten.length ? `${plan.rijfouten.length} met een fout:\n${plan.rijfouten.map((f) => `  regel ${f.regel}: ${f.reden}`).join('\n')}` : '',
  ].filter(Boolean).join('\n');
}

function formulier(w = null) {
  bezigMet = w?.id ?? null;
  const waarden = w && { ploeg: w.team_guid, datum: w.datum, uur: w.begin, thuis: w.thuis === 1 ? 'thuis' : 'uit', tegenstander: w.tegenstander, zaal: w.locatie_tekst };
  for (const v of VELDEN) {
    if (w) veld(v).value = waarden[v] ?? '';
    // Na het toevoegen blijven ploeg, datum en zaal staan: een toernooi is
    // meestal een reeks wedstrijden op één dag.
    else if (['uur', 'tegenstander'].includes(v)) veld(v).value = '';
  }
  veld('ploeg').disabled = veld('thuis').disabled = Boolean(w);
  el('eigenbewaren').textContent = w ? 'Wijziging bewaren' : 'Toevoegen';
  el('eigenannuleren').hidden = !w;
}

export async function laadEigenWedstrijden() {
  const uit = await api(PAD);
  if (uit.status !== 200) {
    el('eigenlijst').innerHTML = `<p class="melding fout">${veilig(foutTekst(uit))}</p>`;
    return;
  }
  const { ploegen, zalen, wedstrijden } = uit.body;
  lijst = wedstrijden;
  const gekozen = veld('ploeg').value;
  veld('ploeg').innerHTML = `<option value="">— ploeg —</option>${ploegen.map((p) => `<option value="${veilig(p.guid)}">${veilig(p.naam)}</option>`).join('')}`;
  veld('ploeg').value = ploegen.some((p) => p.guid === gekozen) ? gekozen : '';
  el('eigenzalen').innerHTML = zalen.map((z) => `<option value="${veilig(z)}"></option>`).join('');

  const vandaag = new Date().toISOString().slice(0, 10);
  const komend = lijst.filter((w) => w.datum >= vandaag);
  const voorbij = lijst.filter((w) => w.datum < vandaag).reverse();
  const teken = (w) => eigenKaart(w, vandaag);
  el('eigenlijst').innerHTML = [
    komend.length ? sectieKop('Komend', komend.length) + gegroepeerd(komend, teken) : '<p class="klein">Geen eigen wedstrijden gepland.</p>',
    voorbij.length ? sectieKop('Voorbij', voorbij.length) + gegroepeerd(voorbij, teken) : '',
  ].join('');
}

/** Bij het openen van het paneel: een schoon formulier. */
export async function openEigenWedstrijden() {
  meld('');
  el('eigenplan').hidden = true;
  formulier();
  await laadEigenWedstrijden();
}

async function bewaar() {
  const w = Object.fromEntries(VELDEN.map((v) => [v, veld(v).value]));
  const wijzigen = bezigMet !== null;
  el('eigenbewaren').disabled = true;
  const uit = await api(wijzigen ? `${PAD}/wijzigen` : PAD, 'POST', wijzigen ? { id: bezigMet, ...w } : w);
  el('eigenbewaren').disabled = false;
  if (uit.status !== 200) {
    meld(foutTekst(uit), true);
    return;
  }
  if (!wijzigen) meld('Toegevoegd.');
  else meld(uit.body.gewijzigd ? metVerwittigd('Gewijzigd.', uit.body.verwittigd) : 'Er was niets te wijzigen.');
  formulier();
  await laadEigenWedstrijden();
}

async function verwijder(w) {
  if (!(await bevestig(`${w.naam_kort || w.ploeg_naam} – ${w.tegenstander} op ${w.datum} verwijderen?\n\nOok de opgaves, de selectie en de taken van deze wedstrijd verdwijnen. De begeleiding en wie een taak heeft, krijgen bericht.`, { ja: 'Verwijderen', gevaar: true }))) return;
  const uit = await api(`${PAD}/verwijderen`, 'POST', { id: w.id });
  meld(uit.status === 200 ? metVerwittigd('Verwijderd.', uit.body.verwittigd) : foutTekst(uit), uit.status !== 200);
  if (uit.status === 200 && bezigMet === w.id) formulier();
  await laadEigenWedstrijden();
}

async function inlezen() {
  meld('');
  const vak = el('eigenplan');
  vak.hidden = false;
  const bestand = el('eigenbestand').files?.[0];
  if (!bestand) {
    vak.textContent = 'Kies eerst een bestand.';
    return;
  }
  vak.textContent = 'Bezig …';
  const tekst = await leesBestand(bestand);
  const vraag = async (zoek) => {
    const uit = await apiRuw(`${PAD}/sjabloon${zoek}`, 'POST', tekst, 'text/csv');
    let body = null;
    try { body = JSON.parse(uit.tekst); } catch { /* geen JSON: enkel de status */ }
    return { status: uit.status, body };
  };
  const proef = await vraag('');
  if (proef.status !== 200) {
    vak.textContent = foutTekst(proef);
    return;
  }
  const samenvatting = planTekst(proef.body);
  if (!proef.body.nieuw.length || !(await bevestig(`${samenvatting}\n\nToevoegen?`, { ja: 'Toevoegen' }))) {
    vak.textContent = `Niets gewijzigd.\n${samenvatting}`;
    return;
  }
  const echt = await vraag('?uitvoeren=1');
  vak.textContent = echt.status === 200 ? `Klaar.\n${planTekst(echt.body)}` : foutTekst(echt);
  await laadEigenWedstrijden();
}

/** Eén keer, bij het starten van de app. */
export function koppelEigenWedstrijden() {
  el('eigenbewaren').addEventListener('click', bewaar);
  el('eigenannuleren').addEventListener('click', () => {
    formulier();
    meld('');
  });
  el('eigensjabloon').addEventListener('click', () => downloadCsv(`${PAD}/sjabloon`, 'sjabloon-eigen-wedstrijden.csv', 'eigenplan'));
  el('eigeninlezen').addEventListener('click', inlezen);
  el('eigenlijst').addEventListener('click', (e) => {
    const knop = e.target.closest('[data-eigenwijzig], [data-eigenweg]');
    const w = knop && lijst.find((x) => x.id === Number(knop.dataset.eigenwijzig ?? knop.dataset.eigenweg));
    if (!w) return;
    if (knop.dataset.eigenweg) {
      verwijder(w);
      return;
    }
    meld('');
    formulier(w);
    el('eigenformulier').scrollIntoView({ block: 'center' });
  });
}
