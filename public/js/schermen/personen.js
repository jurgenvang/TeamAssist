// Personen zoeken, filteren en toevoegen (vernieuwd in 0.74.0).

import { api } from '../api.js';
import { el, toon, veilig, rolNaam } from '../hulp.js';
import { koppelContactvelden } from '../contactvelden.js';
import { bijSluitenVan, openPaneel } from '../paneel.js';
import { ficheGewijzigd, toonPersoon, uitslagTekst } from './persoon.js';
import { laadRollen } from './rollen.js';
import { bevestig } from '../vraag.js';

const FILTERS = { ploeg: 'filterploeg', rol: 'filterrol', mist: 'filtermist' };
const ROLLEN = ['SPELER', 'OUVO', 'COACH', 'COORD', 'PLOEGV', 'YO', 'YOPLUS', 'MENTOR', 'YOADM', 'FINADM', 'ZAALADM', 'ITADM', 'ADMIN', 'BACKUP'];

/** 'Speler bij U14 A', 'Ouder van Kim Kind', 'Beheerder'. */
export function functieTekst({ rol, bij }) {
  if (rol === 'OUVO') return `Ouder van ${bij}`;
  return bij ? `${rolNaam(rol)} bij ${bij}` : rolNaam(rol);
}

export function kaartHtml(p) {
  const stand = [
    !p.actief && 'op te verwijderen',
    p.actief && p.niet_van_hem && 'e-mailadres niet van deze persoon',
    p.actief && !p.email && !p.niet_van_hem && 'geen e-mailadres',
    p.actief && p.email && !p.laatste_aanmelding && 'nog nooit aangemeld',
    p.actief && p.email && p.mail_ok === 0 && 'e-mail niet bevestigd',
  ].filter(Boolean);
  const wat = p.functies.map(functieTekst).join(', ');
  return `<li><button type="button" class="persoonkaart" data-persoon="${veilig(p.id)}">
    <strong>${veilig(`${p.voornaam} ${p.achternaam}`.trim() || p.email || 'Zonder naam')}</strong>
    <span>${veilig(wat || 'Geen ploeg of rol dit seizoen')}</span>
    ${stand.length ? `<span class="klein">${veilig(stand.join(' · '))}</span>` : ''}</button></li>`;
}

export function aantalTekst({ aantal, totaal, meer }) {
  if (!totaal) return 'Niemand gevonden.';
  return meer ? `De eerste ${aantal} van ${totaal}. Zoek of filter verder.` : totaal === 1 ? '1 persoon' : `${totaal} personen`;
}

// Wie snel typt, mag geen ouder antwoord over het nieuwe krijgen.
let beurt = 0;

export async function zoekPersonen() {
  const mijn = ++beurt;
  sluitBevestigen();
  const vraag = new URLSearchParams();
  const term = el('zoekterm').value.trim();
  if (term) vraag.set('zoek', term);
  for (const [naam, id] of Object.entries(FILTERS)) if (el(id).value) vraag.set(naam, el(id).value);
  const metFilter = [...vraag.keys()].some((k) => k !== 'zoek');
  if (term.length < 2 && (term || !metFilter)) {
    el('zoeklijf').innerHTML = '';
    el('zoekmelding').textContent = 'Typ minstens twee tekens, of kies een filter.';
    return;
  }
  const uit = await api(`/api/admin/personen?${vraag}`);
  if (mijn !== beurt) return;
  el('zoeklijf').innerHTML = uit.status === 200 ? uit.body.personen.map(kaartHtml).join('') : '';
  el('zoekmelding').textContent = uit.status === 200 ? aantalTekst(uit.body) : `Zoeken lukte niet: ${uit.body?.fout}`;
}

export async function laadPersonen() {
  if (el('filterploeg').options.length < 2) {
    const uit = await api('/api/admin/teams');
    for (const t of uit.body?.teams ?? []) el('filterploeg').add(new Option(t.naam_kort ?? t.naam, t.guid));
  }
  await zoekPersonen();
}

// --- Vragen om te bevestigen (S104, 0.108.0) -----------------------------------
//
// Aan wie er nu in de lijst staat, dus met dezelfde zoekterm en filters. Eerst altijd het overzicht.

const TE_BEVESTIGEN = { mailopen: 'email', gsmopen: 'gsm' };

