// De schil: aanmelden, navigatie, en de schermen aan elkaar knopen.

import {
  api, haalConfig, leesTokensUitUrl, vraagAanmeldlink, vraagAanmeldhulp, verifieerCode, testrol, startSessie, herneemSessie, afmelden, alsKeuze, bewaarAls, netstand, config,
} from './api.js';
import { el, toon, veilig, rolNaam } from './hulp.js';
import { bouwNavigatie, verbergbareTabbladen, zichtbareTabbladen } from './navigatie.js';
import { openPaneel, sluitPaneel, koppelPanelen } from './paneel.js';
import { gekozenBijAanmelden, koppelTaalknoppen, startTaal, zetTaal } from './taal.js';
import { koppelAfdruk } from './afdruk.js';
import { uitGeheugen } from './offline.js';
import { koppelOffline } from './schermen/offline.js';
import { koppelRondleiding, startRondleiding, toonOver } from './schermen/rondleiding.js';
import { toonLidkaart } from './schermen/lidkaart.js';
import { koppelOpkomst } from './schermen/opkomst.js';
import { koppelOudervragen, laadOudervragen } from './schermen/oudervragen.js';
import { toonMijnGegevens, koppelMijnGegevens } from './schermen/mijn-gegevens.js';
import { toonDocumenten } from './schermen/documenten.js';
import { koppelMelden, toonMelden } from './schermen/melden.js';
import { koppelAppMeldingen, laadAppMeldingen } from './schermen/appmeldingen.js';
import { laadPloegen, vraagAanwezigheid, synchroniseerPloegen, synchroniseerLeden, downloadSjabloon, uploadSjabloon } from './schermen/ploegen.js';
import { bewaarSelectie, publiceerSelectie, koppelAanwezigheid } from './schermen/aanwezigheid-beheer.js';
import { koppelPloeg, huidigePloeg } from './schermen/ploeg.js';
import { laadPrivacy, koppelPrivacy } from './schermen/privacy.js';
import { laadSeizoen } from './schermen/seizoen.js';
import { koppelBackup } from './schermen/backup.js';
import { koppelNachtbackup } from './schermen/nachtbackup.js';
import { koppelWebsite } from './schermen/website.js';
import { koppelLedenbestand } from './schermen/ledenbestand.js';
import { koppelRollen, laadRollen } from './schermen/rollen.js';
import { koppelGelijkzetten, koppelPersonen, koppelZonderPloeg, laadPersonen, openNieuw } from './schermen/personen.js';
import { laadMails } from './schermen/mails.js';
import { laadModules, koppelModules } from './schermen/modules.js';
import { laadMeekijken, koppelMeekijken } from './schermen/meekijken.js';
import { laadAanmeldingen, koppelAanmeldingen } from './schermen/aanmeldingen.js';
import { koppelPersoonscherm, toonPersoon } from './schermen/persoon.js';
import { koppelMeelezen } from './schermen/meelezen.js';
import { laadInstellingen, haalBrandingvoorstel } from './schermen/instellingen.js';
import { toonVoorkeuren, koppelVoorkeuren, bewaarLokaleModus, pasDonkereModusToe, toonTabbladkeuze } from './schermen/voorkeuren.js';
import { toonMijnPloegen, koppelMijnPloegen } from './schermen/mijn-ploegen.js';
import { laadAgenda, koppelAgenda } from './schermen/agenda.js';
import { laadMijnClub, koppelMijnClub, toonKiezer } from './schermen/mijnclub.js';
import { toonDiagnose } from './schermen/diagnose.js';
import { pasHuisstijlToe } from './huisstijl.js';
import {
  laadPeriodes, maakPeriode, synchroniseerVakanties, synchroniseerFeestdagen, maakReeks,
  synchroniseerWedstrijden,
  downloadZaalsjabloon, uploadZaalsjabloon, downloadReeksensjabloon, uploadReeksensjabloon,
  wijzigPloegstart,
} from './schermen/trainingen.js';
import { koppelTrainingsstart, laadTrainingsstart } from './schermen/trainingsstart.js';
import { laadZalen, koppelZaalbeheer } from './schermen/zaalbeheer.js';
import { koppelZaalweek } from './schermen/zaalweek.js';
import { koppelReistijden } from './schermen/reistijden.js';
import { moetKiezen, toonAlsbalk, toonAlsKeuze, toonAlsSchakelaar, koppelAanmeldenAls } from './schermen/aanmelden-als.js';
import { toonTestbalk, vulTestrolkeuze, koppelTestrol } from './schermen/testrol.js';
import { startTeller, ververTeller, toonBerichten, allesGelezen, toonMededeling, mededelingWegklikken } from './schermen/berichten.js';
import { laadWelkom } from './schermen/welkom.js';
import { laadClubActiviteiten, koppelClubActiviteiten } from './schermen/activiteiten.js';
import { laadMededelingBeheer, koppelMededelingBeheer } from './schermen/mededeling-beheer.js';
import { zetMeldingenAan, zetMeldingenUit, stuurTestbericht, luisterNaarServiceWorker, koppelSchil } from './schermen/meldingen.js';
import { zetOfficialsPersonen, laadAanduidingen, koppelAanduidingen } from './schermen/aanduidingen.js';
import { toonMijnVergoeding } from './schermen/mijn-vergoeding.js';
import { koppelAllesAgenda } from './schermen/agendalink.js';
import { toonOfficialsVoorkeuren, koppelOfficialsVoorkeuren } from './schermen/officials-voorkeuren.js';
import { laadCluboverzicht, koppelCluboverzicht } from './schermen/cluboverzicht.js';
import { laadVergoedingen, koppelVergoedingen } from './schermen/vergoedingen-club.js';
import { koppelCijfers, laadCijfers } from './schermen/cijfers.js';
import { koppelBereik } from './schermen/bereik.js';
import { koppelCoaches, laadCoaches } from './schermen/vergoeding-coaches.js';
import { laadRegio } from './schermen/regio.js';
import { laadLogboek, koppelLogboek } from './schermen/logboek.js';
import { laadDagelijksOfficials, laadConfiguratieOfficials, koppelOfficialsBeheer } from './schermen/officials-beheer.js';
import { openEigenWedstrijden, koppelEigenWedstrijden } from './schermen/eigen-wedstrijden.js';

