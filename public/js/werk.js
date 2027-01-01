// Het werk van de club: de schermen voor wie een ploeg begeleidt, de officials
// aanduidt of de club beheert (S61, 0.93.0). app.js haalt dit bestand pas op als
// iemand zo'n scherm heeft; een ouder of speler laadt er niets van.

import { el } from './hulp.js';
import { laadPloegen, vraagAanwezigheid, synchroniseerPloegen, synchroniseerLeden, downloadSjabloon, uploadSjabloon } from './schermen/ploegen.js';
import { bewaarSelectie, publiceerSelectie, koppelAanwezigheid } from './schermen/aanwezigheid-beheer.js';
import { koppelPloeg, huidigePloeg } from './schermen/ploeg.js';
import { laadPrivacy, koppelPrivacy } from './schermen/privacy.js';
import { laadSeizoen } from './schermen/seizoen.js';
import { koppelBackup } from './schermen/backup.js';
import { koppelNachtbackup } from './schermen/nachtbackup.js';
import { koppelWebsite } from './schermen/website.js';
import { koppelClubinfo, laadClubinfo } from './schermen/clubinfo.js';
import { koppelLedenbestand } from './schermen/ledenbestand.js';
import { koppelRollen, laadRollen } from './schermen/rollen.js';
import { koppelGelijkzetten, koppelPersonen, koppelZonderPloeg, laadPersonen, openNieuw } from './schermen/personen.js';
import { laadMails } from './schermen/mails.js';
import { laadModules, koppelModules } from './schermen/modules.js';
import { laadMeekijken, koppelMeekijken } from './schermen/meekijken.js';
import { laadAanmeldingen, koppelAanmeldingen } from './schermen/aanmeldingen.js';
import { koppelPersoonscherm, toonPersoon } from './schermen/persoon.js';
import { laadInstellingen, haalBrandingvoorstel } from './schermen/instellingen.js';
import {
  laadPeriodes, maakPeriode, synchroniseerVakanties, synchroniseerFeestdagen, maakReeks,
  synchroniseerWedstrijden,
  downloadZaalsjabloon, uploadZaalsjabloon, downloadReeksensjabloon, uploadReeksensjabloon,
  wijzigPloegstart,
} from './schermen/trainingen.js';
import { koppelTrainingsstart, laadTrainingsstart } from './schermen/trainingsstart.js';
import { laadZalen, koppelZaalbeheer } from './schermen/zaalbeheer.js';
import { koppelPlanning, laadPlanning } from './schermen/trainingsplan.js';
import { koppelZaalweek } from './schermen/zaalweek.js';
import { koppelReistijden } from './schermen/reistijden.js';
import { laadWelkom } from './schermen/welkom.js';
import { laadClubActiviteiten, koppelClubActiviteiten } from './schermen/activiteiten.js';
import { laadMededelingBeheer, koppelMededelingBeheer } from './schermen/mededeling-beheer.js';
import { laadCluboverzicht, koppelCluboverzicht } from './schermen/cluboverzicht.js';
import { laadVergoedingen, koppelVergoedingen } from './schermen/vergoedingen-club.js';
import { koppelCijfers, laadCijfers } from './schermen/cijfers.js';
import { koppelLidgeldBeheer, laadLidgeldBeheer } from './schermen/lidgeld-beheer.js';
import { koppelBereik } from './schermen/bereik.js';
import { koppelCoaches, laadCoaches } from './schermen/vergoeding-coaches.js';
import { laadRegio } from './schermen/regio.js';
import { laadLogboek, koppelLogboek } from './schermen/logboek.js';
import { laadDagelijksOfficials, laadConfiguratieOfficials, koppelOfficialsBeheer } from './schermen/officials-beheer.js';
import { openEigenWedstrijden, koppelEigenWedstrijden } from './schermen/eigen-wedstrijden.js';
import { koppelAppMeldingen, laadAppMeldingen } from './schermen/appmeldingen.js';
import { koppelClubvragen, laadClubvragen } from './schermen/clubvragen.js';
import { koppelOpkomst } from './schermen/opkomst.js';
import { koppelOudervragen, laadOudervragen } from './schermen/oudervragen.js';
import { koppelTestgegevens } from './schermen/testgegevens.js';
import { koppelAandacht, laadAandacht, werkTeller } from './schermen/aandacht.js';
import { koppelIndeling, laadIndeling } from './schermen/indeling.js';
import { koppelThuisdag, laadThuisdagen } from './schermen/thuisdag.js';
import { toonDiagnose } from './schermen/diagnose.js';

