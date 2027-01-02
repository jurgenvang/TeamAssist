// De schil: aanmelden, navigatie, en de schermen aan elkaar knopen.

import {
  api, haalConfig, leesLink, testrol, afmelden, alsKeuze, bewaarAls, config, vergeetGemist, serverVersie,
} from './api.js';
import { el, koppelFlits, toon, veilig, rolKort, rolNaam } from './hulp.js';
import { bouwNavigatie, tabbalkTabbladen, verbergbareTabbladen, zichtbareTabbladen } from './navigatie.js';
import { openPaneel, koppelPanelen } from './paneel.js';
import { koppelTerug } from './terug.js';
import { gekozenBijAanmelden, koppelTaalknoppen, standaardTaal, startTaal, zetTaal } from './taal.js';
import { koppelAfdruk } from './afdruk.js';
import { zeg } from './vraag.js';
import { koppelOffline } from './schermen/offline.js';
import { koppelRondleiding, startRondleiding, toonOver } from './schermen/rondleiding.js';
import { handleidingAdres } from './handleiding-delen.js';
import { koppelMeelezen } from './schermen/meelezen.js';
import { toonVoorkeuren, koppelVoorkeuren, bewaarLokaleModus, pasDonkereModusToe, toonTaalInBalk, toonTabbladkeuze } from './schermen/voorkeuren.js';
import { toonMijnPloegen, koppelMijnPloegen } from './schermen/mijn-ploegen.js';
import { koppelVerloop } from './schermen/verloop.js';
import { laadAgenda, koppelAgenda, toonInAgenda } from './schermen/agenda.js';
import { laadMijnClub, koppelMijnClub, toonKiezer } from './schermen/mijnclub.js';
import { pasHuisstijlToe } from './huisstijl.js';
import { moetKiezen, toonAlsbalk, toonAlsKeuze, toonAlsSchakelaar, koppelAanmeldenAls } from './schermen/aanmelden-als.js';
import { toonTestbalk, vulTestrolkeuze, koppelTestrol } from './schermen/testrol.js';
import { startTeller, ververTeller, toonBerichten, allesGelezen, toonMededelingen, koppelMededelingen, koppelBerichten } from './schermen/berichten.js';
import { hervatMeldingen, zetMeldingenAan, zetMeldingenUit, stuurTestbericht, luisterNaarServiceWorker } from './schermen/meldingen.js';
import { EIGEN_VERSIE, koppelSchil } from './schil.js';
import { zetOfficialsPersonen, laadAanduidingen, koppelAanduidingen } from './schermen/aanduidingen.js';
import { koppelAllesAgenda } from './schermen/agendalink.js';
import { koppelAanmelden, metLink, onthoudAdres, toonAanmeldscherm, toonSms } from './schermen/aanmelden.js';
import { toonOfficialsVoorkeuren, koppelOfficialsVoorkeuren } from './schermen/officials-voorkeuren.js';

/** Weg met 'Bezig met laden': er staat iets op het scherm (0.76.1). */
const klaarMetLaden = () => { el('laden').hidden = true; };

function toonAanmelden() {
  klaarMetLaden();
  // Wie aangemeld is, heeft een eigen taal; hier geldt die van de club (S99, 0.102.0).
  huisstijl?.then((h) => { standaardTaal(h?.taal); toonSms(h?.sms === true); });
  el('aanmelden').hidden = false;
  el('app').hidden = true;
  toonAanmeldscherm();
}

let huidigePersoon = null;
let alsStand = null;
// Official zelf, of ouder van een official: dan horen Aanduidingen, Mijn
// vergoeding en de officials-voorkeuren erbij (0.38.0).
let metOfficials = false;
// Voor de tabbladen (0.42.0): na een wijziging bij Mijn voorkeuren wordt de
// tabbalk opnieuw gebouwd, met dezelfde rechten.
let navigatie = null;
let huisstijl = null;
// Enkel in de demo (S110, 0.114.0): haar scherm met het wachtwoord en de rollen.
let demo = null;
// Naar een tabblad gaan zonder op zijn knop te tikken: ook wie Ploegen uit
// zijn tabbalk haalde, moet er vanuit Mijn agenda geraken (T23).
let gaNaar = () => {};