/** Weg met 'Bezig met laden': er staat iets op het scherm (0.76.1). */
const klaarMetLaden = () => { el('laden').hidden = true; };

function toonAanmelden() {
  klaarMetLaden();
  el('aanmelden').hidden = false;
  el('app').hidden = true;
}

let huidigePersoon = null;
let alsStand = null;
// Official zelf, of ouder van een official: dan horen Aanduidingen, Mijn
// vergoeding en de officials-voorkeuren erbij (0.38.0).
let metOfficials = false;
// Voor de tabbladen (0.42.0): na een wijziging bij Mijn voorkeuren wordt de
// tabbalk opnieuw gebouwd, met dezelfde rechten.
let navigatie = null;
// Naar een tabblad gaan zonder op zijn knop te tikken: ook wie Ploegen uit
// zijn tabbalk haalde, moet er vanuit Mijn agenda geraken (T23).
let gaNaar = () => {};

/** De taal bij je gegevens wint, tenzij je er net een koos op het aanmeldscherm. */
async function kiesTaal(ik) {
  const gekozen = gekozenBijAanmelden();
  if (gekozen && gekozen !== ik.taal && (await api('/api/mij/voorkeuren', 'POST', { taal: gekozen })).status === 200) ik.taal = gekozen;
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
  }

  const naam = `${gegevens.persoon.voornaam} ${gegevens.persoon.achternaam}`.trim() || gegevens.persoon.email;

  // De topbalk: naam met de rol(len) eronder, zoals bij YOAssist. Compact, dus
  // een korte opsomming — voluit staat het bij Mijn gegevens.
  el('topbalkik').hidden = false;
  el('topbalknaam').textContent = naam;
  el('topbalkrollen').textContent = (gegevens.rollen ?? []).join(', ') || 'geen rol';

  // Het lidnummer: in de balk waar er plaats is, anders bovenaan het menu (CSS).
  const lidnr = gegevens.persoon.lid_nr;
  for (const id of ['topbalklidnr', 'menulidnr']) {
    el(id).hidden = !lidnr;
    el(id).textContent = lidnr ? `lidnr. ${lidnr}` : '';
  }

  el('emailadres').textContent = gegevens.persoon.email ? `Aangemeld met ${gegevens.persoon.email}` : '';
  el('seizoenregel').textContent = `Seizoen ${gegevens.seizoen.naam}`;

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
  metOfficials = isOfficial || kinderen.length > 0;
  zetOfficialsPersonen(gegevens.persoon, isOfficial, kinderen);
  const isCoach = rollen.includes('COACH') && !(gegevens.modules_uit ?? []).includes('coaches');
  el('naammenu-vergoeding').hidden = !metOfficials && !isCoach;

  navigatie = { rechten, extra: { ouderVanOfficial: kinderen.length > 0, modulesUit: gegevens.modules_uit ?? [], verborgen: gegevens.verborgen_tabs ?? [] } };
  gaNaar = bouwNavigatie(rechten, (tab) => laadScherm(tab, rechten), navigatie.extra);

  toonBeheerInMenu(rechten, gegevens.testrol_mogelijk === true);
  toonSectiesVolgensRechten(rechten);

  startTeller();
  toonMededeling();
  el('naammenu-lidkaart').hidden = gegevens.lidkaart !== true;

  // Vanuit het keuzescherm: de testpersoon instellen. Eén keer openen.
  const fiche = alsKeuze()?.fiche;
  if (fiche) {
    bewaarAls({ zelf: true });
    toonPersoon(fiche);
  }

  // Aangekomen via een tik op een melding, terwijl de app nog niet openstond
  // (sw.js opent dan /?open=berichten). De URL daarna opkuisen, zodat een
  // herlaadbeurt niet opnieuw naar de berichten springt.
  if (new URLSearchParams(location.search).get('open') === 'berichten') {
    history.replaceState(null, '', location.pathname);
    toonBerichten();
  }

  // Als laatste: de rondleiding wijkt voor alles wat al openstaat.
  startRondleiding(gegevens, {
    rollen, ploegen, officials: metOfficials, beheer: zichtbareTabbladen(rechten).some((t) => t.groep === 'beheer'), club: el('clubnaam').textContent,
  });
}

