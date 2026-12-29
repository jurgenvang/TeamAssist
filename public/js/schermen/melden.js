// Vraag, probleem of idee (S37, 0.89.0), uit het naammenu.
//
// Eerst kiezen waarover het gaat. Een vraag over de club gaat naar haar beheerders;
// wat over de app zelf gaat, komt in een aparte lijst. Zo beantwoordt niemand een
// vraag over het lidgeld tussen de fouten van de app.

import { api } from '../api.js';
import { belLink } from '../contact.js';
import { el, toon, veilig } from '../hulp.js';
import { momentTekst } from '../kaart.js';
import { huidigScherm } from '../navigatie.js';
import { openPaneel } from '../paneel.js';

export const STATUS = { nieuw: 'nieuw', bekeken: 'bekeken', gepland: 'gepland', klaar: 'opgelost', niet: 'doen we niet' };

const VRAGEN = {
  probleem: {
    titel: 'Wat werkt er niet? In één zin', uitleg: 'Wat wilde je doen?', gebeurd: 'Wat gebeurde er?', belang: 'Hoe erg is het?',
    keuzes: ['Klein: het stoort', 'Lastig: het lukt met een omweg', 'Erg: ik kan niet verder'],
  },
  idee: {
    titel: 'Je idee, in één zin', uitleg: 'Wat zou je dan kunnen doen?', gebeurd: 'Hoe doe je het nu?', belang: 'Hoe nuttig zou het zijn?',
    keuzes: ['Af en toe handig', 'Vaak nuttig', 'Heel nuttig'],
  },
};

let soort = null;
let scherm = null;

export function keuzeHtml(gekozen) {
  const knop = (code, naam, uitleg) => `<button type="button" class="meldkeuze" data-soort="${code}" aria-pressed="${gekozen === code}"><strong>${naam}</strong><span class="klein">${uitleg}</span></button>`;
  return `<h3>Over de club</h3>${knop('club', 'Ik heb een vraag', 'Over een training, je ploeg of het lidgeld. Gaat naar de beheerders van je club.')}
    <h3>Over de app</h3><div class="meldkeuzes">${knop('probleem', 'Er werkt iets niet', 'Een fout, of iets wat je niet vindt.')}${knop('idee', 'Ik heb een idee', 'Iets wat beter of anders kan.')}</div>`;
}

export function vormHtml(gekozen, waar) {
  if (!gekozen) return '';
  if (gekozen === 'club') {
    return `<form id="meldform" class="gegevensform">
      <label class="veld"><span>Je vraag</span><textarea data-veld="uitleg" rows="5" maxlength="1500" required></textarea></label>
      <p class="klein">De beheerders zien je naam. Hun antwoord krijg je als bericht, en het staat hieronder.</p>
      <button type="submit">Versturen</button></form>`;
  }
  const v = VRAGEN[gekozen];
  return `<form id="meldform" class="gegevensform">
    <label class="veld"><span>${v.titel}</span><input type="text" data-veld="titel" maxlength="100" required></label>
    <label class="veld"><span>${v.uitleg}</span><textarea data-veld="uitleg" rows="3" maxlength="1500" required></textarea></label>
    <label class="veld"><span>${v.gebeurd}</span><textarea data-veld="gebeurd" rows="3" maxlength="1500"${gekozen === 'probleem' ? ' required' : ''}></textarea></label>
    <fieldset class="meldbelang"><legend>${v.belang}</legend>${v.keuzes.map((k, i) => `<label class="vinkje"><input type="radio" name="meldbelang" value="${i + 1}" required> ${k}</label>`).join('')}</fieldset>
    <p class="klein">Schrijf geen namen of gegevens van anderen. Je scherm, je toestel, je rol en de versie van de app gaan vanzelf mee. Wie de melding leest, ziet je naam niet.</p>
    ${waar ? `<p class="klein">Scherm: <span>${veilig(waar)}</span></p>` : ''}
    <button type="submit">Versturen</button></form>`;
}

/**
 * Bij wie kan je terecht (S82, 0.97.0)? Rechtstreeks bellen of mailen: zo'n vraag komt
 * nooit in de app, en dus ook niet bij de beheerders. Wie vertrouwelijk iets kwijt wil,
 * moet dat kunnen lezen voor hij begint te typen.
 */