/** De taal bij je gegevens wint, tenzij je er net een koos op het aanmeldscherm. */
async function kiesTaal(ik) {
  const gekozen = gekozenBijAanmelden();
  if (gekozen && gekozen !== ik.taal && (await api('/api/mij/voorkeuren', 'POST', { taal: gekozen })).status === 200) ik.taal = gekozen;
  toonTaalInBalk(ik, true);
  await zetTaal(ik.taal ?? 'nl');
}

function toonApp(gegevens) {
  el('aanmelden').hidden = true;
  el('app').hidden = false;

  huidigePersoon = gegevens.persoon;
  // De databank is de bron van waarheid voor de donkere modus, niet
  // localStorage — dat laatste is enkel een snel eerste beeld vóór dit
  // antwoord er is. Bij een verschil (bijvoorbeeld een ander toestel) wint
  // dit hier.
  pasDonkereModusToe(gegevens.persoon.donkere_modus);
  // Ook hier onthouden, voor het eerste beeld een volgende keer en voor de
  // handleiding, die niet aanmeldt. Niet als iemand anders: het is zijn toestel niet.
  if (!gegevens.aanmelden_als?.bezig) {
    bewaarLokaleModus(gegevens.persoon.donkere_modus);
    kiesTaal(gegevens.persoon);
  } else toonTaalInBalk(gegevens.persoon, false);

  const naam = `${gegevens.persoon.voornaam} ${gegevens.persoon.achternaam}`.trim() || gegevens.persoon.email;

  // De topbalk: naam met de rol eronder, zoals bij YOAssist. Eén rol in gewone
  // woorden (S46, 0.93.0); tot dan stonden er codes. De hele lijst staat bovenaan het menu.
  el('topbalkik').hidden = false;
  el('topbalknaam').textContent = naam;
  el('topbalkrollen').textContent = rolKort(gegevens.rollen, gegevens.ploegen);
  el('menurollen').textContent = (gegevens.rollen ?? []).map(rolNaam).join(', ');
  el('menurollen').hidden = (gegevens.rollen ?? []).length < 2;

  // Het lidnummer: in de balk waar er plaats is, anders bovenaan het menu (CSS).
  const lidnr = gegevens.persoon.lid_nr;
  for (const id of ['topbalklidnr', 'menulidnr']) {
    el(id).hidden = !lidnr;
    el(id).textContent = lidnr ? `lidnr. ${lidnr}` : '';
  }

  el('emailadres').textContent = gegevens.persoon.email ? `Aangemeld met ${gegevens.persoon.email}` : '';
  el('seizoenregel').textContent = `Seizoen ${gegevens.seizoen.naam}`;
  // Voor iedereen in de balk, en bij de zaaluren, die per seizoen gelden (S97, 0.101.0).
  el('topbalkseizoen').textContent = gegevens.seizoen.naam;
  el('topbalkseizoen').hidden = false;
  el('menuseizoen').textContent = `Seizoen ${gegevens.seizoen.naam}`;
  for (const plek of document.querySelectorAll('[data-seizoennaam]')) plek.textContent = `seizoen ${gegevens.seizoen.naam}`;

  const rollen = gegevens.rollen ?? [];
  el('rollenlijst').innerHTML = rollen.map((r) => `<li>${veilig(rolNaam(r))}</li>`).join('');
  el('geenrollen').hidden = rollen.length > 0;

  const ploegen = gegevens.ploegen ?? [];
  toonMijnPloegen(ploegen);
  el('mijnploegenblok').hidden = !ploegen.length;

  toonTestbalk(gegevens);
  toonAlsbalk(gegevens);
  alsStand = gegevens.aanmelden_als;
  el('naammenu-platform').hidden = gegevens.platform !== true;

  const rechten = gegevens.rechten ?? {};
  // De tabel is er enkel voor een beheerder (T23): voor de anderen zijn het
  // technische namen waar ze niets aan hebben.
  el('rechtenblok').hidden = gegevens.rechten_tonen !== true;
  el('rechtenlijf').innerHTML = Object.entries(rechten)
    .map(([recht, waar]) => {
      const bereik = waar === '*' ? 'de hele club' : `${waar.length} ploeg${waar.length === 1 ? '' : 'en'}`;
      return `<tr><td>${veilig(recht)}</td><td class="ploegen">${bereik}</td></tr>`;
    })
    .join('');

  // Mijn agenda (T21). Of ze er staat, zegt de backend: wie niet speelt,
  // fluit, begeleidt of een taak heeft (bv. enkel ADMIN), krijgt geen lege
  // lijst.
  // Een speler of ouder heeft geen rol, en is toch gekoppeld (0.59.0): enkel wie
  // nergens iets heeft, krijgt de raad om de club te vragen.
  for (const id of ['nietgekoppeld', 'geeneigenagenda']) el(id).hidden = true;
  laadAgenda().then((heeftAgenda) => {
    const leeg = ploegen.length === 0 && heeftAgenda === false;
    el('nietgekoppeld').hidden = !leeg || rollen.length > 0;
    el('geeneigenagenda').hidden = !leeg || rollen.length === 0;
  });

  const isOfficial = 'officials.opgeven' in rechten;
  const kinderen = gegevens.officials_kinderen ?? [];
  const isMentor = 'officials.begeleiden' in rechten;
  metOfficials = isOfficial || isMentor || kinderen.length > 0;
  zetOfficialsPersonen(gegevens.persoon, { fluit: isOfficial, mentor: isMentor }, kinderen);
  const isCoach = rollen.includes('COACH') && !(gegevens.modules_uit ?? []).includes('coaches');
  el('naammenu-vergoeding').hidden = !metOfficials && !isCoach;

  navigatie = { rechten, extra: { ouderVanOfficial: kinderen.length > 0, modulesUit: gegevens.modules_uit ?? [], verborgen: gegevens.verborgen_tabs ?? [] } };
  gaNaar = bouwNavigatie(rechten, (tab) => laadScherm(tab, rechten), navigatie.extra);
  // Wie zo'n scherm heeft, haalt het alvast in alle rust op: dan is het er meteen, en
  // ook als de zaal straks geen internet heeft (C34).
  if (tabbalkTabbladen(rechten, navigatie.extra).some((t) => !ZONDER_WERK.includes(t.id))) setTimeout(() => haalWerk().then((m) => m.werkTeller(rechten)).catch(() => {}), 1500);

  setTimeout(() => haalMenu().catch(() => {}), 1500);

  if (gegevens.meldingen_gekoppeld === false) hervatMeldingen().catch(() => {});
  toonBeheerInMenu(rechten, gegevens.testrol_mogelijk === true);
  toonSectiesVolgensRechten(rechten);

  startTeller();
  toonMededelingen();
  el('naammenu-lidkaart').hidden = gegevens.lidkaart !== true;
  el('naammenu-lidgeld').hidden = gegevens.lidgeld !== true;

  // Vanuit het keuzescherm: de testpersoon instellen. Eén keer openen.
  const fiche = alsKeuze()?.fiche;
  if (fiche) {
    bewaarAls({ zelf: true });
    haalWerk().then((werkschermen) => werkschermen.toonPersoon(fiche));
  }

  // De handleiding opent met de hoofdstukken van je eigen rol (S76, 0.97.0).
  el('naammenu-handleiding').href = handleidingAdres(zichtbareTabbladen(rechten, navigatie.extra).map((x) => x.id));

  // Aangekomen via een tik op een melding, terwijl de app nog niet openstond
  // (sw.js opent dan /?open=berichten). De URL daarna opkuisen, zodat een
  // herlaadbeurt niet opnieuw naar de berichten springt.
  if (new URLSearchParams(location.search).get('open') === 'berichten') {
    history.replaceState(history.state, '', location.pathname);
    toonBerichten();
  }
  // De tweede snelkoppeling op het icoon (manifest.json, S75).
  if (new URLSearchParams(location.search).get('open') === 'gegevens') {
    history.replaceState(history.state, '', location.pathname);
    uitMenu((m) => m.toonMijnGegevens());
  }

  // Als laatste: de rondleiding wijkt voor alles wat al openstaat.
  startRondleiding(gegevens, {
    rollen, ploegen, officials: metOfficials, beheer: zichtbareTabbladen(rechten).some((t) => t.groep === 'beheer'), club: el('clubnaam').textContent,
  }, () => vraagWatOntbreekt(gegevens.persoon.id));
}