/**
 * Elk scherm laadt pas wanneer het geopend wordt: dat scheelt oproepen voor
 * schermen die iemand nooit bekijkt.
 */
function laadScherm(tab, rechten) {
  const mag = (recht) => Object.hasOwn(rechten ?? {}, recht);
  if (tab === 'mijnclub') {
    laadMijnClub();
  }
  if (tab === 'aanduidingen') {
    laadAanduidingen();
  }
  if (tab === 'cluboverzicht') {
    laadCluboverzicht();
  }
  if (tab === 'vergoedingen') {
    if (mag('officials.vergoedingen')) laadVergoedingen(rechten);
    if (mag('coaches.vergoedingen')) laadCoaches();
  }
  if (tab === 'cijfers') {
    laadCijfers();
  }
  if (tab === 'regio') {
    laadRegio();
  }
  if (tab === 'logboek') {
    laadLogboek(Object.hasOwn(rechten ?? {}, 'techniek.beheren'));
  }
  if (tab === 'rollen') {
    laadRollen();
  }
  if (tab === 'personen') {
    laadPersonen();
    laadAanmeldingen();
    laadOudervragen();
  }
  if (tab === 'ploegen') {
    laadPloegen();
    // De zaalkeuze van het reeksformulier: enkel voor wie reeksen aanmaakt.
    if (['trainingen.plannen', 'zalen.beheren'].every((r) => Object.hasOwn(rechten ?? {}, r))) laadZalen();
  }
  // Dagelijks beheer en Configuratie zijn er voor twee soorten beheerders:
  // elk deel laadt enkel voor wie het mag, anders volgt een 403.
  if (tab === 'configuratie') {
    if (mag('techniek.beheren')) laadModules();
    if (mag('personen.beheren')) laadMeekijken();
    if (mag('instellingen.wijzigen')) laadInstellingen();
    if (mag('systeem.beheren')) laadPrivacy();
    if (mag('systeem.beheren')) laadSeizoen();
    if (mag('officials.beheren')) laadConfiguratieOfficials();
  }
  if (tab === 'dagelijksbeheer') {
    if (mag('systeem.beheren')) laadMededelingBeheer();
    if (mag('trainingen.plannen')) laadClubActiviteiten();
    if (mag('techniek.beheren')) laadMails();
    if (mag('techniek.beheren')) laadAppMeldingen();
    if (mag('personen.beheren')) laadWelkom();
    if (mag('officials.beheren')) laadDagelijksOfficials();
    if (mag('wedstrijden.beheren')) openEigenWedstrijden();
  }
  if (tab === 'zaalbeheer') {
    if (mag('zalen.beheren')) laadZalen();
    // De periodes sturen de trainingen van elke ploeg: enkel voor de clubbeheerder.
    if (mag('trainingen.plannen')) laadPeriodes();
    if (mag('trainingen.plannen')) laadTrainingsstart();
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
  el('naammenu-scheiding').hidden = !aan && el('naammenu-testrol').hidden;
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
  pasHuisstijlToe();
  await startTaal();
  koppelTaalknoppen(el('taalknoppen'));

  // De sessie meteen mee vragen: na elkaar wachten kost op een gsm merkbaar tijd.
  const uitUrl = leesTokensUitUrl();
  const sessie = uitUrl ? null : herneemSessie();
  const config = await haalConfig();
  el('versieregel').textContent = `TeamAssist ${config.versie ?? ''}`;
  el('topbalkversie').textContent = config.versie ? `v${config.versie}` : '';

  if (!config.supabase_url) {
    toonAanmelden();
    // Op een adres zonder club zegt de server dat (src/clubs.js).
    toon('aanmeldmelding', config.fout || 'Het aanmeldsysteem is nog niet ingesteld op deze installatie.', true);
    return;
  }

  if (uitUrl?.fout) {
    toonAanmelden();
    toon('aanmeldmelding', `Aanmelden lukte niet: ${uitUrl.fout}`, true);
    return;
  }
  if (uitUrl) {
    const start = await startSessie(uitUrl.refresh_token);
    if (start === 'weg') {
      toonAanmelden();
      toon('aanmeldmelding', 'Deze link is niet meer geldig. Vraag een nieuwe aan.', true);
      return;
    }
    return voltooiAanmelding(start);
  }
  await voltooiAanmelding(await sessie);
}

const STORING_TEKST =
  'Het aanmeldsysteem is even niet bereikbaar. Je blijft aangemeld; probeer het straks opnieuw.';

/**
 * Alles ná het binnenkrijgen van tokens — of ze nu uit het URL-fragment komen
 * (na een klik op de link) of uit verifieerCode() (na een ingetypte code).
 * Beide wegen komen hier samen, zodat er geen tweede kopie van deze logica
 * kan gaan afwijken.
 */
async function voltooiAanmelding(start) {
  if (start === 'weg') return toonAanmelden();
  if (start === 'storing') {
    // Geen internet: wat er de vorige keer stond, is beter dan een aanmeldscherm (C23).
    const vorige = netstand().net || alsKeuze()?.id ? null : uitGeheugen('/api/mij');
    if (vorige) {
      klaarMetLaden();
      return toonApp(vorige.body);
    }
    toonAanmelden();
    toon('aanmeldmelding', STORING_TEKST, true);
    return;
  }

  let uitkomst = await api('/api/mij');
  // De keuze geldt niet meer (te oud, uitgezet, persoon weg): opnieuw kiezen.
  if (uitkomst.status === 403 && uitkomst.body?.reden === 'als') {
    bewaarAls(null);
    uitkomst = await api('/api/mij');
  }
  if (uitkomst.status === 200) klaarMetLaden();
  if (uitkomst.status === 200) return moetKiezen(uitkomst.body) ? toonAlsKeuze() : toonApp(uitkomst.body);

  toonAanmelden();

  if (uitkomst.status === 403 && uitkomst.body?.platform) {
    // Hier is hij niemand, en zolang de club hem niet laat meekijken, blijft dat zo.
    location.href = '/platform.html';
    return;
  }
  if (uitkomst.status === 403) {
    toon(
      'aanmeldmelding',
      'Je bent aangemeld, maar dit adres is nog niet gekoppeld aan iemand in TeamAssist. ' +
        'Vraag hieronder hulp aan de club.',
      true
    );
    toonHulp(uitkomst.body?.email);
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
    // Enkel hier de sessie weggooien: het token deugt niet meer. Bij een 409
    // zou opnieuw aanmelden niets oplossen.
    await afmelden();
    toon('aanmeldmelding', 'Je aanmelding is verlopen. Vraag een nieuwe link aan.', true);
    return;
  }
  if (uitkomst.status === 503) {
    // Geen reden om af te melden: het token deugt misschien, Supabase
    // antwoordde enkel niet (T20).
    toon('aanmeldmelding', STORING_TEKST, true);
    return;
  }
  toon(
    'aanmeldmelding',
    `Je bent aangemeld, maar de app antwoordde met ${uitkomst.status}: ${uitkomst.body?.fout ?? 'geen uitleg'}.`,
    true
  );
}

// --- knoppen ---------------------------------------------------------------

el('aanmeldform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = el('email').value.trim();
  try {
    toon('aanmeldmelding', await vraagAanmeldlink(email));
    // De code hoort bij hetzelfde adres — bewaren tot het codeformulier het
    // nodig heeft, nooit in de URL of iets dat langer blijft hangen dan dit
    // tabblad.
    el('codesectie').dataset.email = email;
    el('codesectie').hidden = false;
    toonHulp(email);
  } catch (fout) {
    toon('aanmeldmelding', `Versturen lukte niet: ${fout.message}`, true);
  }
});

