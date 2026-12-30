// De rondleiding voor wie nieuw is (C20), de uitleg over het beginscherm (C37), en
// Over TeamAssist (C21). Alle drie sinds 0.88.0.
//
// De rondleiding is van de persoon: één keer, ook op een ander toestel. Het beginscherm
// is van het toestel: op je telefoon wil je het zien, ook als je op je pc begon.

import { api, netstand } from '../api.js';
import { el, veilig } from '../hulp.js';
import { bijSluitenVan, openPaneel, paneelOpen, sluitPaneel } from '../paneel.js';

const GEZIEN = 'teamassist.beginscherm';

export const toestel = (nav = navigator, venster = window) => {
  const iphone = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  return {
    iphone,
    telefoon: iphone || /Android/.test(nav.userAgent),
    app: venster.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
  };
};

export function beginschermStap({ iphone, telefoon }, installeren = false) {
  const stappen = iphone
    ? ['Open TeamAssist in Safari.', 'Tik op het deelicoon: het vierkantje met de pijl omhoog.', 'Kies <strong>Zet op beginscherm</strong>.', 'Open de app via dat icoon en meld je één keer aan, met de code uit je mail.']
    : ['Open het menu van je browser: de drie puntjes.', 'Kies <strong>App installeren</strong> of <strong>Toevoegen aan startscherm</strong>.', 'Open de app voortaan via dat icoon.'];
  return {
    titel: 'Zet de app op je beginscherm',
    html: `<p>Dan open je TeamAssist zoals elke andere app.${iphone ? ' Op een iPhone krijg je ook enkel zo meldingen.' : ''}</p>
      ${telefoon ? '' : '<p>Doe dit op je telefoon.</p>'}
      ${installeren ? '<button type="button" data-installeer>Nu op het beginscherm zetten</button>' : `<ol>${stappen.map((s) => `<li>${s}</li>`).join('')}</ol>`}`,
  };
}

/** De stappen voor deze persoon: enkel wat hij ook echt ziet. */
export function stappenVoor({ rollen = [], ploegen = [], officials = false, beheer = false, club = '' }) {
  const heeft = (...r) => r.some((x) => rollen.includes(x));
  const uit = [{ titel: 'Welkom bij TeamAssist', html: `<p>Hier vind je de trainingen, wedstrijden en berichten${club ? ` van ${veilig(club)}` : ' van je club'}. We tonen je kort waar alles staat.</p>` }];
  if (ploegen.length) uit.push({ titel: 'Laat weten of je komt', html: '<p>Bij <strong>Overzicht</strong> staat je agenda, ook die van je kinderen. Tik bij elke training of wedstrijd op <strong>Aanwezig</strong> of <strong>Afwezig</strong>. De coach ziet het meteen.</p><p>Langer weg? Dat geef je in één keer op bij <strong>Langere afwezigheid</strong>.</p>' });
  if (heeft('COACH', 'COORD', 'PLOEGV')) uit.push({ titel: 'Je ploeg', html: '<p>Bij <strong>Ploegen</strong> staan je spelers en al hun trainingen en wedstrijden. Tik daar op <strong>Aanwezigheid</strong> om aan te duiden wie er is. Valt het internet weg, dan werkt dat verder.</p>' });
  if (officials) uit.push({ titel: 'Fluiten en de tafel', html: '<p>Bij <strong>YO</strong> zeg je bij welke wedstrijden je kan helpen. Ben je aangeduid, dan staat het in je agenda en krijg je bericht.</p>' });
  if (beheer) uit.push({ titel: 'De club beheren', html: '<p>Alles voor beheerders staat bij <strong>Beheer</strong>. Je ziet er enkel wat bij jouw rol hoort.</p>' });
  uit.push({ titel: 'Alles van jezelf', html: '<p>Tik rechtsboven op je naam. Daar staan je berichten en je gegevens. Bij <strong>Mijn voorkeuren</strong> kies je of je berichten per mail of als melding krijgt.</p><p>In hetzelfde menu staat ook de <strong>Handleiding</strong>.</p>' });
  return uit;
}

let stappen = [];
let nu = 0;
let aanbod = null; // Android geeft zelf een knop om te installeren
let nieuw = false;

function teken() {
  const laatste = nu === stappen.length - 1;
  el('rondleidingkop').textContent = stappen[nu].titel;
  el('rondleidinginhoud').innerHTML = stappen[nu].html;
  el('rondleidingteller').textContent = stappen.length > 1 ? `${nu + 1} van ${stappen.length}` : '';
  el('rondleidingvorige').hidden = nu === 0;
  el('rondleidingvolgende').textContent = laatste ? 'Klaar' : 'Volgende';
  el('rondleidingoverslaan').hidden = laatste;
}

function open(lijst) {
  stappen = lijst;
  nu = 0;
  teken();
  openPaneel('rondleiding');
  el('rondleidingkop').focus();
}

const begin = () => beginschermStap(toestel(), Boolean(aanbod));
const gezien = () => { try { return localStorage.getItem(GEZIEN) === '1'; } catch { return true; } };

let wie = null;

let daarna = null;

/**
 * Bij het openen van de app. Niet als er al iets openstaat, of als je als iemand anders kijkt.
 * `na` komt als de rondleiding dicht is, of meteen als er geen nodig is.
 */
export function startRondleiding(gegevens, persoon, na = () => {}) {
  wie = persoon;
  // Zonder internet is `gegevens` van de vorige keer: dan zou ze altijd terugkomen.
  if (gegevens.aanmelden_als?.bezig || paneelOpen() || !netstand().net) return;
  const t = toestel();
  nieuw = gegevens.rondleiding === true;
  const lijst = [...(nieuw ? stappenVoor(persoon) : []), ...(t.telefoon && !t.app && !gezien() ? [begin()] : [])];
  if (!lijst.length) return na();
  daarna = na;
  open(lijst);
}

export function koppelRondleiding() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    aanbod = e;
  });
  bijSluitenVan('rondleiding', () => {
    try { localStorage.setItem(GEZIEN, '1'); } catch { /* dan vraagt hij het nog eens */ }
    if (nieuw) api('/api/mij/voorkeuren', 'POST', { rondleiding: true });
    nieuw = false;
    const na = daarna;
    daarna = null;
    na?.();
  });
  el('rondleidingvolgende').addEventListener('click', () => {
    if (nu === stappen.length - 1) return sluitPaneel();
    nu += 1;
    teken();
    el('rondleidingkop').focus();
  });
  el('rondleidingvorige').addEventListener('click', () => {
    nu -= 1;
    teken();
    el('rondleidingkop').focus();
  });
  el('rondleidingoverslaan').addEventListener('click', sluitPaneel);
  el('rondleidinginhoud').addEventListener('click', async (e) => {
    if (!('installeer' in e.target.dataset) || !aanbod) return;
    await aanbod.prompt();
    aanbod = null;
    sluitPaneel();
  });
  el('overrondleiding').addEventListener('click', () => open([...stappenVoor(wie), ...(toestel().app ? [] : [begin()])]));
  el('overbeginscherm').addEventListener('click', () => open([begin()]));
}

export function toonOver(config) {
  el('overversie').textContent = config?.versie ?? '';
  el('overbeginscherm').hidden = toestel().app;
  openPaneel('overscherm');
}