/** Eén keer vragen wat ontbreekt (C47). Pas ophalen als het nodig is: de meesten hebben alles al ingevuld. */
async function vraagWatOntbreekt(id) {
  try {
    if (['', 'gezicht.'].every((x) => localStorage.getItem(`teamassist.aangevuld.${x}${id}`) === '1')) return;
    const { koppelAanvullen, vraagAanvullen } = await import('./schermen/aanvullen.js');
    koppelAanvullen();
    await vraagAanvullen(id);
  } catch { /* geen net of geen geheugen: dan een volgende keer */ }
}

/**
 * Alles van een coach, een beheerder of wie de officials aanduidt, komt pas
 * binnen als iemand het nodig heeft (S61, 0.93.0): een ouder of speler opent
 * daardoor maar de helft van de code. Eén keer koppelen, hoe vaak het ook gevraagd wordt.
 */
let werk = null;
function haalWerk() {
  werk ??= import('./werk.js').then((m) => { m.koppelWerk((tab) => gaNaar(tab)); return m; });
  // Mislukt het (even geen net), dan mag een volgende tik het opnieuw proberen.
  werk.catch(() => { werk = null; });
  return werk;
}

/** Wat achter het naammenu zit, komt binnen nadat de app open is (S125, 0.109.0; menu.js). */
let menu = null;
function haalMenu() {
  menu ??= import('./menu.js');
  menu.catch(() => { menu = null; });
  return menu;
}
const uitMenu = (toon) => haalMenu().then(toon, () => zeg('Dit scherm kon niet laden. Kijk je verbinding na en tik er opnieuw op.'));