/** Hulp vragen (0.68.0): pas na een poging, en voor het adres van die poging. */
function toonHulp(email) {
  if (!email) return;
  el('hulpsectie').dataset.email = email;
  el('hulpadres').textContent = email;
  el('hulpsectie').hidden = false;
}

el('hulpform').addEventListener('submit', async (e) => {
  e.preventDefault();
  el('hulpknop').disabled = true;
  try {
    const mis = await vraagAanmeldhulp(el('hulpsectie').dataset.email, el('hulpnaam').value);
    toon('hulpmelding', mis ? `Versturen lukte niet: ${mis}` : 'De club weet het. Je hoort het zodra je je kan aanmelden.', Boolean(mis));
  } catch (fout) {
    toon('hulpmelding', `Versturen lukte niet: ${fout.message}`, true);
  }
  el('hulpknop').disabled = false;
});

el('codeform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = el('codesectie').dataset.email || el('email').value.trim();
  const code = el('code').value.trim();
  if (!email || !code) return;
  try {
    const tokens = await verifieerCode(email, code);
    await voltooiAanmelding(await startSessie(tokens.refresh_token));
  } catch (fout) {
    toon('aanmeldmelding', `De code klopt niet (meer): ${fout.message}`, true);
  }
});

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
el('berichtensluiten').addEventListener('click', () => {
  sluitPaneel();
});
el('mededelingweg').addEventListener('click', mededelingWegklikken);
el('meldingenaan').addEventListener('click', zetMeldingenAan);
el('meldingenuit').addEventListener('click', zetMeldingenUit);
el('testberichtknop').addEventListener('click', stuurTestbericht);
// Stond de app al open toen er op een melding getikt werd, dan vraagt de
// service worker om Mijn berichten te openen — sneller dan een herlaadbeurt.
luisterNaarServiceWorker({ openBerichten: toonBerichten, nieuwBericht: ververTeller });
koppelMededelingBeheer();
koppelClubActiviteiten();
koppelModules();
koppelTrainingsstart();
el('ploegstartbewaren').addEventListener('click', wijzigPloegstart);
koppelMeekijken();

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
  toonLidkaart();
});
el('naammenu-over').addEventListener('click', () => {
  sluitNaammenu();
  toonOver(config);
});
koppelRondleiding();
koppelOffline(() => { if (!el('app').hidden) laadAgenda(); });
koppelSchil();
el('naammenu-vergoeding').addEventListener('click', () => {
  sluitNaammenu();
  toonMijnVergoeding();
});
el('naammenu-documenten').addEventListener('click', () => {
  sluitNaammenu();
  toonDocumenten();
});
el('naammenu-melden').addEventListener('click', () => {
  sluitNaammenu();
  toonMelden();
});
koppelMelden();
koppelAppMeldingen();
el('naammenu-gegevens').addEventListener('click', () => {
  sluitNaammenu();
  toonMijnGegevens();
});
koppelMijnGegevens();
koppelAfdruk();
koppelOpkomst();
koppelOudervragen();
koppelCoaches();
koppelCijfers();
koppelBereik();
el('vergoedingsluiten').addEventListener('click', () => {
  sluitPaneel();
});

