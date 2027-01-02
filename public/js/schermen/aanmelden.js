// Het aanmeldscherm, in twee stappen (0.95.1): eerst je adres, dan de code uit de mail.
//
// Tot 0.95.0 stond alles onder elkaar. Wie tikte, zag niets gebeuren en tikte opnieuw; een oude
// melding bleef staan; en het veld voor de code zat dichtgeklapt, ook in de app op het
// beginscherm van een iPhone. Daar is de code de enige weg: een link uit een mail opent er altijd
// Safari, en die deelt niets met de app.
//
// Sinds 0.96.0 werkt een code enkel waar ze gevraagd werd: het toestel bewaart daarvoor een geheim
// per mail (`pogingen`). Zo werkt ook de code uit een vorige mail nog, zolang ze niet te oud is.
//
// Alles hier is voor elk adres hetzelfde. Of een adres bij de club hoort, zegt dit scherm nooit.

import { kijkSessie, meldAan, meldAanMetSleutel, vraagAanmeldhulp, vraagAanmeldlink, vraagAanmeldsms, vraagUitdaging } from '../api.js';
import { telefoon } from '../contact.js';
import { el, toon, veilig } from '../hulp.js';
import { kanSleutel, tekenMet, vergeetSleutel } from '../passkey.js';

const OPSLAG = 'teamassist.aanmelden';
const ADRESSEN = 'teamassist.adressen';
const SLEUTEL = 'teamassist.sleutel';
const UUR = 60 * 60 * 1000;
// Dezelfde grenzen als op de server (routes/aanmeldlink.js). Die zwijgt erover, want een ander
// antwoord zou verklappen dat het adres bestaat. Het scherm mag het wel zeggen: het telt zelf.
export const WACHT = 60 * 1000;
export const HOOGSTENS = 5;
/** Zoveel sms'en per uur (routes/aanmeldsms.js): elke sms kost de club geld. */
export const SMS_HOOGSTENS = 3;
const grensVan = (poging) => (poging.sms ? SMS_HOOGSTENS : HOOGSTENS);

/**
 * De vorige poging op dit toestel, zolang haar code nog kan gelden: { email, keren, pogingen }, of null.
 * Met `sms` is het een code per sms, en staat in `email` het gsm-nummer (S123, 0.108.0).
 * In localStorage, want een iPhone sluit de app zodra je naar je mail gaat kijken. Stond het
 * enkel in het geheugen, dan kwam je terug op een leeg scherm, vroeg je een nieuwe mail, en
 * werkte de code die je net gelezen had niet meer.
 */
export function leesPoging(nu = Date.now()) {
  try {
    const p = JSON.parse(localStorage.getItem(OPSLAG) || 'null');
    const keren = (p?.keren ?? []).filter((t) => t <= nu && nu - t < UUR);
    return p?.email && keren.length ? { email: p.email, keren, pogingen: p.pogingen ?? [], ...(p.sms ? { sms: true } : {}) } : null;
  } catch {
    return null;
  }
}

function bewaarPoging(poging) {
  try {
    if (poging) localStorage.setItem(OPSLAG, JSON.stringify(poging));
    else localStorage.removeItem(OPSLAG);
  } catch {
    // Geen opslag: dan werkt het scherm enkel zolang het openstaat.
  }
}

/** De code is gebruikt, of ze dient nergens meer voor. */
const vergeetPoging = () => bewaarPoging(null);

// --- eerder gebruikte adressen (gevraagd door Jurgen, 0.95.1) -------------------
//
// Enkel op dit toestel, en enkel wat hier echt binnenraakte: een tikfout wordt zo nooit een
// suggestie. Het blijft staan na afmelden, want net dan heb je het nodig. Weghalen kan met het kruisje.

export const ONTHOUDEN = 3;

/** [{ id, email }], de laatste eerst. */
export function leesAdressen() {
  try {
    return (JSON.parse(localStorage.getItem(ADRESSEN) || 'null') ?? []).filter((a) => a?.email);
  } catch {
    return [];
  }
}

