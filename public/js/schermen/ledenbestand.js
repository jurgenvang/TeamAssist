// Het ledenbestand van de hele club: downloaden, aanpassen, opladen (0.77.0).
//
// Uitvoeren kan pas nadat het bestand nagekeken is, en enkel met diezelfde tekst:
// wie intussen een ander bestand kiest, moet opnieuw nakijken.

import { api, apiRuw } from '../api.js';
import { el, toon, veilig } from '../hulp.js';
import { zoekPersonen } from './personen.js';
import { downloadCsv, leesBestand } from './trainingen.js';
import { bevestig } from '../vraag.js';

const NAMEN = {
  voornaam: 'voornaam', achternaam: 'achternaam', geboortedatum: 'geboortedatum', email: 'e-mail', tel_gsm: 'gsm', tel_vast: 'telefoon',
  straat: 'straat', nummer: 'nummer', bus: 'bus', postcode: 'postcode', gemeente: 'gemeente',
};
const PAD = '/api/admin/ledenbestand';
let nagekeken = null;

const aantal = (n, een, meer) => (n === 1 ? `1 ${een}` : `${n} ${meer}`);

/** De lijsten onder de melding. Wat overgeslagen wordt, staat eerst: daar moet iemand iets mee. */
export function planHtml(plan) {
  const deel = (kop, rijen, open) =>
    rijen.length ? `<details class="deel"${open ? ' open' : ''}><summary>${kop} (${rijen.length})</summary><ul class="lijst-rijen">${rijen.map((r) => `<li>${r}</li>`).join('')}</ul></details>` : '';
  const rij = (naam, tekst) => `${veilig(naam || 'Zonder naam')} <span class="klein">${tekst}</span>`;
  return (
    deel('Overgeslagen', plan.overgeslagen.map((o) => rij(o.naam, `regel ${o.regel}: ${veilig(o.reden)}`)), true) +
    deel('Ander aanmeldadres', plan.wijzigen.filter((w) => w.ander_adres).map((w) => rij(w.naam, 'kan daarna enkel nog met het nieuwe adres aanmelden')), true) +
    deel('Nieuw', plan.nieuw.map((n) => rij(n.naam, veilig(n.ploegen.join(', '))))) +
    deel('Aangepast', plan.wijzigen.map((w) => rij(w.naam, w.verschil.map((v) => `${NAMEN[v.veld]}: ${veilig(v.was ?? 'leeg')} → ${veilig(v.wordt ?? 'leeg')}`).join('<br>')))) +
    deel('Ouder koppelen', plan.ouders.map((o) => rij(o.kind, `${veilig(o.email)}${o.nieuw ? ' (nieuw)' : ''}`))) +
    deel('In een ploeg zetten', plan.ploegen.map((p) => rij(p.naam, veilig(p.ploeg))))
  );
}

export function planTekst(plan) {
  const wat = [
    plan.nieuw.length && aantal(plan.nieuw.length, 'nieuw lid', 'nieuwe leden'),
    plan.wijzigen.length && `${plan.wijzigen.length} aangepast`,
    plan.ouders.length && aantal(plan.ouders.length, 'ouder gekoppeld', 'ouders gekoppeld'),
    plan.ploegen.length && `${plan.ploegen.length} in een ploeg gezet`,
  ].filter(Boolean);
  const rest = [
    plan.ongewijzigd && `${plan.ongewijzigd} zonder wijziging.`,
    plan.overgeslagen.length && `${plan.overgeslagen.length} overgeslagen, zie hieronder.`,
    plan.onbekend.length && `Deze kolommen kent de app niet: ${plan.onbekend.join(', ')}.`,
  ].filter(Boolean);
  const begin = plan.droogloop ? 'Er is nog niets gewijzigd. ' : '';
  return [begin + (wat.length ? `${plan.droogloop ? 'Dit zou er gebeuren' : 'Klaar'}: ${wat.join(', ')}.` : 'Er valt niets te wijzigen.'), ...rest].join(' ');
}