export function contactenHtml(contacten) {
  if (!contacten.length) return '';
  const rij = (c) => `<li${c.integriteit ? ' class="vertrouwelijk"' : ''}><strong translate="no">${veilig(c.waarvoor)}</strong><span translate="no">${veilig(c.naam)}</span>${
    c.integriteit ? '<span class="klein">Vertrouwelijk: je belt of mailt rechtstreeks. De beheerders zien dit niet.</span>' : ''}
    <span class="contactlinks" translate="no">${c.telefoon ? `<a href="${belLink(c.telefoon)}">${veilig(c.telefoon)}</a>` : ''}${c.email ? `<a href="mailto:${veilig(c.email)}">${veilig(c.email)}</a>` : ''}</span></li>`;
  return `<h3>Bij wie kan je terecht?</h3><ul class="contacten">${contacten.map(rij).join('')}</ul>`;
}

export function lijstHtml(meldingen) {
  if (!meldingen.length) return '';
  return `<h3>Wat je over de app doorgaf</h3><ul class="lijst-rijen">${meldingen.map((m) => `<li><span class="chip">${STATUS[m.status]}</span> <span translate="no">${veilig(m.titel)}</span>${
    m.antwoord ? `<br><span class="klein" translate="no">${veilig(m.antwoord)}</span>` : ''}</li>`).join('')}</ul>`;
}

/** Wat je aan de club vroeg, met het antwoord (S81, 0.98.0). */
export function vragenHtml(vragen) {
  if (!vragen.length) return '';
  return `<h3>Wat je aan de club vroeg</h3><ul class="lijst-rijen">${vragen.map((v) => `<li><span class="chip">${v.antwoord ? 'beantwoord' : v.afgehandeld_op ? 'afgehandeld' : 'wacht op antwoord'}</span>
    <span class="klein">${veilig(momentTekst(v.aangemaakt))}</span><p class="meldtekst" translate="no">${veilig(v.tekst)}</p>${
    v.antwoord ? `<p class="meldtekst antwoord" translate="no">${veilig(v.antwoord)}${v.door ? `<br><span class="klein">${veilig(v.door)}</span>` : ''}</p>` : ''}</li>`).join('')}</ul>`;
}

function teken() {
  el('meldenkeuze').innerHTML = keuzeHtml(soort);
  el('meldenvak').innerHTML = vormHtml(soort, soort === 'club' ? null : scherm);
}

async function laadContacten() {
  const uit = await api('/api/clubinfo').catch(() => ({ status: 0 }));
  el('meldencontacten').innerHTML = uit.status === 200 ? contactenHtml(uit.body.contacten) : '';
}

async function laadLijst() {
  const uit = await api('/api/mij/meldingen').catch(() => ({ status: 0 }));
  el('meldenlijst').innerHTML = uit.status === 200 ? vragenHtml(uit.body.vragen) + lijstHtml(uit.body.meldingen) : '';
}

export function toonMelden() {
  soort = null;
  scherm = huidigScherm();
  el('meldenmelding').hidden = true;
  teken();
  openPaneel('meldenscherm');
  laadLijst();
  laadContacten();
}

async function verstuur(e) {
  e.preventDefault();
  const form = e.target;
  const waarde = (veld) => form.querySelector(`[data-veld="${veld}"]`)?.value ?? null;
  const knop = form.querySelector('button[type="submit"]');
  knop.disabled = true;
  const body = soort === 'club'
    ? { over: 'club', uitleg: waarde('uitleg') }
    : {
      over: 'app', soort, titel: waarde('titel'), uitleg: waarde('uitleg'), gebeurd: waarde('gebeurd'), scherm,
      belang: Number(form.querySelector('[name="meldbelang"]:checked')?.value),
      beginscherm: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    };
  const uit = await api('/api/mij/meldingen', 'POST', body).catch(() => ({ status: 0 }));
  knop.disabled = false;
  // Bij een fout blijft staan wat iemand schreef.
  if (uit.status !== 200) toon('meldenmelding', `Niet verstuurd: ${uit.body?.fout ?? 'geen verbinding'}`, true);
  else {
    const club = soort === 'club';
    soort = null;
    teken();
    toon('meldenmelding', club ? 'Verstuurd naar de beheerders van de club. Hun antwoord komt hieronder te staan.' : 'Bedankt. Hieronder zie je wat ermee gebeurt.');
    laadLijst();
  }
  el('meldenmelding').scrollIntoView({ block: 'center' });
}

export function koppelMelden() {
  el('meldenkeuze').addEventListener('click', (e) => {
    const knop = e.target.closest('[data-soort]');
    if (!knop) return;
    soort = knop.dataset.soort;
    el('meldenmelding').hidden = true;
    teken();
    el('meldenvak').querySelector('[data-veld]')?.focus();
  });
  el('meldenvak').addEventListener('submit', verstuur);
}