function bewaarAdressen(lijst) {
  try {
    if (lijst.length) localStorage.setItem(ADRESSEN, JSON.stringify(lijst.slice(0, ONTHOUDEN)));
    else localStorage.removeItem(ADRESSEN);
  } catch {
    // Geen opslag: dan is er geen suggestie.
  }
}

/**
 * Wie is hier aangemeld? Uit het antwoord van /api/mij. Niet als een beheerder als iemand anders
 * werkt of meekijkt. Eén adres per persoon: wie een nieuw adres kreeg, raakt met het oude niet binnen.
 */
export function onthoudAdres({ persoon, aanmelden_als: als, meekijken_tot: meekijker }) {
  if (!persoon?.email || als?.bezig || meekijker) return;
  bewaarAdressen([{ id: persoon.id, email: persoon.email }, ...leesAdressen().filter((a) => a.id !== persoon.id && a.email !== persoon.email)]);
}

export const adressenHtml = (lijst) => lijst.map(({ email }) => `<span class="eerderadres">
  <button type="button" class="filterknop" data-kies="${veilig(email)}" translate="no">${veilig(email)}</button>
  <button type="button" class="alslink" data-vergeet="${veilig(email)}" aria-label="Vergeet ${veilig(email)}">×</button></span>`).join('');

function tekenAdressen() {
  const lijst = leesAdressen();
  el('eerder').hidden = !lijst.length;
  el('eerderlijst').innerHTML = adressenHtml(lijst);
}

// --- Face ID of vingerafdruk (C61, 0.98.0) --------------------------------------
//
// Of iemand het instelde, weten we hier niet: een sleutel uit Safari werkt via iCloud ook in de app op
// het beginscherm, en die deelt verder niets. Daarom staat de knop er overal waar het toestel het
// kan. Lukte het hier al eens, dan staat ze bovenaan; anders klein onder het adres.

export function onthoudSleutel(ja) {
  try {
    if (ja) localStorage.setItem(SLEUTEL, '1');
    else localStorage.removeItem(SLEUTEL);
  } catch {
    // Geen opslag: dan staat de knop gewoon onderaan.
  }
}

export function sleutelGekend() {
  try {
    return localStorage.getItem(SLEUTEL) === '1';
  } catch {
    return false;
  }
}

async function toonSleutel() {
  const vak = el('sleutelvak');
  if (!(await kanSleutel())) return;
  const gekend = sleutelGekend();
  if (gekend) el('aanmeldstap1').prepend(vak);
  el('sleutelknop').classList.toggle('stil', !gekend);
  el('sleuteluitleg').hidden = gekend;
  vak.hidden = false;
}

async function metSleutel() {
  if (bezig) return;
  maakLeeg();
  const terug = zetBezig('sleutelknop', 'Bezig met aanmelden …');
  try {
    const bewijs = await tekenMet(await vraagUitdaging());
    if ((await meldAanMetSleutel(bewijs)) === 'onbekend') {
      vergeetSleutel(bewijs.id);
      onthoudSleutel(false);
      toon('aanmeldmelding', 'Dit is hier niet meer ingesteld. Meld je aan met een code, en stel het daarna opnieuw in bij Mijn voorkeuren.', true);
    } else {
      onthoudSleutel(true);
      await binnen();
    }
  } catch (fout) {
    // Een DOMException komt van het toestel: geannuleerd, of er staat niets ingesteld.
    toon('aanmeldmelding', fout instanceof DOMException && fout.name !== 'TimeoutError' ? 'Niet aangemeld. Stelde je het nog niet in? Vraag dan een code.' : foutTekst(fout, 'Aanmelden lukte niet. Vraag een code.'), true);
  }
  terug();
}

/** Hoeveel seconden er nog te wachten zijn voor een nieuwe mail kan vertrekken; 0 = nu. */
export function wachtNog(poging, nu = Date.now()) {
  if (!poging) return 0;
  const grens = grensVan(poging);
  const tot = poging.keren.length >= grens ? poging.keren.at(-grens) + UUR : poging.keren.at(-1) + WACHT;
  return Math.max(0, Math.ceil((tot - nu) / 1000));
}

/** De tekst naast de knop voor een nieuwe mail. */
export const wachtTekst = (seconden) =>
  !seconden ? '' : seconden <= 90 ? `kan over ${seconden} seconden` : `Je vroeg er al veel. Een nieuwe kan over ${Math.ceil(seconden / 60)} minuten.`;