el('naammenu-afmelden').addEventListener('click', async () => {
  await afmelden();
  location.reload();
});

el('naammenu-testrol').addEventListener('click', () => {
  sluitNaammenu();
  openPaneel('testrolscherm');
  vulTestrolkeuze();
});
el('testrolsluiten').addEventListener('click', () => {
  sluitPaneel();
});

koppelVoorkeuren();

koppelBackup();
koppelNachtbackup();
koppelWebsite();
koppelPrivacy();

el('ploegenladen').addEventListener('click', laadPloegen);
el('ploegensync').addEventListener('click', synchroniseerPloegen);
el('ledensync').addEventListener('click', synchroniseerLeden);
el('sjabloondownload').addEventListener('click', downloadSjabloon);
el('sjabloonupload').addEventListener('click', uploadSjabloon);
koppelPersonen();
koppelZonderPloeg();
koppelGelijkzetten();
koppelLedenbestand();
koppelRollen();
koppelAanmeldingen();
koppelZaalbeheer();
koppelReistijden();
koppelZaalweek();
el('periodemaken').addEventListener('click', maakPeriode);
el('zaalsjabloondownload').addEventListener('click', downloadZaalsjabloon);
el('zaalsjabloonupload').addEventListener('click', uploadZaalsjabloon);
el('reeksensjabloondownload').addEventListener('click', downloadReeksensjabloon);
el('reeksensjabloonupload').addEventListener('click', uploadReeksensjabloon);
el('vakantiesync').addEventListener('click', synchroniseerVakanties);
el('feestdagensync').addEventListener('click', synchroniseerFeestdagen);
el('reeksmaken').addEventListener('click', maakReeks);
el('wedstrijdensync').addEventListener('click', () => synchroniseerWedstrijden(huidigePloeg()));
el('selectiebewaren').addEventListener('click', bewaarSelectie);
el('selectiepubliceren').addEventListener('click', publiceerSelectie);

el('diagnoseknop').addEventListener('click', () => toonDiagnose(false));
el('diagnoseruw').addEventListener('click', () => toonDiagnose(true));
el('brandingvoorstelknop').addEventListener('click', haalBrandingvoorstel);
koppelPersoonscherm(openNieuw);
koppelMeelezen();
koppelAanduidingen();
koppelAgenda({
  naarAanwezigheid: (doel) => {
    vraagAanwezigheid(doel);
    gaNaar('ploegen');
  },
  naarAanduidingen: () => gaNaar('aanduidingen'),
});
koppelMijnPloegen();
koppelMijnClub();
koppelAanwezigheid();
koppelPloeg({ terug: laadPloegen });
koppelCluboverzicht();
koppelPanelen();
koppelVergoedingen();
koppelLogboek();
koppelOfficialsBeheer();
koppelEigenWedstrijden();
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