export { vraagAanwezigheid, toonPersoon, werkTeller };

/**
 * Elk scherm laadt pas wanneer het geopend wordt: dat scheelt oproepen voor
 * schermen die iemand nooit bekijkt.
 */
export function laadWerk(tab, rechten) {
  const mag = (recht) => Object.hasOwn(rechten ?? {}, recht);
  if (tab === 'aandacht') {
    laadAandacht();
  }
  if (tab === 'cluboverzicht') {
    laadCluboverzicht();
  }
  if (tab === 'vergoedingen') {
    if (mag('officials.vergoedingen')) laadVergoedingen(rechten);
    if (mag('coaches.vergoedingen')) laadCoaches();
  }
  if (tab === 'lidgeld') {
    laadLidgeldBeheer();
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
  if (tab === 'indeling') {
    laadIndeling();
  }
  // Wedstrijden en Configuratie zijn er voor twee soorten beheerders:
  // elk deel laadt enkel voor wie het mag, anders volgt een 403.
  if (tab === 'configuratie') {
    if (mag('techniek.beheren')) laadModules();
    if (mag('personen.beheren')) laadMeekijken();
    if (mag('instellingen.wijzigen')) laadInstellingen();
    if (mag('systeem.beheren')) laadPrivacy();
    if (mag('systeem.beheren')) laadSeizoen();
    if (mag('systeem.beheren')) laadClubinfo();
    if (mag('officials.beheren')) laadConfiguratieOfficials();
  }
  if (tab === 'berichtenbeheer') {
    if (mag('systeem.beheren')) laadMededelingBeheer();
    if (mag('techniek.beheren')) laadMails();
    if (mag('personen.beheren')) laadClubvragen();
    if (mag('techniek.beheren')) laadAppMeldingen();
    if (mag('personen.beheren')) laadWelkom();
  }
  if (tab === 'wedstrijdbeheer') {
    if (mag('trainingen.plannen')) laadClubActiviteiten();
    if (mag('officials.beheren')) laadDagelijksOfficials();
    if (mag('wedstrijden.beheren')) openEigenWedstrijden();
    if (mag('systeem.beheren') || mag('officials.beheren')) laadThuisdagen();
  }
  if (tab === 'planning') {
    laadPlanning();
  }
  if (tab === 'zaalbeheer') {
    if (mag('zalen.beheren')) laadZalen();
    // De periodes sturen de trainingen van elke ploeg: enkel voor de clubbeheerder.
    if (mag('trainingen.plannen')) laadPeriodes();
    if (mag('trainingen.plannen')) laadTrainingsstart();
  }
}

/** Eén keer: de knoppen van al deze schermen. */
export function koppelWerk(gaNaar) {
  koppelAandacht(gaNaar);
  koppelThuisdag();
  koppelIndeling();
  koppelPlanning();
  koppelAppMeldingen();
  koppelClubvragen();
  koppelOpkomst();
  koppelOudervragen();
  koppelCoaches();
  koppelCijfers();
  koppelBereik();
  koppelMededelingBeheer();
  koppelClubActiviteiten();
  koppelModules();
  koppelTestgegevens();
  koppelTrainingsstart();
  el('ploegstartbewaren').addEventListener('click', wijzigPloegstart);
  koppelMeekijken();
  koppelBackup();
  koppelNachtbackup();
  koppelWebsite();
  koppelClubinfo();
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
  koppelAanwezigheid();
  koppelPloeg({ terug: laadPloegen });
  koppelCluboverzicht();
  koppelVergoedingen();
  koppelLidgeldBeheer();
  koppelLogboek();
  koppelOfficialsBeheer();
  koppelEigenWedstrijden();
}
