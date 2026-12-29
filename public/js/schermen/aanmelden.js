// Het aanmeldscherm, in twee stappen (0.95.1): eerst je adres, dan de code uit de mail.
//
// Tot 0.95.0 stond alles onder elkaar. Wie tikte, zag niets gebeuren en tikte opnieuw; een oude
// melding bleef staan; en het veld voor de code zat dichtgeklapt, ook in de app op het
// beginscherm van een iPhone. Daar is de code de enige weg: een link uit een mail opent er altijd
// Safari, en die deelt niets met de app. Link en code zijn bovendien samen één keer geldig.
//
// Alles hier is voor elk adres hetzelfde. Of een adres bij de club hoort, zegt dit scherm nooit.

import { herneemSessie, startSessie, verifieerCode, vraagAanmeldhulp, vraagAanmeldlink } from '../api.js';
import { el, toon, veilig } from '../hulp.js';

const OPSLAG = 'teamassist.aanmelden';
const ADRESSEN = 'teamassist.adressen';
const UUR = 60 * 60 * 1000;
// Dezelfde grenzen als op de server (routes/aanmeldlink.js). Die zwijgt erover, want een ander
// antwoord zou verklappen dat het adres bestaat. Het scherm mag het wel zeggen: het telt zelf.
export const WACHT = 60 * 1000;
export const HOOGSTENS = 5;

/**
 * De vorige poging op dit toestel, zolang haar code nog kan gelden: { email, keren }, of null.
 * In localStorage, want een iPhone sluit de app zodra je naar je mail gaat kijken. Stond het
 * enkel in het geheugen, dan kwam je terug op een leeg scherm, vroeg je een nieuwe mail, en
 * werkte de code die je net gelezen had niet meer.
 */
export function leesPoging(nu = Date.now()) {
  try {
    const p = JSON.parse(localStorage.getItem(OPSLAG) || 'null');
    const keren = (p?.keren ?? []).filter((t) => t <= nu && nu - t < UUR);
    return p?.email && keren.length ? { email: p.email, keren } : null;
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
export const vergeetPoging = () => bewaarPoging(null);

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

/** Hoeveel seconden er nog te wachten zijn voor een nieuwe mail kan vertrekken; 0 = nu. */
export function wachtNog(poging, nu = Date.now()) {
  if (!poging) return 0;
  const tot = poging.keren.length >= HOOGSTENS ? poging.keren.at(-HOOGSTENS) + UUR : poging.keren.at(-1) + WACHT;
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
  el('codeadres').textContent = poging.email;
  el('codeinapp').hidden = !opIphoneAlsApp();
  el('codeinbrowser').hidden = opIphoneAlsApp();
  toonHulp(poging.email);
  klok = setInterval(tikt, 1000);
  tikt();
}

/** Hulp vragen (0.68.0): pas na een poging, en voor het adres van die poging. */
export function toonHulp(email) {
  if (!email) return;
  el('hulpsectie').dataset.email = email;
  el('hulpadres').textContent = email;
  el('hulpsectie').hidden = false;
}

/** Het scherm zoals het hoort te staan als iemand het opent: een lopende poging gaat verder. */
export function toonAanmeldscherm() {
  if (!poging) toonStap(leesPoging());
}

async function vraagMail(email, knop) {
  maakLeeg();
  const terug = zetBezig(knop, 'Bezig met versturen …');
  let mis = null;
  try {
    await vraagAanmeldlink(email);
  } catch (fout) {
    mis = foutTekst(fout, 'Versturen lukte niet. Probeer het straks opnieuw.');
  }
  terug();
  if (mis) return toon('aanmeldmelding', mis, true);
  const vorige = leesPoging();
  const nieuw = { email, keren: [...(vorige?.email === email ? vorige.keren : []), Date.now()] };
  bewaarPoging(nieuw);
  toonStap(nieuw);
  if (nieuw.keren.length > 1) toon('aanmeldmelding', 'Nieuwe mail gevraagd. De code uit een vorige mail werkt niet meer.');
  el('code').focus();
}

/** @param {(uitkomst: string) => Promise<void>} na  gaat verder zodra er een sessie is (app.js) */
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

  el('mailopnieuw').addEventListener('click', () => {
    if (!bezig && poging && !wachtNog(poging)) vraagMail(poging.email, 'mailopnieuw');
  });

  el('anderadres').addEventListener('click', () => {
    if (bezig) return;
    maakLeeg();
    el('hulpsectie').hidden = true;
    toonStap(null);
    el('email').select();
    el('email').focus();
  });

  el('codeform').addEventListener('submit', async (e) => {
    e.preventDefault();
    // Uit een mail gekopieerd, komt er soms een spatie of een punt mee.
    const code = el('code').value.replace(/\D/g, '');
    if (bezig || !poging || !code) return;
    el('aanmeldmelding').hidden = true;
    const terug = zetBezig('codeknop', 'Bezig met aanmelden …');
    try {
      const tokens = await verifieerCode(poging.email, code);
      // De code is op: lukt er hierna iets niet, dan is er een nieuwe nodig.
      vergeetPoging();
      const uitkomst = await startSessie(tokens.refresh_token);
      toonStap(null);
      maakLeeg();
      await klaar(uitkomst);
    } catch (fout) {
      toon('aanmeldmelding', foutTekst(fout, 'Die code klopt niet, of ze is niet meer geldig. Neem de code uit de laatste mail, of vraag een nieuwe mail.'), true);
      el('code').select();
    }
    terug();
  });

  // Op de link getikt in dezelfde browser: dan is er nu een sessie, en hoeft de code niet meer.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || el('aanmelden').hidden || !poging || bezig) return;
    if ((await herneemSessie()) !== 'ok' || bezig) return;
    vergeetPoging();
    toonStap(null);
    maakLeeg();
    await klaar('ok');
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