/** Wat er misging, in gewone woorden. Een browser zegt 'Load failed', en dat helpt niemand. */
export function foutTekst(fout, anders) {
  if (fout?.status === 429) return 'Dat waren te veel pogingen na elkaar. Wacht een minuut en probeer het dan opnieuw.';
  if (fout?.status) return anders;
  return 'Er kwam geen antwoord. Kijk of je internet hebt en probeer het opnieuw.';
}

const opIphoneAlsApp = () => navigator.standalone === true;

// --- waar zit je nu? (gevraagd door Jurgen, 0.96.0) -----------------------------
//
// Op een iPhone deelt de app op het beginscherm niets met Safari. Wie zich eerst in Safari aanmeldt
// en de app daarna op zijn beginscherm zet, begint daar opnieuw. Dus zeggen we het vooraf, en enkel
// aan wie er iets aan heeft.

/**
 * 'safari': een iPhone of iPad in Safari. 'iphone': idem, maar in een andere browser of in het
 * venster van een mailprogramma of Facebook. 'android': zo'n venster op Android. Anders null: in de
 * app zelf, op een computer, of in een browser op Android, die zijn aanmelding met de app deelt.
 */
export function plaats(nav = navigator, venster = window) {
  if (nav.standalone === true || venster.matchMedia('(display-mode: standalone)').matches) return null;
  const ua = nav.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)) {
    return /Version\/.*Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA|OPT\/|DuckDuckGo|FBA[NV]|Instagram|LinkedInApp/.test(ua) ? 'safari' : 'iphone';
  }
  return /Android/.test(ua) && /; wv\)|FBA[NV]|Instagram/.test(ua) ? 'android' : null;
}

function toonPlaats() {
  const waar = plaats();
  el('tipsafari').hidden = waar !== 'safari';
  el('tipbrowser').hidden = waar !== 'iphone' && waar !== 'android';
  el('tipandereiphone').hidden = waar !== 'iphone';
  el('tipandereandroid').hidden = waar !== 'android';
  el('tipadres').textContent = location.origin;
}

let poging = null; // de poging die nu op het scherm staat
let bezig = false;
let klok = null;
let klaar = async () => {};

/** Zet een knop uit terwijl er iets loopt, en zegt wat. Geeft een functie die dat terugdraait. */
function zetBezig(id, tekst) {
  const knop = el(id);
  const oud = knop.textContent;
  bezig = true;
  knop.disabled = true;
  knop.setAttribute('aria-busy', 'true');
  knop.textContent = tekst;
  return () => {
    bezig = false;
    knop.disabled = false;
    knop.removeAttribute('aria-busy');
    knop.textContent = oud;
  };
}

/** Alles van een vorige poging van het scherm. */
function maakLeeg() {
  el('aanmeldmelding').hidden = true;
  el('hulpmelding').hidden = true;
  el('code').value = '';
  el('wiebenje').hidden = true;
}

function tikt() {
  const rest = wachtNog(poging);
  el('mailopnieuw').disabled = rest > 0;
  el('mailwacht').textContent = wachtTekst(rest);
  if (!rest) {
    clearInterval(klok);
    klok = null;
  }
}

function toonStap(nieuw) {
  poging = nieuw;
  el('aanmeldstap1').hidden = Boolean(poging);
  el('aanmeldstap2').hidden = !poging;
  clearInterval(klok);
  klok = null;
  if (!poging) return tekenAdressen();
  const { sms = false } = poging;
  el(sms ? 'codenummer' : 'codeadres').textContent = poging.email;
  el('codepermail').hidden = sms;
  el('codepersms').hidden = !sms;
  el('codeinapp').hidden = sms || !opIphoneAlsApp();
  el('codeinbrowser').hidden = sms || opIphoneAlsApp();
  // Hulp vragen gaat over een e-mailadres.
  if (sms) el('hulpsectie').hidden = true;
  else toonHulp(poging.email);
  klok = setInterval(tikt, 1000);
  tikt();
}

