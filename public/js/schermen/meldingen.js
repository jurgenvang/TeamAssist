// Meldingen op dit toestel, in Mijn voorkeuren (0.29.0, uit YOAssist).
//
// De bron van waarheid is het abonnement van dít toestel
// (pushManager.getSubscription()), niet de voorkeur in de databank. Die zegt
// enkel wat iemand wil; of het op dit toestel ooit gelukt is, weet enkel de
// browser. In YOAssist liepen die twee ooit uiteen: een schakelaar op 'aan'
// zonder abonnement, en geen manier om het alsnog in te stellen.

import { api, config } from '../api.js';
import { el, toon } from '../hulp.js';

function pushMogelijk() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function opIphone() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function alsApp() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

async function abonnementVanDitToestel() {
  if (!pushMogelijk()) return null;
  try {
    const registratie = await navigator.serviceWorker.getRegistration('/sw.js');
    return registratie ? await registratie.pushManager.getSubscription() : null;
  } catch {
    return null;
  }
}

/** base64url naar de bytes die pushManager.subscribe verwacht. */
export function sleutelNaarBytes(b64url) {
  const b64 = (b64url + '='.repeat((4 - (b64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** Is dit toestel ingeschreven met de sleutel die de club nu gebruikt? Zegt de browser het niet: ja. */
export function juisteSleutel(abonnement, sleutel = config?.vapid_publiek) {
  const zijn = abonnement.options?.applicationServerKey;
  return !zijn || alsB64url(zijn) === String(sleutel).replace(/=+$/, '');
}

function alsB64url(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function knoppen({ aan = false, uit = false }) {
  el('meldingenaan').hidden = !aan;
  el('meldingenuit').hidden = !uit;
}

export async function toonMeldingenstatus() {
  el('meldingenmelding').hidden = true;
  el('testberichtmelding').hidden = true;
  el('meldingeniphone').hidden = true;
  const status = el('meldingenstatus');

  if (!pushMogelijk()) {
    knoppen({});
    if (opIphone() && !alsApp()) {
      status.textContent = 'Op een iPhone kan dat enkel als TeamAssist op je beginscherm staat.';
      el('meldingeniphone').hidden = false;
    } else {
      status.textContent = 'Deze browser kan geen meldingen ontvangen. Je krijgt alles per mail.';
    }
    return;
  }
  if (!config?.vapid_publiek) {
    knoppen({});
    status.textContent = 'Meldingen zijn op deze installatie nog niet ingesteld. Je krijgt alles per mail.';
    return;
  }
  if (Notification.permission === 'denied') {
    knoppen({});
    status.textContent = opIphone()
      ? 'Je hebt meldingen voor TeamAssist geblokkeerd. Zet ze terug aan op je iPhone bij Instellingen, Meldingen, TeamAssist, en kom dan hier terug.'
      : 'Je hebt meldingen voor deze site geblokkeerd. Zet ze terug aan in de instellingen van je browser, en kom dan hier terug.';
    return;
  }
  const abonnement = await abonnementVanDitToestel();
  // Ook de server moet het toestel kennen: brak het bewaren af, dan stond hier 'aan'
  // terwijl er nooit iets kwam (0.76.2). Antwoordt hij niet, dan geldt de browser.
  const lijst = abonnement ? await api('/api/push/toestellen').catch(() => null) : null;
  const gekend = !lijst?.body?.toestellen || lijst.body.toestellen.some((t) => t.endpoint === abonnement.endpoint);
  const aan = Boolean(abonnement) && gekend && juisteSleutel(abonnement);
  status.textContent = aan ? 'Meldingen staan aan op dit toestel.' : 'Meldingen staan uit op dit toestel.';
  knoppen(aan ? { uit: true } : { aan: true });
}

/** De keuzelijst in Mijn voorkeuren volgen wat de server ervan maakte. */
function volgVoorkeur(kanaal) {
  if (kanaal) el('voorkeurkanaal').value = kanaal;
}

const STAP_TEKST = {
  toestemming: 'de toestemming',
  installeren: 'het klaarzetten van de app',
  inschrijven: 'het inschrijven bij Apple of Google',
  bewaren: 'het bewaren',
};

/** Een stap die nooit antwoordt, liet het scherm zonder uitleg achter. */
export function metGrens(belofte, seconden = 60) {
  let klok;
  const te_laat = new Promise((_, weiger) => {
    klok = setTimeout(() => weiger(new Error('geen antwoord. Kijk je verbinding na')), seconden * 1000);
  });
  return Promise.race([belofte, te_laat]).finally(() => clearTimeout(klok));
}

/** Op een trage verbinding duurt dit lang (28 december 2026): zeg waar we zitten, en dat wachten mag. */
function bezig(zeg, nummer, wat) {
  zeg(`Bezig, stap ${nummer} van 3: ${wat} … Dit kan een minuut duren. Hou de app open; hier komt te staan of het gelukt is.`);
}

/**
 * Altijd een nieuwe inschrijving. Tot 0.95.2 bleef een oude staan als haar sleutel nog klopte. Had
 * Apple of Google ze intussen geschrapt, dan bewaarde de app telkens opnieuw een dode.
 */
async function schrijfIn(registratie) {
  const oud = await registratie.pushManager.getSubscription();
  // Lukt weghalen niet, dan zegt het inschrijven zelf wat er mis is.
  if (oud) await metGrens(oud.unsubscribe(), 10).catch(() => {});
  const keuzes = { userVisibleOnly: true, applicationServerKey: sleutelNaarBytes(config.vapid_publiek) };
  const vorige = oud?.endpoint;
  try {
    return { abonnement: await registratie.pushManager.subscribe(keuzes), vorige };
  } catch {
    // Vlak na de toestemming mislukt het op een iPhone soms een eerste keer.
    await new Promise((klaar) => setTimeout(klaar, 1500));
    return { abonnement: await registratie.pushManager.subscribe(keuzes), vorige };
  }
}

/** Wat de server nodig heeft om dit toestel te bereiken. */
const alsAdres = (abonnement) => ({
  endpoint: abonnement.endpoint,
  p256dh: alsB64url(abonnement.getKey('p256dh')),
  auth: alsB64url(abonnement.getKey('auth')),
  toestel: navigator.userAgent.slice(0, 100),
});

/**
 * Na het aanmelden (0.96.0): stonden de meldingen hier aan, dan blijven ze aan. Afmelden stopt ze
 * op de server, maar het toestel zelf houdt zijn inschrijving.
 */
export async function hervatMeldingen() {
  const abonnement = await abonnementVanDitToestel();
  if (abonnement && juisteSleutel(abonnement)) await api('/api/push/abonneer', 'POST', { ...alsAdres(abonnement), stil: true });
}

/** Heeft het zin om het te vragen? Enkel als het kan, en als er op dit toestel nog nooit ja of nee gezegd is. */
export async function kanMeldingenVragen() {
  return Boolean(pushMogelijk() && config?.vapid_publiek && Notification.permission === 'default' && !(await abonnementVanDitToestel()));
}

/**
 * @param {HTMLElement} knop  de knop waarop getikt is: die van Mijn voorkeuren, of die van aanvullen.js
 * @param {(tekst: string, foutief?: boolean) => void} zeg  waar de uitleg komt
 * @returns {Promise<boolean>} gelukt
 */
export async function zetMeldingenAan(knop = el('meldingenaan'), zeg = (tekst, foutief) => toon('meldingenmelding', tekst, foutief)) {
  let stap = 'toestemming';
  knop.disabled = true;
  try {
    // Toestemming vragen moet rechtstreeks uit een klik komen: iOS weigert
    // het anders zonder te vragen.
    const toestemming = await Notification.requestPermission();
    if (toestemming !== 'granted') {
      await toonMeldingenstatus();
      zeg('Zonder toestemming kunnen er geen meldingen komen.', true);
      return false;
    }
    knop.textContent = 'Bezig …';
    bezig(zeg, 1, 'de app klaarzetten');
    stap = 'installeren';
    await metGrens(navigator.serviceWorker.register('/sw.js'));
    const registratie = await metGrens(navigator.serviceWorker.ready);
    bezig(zeg, 2, 'inschrijven bij Apple of Google');
    stap = 'inschrijven';
    const { abonnement, vorige } = await metGrens(schrijfIn(registratie));
    bezig(zeg, 3, 'bewaren');
    stap = 'bewaren';
    const uit = await metGrens(api('/api/push/abonneer', 'POST', {
      ...alsAdres(abonnement),
      vorige: vorige && vorige !== abonnement.endpoint ? vorige : undefined,
    }));
    if (uit.status !== 200) throw new Error(uit.body?.fout ?? `status ${uit.status}`);
    volgVoorkeur(uit.body.kanaal_voorkeur);
    await toonMeldingenstatus();
    zeg(knop.id === 'meldingenaan' ? 'Gelukt: de meldingen staan aan op dit toestel. Stuur een testbericht om het na te gaan.' : 'Gelukt: de meldingen staan aan op dit toestel.');
    return true;
  } catch (fout) {
    const uitleg = [fout.name !== 'Error' && fout.name, fout.message].filter(Boolean).join(': ');
    zeg(`Niet gelukt: de meldingen staan nog uit. Het liep mis bij ${STAP_TEKST[stap]}: ${uitleg}. Sluit de app helemaal, open ze opnieuw en probeer het nog eens. De beheerder ziet dit in het logboek.`, true);
    api('/api/push/mislukt', 'POST', { stap, fout: uitleg }).catch(() => {});
    return false;
  } finally {
    knop.disabled = false;
    knop.textContent = 'Meldingen aanzetten';
  }
}

/**
 * Uitzetten: eerst bij de server afmelden, dan in de browser. Beide — anders
 * blijft de browser meldingen ontvangen terwijl de server denkt dat het toestel
 * weg is, of blijft de server iets aanroepen dat niet meer bestaat.
 */
export async function zetMeldingenUit() {
  const knop = el('meldingenuit');
  knop.disabled = true;
  knop.textContent = 'Bezig …';
  toon('meldingenmelding', 'Bezig met uitzetten … Dit kan even duren. Hou de app open; hier komt te staan of het gelukt is.');
  try {
    const abonnement = await abonnementVanDitToestel();
    if (abonnement) {
      // Antwoordt de server niet, dan toch uitzetten: het toestel krijgt niets meer, en de
      // server merkt dat bij de volgende melding (404/410) en schrapt het zelf.
      const uit = await metGrens(api('/api/push/afmelden', 'POST', { endpoint: abonnement.endpoint }), 20).catch(() => null);
      volgVoorkeur(uit?.body?.kanaal_voorkeur);
      await metGrens(abonnement.unsubscribe());
      if (await abonnementVanDitToestel()) throw new Error('het toestel houdt de inschrijving vast');
    }
    await toonMeldingenstatus();
    toon('meldingenmelding', 'Gelukt: de meldingen staan uit op dit toestel.');
  } catch (fout) {
    toon('meldingenmelding', `Niet gelukt: de meldingen staan nog aan. ${fout.message}. Probeer het nog eens.`, true);
  } finally {
    knop.disabled = false;
    knop.textContent = 'Uitzetten op dit toestel';
  }
}

/**
 * Wat een testbericht opleverde, per kanaal (0.54.0). `push` is van alle
 * toestellen samen, niet enkel dit.
 */
export function testberichtTekst({ modus, mail, push }, uur = new Date().toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })) {
  if (modus === 'uit') return { tekst: 'Er vertrok niets: de club heeft berichten nog uitgezet.', fout: true };
  const mailTekst = {
    verstuurd: 'Mail: verstuurd. Kijk ook bij je ongewenste mail.',
    omgeleid: 'Mail: verstuurd, maar naar het testadres van de club. Berichten worden nog omgeleid.',
    mislukt: 'Mail: mislukt. De reden staat in het logboek van de beheerder.',
    'geen adres': 'Mail: niet verstuurd, want de club heeft geen e-mailadres van je.',
    'geen omleidadres': 'Mail: niet verstuurd. Berichten worden omgeleid, maar er is geen testadres ingevuld. Een clubbeheerder vult het in bij Beheer, Configuratie, Instellingen: Testadres.',
    uitgesteld: 'Mail: vertrekt later. Er zijn vandaag al bijna zoveel mails verstuurd als er kunnen.',
    'te veel': 'Mail: niet verstuurd, want je vroeg er al te veel. Probeer het over een uur opnieuw.',
  }[mail];
  let pushTekst = 'Melding: geen enkel toestel ingeschreven. Tik eerst op Meldingen aanzetten.';
  if (push.verstuurd) pushTekst = `Melding: verstuurd naar ${push.verstuurd} toestel${push.verstuurd === 1 ? '' : 'len'}.`;
  else if (push.geweigerd) pushTekst = 'Melding: geweigerd door Apple of Google. De reden staat in het logboek van de beheerder.';
  else if (push.toestellen) pushTekst = 'Melding: geen enkel toestel bereikbaar. Zet meldingen uit en opnieuw aan.';
  return {
    // Met het uur, anders lijkt een tweede keer tikken niets te doen.
    tekst: `Om ${uur}: ${mailTekst} ${pushTekst}`,
    // Geen toestel ingeschreven is geen fout: de meesten krijgen enkel mail.
    fout: !['verstuurd', 'omgeleid', 'uitgesteld'].includes(mail) || (push.toestellen > 0 && !push.verstuurd),
  };
}

export async function stuurTestbericht() {
  const knop = el('testberichtknop');
  knop.disabled = true;
  toon('testberichtmelding', 'Bezig met versturen … Dit kan even duren.');
  try {
    const uit = await metGrens(api('/api/mij/testbericht', 'POST', {}));
    if (uit.status !== 200) return toon('testberichtmelding', uit.status === 503 ? 'Geen antwoord gekregen. Kijk je verbinding na en probeer het nog eens.' : uit.body?.fout ?? 'Het testbericht lukte niet.', true);
    const { tekst, fout } = testberichtTekst(uit.body);
    toon('testberichtmelding', tekst, fout);
  } catch {
    toon('testberichtmelding', 'Geen antwoord gekregen. Kijk je verbinding na en probeer het nog eens.', true);
  } finally {
    knop.disabled = false;
  }
}

/** Vanuit een melding: de service worker vraagt de pagina Mijn berichten te openen. */
export function luisterNaarServiceWorker({ openBerichten, nieuwBericht }) {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'open-berichten') openBerichten();
    else if (e.data?.type === 'nieuw-bericht') nieuwBericht();
  });
}