const ZONDER_WERK = ['mij', 'mijnclub', 'aanduidingen'];

/** Elk scherm laadt pas wanneer het geopend wordt: dat scheelt oproepen voor schermen die iemand nooit bekijkt. */
async function laadScherm(tab, rechten) {
  vergeetGemist();
  if (tab === 'mijnclub') laadMijnClub();
  if (tab === 'aanduidingen') laadAanduidingen();
  el('laadfout').hidden = true;
  if (ZONDER_WERK.includes(tab)) return;
  try {
    (await haalWerk()).laadWerk(tab, rechten);
  } catch {
    toon('laadfout', 'Dit scherm kon niet laden. Kijk je verbinding na en tik er opnieuw op.', true);
  }
}

/**
 * Wat een beheerder meer heeft in het naammenu: kijken en aanmelden als iemand
 * anders. De beheerschermen zelf staan sinds 0.60.0 bij het tabblad Beheer.
 */
function toonBeheerInMenu(rechten, testrolMogelijk) {
  el('naammenu-testrol').hidden = !testrolMogelijk;
  toonAlsInMenu(alsStand?.aan === true);
  // De rol in de kopbalk in de accentkleur van de strook, zoals in YOAssist:
  // een beheerder ziet in één oogopslag dat hij meer mag dan een gewone
  // official — en een beheerder die als coach kijkt, ziet dat het niet zo is.
  el('topbalkrollen').classList.toggle('beheer', zichtbareTabbladen(rechten).some((t) => t.groep === 'beheer'));
}