export function bevestigplanHtml({ ontvangers, niet, al_gevraagd: al, cent }) {
  const n = ontvangers.length;
  const perReden = new Map();
  for (const x of niet) perReden.set(x.reden, [...(perReden.get(x.reden) ?? []), x.naam]);
  return [
    `<p>${n ? `${n === 1 ? '1 persoon krijgt' : `${n} personen krijgen`} de vraag: <span class="klein">${veilig(ontvangers.join(', '))}</span>` : 'Niemand krijgt de vraag.'}</p>`,
    cent ? `<p>Vraagt iedereen dan een sms, dan kost dat ongeveer ${(cent / 100).toFixed(2).replace('.', ',')} euro. De sms vertrekt pas als iemand er zelf om vraagt.</p>` : '',
    al ? `<p class="klein">${al === 1 ? '1 persoon kreeg' : `${al} personen kregen`} de vraag de voorbije zeven dagen al, en ${al === 1 ? 'krijgt' : 'krijgen'} ze niet opnieuw.</p>` : '',
    ...[...perReden].map(([reden, namen]) => `<p class="klein">Niet gevraagd (${veilig(reden)}): ${veilig(namen.join(', '))}</p>`),
  ].join('');
}

/** Wat er klaarstond, hoort bij de vorige lijst. */
function sluitBevestigen() {
  el('bevestigvragen').hidden = !TE_BEVESTIGEN[el('filtermist').value];
  el('bevestigstuur').hidden = true;
  el('bevestigplan').innerHTML = '';
  el('bevestigvragenmelding').hidden = true;
}