/** Aanmelden met een sms: enkel als de club sms'en kan sturen (huisstijl.js weet het van de server). */
export const toonSms = (kan) => { el('smsvak').hidden = !kan; };

/** Hulp vragen (0.68.0): pas na een poging, en voor het adres van die poging. */
function toonHulp(email) {
  if (!email) return;
  el('hulpsectie').dataset.email = email;
  el('hulpadres').textContent = email;
  el('hulpsectie').hidden = false;
}

/** Het scherm zoals het hoort te staan als iemand het opent: een lopende poging gaat verder. */
export function toonAanmeldscherm() {
  toonPlaats();
  toonSleutel();
  if (!poging) toonStap(leesPoging());
}

/** Vraagt een code, per mail of per sms. `email` is dan het nummer. */
async function vraagMail(email, knop, sms = false) {
  maakLeeg();
  const terug = zetBezig(knop, 'Bezig met versturen …');
  let mis = null;
  let geheim = null;
  try {
    geheim = await (sms ? vraagAanmeldsms(email) : vraagAanmeldlink(email));
  } catch (fout) {
    mis = sms && fout?.status === 400 ? 'Dat is geen gsm-nummer. Kijk het na.' : foutTekst(fout, 'Versturen lukte niet. Probeer het straks opnieuw.');
  }
  terug();
  if (mis) return toon('aanmeldmelding', mis, true);
  const vorige = leesPoging();
  const eerder = vorige?.email === email ? vorige : { keren: [], pogingen: [] };
  const nieuw = { email, keren: [...eerder.keren, Date.now()], pogingen: [...eerder.pogingen, geheim].slice(-HOOGSTENS), ...(sms ? { sms: true } : {}) };
  bewaarPoging(nieuw);
  toonStap(nieuw);
  if (nieuw.keren.length > 1) toon('aanmeldmelding', 'Nieuwe code gevraagd.');
  el('code').focus();
}

/** De volwassenen die dit gsm-nummer delen: wie ben jij? */
export const wieHtml = (mensen) => mensen.map((m) => `<button type="button" class="stil" data-wie="${veilig(m.id)}" translate="no">${veilig(m.naam)}</button>`).join(' ');

/** Met de code. `wie`: gekozen uit wie dat nummer deelt. */
async function metCode(wie) {
  // Uit een mail gekopieerd, komt er soms een spatie of een punt mee.
  const code = el('code').value.replace(/\D/g, '');
  if (bezig || !poging || !code) return;
  el('aanmeldmelding').hidden = true;
  const terug = zetBezig('codeknop', 'Bezig met aanmelden …');
  try {
    const uit = await meldAan({ code, pogingen: poging.pogingen, ...(poging.sms ? { sms: true } : {}), ...(wie ? { wie } : {}) });
    if (uit?.kies) {
      el('wiekeuze').innerHTML = wieHtml(uit.kies);
      el('wiebenje').hidden = false;
      el('wiekeuze').querySelector('button').focus();
    } else await binnen();
  } catch (fout) {
    el('wiebenje').hidden = true;
    toon('aanmeldmelding', foutTekst(fout, 'Die code klopt niet, of ze is niet meer geldig. Kijk ze na, of vraag een nieuwe code. Na vijf foute pogingen werkt een code niet meer.'), true);
    el('code').select();
  }
  terug();
}

/** Aangemeld: alles van het scherm, en verder in de app. */
async function binnen() {
  vergeetPoging();
  toonStap(null);
  maakLeeg();
  await klaar();
}

const LINK_OP = 'Deze link werkt niet meer. Een link werkt één keer, en een half uur lang. Vraag een nieuwe mail.';

/**
 * De link uit de mail. Vroeg deze browser erom, dan ben je binnen. Anders eerst een klik, met het
 * adres erbij: een mailprogramma dat links vooraf opent, meldt zo niemand aan, en met de link van
 * een ander zie je dat het jouw adres niet is.
 */