async function stuur(tekst, uitvoeren) {
  const knoppen = [el('ledenbestandnakijken'), el('ledenbestanduitvoeren')];
  for (const k of knoppen) k.disabled = true;
  toon('ledenbestandmelding', 'Bezig …');
  const uit = await apiRuw(`${PAD}${uitvoeren ? '?uitvoeren=1' : ''}`, 'POST', tekst, 'text/csv').catch(() => ({ status: 0, tekst: '' }));
  for (const k of knoppen) k.disabled = false;
  let body = null;
  try {
    body = JSON.parse(uit.tekst);
  } catch {
    // Geen JSON, bijvoorbeeld bij een storing: de status zegt genoeg.
  }
  if (uit.status !== 200 || !body) {
    toon('ledenbestandmelding', `Dat lukte niet: ${body?.fout ?? (uit.status || 'geen verbinding')}.`, true);
    return null;
  }
  toon('ledenbestandmelding', planTekst(body));
  el('ledenbestandplan').innerHTML = planHtml(body);
  return body;
}

function opnieuw() {
  nagekeken = null;
  el('ledenbestanduitvoeren').hidden = true;
  el('ledenbestandplan').innerHTML = '';
}

async function nakijken() {
  opnieuw();
  const bestand = el('ledenbestandkeuze').files?.[0];
  if (!bestand) return toon('ledenbestandmelding', 'Kies eerst een bestand.', true);
  if (/\.xlsx?$/i.test(bestand.name)) return toon('ledenbestandmelding', 'Dat is een Excel-bestand. Kies in Excel Opslaan als, en dan CSV.', true);
  const tekst = await leesBestand(bestand);
  const plan = await stuur(tekst, false);
  if (!plan) return;
  nagekeken = tekst;
  el('ledenbestanduitvoeren').hidden = !(plan.nieuw.length || plan.wijzigen.length || plan.ouders.length || plan.ploegen.length);
}

async function uitvoeren() {
  if (nagekeken === null) return;
  const plan = await stuur(nagekeken, true);
  if (!plan) return;
  nagekeken = null;
  el('ledenbestanduitvoeren').hidden = true;
  zoekPersonen();
  toonLaatste();
}

// --- Terugdraaien (C38, 0.88.0) ----------------------------------------------

export function laatsteHtml(l) {
  const wat = [l.nieuw && aantal(l.nieuw, 'nieuwe persoon', 'nieuwe personen'), l.gewijzigd && `${l.gewijzigd} aangepast`, l.ouders && aantal(l.ouders, 'ouder gekoppeld', 'ouders gekoppeld'), l.ploegen && `${l.ploegen} in een ploeg gezet`].filter(Boolean);
  const dag = new Date(`${l.tijdstip.replace(' ', 'T')}Z`).toLocaleString('nl-BE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return `<h3>Laatste opgeladen bestand</h3><p>Op ${dag}, door ${veilig(l.door || 'onbekend')}: ${wat.join(', ')}.</p>
    <p class="klein">Terugdraaien kan dertig dagen lang. Wat daarna nog met de hand gewijzigd werd, blijft staan. Nieuwe personen komen op te verwijderen.</p>
    <button type="button" class="stil" data-terug="${l.id}">Terugdraaien</button>`;
}

async function toonLaatste() {
  const uit = await api(`${PAD}/laatste`);
  const l = uit.status === 200 ? uit.body.laatste : null;
  el('ledenbestandterug').hidden = !l;
  el('ledenbestandterug').innerHTML = l ? laatsteHtml(l) : '';
}

async function draaiTerug(id) {
  if (!(await bevestig('Dit opgeladen bestand terugdraaien?', { ja: 'Terugdraaien', gevaar: true }))) return;
  const uit = await api(`${PAD}/terug`, 'POST', { id: Number(id) }).catch(() => ({ status: 0 }));
  toon('ledenbestandmelding', uit.status === 200 ? 'Teruggedraaid.' : `Dat lukte niet: ${uit.body?.fout ?? (uit.status || 'geen verbinding')}.`, uit.status !== 200);
  if (uit.status === 200) { opnieuw(); zoekPersonen(); }
  toonLaatste();
}

export function koppelLedenbestand() {
  el('ledenbestand').addEventListener('toggle', () => { if (el('ledenbestand').open) toonLaatste(); });
  el('ledenbestandterug').addEventListener('click', (e) => { const id = e.target.closest('[data-terug]')?.dataset.terug; if (id) draaiTerug(id); });
  el('ledenbestanddownload').addEventListener('click', () => downloadCsv(PAD, 'ledenbestand.csv', 'ledenbestandmelding'));
  el('ledenbestandkeuze').addEventListener('change', () => {
    opnieuw();
    el('ledenbestandmelding').hidden = true;
  });
  el('ledenbestandnakijken').addEventListener('click', nakijken);
  el('ledenbestanduitvoeren').addEventListener('click', uitvoeren);
}