async function vraagBevestigen(uitvoeren) {
  const knoppen = [el('bevestigbekijk'), el('bevestigstuur')];
  for (const k of knoppen) k.disabled = true;
  const uit = await api('/api/admin/bevestiging', 'POST', {
    soort: TE_BEVESTIGEN[el('filtermist').value], zoek: el('zoekterm').value.trim(), ploeg: el('filterploeg').value, rol: el('filterrol').value, uitvoeren,
  }).catch(() => ({ status: 0 }));
  for (const k of knoppen) k.disabled = false;
  if (uit.status !== 200) return toon('bevestigvragenmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}.`, true);
  el('bevestigplan').innerHTML = uitvoeren ? '' : bevestigplanHtml(uit.body);
  el('bevestigstuur').hidden = uitvoeren || !uit.body.ontvangers.length;
  el('bevestigvragenmelding').hidden = !uitvoeren;
  if (uitvoeren) toon('bevestigvragenmelding', uitslagTekst(uit.body), Boolean(uit.body.mislukt));
}

// --- Iemand toevoegen ---------------------------------------------------------

// Vanaf de fiche van een kind: de nieuwe persoon wordt meteen zijn ouder.
let ouderVan = null;

export function openNieuw(kind = null) {
  ouderVan = kind;
  el('persoonnieuwform').reset();
  el('persoonnieuwmelding').hidden = true;
  vraagToch([]);
  el('persoonnieuwkop').textContent = kind ? 'Ouder toevoegen' : 'Persoon toevoegen';
  el('persoonnieuwuitleg').textContent = kind
    ? `Deze persoon wordt meteen gekoppeld als ouder van ${kind.naam}.`
    : 'Voor wie de bond niet kent, zoals een ouder of een vrijwilliger. Spelers haal je op bij Ploegen.';
  openPaneel('persoonnieuw');
}

function vraagToch(bestaat) {
  el('persoonnieuwtoch').hidden = !bestaat.length;
  el('persoonnieuwbestaat').innerHTML = bestaat.map((p) =>
    `<li><span>${veilig(`${p.voornaam} ${p.achternaam}`)}<br><span class="klein">${veilig(p.geboortedatum ? `geboren op ${p.geboortedatum}` : 'geen geboortedatum')}${p.actief ? '' : ' · op te verwijderen'}</span></span>
      <button type="button" class="stil" data-kies="${veilig(p.id)}">${ouderVan ? 'Dit is de ouder' : 'Fiche openen'}</button></li>`).join('');
}

/** Koppelt zo nodig aan het kind, en opent dan de fiche. */
async function rondAf(id, melding, mis = false) {
  const kind = ouderVan;
  if (kind) {
    const uit = await api('/api/admin/persoon/ouder-koppelen', 'POST', { ouder_id: id, kind_id: kind.id });
    if (uit.status !== 200) {
      // De persoon bestaat dan wel: zijn fiche tonen, met wat er niet lukte.
      await toonPersoon(id);
      return toon('persoonmelding', `${melding} Koppelen aan ${kind.naam} lukte niet: ${uit.body?.fout}.`, true);
    }
  }
  await toonPersoon(kind ? kind.id : id);
  zoekPersonen();
  toon('persoonmelding', kind ? `${melding} Gekoppeld als ouder van ${kind.naam}.` : melding, mis);
}

async function voegToe(toch) {
  const form = el('persoonnieuwform');
  const { bevestigen, ...velden } = Object.fromEntries(new FormData(form));
  const knoppen = [form.querySelector('[type=submit]'), el('persoonnieuwtoch')];
  for (const k of knoppen) k.disabled = true;
  const uit = await api('/api/admin/persoon/nieuw', 'POST', { ...velden, toch }).catch(() => ({ status: 0 }));
  for (const k of knoppen) k.disabled = false;
  if (uit.status !== 200) return toon('persoonnieuwmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}.`, true);
  if (uit.body.bestaat) {
    vraagToch(uit.body.bestaat);
    return toon('persoonnieuwmelding', 'Deze naam staat er al. Is het dezelfde persoon?', true);
  }
  const klaar = `${velden.voornaam} ${velden.achternaam} is toegevoegd.`;
  if (!bevestigen || !velden.email) return rondAf(uit.body.id, klaar);
  const vraag = await api('/api/admin/bevestiging', 'POST', { soort: 'email', persoon_id: uit.body.id, uitvoeren: true }).catch(() => ({ status: 0 }));
  const gelukt = vraag.status === 200 && (vraag.body.verstuurd || vraag.body.uitgesteld || vraag.body.omgeleid);
  await rondAf(uit.body.id, `${klaar} ${gelukt ? uitslagTekst(vraag.body) : `De vraag om te bevestigen vertrok niet: ${vraag.body?.fout ?? vraag.body?.reden ?? 'geen verbinding'}.`}`, !gelukt);
}

export function koppelPersonen() {
  for (const rol of ROLLEN) el('filterrol').add(new Option(rolNaam(rol), rol));
  let wacht;
  el('zoekterm').addEventListener('input', () => {
    clearTimeout(wacht);
    wacht = setTimeout(zoekPersonen, 250);
  });
  el('zoekterm').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    clearTimeout(wacht);
    zoekPersonen();
  });
  for (const id of Object.values(FILTERS)) el(id).addEventListener('change', zoekPersonen);
  el('zoeklijf').addEventListener('click', (e) => {
    const knop = e.target.closest('[data-persoon]');
    if (knop) toonPersoon(knop.dataset.persoon);
  });
  // De lijst klopt pas weer als wat er op de fiche wijzigde, erin staat.
  bijSluitenVan('persoon', () => { if (ficheGewijzigd()) { zoekPersonen(); if (!el('tab-rollen').hidden) laadRollen(); } });
  el('bevestigbekijk').addEventListener('click', () => vraagBevestigen(false));
  el('bevestigstuur').addEventListener('click', () => vraagBevestigen(true));
  el('persoonnieuwknop').addEventListener('click', () => openNieuw());
  el('persoonnieuwform').addEventListener('submit', (e) => { e.preventDefault(); voegToe(false); });
  koppelContactvelden(el('persoonnieuwform'), (vak) => vak.name);
  // Een andere naam is een andere vraag.
  el('persoonnieuwform').addEventListener('input', () => { vraagToch([]); el('persoonnieuwmelding').hidden = true; });
  el('persoonnieuwtoch').addEventListener('click', () => voegToe(true));
  el('persoonnieuwbestaat').addEventListener('click', (e) => {
    const id = e.target.closest('[data-kies]')?.dataset.kies;
    if (id) rondAf(id, 'Er is niemand nieuw toegevoegd.');
  });
}

// --- Wie hoort nergens meer bij? (0.63.0) ------------------------------------

export function zonderPloegHtml({ wacht, personen, meer }) {
  if (wacht) return '<p class="klein">Er zijn nog geen spelers opgehaald voor dit seizoen. Doe dat eerst bij Ploegen.</p>';
  if (!personen.length) return '<p class="klein">Iedereen hoort ergens bij.</p>';
  const rijen = personen.map((p) => {
    const uitleg = [p.vorig_seizoen ? `laatst in een ploeg in ${p.vorig_seizoen}` : 'nooit in een ploeg', p.laatst ? `laatst aangemeld op ${p.laatst}` : 'nooit aangemeld'];
    return `<li><label class="vinkje"><input type="checkbox" value="${veilig(p.id)}"> ${veilig(p.voornaam)} ${veilig(p.achternaam)}</label>` +
      `<span class="klein">${veilig(uitleg.join(', '))}</span></li>`;
  }).join('');
  return `<ul class="lijst-rijen">${rijen}</ul>${meer ? '<p class="klein">Er zijn er nog meer. Werk eerst deze lijst af.</p>' : ''}`;
}