export async function metLink(link) {
  const probeer = async (bevestigd) => {
    try {
      const uit = await meldAan({ link, pogingen: leesPoging()?.pogingen ?? [], bevestigd });
      if (!uit) return await binnen();
      el('linkadres').textContent = uit.bevestig;
      el('linkvraag').hidden = false;
      el('aanmeldstap1').hidden = true;
      el('aanmeldstap2').hidden = true;
      el('linkja').focus();
    } catch (fout) {
      toon('aanmeldmelding', foutTekst(fout, LINK_OP), true);
    }
  };
  const dicht = () => {
    el('linkvraag').hidden = true;
    toonStap(leesPoging());
  };
  el('linkja').onclick = () => {
    dicht();
    return probeer(true);
  };
  el('linknee').onclick = dicht;
  await probeer(false);
}

/** @param {() => Promise<void>} na  gaat verder zodra er iemand aangemeld is (app.js) */
export function koppelAanmelden(na) {
  klaar = na;

  el('aanmeldform').addEventListener('submit', (e) => {
    e.preventDefault();
    if (bezig) return;
    const email = el('email').value.trim().toLowerCase();
    const vorige = leesPoging();
    // Net al gevraagd voor dit adres: de server zou nu zwijgend niets versturen.
    if (vorige?.email === email && wachtNog(vorige)) {
      maakLeeg();
      toonStap(vorige);
      return;
    }
    vraagMail(email, 'aanmeldknop');
  });

  el('eerderlijst').addEventListener('click', (e) => {
    const { kies, vergeet } = e.target.dataset;
    if (vergeet) {
      bewaarAdressen(leesAdressen().filter((a) => a.email !== vergeet));
      tekenAdressen();
      el('email').focus();
    }
    if (!kies || bezig) return;
    maakLeeg();
    el('email').value = kies;
    // Naar de knop en niet naar het veld: dan komt er geen toetsenbord voor.
    el('aanmeldknop').focus();
  });

  el('sleutelknop').addEventListener('click', metSleutel);

  el('mailopnieuw').addEventListener('click', () => {
    if (!bezig && poging && !wachtNog(poging)) vraagMail(poging.email, 'mailopnieuw', Boolean(poging.sms));
  });

  el('anderadres').addEventListener('click', () => {
    if (bezig) return;
    maakLeeg();
    el('hulpsectie').hidden = true;
    toonStap(null);
    el('email').select();
    el('email').focus();
  });

  el('smsknop').addEventListener('click', () => {
    el('smsform').hidden = false;
    el('smsknop').hidden = true;
    el('smsnummer').focus();
  });
  el('smsform').addEventListener('submit', (e) => {
    e.preventDefault();
    if (bezig) return;
    const { waarde, fout } = telefoon(el('smsnummer').value);
    if (!waarde || fout) return toon('aanmeldmelding', 'Dat is geen gsm-nummer. Kijk het na.', true);
    const vorige = leesPoging();
    if (vorige?.sms && vorige.email === waarde && wachtNog(vorige)) {
      maakLeeg();
      toonStap(vorige);
      return;
    }
    vraagMail(waarde, 'smsstuur', true);
  });
  el('wiekeuze').addEventListener('click', (e) => {
    const { wie } = e.target.dataset;
    if (wie) metCode(wie);
  });

  el('codeform').addEventListener('submit', (e) => {
    e.preventDefault();
    metCode();
  });

  // Op de link getikt in dezelfde browser: dan is er nu een sessie, en hoeft de code niet meer.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || el('aanmelden').hidden || !poging || bezig) return;
    if ((await kijkSessie()) !== 'ok' || bezig) return;
    await binnen();
  });

  el('tipkopieer').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.origin);
      el('tipkopieer').textContent = 'Gekopieerd';
    } catch {
      // Dan blijft het adres er staan, om zelf over te nemen.
    }
  });

  el('hulpform').addEventListener('submit', async (e) => {
    e.preventDefault();
    el('hulpknop').disabled = true;
    let mis = null;
    try {
      mis = await vraagAanmeldhulp(el('hulpsectie').dataset.email, el('hulpnaam').value);
      if (mis) mis = `Versturen lukte niet: ${mis}`;
    } catch (fout) {
      mis = foutTekst(fout, 'Versturen lukte niet. Probeer het straks opnieuw.');
    }
    toon('hulpmelding', mis ?? 'De club weet het. Je hoort het zodra je je kan aanmelden.', Boolean(mis));
    el('hulpknop').disabled = false;
  });
}