function toonAlsInMenu(aan) {
  el('naammenu-als').hidden = !aan;
  el('naammenu-scheiding').hidden = ['naammenu-testrol', 'naammenu-als', 'naammenu-platform'].every((id) => el(id).hidden);
}

/**
 * Een sectie met data-recht staat er enkel voor wie dat recht heeft (0.41.0).
 * Staan er twee, dan volstaat één ervan (0.75.0). Gemak, geen beveiliging: de routes erachter controleren het zelf.
 */
function toonSectiesVolgensRechten(rechten) {
  for (const sectie of document.querySelectorAll('[data-recht]')) {
    sectie.hidden = !sectie.dataset.recht.split(' ').some((r) => Object.hasOwn(rechten ?? {}, r));
  }
}

function sluitNaammenu() {
  el('naammenu').hidden = true;
  el('naammenuknop').setAttribute('aria-expanded', 'false');
}

async function start() {
  // Vóór het aanmelden al de clubkleur en het logo tonen: het is de eerste
  // pagina die iemand ziet, en de huisstijl hoort daar al te kloppen.
  // Vóór /api/mij ooit geantwoord heeft, meteen het laatst gekende
  // kleurenschema toepassen (uit localStorage) — anders flitst de pagina even
  // in het verkeerde schema bij het laden.
  pasDonkereModusToe();
  huisstijl = pasHuisstijlToe();
  // Meteen mee vragen wie er is: na elkaar wachten kost op een gsm merkbaar tijd.
  const link = leesLink();
  const ik = link ? null : api('/api/mij');
  const instellingen = haalConfig();
  await startTaal();
  koppelTaalknoppen(el('taalknoppen'));
  const config = await instellingen;
  // De versie die hier draait. Die op de server kan nieuwer zijn.
  const versie = EIGEN_VERSIE || config.versie;
  el('versieregel').textContent = `TeamAssist ${versie ?? ''}`;
  el('topbalkversie').textContent = versie ? `v${versie}` : '';

  if (config.fout) {
    toonAanmelden();
    // Op een adres zonder club zegt de server dat (src/clubs.js).
    toon('aanmeldmelding', config.fout, true);
    return;
  }
  if (link) {
    toonAanmelden();
    if (link.oud) toon('aanmeldmelding', 'Deze link werkt niet meer. Vraag een nieuwe mail.', true);
    else await metLink(link.link);
    return;
  }
  if (config.demo) {
    demo = await import('./schermen/demo.js');
    demo.nietVindbaar();
  }
  await voltooiAanmelding(await ik);
}

const STORING_TEKST = 'De app antwoordt even niet. Je blijft aangemeld; probeer het straks opnieuw.';

/**
 * Wat er gebeurt met het antwoord op 'wie ben ik': bij het openen, en na een code of een link
 * (schermen/aanmelden.js). Eén plaats, zodat er geen tweede kopie kan gaan afwijken.
 */