async function laadZonderPloeg() {
  if (!el('zonderploeg').open) return;
  const uit = await api('/api/admin/personen/zonder-ploeg');
  if (uit.status !== 200) return toon('zonderploegmelding', `Laden lukte niet: ${uit.body?.fout}`, true);
  el('zonderploeglijst').innerHTML = zonderPloegHtml(uit.body);
  el('zonderploegweg').hidden = !uit.body.personen.length;
}

async function zetWeg() {
  const gekozen = [...el('zonderploeglijst').querySelectorAll('input:checked')].map((x) => x.value);
  if (!gekozen.length) return toon('zonderploegmelding', 'Vink eerst iemand aan.', true);
  const wie = gekozen.length === 1 ? 'Deze persoon' : `Deze ${gekozen.length} personen`;
  if (!(await bevestig(`${wie} op te verwijderen zetten? Aanmelden kan dan niet meer.`, { ja: 'Op te verwijderen', gevaar: true }))) return;
  el('zonderploegweg').disabled = true;
  let gelukt = 0;
  const fouten = new Set();
  for (const id of gekozen) {
    const uit = await api('/api/admin/persoon/actief', 'POST', { id, actief: false });
    if (uit.status === 200) gelukt += 1;
    else fouten.add(uit.body?.fout);
  }
  el('zonderploegweg').disabled = false;
  await laadZonderPloeg();
  toon('zonderploegmelding', `${gelukt} op te verwijderen gezet.${fouten.size ? ` ${gekozen.length - gelukt} niet: ${[...fouten].join('; ')}.` : ''}`, fouten.size > 0);
}

export function koppelZonderPloeg() {
  el('zonderploeg').addEventListener('toggle', laadZonderPloeg);
  el('zonderploegweg').addEventListener('click', zetWeg);
}

// --- Telefoonnummers en adressen gelijkzetten (0.76.0) ------------------------

export function gelijkHtml({ wijzigen, nakijken }) {
  const lijst = (kop, rijen) => (rijen.length ? `<h3>${kop} (${rijen.length})</h3><ul class="lijst-rijen">${rijen.join('')}</ul>` : '');
  const rij = (p, tekst) => `<li><button type="button" class="alslink" data-persoon="${veilig(p.id)}">${veilig(p.naam || 'Zonder naam')}</button> <span class="klein">${tekst}</span></li>`;
  return lijst('Zelf nakijken', nakijken.map((p) => rij(p, veilig(p.fouten.join('; '))))) +
    lijst('Wordt aangepast', wijzigen.map((p) => rij(p, `${veilig(p.was)} → ${veilig(p.wordt)}`)));
}

async function gelijkzetten(uitvoeren) {
  const knoppen = [el('contactgelijkbekijken'), el('contactgelijkuitvoeren')];
  for (const k of knoppen) k.disabled = true;
  const uit = await api(`/api/admin/personen/gelijkzetten${uitvoeren ? '?uitvoeren=1' : ''}`, 'POST', {}).catch(() => ({ status: 0 }));
  for (const k of knoppen) k.disabled = false;
  if (uit.status !== 200) return toon('contactgelijkmelding', `Dat lukte niet: ${uit.body?.fout ?? 'geen verbinding'}.`, true);
  const { wijzigen, nakijken } = uit.body;
  el('contactgelijkuitvoeren').hidden = uitvoeren || !wijzigen.length;
  el('contactgelijklijst').innerHTML = gelijkHtml({ wijzigen: uitvoeren ? [] : wijzigen, nakijken });
  const aantal = wijzigen.length === 1 ? '1 persoon' : `${wijzigen.length} personen`;
  const rest = nakijken.length ? ` Bij ${nakijken.length} kan de app iets niet lezen; dat blijft zoals het is.` : '';
  toon('contactgelijkmelding', uitvoeren ? `${aantal} aangepast.${rest}`
    : wijzigen.length ? `Er is nog niets gewijzigd. Aan te passen: ${aantal}.${rest}` : `Er valt niets aan te passen.${rest}`);
}

export function koppelGelijkzetten() {
  el('contactgelijkbekijken').addEventListener('click', () => gelijkzetten(false));
  el('contactgelijkuitvoeren').addEventListener('click', () => gelijkzetten(true));
  el('contactgelijklijst').addEventListener('click', (e) => {
    const id = e.target.closest('[data-persoon]')?.dataset.persoon;
    if (id) toonPersoon(id);
  });
}
