// De demo (S110, 0.114.0): eerst het wachtwoord, dan een rol, en een balk die zegt dat alles verzonnen is.
//
// Enkel geladen waar /api/config `demo` zegt. In de app van een club komt dit bestand nooit binnen.

import { api, bewaarAls, bewaarTestrol } from '../api.js';
import { el, veilig } from '../hulp.js';
import { wisOffline } from '../offline.js';
import { huidigeTaal } from '../taal.js';
import { zetIcoon } from '../teller.js';

const ROLLEN = [
  ['ouder', 'Ouder', 'Sofie heeft een kind in de U12 en een in de U14.'],
  ['coach', 'Coach', 'Tom is hoofdcoach van de U14 en assistent bij de U12.'],
  ['official', 'Youth official', 'Jonas fluit, is mentor en speelt zelf bij de heren.'],
  ['beheerder', 'Beheerder', 'Els beheert de hele club.'],
];

const melding = (tekst, fout = true) => {
  const vak = el('demomelding');
  vak.textContent = tekst;
  vak.className = `melding${fout ? ' fout' : ''}`;
  vak.hidden = !tekst;
};
const foutTekst = (uit) => (uit.body?.fout ? `Dat lukte niet: ${uit.body.fout}` : 'Dat lukte niet. Probeer het straks opnieuw.');

const wachtwoordHtml = `<h2>Demo van TeamAssist</h2>
  <p>Kijk rond in een club die niet bestaat. Alle namen, wedstrijden en berichten zijn verzonnen.</p>
  <div id="demomelding" class="melding" role="status" hidden></div>
  <form id="demoform">
    <label class="veld"><span>Wachtwoord van de demo</span><input type="password" id="demowachtwoord" maxlength="200" required autocomplete="current-password"></label>
    <button type="submit">Verder</button>
  </form>`;

const rollenHtml = `<h2>Met welke rol wil je rondkijken?</h2>
  <p>Je kan alles proberen. Er vertrekt geen enkele mail of melding, en elke nacht begint de demo opnieuw.</p>
  <div id="demomelding" class="melding" role="status" hidden></div>
  <ul class="alslijst">${ROLLEN.map(([code, naam, uitleg]) => `<li><button type="button" class="stil" data-demorol="${code}"><strong>${naam}</strong><span class="klein">${uitleg}</span></button></li>`).join('')}</ul>
  <p class="klein">Wie op hetzelfde moment kijkt, ziet ook wat jij wijzigt.</p>
  <p><button type="button" class="alslink" id="demoterug">Alles terugzetten zoals het was</button></p>`;

/** Het geheugen van dit toestel is van de vorige rol: weg ermee, en de app opnieuw openen. */
function opnieuw() {
  wisOffline();
  bewaarAls(null);
  bewaarTestrol(null);
  zetIcoon(0);
  location.reload();
}

/** @param {{status: number, body: object}} uitkomst  het antwoord op 'wie ben ik' */
export function toonDemo(uitkomst) {
  for (const id of ['laden', 'aanmelden', 'app']) el(id).hidden = true;
  let vak = el('demo');
  if (!vak) {
    vak = document.createElement('section');
    vak.id = 'demo';
    el('aanmelden').after(vak);
    vak.addEventListener('submit', verstuur);
    vak.addEventListener('click', klik);
  }
  vak.hidden = false;
  // Eerst opzij: na de eerste keer staan ze in dit vak, dat hieronder opnieuw gevuld wordt.
  const talen = el('taalknoppen');
  const kiezen = uitkomst.status === 401 && uitkomst.body?.reden === 'rol';
  vak.innerHTML = kiezen ? rollenHtml : wachtwoordHtml;
  vak.append(talen);
  if (uitkomst.status === 401) return kiezen ? undefined : el('demowachtwoord').focus();
  melding(uitkomst.status === 503 && uitkomst.body?.fout ? 'De demo is op dit moment gesloten.' : 'De demo antwoordt even niet. Probeer het straks opnieuw.');
}

async function verstuur(e) {
  e.preventDefault();
  const knop = e.target.querySelector('button');
  knop.disabled = true;
  const uit = await api('/api/demo/start', 'POST', { wachtwoord: el('demowachtwoord').value });
  knop.disabled = false;
  if (uit.status === 200) return toonDemo({ status: 401, body: { reden: 'rol' } });
  melding(foutTekst(uit));
  el('demowachtwoord').select();
}

async function klik(e) {
  const knop = e.target.closest('button');
  const rol = knop?.dataset.demorol;
  if (!rol && knop?.id !== 'demoterug') return;
  knop.disabled = true;
  const uit = rol ? await api('/api/demo/rol', 'POST', { rol, taal: huidigeTaal() }) : await api('/api/demo/terugzetten', 'POST', {});
  knop.disabled = false;
  if (uit.status !== 200) return melding(foutTekst(uit));
  if (rol) return opnieuw();
  melding('De demo staat weer zoals in het begin.', false);
}

/** De balk boven elk scherm. De rol staat erbij: in de demo ben je niet jezelf. */
export function toonDemobalk(gegevens) {
  if (el('demo')) el('demo').hidden = true;
  if (el('demobalk')) return;
  const balk = document.createElement('div');
  balk.id = 'demobalk';
  balk.className = 'testbalk rustig';
  balk.innerHTML = `<span>Demo: verzonnen gegevens.</span> <span>Je kijkt als <strong translate="no">${veilig(gegevens.persoon.voornaam)}</strong>.</span> <button type="button">Andere rol</button>`;
  balk.querySelector('button').addEventListener('click', async () => {
    await api('/api/demo/rol', 'POST', { rol: null });
    opnieuw();
  });
  el('app').prepend(balk);
}

/** Zoekmachines hoeven de demo niet te kennen. De server zegt het ook, met een kop. */
export function nietVindbaar() {
  const meta = document.createElement('meta');
  meta.name = 'robots';
  meta.content = 'noindex, nofollow';
  document.head.append(meta);
  // Een verzonnen wedstrijd staat niet bij de bond: geen link naar haar blad (stijl.css).
  document.documentElement.classList.add('demo');
}