async function voltooiAanmelding(eerste = null) {
  let uitkomst = eerste ?? (await api('/api/mij'));
  // De keuze geldt niet meer (te oud, uitgezet, persoon weg): opnieuw kiezen.
  if (uitkomst.status === 403 && uitkomst.body?.reden === 'als') {
    bewaarAls(null);
    uitkomst = await api('/api/mij');
  }
  if (uitkomst.status === 200) klaarMetLaden();
  if (uitkomst.status === 200) onthoudAdres(uitkomst.body);
  if (uitkomst.status === 200) {
    demo?.toonDemobalk(uitkomst.body);
    return moetKiezen(uitkomst.body) ? toonAlsKeuze() : toonApp(uitkomst.body);
  }
  if (demo) return demo.toonDemo(uitkomst);

  toonAanmelden();

  if (uitkomst.status === 403 && uitkomst.body?.platform) {
    // Hier is hij niemand, en zolang de club hem niet laat meekijken, blijft dat zo.
    location.href = '/platform.html';
    return;
  }
  if (uitkomst.status === 409) {
    toon(
      'aanmeldmelding',
      'Je bent aangemeld, maar er is nog geen actief seizoen ingesteld. ' +
        'Zolang dat ontbreekt, kan de app niets tonen.',
      true
    );
    return;
  }
  if (uitkomst.status === 401) {
    // Zonder reden was hier nog niemand aangemeld: dan volstaat het scherm.
    if (uitkomst.body?.reden === 'verlopen') toon('aanmeldmelding', 'Je aanmelding is verlopen. Meld je opnieuw aan.', true);
    return;
  }
  if (uitkomst.status >= 500) {
    toon('aanmeldmelding', STORING_TEKST, true);
    return;
  }
  toon('aanmeldmelding', uitkomst.body?.fout ?? STORING_TEKST, true);
}

// --- knoppen ---------------------------------------------------------------

koppelAanmelden(voltooiAanmelding);

el('naammenuknop').addEventListener('click', () => {
  const menu = el('naammenu');
  const open = menu.hidden;
  menu.hidden = !open;
  el('naammenuknop').setAttribute('aria-expanded', String(open));
});
// Een menu bedien je met de pijltjes (C22, 0.88.0).
el('topbalkik').addEventListener('keydown', (e) => {
  if (!['ArrowDown', 'ArrowUp'].includes(e.key) || el('naammenu').hidden) return;
  const items = [...el('naammenu').querySelectorAll('[role="menuitem"]')].filter((x) => !x.hidden);
  const i = items.indexOf(document.activeElement);
  items[e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length : i) - 1].focus();
  e.preventDefault();
});
// Escape sluit het menu, zoals het een paneel sluit.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !el('naammenu').hidden) sluitNaammenu();
});

// Ergens anders klikken sluit het menu — anders blijft het openstaan tot
// iemand toevallig opnieuw op de knop klikt.
document.addEventListener('click', (e) => {
  const ik = el('topbalkik');
  if (!ik.contains(e.target)) sluitNaammenu();
});

el('naammenu-berichten').addEventListener('click', () => {
  sluitNaammenu();
  toonBerichten();
});
// Het bolletje gaat rechtstreeks naar Mijn berichten, zonder het menu te
// openen: wie een rood bolletje ziet, wil de berichten, niet het menu.
el('berichtenbadge').addEventListener('click', (e) => {
  e.stopPropagation();
  sluitNaammenu();
  toonBerichten();
});
el('berichtenallesgelezen').addEventListener('click', allesGelezen);
koppelMededelingen();
el('meldingenaan').addEventListener('click', zetMeldingenAan);
el('meldingenuit').addEventListener('click', zetMeldingenUit);
el('testberichtknop').addEventListener('click', stuurTestbericht);
// Stond de app al open toen er op een melding getikt werd, dan vraagt de
// service worker om Mijn berichten te openen — sneller dan een herlaadbeurt.
luisterNaarServiceWorker({ openBerichten: toonBerichten, nieuwBericht: ververTeller });

el('naammenu-voorkeuren').addEventListener('click', () => {
  sluitNaammenu();
  if (huidigePersoon) toonVoorkeuren(huidigePersoon);
  toonAlsSchakelaar(alsStand);
  toonOfficialsVoorkeuren(metOfficials);
  // Mijn club (T7): dezelfde keuze als de knop in het tabblad.
  const metKalender = !navigatie?.extra.modulesUit.includes('kalender');
  el('mijnclubvoorkeur').hidden = !metKalender;
  if (metKalender) toonKiezer('voorkeurenmijnclub', laadMijnClub);
  if (navigatie) {
    toonTabbladkeuze(verbergbareTabbladen(navigatie.rechten, navigatie.extra), navigatie.extra.verborgen, (verborgen) => {
      navigatie.extra.verborgen = verborgen;
      gaNaar = bouwNavigatie(navigatie.rechten, (tab) => laadScherm(tab, navigatie.rechten), navigatie.extra);
    });
  }
});

el('naammenu-lidkaart').addEventListener('click', () => {
  sluitNaammenu();
  uitMenu((m) => m.toonLidkaart());
});
el('naammenu-lidgeld').addEventListener('click', () => {
  sluitNaammenu();
  uitMenu((m) => m.toonLidgeld());
});
el('naammenu-over').addEventListener('click', () => {
  sluitNaammenu();
  toonOver(config);
});
koppelRondleiding();
koppelOffline((status) => {
  if (el('app').hidden) return;
  // Wat er stond, kwam van dit toestel, en intussen blijkt de aanmelding voorbij.
  if (status === 401) return void voltooiAanmelding();
  laadAgenda();
  toonMededelingen();
  // Ook het scherm dat openstaat: tot 0.96.0 bleef daar de fout staan.
  if (document.body.dataset.tab && document.body.dataset.tab !== 'mij') laadScherm(document.body.dataset.tab, navigatie.rechten);
});
koppelSchil(serverVersie);
el('naammenu-vergoeding').addEventListener('click', () => {
  sluitNaammenu();
  uitMenu((m) => m.toonMijnVergoeding());
});
el('naammenu-documenten').addEventListener('click', () => {
  sluitNaammenu();
  uitMenu((m) => m.toonDocumenten());
});
el('naammenu-melden').addEventListener('click', () => {
  sluitNaammenu();
  uitMenu((m) => m.toonMelden());
});
el('naammenu-gegevens').addEventListener('click', () => {
  sluitNaammenu();
  uitMenu((m) => m.toonMijnGegevens());
});
koppelAfdruk();

el('naammenu-afmelden').addEventListener('click', async () => {
  await afmelden();
  location.reload();
});

el('naammenu-testrol').addEventListener('click', () => {
  sluitNaammenu();
  openPaneel('testrolscherm');
  vulTestrolkeuze();
});

koppelVoorkeuren({ ververs: laadAgenda });

koppelMeelezen();
koppelAanduidingen();
koppelBerichten(async (activiteit) => {
  gaNaar('mij');
  if (!(await toonInAgenda(activiteit))) await zeg('Dit staat niet meer in je agenda.');
});
koppelAgenda({
  naarAanwezigheid: async (doel) => {
    try {
      (await haalWerk()).vraagAanwezigheid(doel);
    } catch { /* gaNaar meldt zelf dat het scherm niet kon laden */ }
    gaNaar('ploegen');
  },
  naarAanduidingen: () => gaNaar('aanduidingen'),
});
koppelMijnPloegen();
koppelVerloop();
koppelMijnClub();
koppelPanelen();
koppelFlits();
koppelTerug();
koppelOfficialsVoorkeuren();
koppelAllesAgenda();
koppelTestrol();
koppelAanmeldenAls({
  naSchakelen: (aan) => {
    alsStand = { ...alsStand, aan };
    toonAlsInMenu(aan);
    // Wie het net aanzet, werkt nu als zichzelf: niet bij elke herlaadbeurt vragen.
    bewaarAls(aan ? { zelf: true } : null);
  },
});

// Zonder dit bleef het scherm leeg als er bij het openen iets misging (0.76.1).
start().catch((fout) => {
  console.error(fout);
  if (el('laden').hidden) return;
  el('laden').classList.add('mislukt');
  el('ladentekst').textContent = 'De app kon niet laden. Kijk je verbinding na en probeer opnieuw.';
});
