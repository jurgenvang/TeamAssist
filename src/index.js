// TeamAssist — routetabel, authenticatie en de uurplanner.
//
// Elke route zegt expliciet welk recht ze vraagt. Staat er geen recht bij, dan
// volstaat een geldige identiteit; staat er `publiek: true`, dan is er geen
// identiteit nodig. Die drie standen zijn de enige; een route die het niet
// zegt, komt er niet in.

import { begrensd, fout, json } from './lib/http.js';
import { beveilig } from './lib/kopregels.js';
import { eigenHerkomst, leesCookie, leesSessie } from './lib/sessies.js';
import { rechtenVoor } from './lib/rechten-db.js';
import { beperkTot, magTestrolGebruiken } from './lib/rechten.js';
import { neemAan } from './lib/aanmeldenals.js';
import { profielenTonen, alsKiezen, alsSchakelen, testpersoonMaken } from './routes/aanmelden-als.js';
import { seizoenTonen, seizoenStarten, seizoenTerug } from './routes/admin/seizoen.js';
import { isHuidigSeizoen, seizoenUitVerzoek } from './lib/seizoen.js';
import { voerHartslagUit } from './lib/hartslag.js';
import { brusselUur, brusselWeekdag } from './lib/klok.js';
import { takenVoorUur } from './lib/planner.js';
import { voerGeplandeTakenUit } from './lib/geplandetaken.js';
import { logSchrijf, logBegrensd } from './lib/logboek.js';
import { mij } from './routes/mij.js';
import { agenda } from './routes/agenda.js';
import { andereClubZelf, andereClubZoeken, clubsTonen } from './routes/andereclub.js';
import { busBewaren, busHaltes, busLive, busRitten } from './routes/bus.js';
import { vervoerTonen, vervoerAuto, vervoerPlaats, vervoerGezin, vervoerGewoonte, standaardTonen, standaardBewaren } from './routes/vervoer.js';
import { activiteitenTonen, activiteitWie, activiteitBewaren, activiteitAfgelasten } from './routes/activiteiten.js';
import { ploeggenoten, ploegSeizoen } from './routes/ploeggenoten.js';
import { mijnclubTonen, mijnclubStanden, mijnclubPloegen, mijnclubKeuzeBewaren } from './routes/mijnclub.js';
import { voorkeurenBewaren } from './routes/voorkeuren.js';
import { gegevensTonen, gegevensBewaren, toestemmingZetten, aanvullenTonen, emailCode, emailWijzigen, inzage, vraagAanClub } from './routes/mijngegevens.js';
import { meelezenTonen, meelezenZetten, meelezenAntwoord } from './routes/meelezen.js';
import {
  officialsWedstrijden, beschikbaarheidZetten, probleemMelden, kandidatenTonen, aanduiden, vrijgeven,
  scopeZetten, refsBevestigen, problemenTonen, probleemAfhandelen,
} from './officials/routes.js';
import { officialsSync } from './officials/sync-route.js';
import { woensdaglijstTonen } from './officials/woensdaglijst-route.js';
import { officialsInstellingenTonen, officialsInstellingBewaren } from './officials/instellingen.js';
import { automatischAanvullen } from './officials/aanvullen.js';
import { vulNogIn } from './officials/herinneringen.js';
import {
  facturatieOverzicht, facturatieVoorbeeld, facturatieAfsluiten, facturatieStaat, ontvangersZetten,
  facturatiePerOfficial, tarievenTonen, tarievenZetten, mijnVergoeding,
} from './officials/facturatie.js';
import {
  coachAfsluiten, coachBewaren, coachHeropenen, coachMaand, coachOntvangers, coachOverzicht, coachTarieven, mijnCoachvergoeding,
} from './routes/admin/coachvergoeding.js';
import {
  volgClubsTonen, volgClubToevoegen, volgClubWeg, regioTonen, regioSync, regioLeegmaken,
} from './officials/regio.js';
import { bondTonen, bondSync, bondNaamZetten } from './officials/bond.js';
import { mentorAanduiden, mentorBeschikbaar, mentorKandidaten, mentorVrijgeven, mentorWedstrijden } from './officials/mentor-routes.js';
import { kalenderAlles, agendalinkAlles } from './routes/agendalink.js';
import { ploegInstellingenTonen, ploegInstellingenBewaren } from './routes/admin/ploeginstellingen.js';
import { herinneren } from './routes/admin/herinneren.js';
import { aanwezigheidBestand, aanwezigheidOverzicht, ploegenOpkomst, wieIsWeg } from './routes/admin/aanwezigheid-overzicht.js';
import { externeAanduidingen, kalender, agendaLink } from './officials/extern.js';
import { officialsVoorkeurenTonen, officialsVoorkeurenBewaren } from './officials/voorkeuren.js';
import { clubOverzicht } from './officials/overzicht.js';
import { ontvangMail } from './officials/woensdaglijst.js';
import {
  berichtenTonen, berichtenOngelezen, berichtGelezen, berichtVerwijderen, mededelingTonen, mededelingWegklikken,
} from './routes/berichten.js';
import { welkomVersturen } from './routes/admin/welkom.js';
import { mededelingHuidige, mededelingPlaatsen, mededelingIntrekken, mededelingPush } from './routes/admin/mededeling.js';
import { pushAbonneer, pushAfmelden, pushMislukt, pushToestellen, testBericht, toestelFout } from './routes/push.js';
import { wedstrijdVerloop } from './routes/verloop.js';
import { mijnBondTonen, mijnBondBewaren, mijnBondTesten, mijnBondWissen } from './routes/bondaccount.js';
import { afwezigheidOpgeven, afwezigheidEinde, afwezigheidSchrappen } from './routes/afwezigheid.js';
import { blijfAntwoord } from './routes/blijven.js';
import { blijfVraag } from './routes/admin/blijfvraag.js';
import { indelingBekend, indelingPlaats, indelingPloegen, indelingTonen } from './routes/admin/indeling.js';
import { opgaveZetten, opgavenZetten, mijnOpgaven } from './routes/aanwezigheid-opgave.js';
import { aanmeldlink } from './routes/aanmeldlink.js';
import { aanmeldsms } from './routes/aanmeldsms.js';
import { bevestigAntwoord, bevestigBekijken, gsmBevestigen, gsmCode } from './routes/bevestig.js';
import { bevestigingVragen, geweigerdWissen, smsStand, smsTesten } from './routes/admin/bevestiging.js';
import { ploegBericht, ploegBerichten } from './routes/admin/ploegbericht.js';
import { notaBewaren } from './routes/admin/nota.js';
import { mailsTonen } from './routes/admin/mails.js';
import { lidkaart } from './routes/lidkaart.js';
import { mijnLidgeld } from './routes/lidgeld.js';
import { lidgeldBedragen, lidgeldBetaald, lidgeldBetalingWeg, lidgeldInstellen, lidgeldLid, lidgeldOverzicht } from './routes/admin/lidgeld.js';
import { gezond } from './routes/gezond.js';
import { websiteWedstrijden } from './routes/website.js';
import { nachtNu, nachtSleutel, nachtStuk, nachtTonen } from './routes/admin/nachtbackup.js';
import { mailGebeurtenis } from './routes/mailgebeurtenis.js';
import { bereikTonen } from './routes/admin/bereik.js';
import { samenvoegen, samenvoegenBekijken } from './routes/admin/samenvoegen.js';
import { cijfersTonen } from './routes/admin/cijfers.js';
import { vrijgevenPeriode } from './officials/vrijgeven-periode.js';
import { aanmeldhulp } from './routes/aanmeldhulp.js';
import { ouderVraagBeslissen, ouderVragen, ouderVragenTonen } from './routes/oudervraag.js';
import { rugnummersZetten } from './routes/admin/rugnummers.js';
import { aanmeldingenTonen, aanmeldingKoppelen, aanmeldingWeg } from './routes/admin/aanmeldingen.js';
import { sleutelBegin, sleutelBewaren, sleutelWeg, sleutelsTonen } from './routes/passkeys.js';
import { sessieMetSleutel, sessieStarten, sessieStoppen, sessieUitdaging, sessieVernieuwen } from './routes/sessie.js';
import { toestelAfmelden, toestellenTonen } from './routes/toestellen.js';
import { vblDiagnose } from './routes/admin/vbl-diagnose.js';
import { teamsLijst, ploegenLijst, teamsSync, teamGevolgd } from './routes/admin/teams.js';
import { ledenSync } from './routes/admin/leden.js';
import { ledenKandidaten, ledenToewijzen } from './routes/admin/ledentoewijzen.js';
import { vrijeSpelers, vrijeSpelersToevoegen, vrijeSpelerWeg } from './routes/admin/vrijespelers.js';
import { rollenTonen } from './routes/admin/rollen.js';
import { contactGelijkzetten } from './routes/admin/contact.js';
import { teamLeden, personenZoeken, zonderPloeg } from './routes/admin/bekijken.js';
import {
  persoonTonen, persoonBewaren, persoonActief, persoonNieuw, persoonAndereClub, persoonAndereClubZoeken, teamKoppelen, teamOntkoppelen, rolKoppelen, rolOntkoppelen,
  ouderKoppelen, ouderOntkoppelen,
} from './routes/admin/persoon.js';
import { instellingenTonen, instellingBewaren, instellingLezen } from './routes/admin/instellingen.js';
import { aandachtTonen, stappenWeg } from './routes/admin/aandacht.js';
import { thuisdag } from './routes/admin/thuisdag.js';
import { logboekTonen, logboekAfvinken, logboekAllesAfvinken, takenTonen } from './routes/admin/logboek.js';
import { testgegevensTonen, testgegevensWissen } from './routes/admin/testgegevens.js';
import { clubInhoud, clubBlad, clubTerugzetten, volledigInhoud, volledigBlad, volledigTerugzetten } from './routes/admin/backup.js';
import {
  zalenTonen, zaalAanmaken, blokAanmaken, blokWijzigen, blokVerwijderen, vrijeBlokken, sluitingAanmaken, sluitingIntrekken, zaalmaand, zaalweek, zetTerreinen, zetOpenOpFeestdagen,
} from './routes/admin/zalen.js';
import { reistijdenTonen, reistijdBewaren, reistijdenOpzoeken } from './routes/admin/reistijden.js';
import {
  reeksenTonen, reeksAanmaken, reeksStoppen, reeksGenereren, trainingenTonen,
} from './routes/admin/trainingsreeksen.js';
import { reeksToekennen, reeksWeghalen } from './routes/admin/reekstoekennen.js';
import { planTonen, planToepassen, planWijzigen } from './routes/admin/trainingsplan.js';
import { vraagBeantwoorden, vragenTonen } from './routes/clubvragen.js';
import { appMeldingenExtern, appMeldingenTonen, appMeldingZetten, meldingenVanMij, meldingMaken } from './routes/appmeldingen.js';
import { trainingsstartTonen, trainingsstartBewaren } from './routes/admin/trainingsstart.js';
import { trainingWijzigen } from './routes/admin/trainingwijzigen.js';
import { trainingToevoegen, trainingVrij } from './routes/admin/trainingtoevoegen.js';
import { periodesTonen, periodeAanmaken, periodeVerwijderen, vakantiesSync, feestdagenSync } from './routes/admin/periodes.js';
import { wedstrijdenSync, wedstrijdenTonen } from './routes/admin/wedstrijden.js';
import {
  eigenTonen, eigenToevoegen, eigenWijzigen, eigenVerwijderen, eigenSjabloon, eigenInlezen,
} from './routes/admin/eigen-wedstrijden.js';
import { ledenbestandLaatste, ledenbestandLezen, ledenbestandMaken, ledenbestandTerug } from './routes/admin/ledenbestand.js';
import { sjabloonExporteren, sjabloonImporteren } from './routes/admin/sjabloon.js';
import { zaalsjabloonExporteren, zaalsjabloonImporteren } from './routes/admin/zaalsjabloon.js';
import { reeksensjabloonExporteren, reeksensjabloonImporteren } from './routes/admin/reeksensjabloon.js';
import {
  aanwezigheidTonen, vaststellen, iedereenVaststellen, uitsluiten, selectieZetten, selectiePubliceren,
} from './routes/admin/aanwezigheid-beheer.js';
import { wedstrijdtakenTonen, wedstrijdtaakToewijzen, wedstrijdtaakProbleemMelden, taakKandidaten, wedstrijdtaakOpnemen, wedstrijdtaakTeruggeven } from './routes/admin/wedstrijdtaken.js';
import { brandingVoorstel, brandingTonen } from './routes/admin/branding.js';
import { antwoordBekijken, antwoordGeven } from './routes/antwoord.js';
import { privacyTonen, privacyOntwerp } from './routes/privacy.js';
import { clubinfoTonen, clubinfoBeheer, clubinfoBewaren, clubinfoWeghalen } from './routes/clubinfo.js';
import { modulesTonen, moduleZetten } from './routes/admin/modules.js';
import { moduleVanPad, modulesUit } from './lib/modules.js';
import { isPlatformpad, platformVerzoek } from './platform/routes.js';
import { kijktMee, logMeekijken, magMeekijken } from './lib/meekijken.js';
import { meekijkenTonen, meekijkenZetten } from './routes/admin/meekijken.js';
import { CLUBS, clubVoorAdres, clubVoorCron, clubVoorMail, omgevingVan } from './clubs.js';
import { demoPoort } from './demo/poort.js';
import { demoNacht } from './demo/vullen.js';
import { STANDAARD, appAdres } from './lib/adres.js';
import { VERSIE } from './versie.js';

export const ROUTES = [
  { methode: 'GET', pad: '/api/versie', publiek: true, doe: () => json({ versie: VERSIE }) },

  {
    methode: 'GET',
    pad: '/api/config',
    publiek: true,
    doe: ({ env, request }) =>
      json({
        // Voor een app die nog in 0.95.2 of ouder openstaat: zonder dit zegt ze dat er geen
        // aanmeldsysteem is. De nieuwe versie leest het niet.
        supabase_url: new URL(request.url).origin,
        // De publieke VAPID-sleutel: de browser heeft ze nodig om zich in te
        // schrijven. Publiek van aard; de private sleutel blijft een secret.
        vapid_publiek: env.VAPID_PUBLIEK ?? '',
        versie: VERSIE,
        // De schermen van de demo laden enkel daar (S110).
        ...(env.CLUB?.demo ? { demo: true } : {}),
      }),
  },

  // Publiek, net als /api/config: het aanmeldscherm mag de huisstijl al kennen
  // vóór iemand ingelogd is. Enkel wat op het scherm komt, nooit gevoelige
  // gegevens.
  // Antwoorden vanuit een mail (0.66.0): de ondertekende link is het bewijs.
  { methode: 'POST', pad: '/api/antwoord/bekijken', publiek: true, doe: antwoordBekijken },
  { methode: 'POST', pad: '/api/antwoord', publiek: true, doe: antwoordGeven },
  // De privacyverklaring (0.65.0): een ontwerp komt hier niet naar buiten.
  { methode: 'GET', pad: '/api/privacy', publiek: true, doe: privacyTonen },
  { methode: 'GET', pad: '/api/admin/privacy', recht: 'systeem.beheren', doe: privacyOntwerp },
  // Documenten en contactpersonen van de club zelf (S82, 0.97.0).
  { methode: 'GET', pad: '/api/clubinfo', doe: clubinfoTonen },
  { methode: 'GET', pad: '/api/admin/clubinfo', recht: 'systeem.beheren', doe: clubinfoBeheer },
  { methode: 'POST', pad: '/api/admin/clubinfo', recht: 'systeem.beheren', doe: clubinfoBewaren },
  { methode: 'POST', pad: '/api/admin/clubinfo/weghalen', recht: 'systeem.beheren', doe: clubinfoWeghalen },
  { methode: 'GET', pad: '/api/branding', publiek: true, doe: brandingTonen },

  // Publiek, want wie een link vraagt is per definitie nog niet aangemeld. De
  // route verstuurt enkel iets naar een adres dat bij een actieve persoon hoort,
  // en antwoordt altijd hetzelfde zodat ze niet te gebruiken is om uit te zoeken
  // wie er lid is.
  { methode: 'POST', pad: '/api/aanmeldlink', publiek: true, doe: aanmeldlink },
  { methode: 'POST', pad: '/api/aanmeldsms', publiek: true, doe: aanmeldsms },
  // De link zelf is het bewijs, zoals bij een antwoord vanuit een mail (S104, 0.108.0).
  { methode: 'POST', pad: '/api/bevestig/bekijken', publiek: true, doe: bevestigBekijken },
  { methode: 'POST', pad: '/api/bevestig', publiek: true, doe: bevestigAntwoord },
  // Wie niet binnenraakt (0.68.0): ook altijd hetzelfde antwoord, en begrensd per dag.
  { methode: 'POST', pad: '/api/aanmeldhulp', publiek: true, doe: aanmeldhulp },
  // Resend meldt een mail die niet aankwam (S26, 0.88.0): de handtekening is de toegang.
  // Voor een dienst van buitenaf (C35), en voor de website van de club (C17).
  { methode: 'GET', pad: '/api/gezond', publiek: true, doe: gezond },
  { methode: 'GET', pad: '/api/website/wedstrijden', publiek: true, doe: websiteWedstrijden },
  { methode: 'POST', pad: '/api/mailgebeurtenis', publiek: true, doe: mailGebeurtenis },
  // De sessie: publiek, want ze zijn de aanmelding zelf.
  { methode: 'POST', pad: '/api/sessie/start', publiek: true, doe: sessieStarten },
  { methode: 'POST', pad: '/api/sessie/vernieuw', publiek: true, doe: sessieVernieuwen },
  { methode: 'POST', pad: '/api/sessie/uitdaging', publiek: true, doe: sessieUitdaging },
  { methode: 'POST', pad: '/api/sessie/sleutel', publiek: true, doe: sessieMetSleutel },
  { methode: 'POST', pad: '/api/sessie/stop', publiek: true, doe: sessieStoppen },

  { methode: 'GET', pad: '/api/mij', doe: mij },
  { methode: 'GET', pad: '/api/mij/lidkaart', doe: lidkaart },
  // Mijn gegevens (0.62.0): over jezelf of je minderjarig kind; de route kijkt dat na.
  { methode: 'GET', pad: '/api/mij/gegevens', doe: gegevensTonen },
  { methode: 'POST', pad: '/api/mij/gegevens', doe: gegevensBewaren },
  { methode: 'POST', pad: '/api/mij/toestemming', doe: toestemmingZetten },
  { methode: 'POST', pad: '/api/mij/oudervraag', enkelZelf: true, doe: ouderVragen },
  { methode: 'GET', pad: '/api/mij/clubs', doe: clubsTonen },
  { methode: 'POST', pad: '/api/mij/andere-club', enkelZelf: true, doe: andereClubZelf },
  { methode: 'POST', pad: '/api/mij/andere-club/zoeken', enkelZelf: true, doe: andereClubZoeken },
  { methode: 'POST', pad: '/api/mij/gegevens/vraag', enkelZelf: true, doe: vraagAanClub },
  // Over de club naar de beheerders, over de app in de lijst (S37, 0.89.0).
  { methode: 'GET', pad: '/api/mij/meldingen', enkelZelf: true, doe: meldingenVanMij },
  { methode: 'POST', pad: '/api/mij/meldingen', enkelZelf: true, doe: meldingMaken },
  { methode: 'GET', pad: '/api/mij/aanvullen', enkelZelf: true, doe: aanvullenTonen },
  { methode: 'GET', pad: '/api/mij/inzage', enkelZelf: true, doe: inzage },
  { methode: 'POST', pad: '/api/mij/email/code', enkelZelf: true, doe: emailCode },
  { methode: 'POST', pad: '/api/mij/email', enkelZelf: true, doe: emailWijzigen },
  { methode: 'POST', pad: '/api/mij/gsm/code', enkelZelf: true, doe: gsmCode },
  { methode: 'POST', pad: '/api/mij/gsm', enkelZelf: true, doe: gsmBevestigen },
  // Het eigen account bij Basketbal Vlaanderen (0.73.0): enkel door de persoon zelf.
  // Waar ben je aangemeld? (0.96.0)
  { methode: 'GET', pad: '/api/mij/toestellen', enkelZelf: true, doe: toestellenTonen },
  { methode: 'POST', pad: '/api/mij/toestellen/afmelden', enkelZelf: true, doe: toestelAfmelden },
  { methode: 'GET', pad: '/api/mij/sleutels', enkelZelf: true, doe: sleutelsTonen },
  { methode: 'POST', pad: '/api/mij/sleutels', enkelZelf: true, doe: sleutelBewaren },
  { methode: 'POST', pad: '/api/mij/sleutels/begin', enkelZelf: true, doe: sleutelBegin },
  { methode: 'POST', pad: '/api/mij/sleutels/weg', enkelZelf: true, doe: sleutelWeg },
  { methode: 'GET', pad: '/api/mij/bond', enkelZelf: true, doe: mijnBondTonen },
  { methode: 'POST', pad: '/api/mij/bond', enkelZelf: true, doe: mijnBondBewaren },
  { methode: 'POST', pad: '/api/mij/bond/test', enkelZelf: true, doe: mijnBondTesten },
  { methode: 'POST', pad: '/api/mij/bond/wissen', enkelZelf: true, doe: mijnBondWissen },
  // Aanmelden als iemand anders (T12). `enkelZelf`: kan niet terwijl je als een
  // ander aangemeld bent — omdat het van de persoon zelf moet komen, omdat het
  // zijn toestellen of zijn ongelezen berichten raakt, of omdat anderen er
  // eenmalig bericht van horen te krijgen (dat blijft in zo'n sessie weg).
  { methode: 'GET', pad: '/api/mij/als', recht: 'systeem.beheren', enkelZelf: true, doe: profielenTonen },
  { methode: 'POST', pad: '/api/mij/als', recht: 'systeem.beheren', enkelZelf: true, doe: alsKiezen },
  { methode: 'POST', pad: '/api/mij/als/schakelaar', recht: 'systeem.beheren', enkelZelf: true, doe: alsSchakelen },
  { methode: 'POST', pad: '/api/mij/als/testpersoon', recht: 'systeem.beheren', enkelZelf: true, doe: testpersoonMaken },
  // Mijn agenda (T21): trainingen, wedstrijden, fluiten en taken van het gezin.
  { methode: 'GET', pad: '/api/mij/agenda', doe: agenda },
  { methode: 'POST', pad: '/api/mij/agendalink', enkelZelf: true, doe: agendalinkAlles },
  // Mijn club (T7): over jezelf; de route kijkt zelf welke ploegen je ziet.
  { methode: 'GET', pad: '/api/mijnclub', doe: mijnclubTonen },
  { methode: 'GET', pad: '/api/mijnclub/standen', doe: mijnclubStanden },
  { methode: 'GET', pad: '/api/mijnclub/ploegen', doe: mijnclubPloegen },
  { methode: 'POST', pad: '/api/mijnclub/keuze', doe: mijnclubKeuzeBewaren },
  { methode: 'POST', pad: '/api/mij/voorkeuren', doe: voorkeurenBewaren },
  // Berichten ook naar de ouders (0.32.0): over jezelf of een eigen kind;
  // dat het een eigen kind is, controleert de route tegen ouder_kind.
  { methode: 'GET', pad: '/api/meelezen', doe: meelezenTonen },
  { methode: 'POST', pad: '/api/meelezen', enkelZelf: true, doe: meelezenZetten },
  { methode: 'POST', pad: '/api/meelezen/antwoord', enkelZelf: true, doe: meelezenAntwoord },
  // Module Officials (0.33.0). Voor de official zelf of namens een kind: de
  // route rekent de rechten van wie het gaat om (officials/routes.js).
  { methode: 'GET', pad: '/api/officials/wedstrijden', doe: officialsWedstrijden },
  { methode: 'POST', pad: '/api/officials/beschikbaarheid', doe: beschikbaarheidZetten },
  { methode: 'POST', pad: '/api/officials/probleem', doe: probleemMelden },
  // De mentor van een official (S128, 0.113.0).
  { methode: 'GET', pad: '/api/officials/mentor', doe: mentorWedstrijden },
  { methode: 'POST', pad: '/api/officials/mentor', doe: mentorBeschikbaar },
  { methode: 'GET', pad: '/api/admin/officials/mentor', recht: 'officials.beheren', doe: mentorKandidaten },
  { methode: 'POST', pad: '/api/admin/officials/mentor', recht: 'officials.beheren', doe: mentorAanduiden },
  { methode: 'POST', pad: '/api/admin/officials/mentor/vrijgeven', recht: 'officials.beheren', doe: mentorVrijgeven },
  { methode: 'POST', pad: '/api/admin/officials/sync', recht: 'officials.beheren', enkelZelf: true, doe: officialsSync },
  { methode: 'GET', pad: '/api/admin/officials/overzicht', recht: 'officials.beheren', doe: clubOverzicht },
  { methode: 'GET', pad: '/api/admin/officials/kandidaten', recht: 'officials.beheren', doe: kandidatenTonen },
  { methode: 'POST', pad: '/api/admin/officials/aanduiden', recht: 'officials.beheren', doe: aanduiden },
  { methode: 'POST', pad: '/api/admin/officials/vrijgeven', recht: 'officials.beheren', doe: vrijgeven },
  { methode: 'POST', pad: '/api/admin/officials/vrijgeven-periode', recht: 'officials.beheren', enkelZelf: true, doe: vrijgevenPeriode },
  { methode: 'POST', pad: '/api/admin/officials/scope', recht: 'officials.beheren', doe: scopeZetten },
  { methode: 'POST', pad: '/api/admin/officials/refs-bevestigd', recht: 'officials.beheren', doe: refsBevestigen },
  { methode: 'GET', pad: '/api/admin/officials/problemen', recht: 'officials.beheren', doe: problemenTonen },
  { methode: 'POST', pad: '/api/admin/officials/probleem-afhandelen', recht: 'officials.beheren', doe: probleemAfhandelen },
  { methode: 'GET', pad: '/api/admin/officials/woensdaglijst', recht: 'officials.beheren', doe: woensdaglijstTonen },
  // Forfait en Extern lezen (0.41.0): een YOADM zet ze zelf, zoals in YOAssist.
  { methode: 'GET', pad: '/api/admin/officials/instellingen', recht: 'officials.beheren', doe: officialsInstellingenTonen },
  { methode: 'POST', pad: '/api/admin/officials/instellingen', recht: 'officials.beheren', doe: officialsInstellingBewaren },
  { methode: 'POST', pad: '/api/admin/officials/automatisch', recht: 'officials.beheren', doe: automatischAanvullen },
  { methode: 'POST', pad: '/api/admin/officials/vul-nog-in', recht: 'officials.beheren', doe: vulNogIn },
  // De vergoedingen (0.36.0): YOADM, ADMIN en FINADM — de penningmeester
  // beheert de officials niet, maar sluit wel de maand af.
  { methode: 'GET', pad: '/api/admin/officials/facturatie', recht: 'officials.vergoedingen', doe: facturatieOverzicht },
  { methode: 'GET', pad: '/api/admin/officials/facturatie/voorbeeld', recht: 'officials.vergoedingen', doe: facturatieVoorbeeld },
  { methode: 'POST', pad: '/api/admin/officials/facturatie/afsluiten', recht: 'officials.vergoedingen', enkelZelf: true, doe: facturatieAfsluiten },
  { methode: 'GET', pad: '/api/admin/officials/facturatie/staat', recht: 'officials.vergoedingen', doe: facturatieStaat },
  { methode: 'GET', pad: '/api/admin/officials/facturatie/officials', recht: 'officials.vergoedingen', doe: facturatiePerOfficial },
  { methode: 'POST', pad: '/api/admin/officials/facturatie/ontvangers', recht: 'officials.vergoedingen', doe: ontvangersZetten },
  { methode: 'GET', pad: '/api/admin/officials/tarieven', recht: 'officials.vergoedingen', doe: tarievenTonen },
  { methode: 'POST', pad: '/api/admin/officials/tarieven', recht: 'officials.vergoedingen', doe: tarievenZetten },
  // Mijn vergoeding: wie iets verdiende, ook als hij intussen geen rol meer heeft.
  { methode: 'GET', pad: '/api/officials/vergoeding', doe: mijnVergoeding },
  // Cijfers voor het bestuur (C31, 0.88.0): enkel aantallen.
  { methode: 'GET', pad: '/api/admin/cijfers', recht: 'financieel.bekijken', doe: cijfersTonen },
  // De vergoeding van de coaches (S34, 0.88.0): ADMIN en FINADM; een coach ziet de zijne.
  { methode: 'GET', pad: '/api/admin/coachvergoeding', recht: 'coaches.vergoedingen', doe: coachOverzicht },
  { methode: 'GET', pad: '/api/admin/coachvergoeding/maand', recht: 'coaches.vergoedingen', doe: coachMaand },
  { methode: 'POST', pad: '/api/admin/coachvergoeding/afsluiten', recht: 'coaches.vergoedingen', enkelZelf: true, doe: coachAfsluiten },
  { methode: 'POST', pad: '/api/admin/coachvergoeding/heropenen', recht: 'coaches.vergoedingen', enkelZelf: true, doe: coachHeropenen },
  { methode: 'POST', pad: '/api/admin/coachvergoeding/coach', recht: 'coaches.vergoedingen', doe: coachBewaren },
  { methode: 'POST', pad: '/api/admin/coachvergoeding/tarieven', recht: 'coaches.vergoedingen', doe: coachTarieven },
  { methode: 'POST', pad: '/api/admin/coachvergoeding/ontvangers', recht: 'coaches.vergoedingen', doe: coachOntvangers },
  { methode: 'GET', pad: '/api/coachvergoeding', doe: mijnCoachvergoeding },
  // Lidgeld (C64 tot C67, 0.104.0): ADMIN en FINADM; een lid en een ouder zien het hunne.
  { methode: 'GET', pad: '/api/admin/lidgeld', recht: 'lidgeld.beheren', doe: lidgeldOverzicht },
  { methode: 'POST', pad: '/api/admin/lidgeld/instellen', recht: 'lidgeld.beheren', enkelZelf: true, doe: lidgeldInstellen },
  { methode: 'POST', pad: '/api/admin/lidgeld/bedragen', recht: 'lidgeld.beheren', doe: lidgeldBedragen },
  { methode: 'POST', pad: '/api/admin/lidgeld/lid', recht: 'lidgeld.beheren', doe: lidgeldLid },
  { methode: 'POST', pad: '/api/admin/lidgeld/betaald', recht: 'lidgeld.beheren', enkelZelf: true, doe: lidgeldBetaald },
  { methode: 'POST', pad: '/api/admin/lidgeld/betaling-weg', recht: 'lidgeld.beheren', enkelZelf: true, doe: lidgeldBetalingWeg },
  { methode: 'GET', pad: '/api/lidgeld', doe: mijnLidgeld },
  // Regio (0.37.0).
  { methode: 'GET', pad: '/api/admin/officials/volg-clubs', recht: 'officials.beheren', doe: volgClubsTonen },
  { methode: 'POST', pad: '/api/admin/officials/volg-clubs', recht: 'officials.beheren', doe: volgClubToevoegen },
  { methode: 'POST', pad: '/api/admin/officials/volg-clubs/weg', recht: 'officials.beheren', doe: volgClubWeg },
  { methode: 'GET', pad: '/api/admin/officials/regio', recht: 'officials.beheren', doe: regioTonen },
  { methode: 'POST', pad: '/api/admin/officials/regio/sync', recht: 'officials.beheren', doe: regioSync },
  { methode: 'GET', pad: '/api/admin/officials/bond', recht: 'officials.beheren', doe: bondTonen },
  { methode: 'POST', pad: '/api/admin/officials/bond/sync', recht: 'officials.beheren', doe: bondSync },
  { methode: 'POST', pad: '/api/admin/officials/bond/naam', recht: 'officials.beheren', doe: bondNaamZetten },
  { methode: 'POST', pad: '/api/admin/officials/regio/leegmaken', recht: 'officials.beheren', doe: regioLeegmaken },
  // Van buitenaf lezen (0.37.0). Publiek, maar met een eigen sleutel: in de
  // header (extern) of in de URL (kalender, want een agenda-app kan geen
  // header meesturen). Het pad van de kalender bevat de sleutel: een prefix.
  { methode: 'GET', pad: '/api/extern/meldingen', publiek: true, doe: appMeldingenExtern },
  { methode: 'GET', pad: '/api/extern/aanduidingen', publiek: true, doe: externeAanduidingen },
  // Alles uit Mijn agenda (0.57.0), vóór de kortere prefix eronder.
  { methode: 'GET', pad: '/api/kalender/alles/', prefix: true, publiek: true, doe: kalenderAlles },
  { methode: 'GET', pad: '/api/kalender/', prefix: true, publiek: true, doe: kalender },
  { methode: 'POST', pad: '/api/officials/agenda', enkelZelf: true, doe: agendaLink },
  { methode: 'GET', pad: '/api/officials/voorkeuren', doe: officialsVoorkeurenTonen },
  { methode: 'POST', pad: '/api/officials/voorkeuren', doe: officialsVoorkeurenBewaren },
  // Mijn berichten en de banner: over jezelf, zoals /api/mij. Elke query
  // filtert op de persoon uit het token.
  { methode: 'GET', pad: '/api/berichten', doe: berichtenTonen },
  { methode: 'GET', pad: '/api/berichten/ongelezen', doe: berichtenOngelezen },
  { methode: 'POST', pad: '/api/berichten/gelezen', enkelZelf: true, doe: berichtGelezen },
  { methode: 'POST', pad: '/api/berichten/verwijderen', enkelZelf: true, doe: berichtVerwijderen },
  { methode: 'GET', pad: '/api/mededeling', doe: mededelingTonen },
  { methode: 'POST', pad: '/api/mededeling/wegklikken', enkelZelf: true, doe: mededelingWegklikken },
  // Meldingen op dit toestel: ook over jezelf.
  { methode: 'POST', pad: '/api/push/abonneer', enkelZelf: true, doe: pushAbonneer },
  { methode: 'POST', pad: '/api/push/afmelden', enkelZelf: true, doe: pushAfmelden },
  { methode: 'POST', pad: '/api/push/mislukt', doe: pushMislukt },
  { methode: 'POST', pad: '/api/mij/toestelfout', doe: toestelFout },
  { methode: 'GET', pad: '/api/push/toestellen', doe: pushToestellen },
  { methode: 'POST', pad: '/api/mij/testbericht', enkelZelf: true, doe: testBericht },
  // Een mededeling plaatsen: enkel wie het systeem beheert.
  { methode: 'GET', pad: '/api/admin/mededeling', recht: 'systeem.beheren', doe: mededelingHuidige },
  { methode: 'POST', pad: '/api/admin/mededeling', recht: 'systeem.beheren', enkelZelf: true, doe: mededelingPlaatsen },
  { methode: 'POST', pad: '/api/admin/mededeling/push', recht: 'systeem.beheren', enkelZelf: true, doe: mededelingPush },
  { methode: 'POST', pad: '/api/admin/mededeling/intrekken', recht: 'systeem.beheren', doe: mededelingIntrekken },
  // De welkomstmail (0.53.0): naar een groep of één persoon.
  { methode: 'POST', pad: '/api/admin/welkom', recht: 'personen.beheren', enkelZelf: true, doe: welkomVersturen },
  { methode: 'POST', pad: '/api/admin/bevestiging', recht: 'personen.beheren', enkelZelf: true, doe: bevestigingVragen },
  { methode: 'POST', pad: '/api/admin/bevestiging/wissen', recht: 'personen.beheren', doe: geweigerdWissen },

  // Aanwezigheid opgeven. Geen route.recht: het team waar het over gaat komt
  // pas na een databankoproep boven water (via de activiteit), en of iemand
  // 'eigen' of 'namens een kind' invult, hangt af van de body — geen van
  // beide is uit de request-URL alleen af te leiden zoals bij de andere
  // routes. De route controleert dit zelf, met ctx.persoon als enige bron
  // voor wie de aanroeper is.
  { methode: 'POST', pad: '/api/aanwezigheid/opgave', doe: opgaveZetten },
  { methode: 'POST', pad: '/api/aanwezigheid/opgaven', doe: opgavenZetten },
  { methode: 'POST', pad: '/api/aanwezigheid/afwezigheid', doe: afwezigheidOpgeven },
  { methode: 'POST', pad: '/api/aanwezigheid/afwezigheid/einde', doe: afwezigheidEinde },
  { methode: 'POST', pad: '/api/aanwezigheid/afwezigheid/schrappen', doe: afwezigheidSchrappen },
  { methode: 'GET', pad: '/api/aanwezigheid/mijn', doe: mijnOpgaven },
  // Vervoer (S3, 0.88.0): de ploeg volgt uit de wedstrijd, dus kijkt de route het zelf na.
  { methode: 'GET', pad: '/api/vervoer', doe: vervoerTonen },
  { methode: 'POST', pad: '/api/vervoer/auto', doe: vervoerAuto },
  { methode: 'POST', pad: '/api/vervoer/plaats', doe: vervoerPlaats },
  { methode: 'POST', pad: '/api/vervoer/gezin', enkelZelf: true, doe: vervoerGezin },
  { methode: 'POST', pad: '/api/vervoer/gewoonte', enkelZelf: true, doe: vervoerGewoonte },
  { methode: 'GET', pad: '/api/vervoer/standaard', doe: standaardTonen },
  { methode: 'POST', pad: '/api/vervoer/standaard', enkelZelf: true, doe: standaardBewaren },
  { methode: 'GET', pad: '/api/vervoer/bus', doe: busLive },
  { methode: 'POST', pad: '/api/vervoer/bus', enkelZelf: true, doe: busBewaren },
  { methode: 'GET', pad: '/api/vervoer/haltes', doe: busHaltes },
  { methode: 'GET', pad: '/api/vervoer/ritten', doe: busRitten },
  // Andere activiteiten (S4, 0.88.0): voor één ploeg of clubbreed, dat hangt van de
  // activiteit af en kijkt de route zelf na (team.activiteit.beheren).
  // De ploegen van volgend seizoen (C45, 0.93.0). Tonen en plaatsen ook voor een coördinator:
  // de route kijkt na van welke ploegen.
  { methode: 'GET', pad: '/api/admin/indeling', doe: indelingTonen },
  { methode: 'POST', pad: '/api/admin/indeling/vraag', recht: 'systeem.beheren', enkelZelf: true, doe: blijfVraag },
  { methode: 'POST', pad: '/api/admin/indeling/plaats', enkelZelf: true, doe: indelingPlaats },
  { methode: 'POST', pad: '/api/admin/indeling/ploegen', recht: 'systeem.beheren', enkelZelf: true, doe: indelingPloegen },
  { methode: 'POST', pad: '/api/admin/indeling/bekend', recht: 'systeem.beheren', enkelZelf: true, doe: indelingBekend },
  { methode: 'GET', pad: '/api/admin/activiteiten', doe: activiteitenTonen },
  { methode: 'GET', pad: '/api/admin/activiteiten/wie', doe: activiteitWie },
  { methode: 'POST', pad: '/api/admin/activiteiten', enkelZelf: true, doe: activiteitBewaren },
  { methode: 'POST', pad: '/api/admin/activiteiten/afgelasten', enkelZelf: true, doe: activiteitAfgelasten },

  // Enkel voor wie het systeem beheert: het toont ruwe gegevens van de bond.
  {
    methode: 'GET',
    pad: '/api/admin/vbl-diagnose',
    recht: 'systeem.beheren',
    doe: vblDiagnose,
  },

  // Ploegen beheren. De synchronisatie is standaard een droogloop; uitvoeren
  // vraagt ?uitvoeren=1.
  { methode: 'GET', pad: '/api/admin/teams', recht: 'systeem.beheren', doe: teamsLijst },
  // Het tabblad Ploegen, ook voor een coach die geen beheerder is: geen
  // route.recht, de route geeft enkel de ploegen die iemand begeleidt.
  { methode: 'GET', pad: '/api/ploegen', doe: ploegenLijst },
  // De namen van de ploeg voor wie erin zit (T23): speler, ouder, begeleiding.
  { methode: 'GET', pad: '/api/ploeg/seizoen', recht: 'team.spelers.namen', team: (request) => new URL(request.url).searchParams.get('team'), doe: ploegSeizoen },
  // Met het eigen account van de bond (T25, 0.94.0): enkel voor zichzelf, dus niet via Aanmelden als.
  { methode: 'GET', pad: '/api/ploeg/verloop', recht: 'team.spelers.namen', team: (request) => new URL(request.url).searchParams.get('team'), doe: wedstrijdVerloop },
  {
    methode: 'GET',
    pad: '/api/ploeg/namen',
    recht: 'team.spelers.namen',
    team: (request) => new URL(request.url).searchParams.get('team'),
    doe: ploeggenoten,
  },
  { methode: 'POST', pad: '/api/admin/teams/sync', recht: 'systeem.beheren', doe: teamsSync },
  { methode: 'POST', pad: '/api/admin/teams/gevolgd', recht: 'systeem.beheren', doe: teamGevolgd },

  // Spelers en staf van de gevolgde ploegen. Ook hier: standaard een droogloop.
  { methode: 'POST', pad: '/api/admin/leden/sync', recht: 'leden.beheren', doe: ledenSync },
  { methode: 'GET', pad: '/api/admin/leden/kandidaten', recht: 'leden.beheren', doe: ledenKandidaten },
  { methode: 'POST', pad: '/api/admin/leden/toewijzen', recht: 'leden.beheren', doe: ledenToewijzen },
  // Een coach voor zijn eigen ploeg (S115): de ploeg staat in het verzoek, en de route kijkt ze na.
  { methode: 'GET', pad: '/api/admin/leden/vrij', recht: 'team.spelers.toevoegen', team: (request) => new URL(request.url).searchParams.get('team'), doe: vrijeSpelers },
  { methode: 'POST', pad: '/api/admin/leden/vrij', doe: vrijeSpelersToevoegen },
  { methode: 'POST', pad: '/api/admin/leden/vrij/weg', doe: vrijeSpelerWeg },

  // Bekijken. De spelerslijst mag wie de ploeg begeleidt zien; of adres en
  // geboortedatum meekomen, beslist de route zelf — dat bepaalt niet óf je
  // binnen mag maar hoeveel je te zien krijgt.
  {
    methode: 'GET',
    pad: '/api/admin/team-leden',
    recht: 'team.spelers.bekijken',
    team: (request) => new URL(request.url).searchParams.get('team'),
    doe: teamLeden,
  },
  { methode: 'POST', pad: '/api/admin/personen/gelijkzetten', recht: 'leden.beheren', doe: contactGelijkzetten },
  { methode: 'GET', pad: '/api/admin/rollen', recht: 'personen.beheren', doe: rollenTonen },
  { methode: 'GET', pad: '/api/admin/personen/bereik', recht: 'personen.beheren', doe: bereikTonen },
  { methode: 'GET', pad: '/api/admin/personen/zonder-ploeg', recht: 'leden.beheren', doe: zonderPloeg },
  { methode: 'GET', pad: '/api/admin/meldingen', recht: 'techniek.beheren', doe: appMeldingenTonen },
  { methode: 'POST', pad: '/api/admin/meldingen', recht: 'techniek.beheren', doe: appMeldingZetten },
  { methode: 'GET', pad: '/api/admin/mails', recht: 'techniek.beheren', doe: mailsTonen },
  { methode: 'GET', pad: '/api/admin/sms', recht: 'techniek.beheren', doe: smsStand },
  { methode: 'POST', pad: '/api/admin/sms/test', recht: 'techniek.beheren', enkelZelf: true, doe: smsTesten },
  { methode: 'GET', pad: '/api/admin/vragen', recht: 'personen.beheren', doe: vragenTonen },
  { methode: 'POST', pad: '/api/admin/vragen', recht: 'personen.beheren', enkelZelf: true, doe: vraagBeantwoorden },
  { methode: 'GET', pad: '/api/admin/oudervragen', recht: 'personen.beheren', doe: ouderVragenTonen },
  { methode: 'POST', pad: '/api/admin/oudervragen', recht: 'personen.beheren', enkelZelf: true, doe: ouderVraagBeslissen },
  { methode: 'GET', pad: '/api/admin/aanmeldingen', recht: 'personen.beheren', doe: aanmeldingenTonen },
  { methode: 'POST', pad: '/api/admin/aanmeldingen/koppelen', recht: 'personen.beheren', doe: aanmeldingKoppelen },
  { methode: 'POST', pad: '/api/admin/aanmeldingen/weg', recht: 'personen.beheren', doe: aanmeldingWeg },
  { methode: 'GET', pad: '/api/admin/personen', recht: 'personen.beheren', doe: personenZoeken },

  // Eén persoon bekijken en aanpassen. Wat de bond levert, is zichtbaar maar
  // niet aanpasbaar; wat de club wijzigt, krijgt bron 'club'.
  { methode: 'GET', pad: '/api/admin/persoon', recht: 'personen.beheren', doe: persoonTonen },
  { methode: 'POST', pad: '/api/admin/persoon', recht: 'personen.beheren', doe: persoonBewaren },
  { methode: 'POST', pad: '/api/admin/persoon/nieuw', recht: 'personen.beheren', doe: persoonNieuw },
  { methode: 'GET', pad: '/api/admin/persoon/samenvoegen', recht: 'leden.beheren', doe: samenvoegenBekijken },
  { methode: 'POST', pad: '/api/admin/persoon/samenvoegen', recht: 'leden.beheren', doe: samenvoegen },
  { methode: 'POST', pad: '/api/admin/persoon/andere-club', recht: 'personen.beheren', doe: persoonAndereClub },
  { methode: 'POST', pad: '/api/admin/persoon/andere-club/zoeken', recht: 'personen.beheren', doe: persoonAndereClubZoeken },
  { methode: 'POST', pad: '/api/admin/persoon/actief', recht: 'personen.beheren', doe: persoonActief },
  { methode: 'POST', pad: '/api/admin/persoon/team-koppelen', recht: 'personen.beheren', doe: teamKoppelen },
  { methode: 'POST', pad: '/api/admin/persoon/team-ontkoppelen', recht: 'personen.beheren', doe: teamOntkoppelen },
  { methode: 'POST', pad: '/api/admin/persoon/rol-koppelen', recht: 'personen.beheren', doe: rolKoppelen },
  { methode: 'POST', pad: '/api/admin/persoon/rol-ontkoppelen', recht: 'personen.beheren', doe: rolOntkoppelen },
  { methode: 'POST', pad: '/api/admin/persoon/ouder-koppelen', recht: 'personen.beheren', doe: ouderKoppelen },
  { methode: 'POST', pad: '/api/admin/persoon/ouder-ontkoppelen', recht: 'personen.beheren', doe: ouderOntkoppelen },

  // Een nieuw seizoen (0.67.0). Nooit terwijl je als iemand anders werkt: het raakt de hele club.
  { methode: 'GET', pad: '/api/admin/seizoen', recht: 'systeem.beheren', doe: seizoenTonen },
  { methode: 'POST', pad: '/api/admin/seizoen/start', recht: 'systeem.beheren', enkelZelf: true, doe: seizoenStarten },
  { methode: 'POST', pad: '/api/admin/seizoen/terug', recht: 'systeem.beheren', enkelZelf: true, doe: seizoenTerug },
  { methode: 'GET', pad: '/api/admin/meekijken', recht: 'personen.beheren', doe: meekijkenTonen },
  { methode: 'POST', pad: '/api/admin/meekijken', recht: 'personen.beheren', enkelZelf: true, doe: meekijkenZetten },
  { methode: 'GET', pad: '/api/admin/modules', recht: 'techniek.beheren', doe: modulesTonen },
  { methode: 'POST', pad: '/api/admin/modules', recht: 'techniek.beheren', doe: moduleZetten },
  { methode: 'GET', pad: '/api/admin/instellingen', recht: 'instellingen.wijzigen', doe: instellingenTonen },
  { methode: 'POST', pad: '/api/admin/instellingen', recht: 'instellingen.wijzigen', doe: instellingBewaren },
  // Backup (T14, 0.64.0). Zonder persoonsgegevens voor wie de techniek doet; de
  // volledige enkel met de rol BACKUP, en nooit terwijl je als iemand anders werkt.
  { methode: 'GET', pad: '/api/admin/testgegevens', recht: 'systeem.beheren', doe: testgegevensTonen },
  { methode: 'POST', pad: '/api/admin/testgegevens', recht: 'systeem.beheren', enkelZelf: true, doe: testgegevensWissen },
  { methode: 'GET', pad: '/api/admin/backup', recht: 'techniek.beheren', doe: clubInhoud },
  { methode: 'GET', pad: '/api/admin/backup/tabel', recht: 'techniek.beheren', doe: clubBlad },
  { methode: 'POST', pad: '/api/admin/backup/terugzetten', recht: 'techniek.beheren', enkelZelf: true, doe: clubTerugzetten },
  // Elke nacht, buiten de databank (S25, 0.88.0).
  { methode: 'GET', pad: '/api/admin/backup/nacht', recht: 'persoonsgegevens.backup', enkelZelf: true, doe: nachtTonen },
  { methode: 'GET', pad: '/api/admin/backup/nacht/stuk', recht: 'persoonsgegevens.backup', enkelZelf: true, doe: nachtStuk },
  { methode: 'POST', pad: '/api/admin/backup/nacht/sleutel', recht: 'persoonsgegevens.backup', enkelZelf: true, doe: nachtSleutel },
  { methode: 'POST', pad: '/api/admin/backup/nacht/nu', recht: 'persoonsgegevens.backup', enkelZelf: true, doe: nachtNu },
  { methode: 'GET', pad: '/api/admin/backup/volledig', recht: 'persoonsgegevens.backup', enkelZelf: true, doe: volledigInhoud },
  { methode: 'GET', pad: '/api/admin/backup/volledig/tabel', recht: 'persoonsgegevens.backup', enkelZelf: true, doe: volledigBlad },
  { methode: 'POST', pad: '/api/admin/backup/volledig/terugzetten', recht: 'persoonsgegevens.backup', enkelZelf: true, doe: volledigTerugzetten },
  // Wat vraagt aandacht (0.93.0). Geen route.recht: elk deel volgt het recht van zijn scherm.
  { methode: 'GET', pad: '/api/admin/aandacht', doe: aandachtTonen },
  { methode: 'POST', pad: '/api/admin/aandacht/stappen', recht: 'systeem.beheren', doe: stappenWeg },
  // Voor de clubbeheerder en voor wie de officials beheert: de route kijkt het zelf na.
  { methode: 'GET', pad: '/api/admin/wedstrijden/thuisdag', doe: thuisdag },
  // Het logboek (0.48.0). Een IT-beheerder ziet enkel de technische regels,
  // zonder namen (0.75.0): dat regelt logboek.js zelf.
  { methode: 'GET', pad: '/api/admin/logboek', recht: 'logboek.bekijken', doe: logboekTonen },
  { methode: 'POST', pad: '/api/admin/logboek/afvinken', recht: 'logboek.bekijken', doe: logboekAfvinken },
  { methode: 'POST', pad: '/api/admin/logboek/alles-afvinken', recht: 'logboek.bekijken', doe: logboekAllesAfvinken },
  { methode: 'GET', pad: '/api/admin/taken', recht: 'techniek.beheren', doe: takenTonen },

  // Zalen: clubbrede infrastructuur, voor de clubbeheerder en de zaalbeheerder (0.83.0).
  { methode: 'GET', pad: '/api/admin/reistijden', recht: 'zalen.beheren', doe: reistijdenTonen },
  { methode: 'POST', pad: '/api/admin/reistijden', recht: 'zalen.beheren', doe: reistijdBewaren },
  { methode: 'POST', pad: '/api/admin/reistijden/opzoeken', recht: 'zalen.beheren', doe: reistijdenOpzoeken },
  { methode: 'GET', pad: '/api/admin/zalen', recht: 'zalen.beheren', doe: zalenTonen },
  { methode: 'POST', pad: '/api/admin/zalen', recht: 'zalen.beheren', doe: zaalAanmaken },
  { methode: 'POST', pad: '/api/admin/zalen/blok', recht: 'zalen.beheren', doe: blokAanmaken },
  { methode: 'POST', pad: '/api/admin/zalen/blok/wijzigen', recht: 'zalen.beheren', doe: blokWijzigen },
  { methode: 'POST', pad: '/api/admin/zalen/blok/verwijderen', recht: 'zalen.beheren', doe: blokVerwijderen },
  { methode: 'GET', pad: '/api/admin/zalen/vrij', recht: 'zalen.beheren', doe: vrijeBlokken },
  { methode: 'POST', pad: '/api/admin/zalen/sluiting', recht: 'zalen.beheren', doe: sluitingAanmaken },
  { methode: 'POST', pad: '/api/admin/zalen/sluiting/intrekken', recht: 'zalen.beheren', doe: sluitingIntrekken },
  { methode: 'GET', pad: '/api/admin/zalen/week', recht: 'zalen.beheren', doe: zaalweek },
  { methode: 'GET', pad: '/api/admin/zalen/maand', recht: 'zalen.beheren', doe: zaalmaand },
  { methode: 'POST', pad: '/api/admin/zalen/feestdagen', recht: 'zalen.beheren', doe: zetOpenOpFeestdagen },
  { methode: 'POST', pad: '/api/admin/zalen/terreinen', recht: 'zalen.beheren', doe: zetTerreinen },

  // Trainingsreeksen: bekijken op de eigen ploeg, aanmaken enkel op club- of
  // coördinatieniveau — anders ontstaat er een race om de goede zaaluren.
  {
    methode: 'GET',
    pad: '/api/admin/trainingsreeksen',
    recht: 'team.configureren',
    team: (request) => new URL(request.url).searchParams.get('team'),
    doe: reeksenTonen,
  },
  { methode: 'POST', pad: '/api/admin/trainingsreeksen', recht: 'trainingen.plannen', doe: reeksAanmaken },
  // Vanuit Zalen: een ploeg op een blok, naar een ander of eraf (S38, 0.89.0).
  { methode: 'POST', pad: '/api/admin/trainingsreeksen/toekennen', recht: 'trainingen.plannen', doe: reeksToekennen },
  { methode: 'POST', pad: '/api/admin/trainingsreeksen/weghalen', recht: 'trainingen.plannen', doe: reeksWeghalen },
  // Alle trainingen op een raster (S96, 0.101.0).
  { methode: 'GET', pad: '/api/admin/trainingsplan', recht: 'trainingen.plannen', doe: planTonen },
  { methode: 'POST', pad: '/api/admin/trainingsplan', recht: 'trainingen.plannen', doe: planWijzigen },
  { methode: 'POST', pad: '/api/admin/trainingsplan/toepassen', recht: 'trainingen.plannen', doe: planToepassen },
  { methode: 'POST', pad: '/api/admin/trainingsreeksen/stoppen', recht: 'trainingen.plannen', doe: reeksStoppen },
  {
    methode: 'POST',
    pad: '/api/admin/trainingsreeksen/genereren',
    recht: 'systeem.beheren',
    doe: reeksGenereren,
  },
  // Geen route.recht: trainingenTonen controleert zelf, want het gaat om
  // team.aanwezigheid.bekijken en niet om team.configureren zoals de reeksen.
  { methode: 'GET', pad: '/api/admin/trainingen', doe: trainingenTonen },
  // Eén training afgelasten of verplaatsen (0.56.0). Zonder uitvoeren: true een
  // droogloop. De rechten hangen van de training af, dus de route kijkt zelf.
  { methode: 'POST', pad: '/api/admin/trainingen/wijzigen', enkelZelf: true, doe: trainingWijzigen },
  // Een losse training erbij (S19, 0.83.0). De ploeg zit in de body, dus de route kijkt zelf.
  { methode: 'GET', pad: '/api/admin/trainingen/vrij', doe: trainingVrij },
  { methode: 'POST', pad: '/api/admin/trainingen/toevoegen', enkelZelf: true, doe: trainingToevoegen },
  // Hoe een ploeg met aanwezigheden werkt (0.58.0).
  {
    methode: 'GET',
    pad: '/api/admin/ploeg/instellingen',
    recht: 'team.configureren',
    team: (request) => new URL(request.url).searchParams.get('team'),
    doe: ploegInstellingenTonen,
  },
  { methode: 'POST', pad: '/api/admin/ploeg/bericht', enkelZelf: true, doe: ploegBericht },
  { methode: 'GET', pad: '/api/admin/ploeg/berichten', doe: ploegBerichten },
  { methode: 'POST', pad: '/api/admin/ploeg/nota', enkelZelf: true, doe: notaBewaren },
  { methode: 'POST', pad: '/api/admin/ploeg/instellingen', doe: ploegInstellingenBewaren },
  { methode: 'POST', pad: '/api/admin/ploeg/rugnummers', doe: rugnummersZetten },

  { methode: 'GET', pad: '/api/admin/trainingen/start', recht: 'trainingen.plannen', doe: trainingsstartTonen },
  { methode: 'POST', pad: '/api/admin/trainingen/start', recht: 'trainingen.plannen', doe: trainingsstartBewaren },
  { methode: 'GET', pad: '/api/admin/periodes', recht: 'trainingen.plannen', doe: periodesTonen },
  { methode: 'POST', pad: '/api/admin/periodes', recht: 'trainingen.plannen', doe: periodeAanmaken },
  { methode: 'POST', pad: '/api/admin/periodes/verwijderen', recht: 'trainingen.plannen', doe: periodeVerwijderen },
  { methode: 'POST', pad: '/api/admin/periodes/sync', recht: 'trainingen.plannen', doe: vakantiesSync },
  { methode: 'POST', pad: '/api/admin/periodes/feestdagen-sync', recht: 'trainingen.plannen', doe: feestdagenSync },

  // Wedstrijden: bekijken op de eigen ploeg, synchroniseren enkel voor wie het
  // systeem beheert.
  {
    methode: 'GET',
    pad: '/api/admin/wedstrijden',
    recht: 'team.bekijken',
    team: (request) => new URL(request.url).searchParams.get('team'),
    doe: wedstrijdenTonen,
  },
  { methode: 'POST', pad: '/api/admin/wedstrijden/sync', recht: 'systeem.beheren', enkelZelf: true, doe: wedstrijdenSync },
  // Eigen wedstrijden (0.52.0): oefenwedstrijden en toernooien. Zoals in YOAssist
  // voor wie de officials beheert, dus ook een beheerder van de club.
  { methode: 'GET', pad: '/api/admin/eigen-wedstrijden', recht: 'wedstrijden.beheren', doe: eigenTonen },
  { methode: 'POST', pad: '/api/admin/eigen-wedstrijden', recht: 'wedstrijden.beheren', doe: eigenToevoegen },
  { methode: 'POST', pad: '/api/admin/eigen-wedstrijden/wijzigen', recht: 'wedstrijden.beheren', enkelZelf: true, doe: eigenWijzigen },
  { methode: 'POST', pad: '/api/admin/eigen-wedstrijden/verwijderen', recht: 'wedstrijden.beheren', enkelZelf: true, doe: eigenVerwijderen },
  { methode: 'GET', pad: '/api/admin/eigen-wedstrijden/sjabloon', recht: 'wedstrijden.beheren', doe: eigenSjabloon },
  { methode: 'POST', pad: '/api/admin/eigen-wedstrijden/sjabloon', recht: 'wedstrijden.beheren', doe: eigenInlezen },

  // Het sjabloon voor wat de bond niet levert: e-mail, telefoon, adres, ouders.
  // Enkel wie personen mag beheren; het aanmaken van ouders die dit oplevert,
  // hoort bij hetzelfde recht als het aanpassen van een persoon zelf.
  // Het ledenbestand van de hele club (0.77.0), in een rekenblad te bewerken.
  { methode: 'GET', pad: '/api/admin/ledenbestand/laatste', recht: 'leden.beheren', doe: ledenbestandLaatste },
  { methode: 'POST', pad: '/api/admin/ledenbestand/terug', recht: 'leden.beheren', doe: ledenbestandTerug },
  { methode: 'GET', pad: '/api/admin/ledenbestand', recht: 'leden.beheren', doe: ledenbestandMaken },
  { methode: 'POST', pad: '/api/admin/ledenbestand', recht: 'leden.beheren', doe: ledenbestandLezen },
  { methode: 'GET', pad: '/api/admin/sjabloon', recht: 'leden.beheren', doe: sjabloonExporteren },
  { methode: 'POST', pad: '/api/admin/sjabloon', recht: 'leden.beheren', doe: sjabloonImporteren },

  // Zaaluren-sjabloon: hetzelfde recht als het aanmaken van een zaal.
  { methode: 'GET', pad: '/api/admin/zalen/sjabloon', recht: 'zalen.beheren', doe: zaalsjabloonExporteren },
  { methode: 'POST', pad: '/api/admin/zalen/sjabloon', recht: 'zalen.beheren', doe: zaalsjabloonImporteren },

  // Trainingsuren-sjabloon: hetzelfde recht als het aanmaken van een reeks.
  { methode: 'GET', pad: '/api/admin/trainingsreeksen/sjabloon', recht: 'trainingen.plannen', doe: reeksensjabloonExporteren },
  { methode: 'POST', pad: '/api/admin/trainingsreeksen/sjabloon', recht: 'trainingen.plannen', doe: reeksensjabloonImporteren },

  // Aanwezigheid beheren. Ook hier geen route.recht: het team wordt afgeleid
  // uit de opgevraagde activiteit, wat een databankoproep vraagt vóór de
  // rechtencontrole kan gebeuren — de routes doen dit zelf, met dezelfde
  // rechten.mag() die de rest van de app gebruikt.
  { methode: 'GET', pad: '/api/admin/aanwezigheid', doe: aanwezigheidTonen },
  {
    methode: 'GET',
    pad: '/api/admin/aanwezigheid/overzicht',
    recht: 'team.aanwezigheid.bekijken',
    team: (request) => new URL(request.url).searchParams.get('team'),
    doe: aanwezigheidOverzicht,
  },
  {
    methode: 'GET',
    pad: '/api/admin/aanwezigheid/bestand',
    recht: 'team.aanwezigheid.bekijken',
    team: (request) => new URL(request.url).searchParams.get('team'),
    doe: aanwezigheidBestand,
  },
  { methode: 'GET', pad: '/api/admin/aanwezigheid/weg', recht: 'team.aanwezigheid.bekijken', team: (request) => new URL(request.url).searchParams.get('team'), doe: wieIsWeg },
  // Geen route.recht: de route geeft enkel de ploegen die iemand begeleidt.
  { methode: 'GET', pad: '/api/admin/aanwezigheid/ploegen', doe: ploegenOpkomst },
  { methode: 'POST', pad: '/api/admin/aanwezigheid/vaststellen', doe: vaststellen },
  { methode: 'POST', pad: '/api/admin/aanwezigheid/iedereen', doe: iedereenVaststellen },
  { methode: 'POST', pad: '/api/admin/aanwezigheid/herinneren', enkelZelf: true, doe: herinneren },
  { methode: 'POST', pad: '/api/admin/aanwezigheid/uitsluiten', doe: uitsluiten },
  { methode: 'POST', pad: '/api/admin/selectie', doe: selectieZetten },
  { methode: 'POST', pad: '/api/admin/selectie/publiceren', doe: selectiePubliceren },
  { methode: 'GET', pad: '/api/admin/wedstrijdtaken', doe: wedstrijdtakenTonen },
  { methode: 'GET', pad: '/api/admin/wedstrijdtaken/kandidaten', doe: taakKandidaten },
  { methode: 'POST', pad: '/api/admin/wedstrijdtaken/toewijzen', doe: wedstrijdtaakToewijzen },
  { methode: 'POST', pad: '/api/admin/wedstrijdtaken/probleem', doe: wedstrijdtaakProbleemMelden },
  { methode: 'POST', pad: '/api/mij/blijf', doe: blijfAntwoord },
  { methode: 'POST', pad: '/api/mij/taak/opnemen', doe: wedstrijdtaakOpnemen },
  { methode: 'POST', pad: '/api/mij/taak/teruggeven', doe: wedstrijdtaakTeruggeven },

  // Clubkleur en logo: enkel een voorstel, nooit rechtstreeks bewaard.
  { methode: 'GET', pad: '/api/admin/branding-voorstel', recht: 'systeem.beheren', doe: brandingVoorstel },
];

/** Het adres waarheen yoassist.org doorverwijst, of null als het verzoek hier blijft. */
export function doorverwijzingVoor(url, adres = STANDAARD) {
  const host = url.hostname.toLowerCase();
  if (host !== 'yoassist.org' && host !== 'www.yoassist.org') return null;
  if (url.pathname.startsWith('/api/kalender/') || url.pathname.startsWith('/api/extern/')) return null;
  return `${adres}${url.pathname}${url.search}`;
}

function zoekRoute(methode, pad) {
  return ROUTES.find((r) => r.methode === methode && (r.prefix ? pad.startsWith(r.pad) : r.pad === pad)) ?? null;
}

const geenClub = (url, tekst, status) =>
  url.pathname.startsWith('/api/') ? fout(status, tekst) : new Response(tekst, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

/** Wie vraagt dit, en mag het? Geeft `ctx` voor de route, of `fout`; `koekje` hoort bij allebei. */
async function bouwContext(request, env, route) {
  const gevonden = await leesSessie(env.DB, request);
  // `verlopen`: er was een sessie. Dan zegt de app dat, en anders toont ze gewoon het aanmeldscherm.
  if (!gevonden) return { fout: fout(401, 'aanmelden vereist', leesCookie(request) ? { reden: 'verlopen' } : {}) };
  if (request.method !== 'GET' && !eigenHerkomst(request)) return { fout: fout(403, 'dat kan enkel vanuit de app zelf') };
  return { koekje: gevonden.koekje, ...(await contextVan(request, env, route, gevonden)) };
}

async function contextVan(request, env, route, gevonden) {
  // Geen lid van deze club: dan enkel de platformbeheerder, als de club hem laat meekijken (S32).
  let meekijker = null;
  if (!gevonden.persoon) {
    const mee = await kijktMee(env, gevonden.email);
    if (!mee.platform) return { fout: fout(401, 'aanmelden vereist', { reden: 'verlopen' }) };
    if (!mee.persoon) return { fout: fout(403, 'nog geen toegang', { reden: 'onbekend', email: gevonden.email, platform: true }) };
    meekijker = gevonden.email;
    gevonden.persoon = mee.persoon;
  }

  const seizoen = await seizoenUitVerzoek(env.DB, new URL(request.url));
  if (!seizoen) return { fout: fout(409, 'er is geen actief seizoen ingesteld') };

  let rechten = await rechtenVoor(env.DB, gevonden.persoon.id, seizoen.code);

  // Een ander seizoen vragen kan enkel een beheerder (0.95.1). De app zelf doet het nergens. Wie vorig
  // jaar coach was, houdt zijn rechten van toen, en kwam met `?seizoen=` bij de ploeg van nu.
  if (new URL(request.url).searchParams.has('seizoen') && !rechten.mag('systeem.beheren') && !(await isHuidigSeizoen(env.DB, seizoen))) {
    return { fout: fout(403, 'een ander seizoen kan enkel een beheerder openen') };
  }

  // De platformbeheerder die mag meekijken (S32): met de ogen van wie het toestond, en
  // enkel kijken. De koppen hieronder tellen voor hem niet.
  if (meekijker) {
    if (route.enkelZelf || !magMeekijken(request.method, new URL(request.url).pathname)) return { fout: fout(403, 'je kijkt mee: dat kan je niet openen of wijzigen') };
    if (route.recht && !rechten.mag(route.recht, route.team ? route.team(request) : null)) return { fout: fout(403, 'geen recht op deze actie') };
    if (route.pad === '/api/mij') await logMeekijken(env, meekijker);
    return { ctx: { db: env.DB, env, request, persoon: gevonden.persoon, rechten, seizoen, als: { meekijker, tot: gevonden.persoon.meekijken_tot } } };
  }

  // Aanmelden als iemand anders (T12): vanaf hier is de gekozen persoon de
  // persoon van dit verzoek. Klopt er iets niet, dan weigeren en niet stil
  // verdergaan als de beheerder zelf.
  let persoon = gevonden.persoon;
  let als = null;
  const gekozen = request.headers.get('x-teamassist-als');
  if (gekozen) {
    const doel = await neemAan(env.DB, { beheerder: persoon, rechten, id: gekozen, seizoen: seizoen.code });
    if (!doel) return { fout: fout(403, 'kies opnieuw als wie je wil werken', { reden: 'als' }) };
    als = { beheerder: persoon };
    ({ persoon, rechten } = doel);
  }

  // De testrol. Drie voorwaarden, en alle drie moeten ze kloppen: de instelling
  // staat aan, de persoon is werkelijk beheerder, en er is een rol gevraagd.
  // De uitkomst is altijd de doorsnede met wat hij echt mag — de schakelaar kan
  // daardoor enkel wegnemen.
  const gevraagdeRol = request.headers.get('x-teamassist-rol');
  if (gevraagdeRol && !als) {
    const toegelaten = await instellingLezen(env.DB, 'testrol_toegelaten', '0');
    if (magTestrolGebruiken(rechten, toegelaten, gevraagdeRol)) {
      rechten = beperkTot(rechten, gevraagdeRol, request.headers.get('x-teamassist-team'));
    }
  }

  // Een route die een recht vraagt, wordt hier gecontroleerd en nergens anders.
  // De frontend verbergt knoppen voor het gemak; dit weigert de actie.
  if (route.recht && !rechten.mag(route.recht, route.team ? route.team(request) : null)) {
    return { fout: fout(403, 'geen recht op deze actie') };
  }

  if (!als) return { ctx: { db: env.DB, env, request, persoon, rechten, seizoen, als, sessie: gevonden.id, met: gevonden.email, meldt: gevonden.meldt } };

  if (route.enkelZelf) return { fout: fout(403, 'dat kan enkel als je onder je eigen naam werkt') };
  // Wat hij wijzigt, staat elders op naam van de gekozen persoon. Deze regel
  // zegt wie het werkelijk deed.
  if (request.method !== 'GET') {
    await logSchrijf(env.DB, {
      soort: 'beheer',
      wie: als.beheerder.id,
      wat: `gewijzigd als ${persoon.voornaam} ${persoon.achternaam}`.trim(),
      details: route.pad,
    });
  }
  // Via env en niet via ctx: wie een bericht verstuurt, heeft env nodig voor de
  // sleutels. Zo kan geen enkele weg naar verwittigen.js deze grens verliezen.
  return { ctx: { db: env.DB, env: { ...env, ALS_PERSOON: persoon.id }, request, persoon, rechten, seizoen, als } };
}

const MAX_PUBLIEK = 200_000;
// Dezelfde woorden als in public/js/api.js: zo kan de app er 'Opnieuw proberen' bij zetten (0.96.0).
const KAPOT = 'er ging iets mis aan onze kant; probeer het zo meteen opnieuw';
// Ruim genoeg voor het grootste ledenbestand of een stuk van een backup (0.96.0).
const MAX_AANGEMELD = 5_000_000;

/** `clubs`: enkel de tests geven een andere lijst mee. */
export const maakWorker = (clubs = CLUBS) => ({
  async fetch(request, omgeving, ctx) {
    const url = new URL(request.url);
    // Het platform hoort bij geen club, dus deze routes krijgen de hele omgeving.
    if (isPlatformpad(url.pathname)) {
      try {
        return beveilig(await platformVerzoek(request, omgeving, clubs));
      } catch (e) {
        console.error('platform', e);
        return beveilig(fout(500, KAPOT));
      }
    }
    // Vóór al de rest: welke club, en dus welke databank (S32). De bestanden van de app
    // geeft Cloudflare zelf, zonder dit te vragen: op een adres zonder club opent de app
    // dus wel, en zegt ze wat /api/config antwoordt.
    const club = clubVoorAdres(url.hostname, clubs);
    if (!club) return beveilig(geenClub(url, 'Op dit adres staat geen club.', 404));
    const env = omgevingVan(omgeving, club, clubs);
    if (!env.DB) return beveilig(geenClub(url, 'De databank van deze club is nog niet gekoppeld.', 503));

    // yoassist.org stuurt door naar de app (I1, Domein), behalve de agendafeed
    // en de externe API: een agenda-abonnement staat al in iemands agenda, en
    // niet elke agenda-app volgt een doorverwijzing.
    if (doorverwijzingVoor(url)) return Response.redirect(doorverwijzingVoor(url, await appAdres(env.DB)), 301);

    if (!url.pathname.startsWith('/api/')) {
      // Alles wat geen API is, is een statisch bestand.
      const bestand = await env.ASSETS.fetch(request);
      // Een verkeerd of oud adres gaf een lege witte pagina (S75, 0.97.0). Enkel voor wie een
      // pagina opent: een script of plaatje dat er niet is, krijgt gewoon zijn 404.
      if (bestand.status === 404 && request.method === 'GET' && (request.headers.get('accept') ?? '').includes('text/html')) {
        const pagina = await env.ASSETS.fetch(new Request(new URL('/404', url)));
        if (pagina.ok) return beveilig(new Response(pagina.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }));
      }
      return beveilig(bestand, { bewaren: true });
    }

    if (club.demo) {
      try {
        const antwoord = await demoPoort(request, env, url);
        if (antwoord) return beveilig(antwoord);
      } catch (e) {
        console.error('demo', e);
        return beveilig(fout(500, KAPOT));
      }
    }

    const route = zoekRoute(request.method, url.pathname);
    if (!route) return beveilig(fout(404, 'onbekende route'));

    try {
      // Een module die de club niet gebruikt (0.84.0), ook voor de publieke routes. De
      // rechten vallen al weg in rechten.js; dit is voor wat er geen vraagt.
      const module = moduleVanPad(route.pad.replace(/\/$/, ''));
      if (module && (await modulesUit(env.DB)).has(module)) return beveilig(fout(404, 'dit onderdeel staat uit', { reden: 'module' }));

      if (route.publiek) {
        // Wie niet aangemeld is, heeft nooit een groot verzoek nodig (0.93.0).
        const klein = await begrensd(request, MAX_PUBLIEK);
        if (!klein) return beveilig(fout(413, 'dat bestand is te groot'));
        return beveilig(await route.doe({ db: env.DB, env, request: klein, later: ctx?.waitUntil ? (werk) => ctx.waitUntil(werk) : null }));
      }

      const uitkomst = await bouwContext(request, env, route);
      // Pas na het nakijken van wie het is: van een vreemde lezen we niets.
      if (uitkomst.ctx) uitkomst.ctx.request = await begrensd(request, MAX_AANGEMELD);
      const antwoord = beveilig(uitkomst.fout ?? (uitkomst.ctx.request ? await route.doe(uitkomst.ctx) : fout(413, 'dat bestand is te groot')));
      // De termijn schuift op zolang iemand langskomt.
      if (uitkomst.koekje) antwoord.headers.append('set-cookie', uitkomst.koekje);
      return antwoord;
    } catch (e) {
      await logBegrensd(env.DB, {
        soort: 'fout',
        wat: `onverwachte fout op ${url.pathname}`,
        details: String(e && e.stack ? e.stack : e),
      });
      return beveilig(fout(500, KAPOT));
    }
  },

  // De woensdaglijst van de bond komt per mail binnen (Cloudflare Email
  // Routing, 0.34.0). Nooit gooien en nooit weigeren: een geweigerde mail
  // kaatst terug naar de bond of naar Gmail.
  async email(message, omgeving) {
    const club = clubVoorMail(message.to, clubs);
    if (club.demo) return;
    const env = omgevingVan(omgeving, club, clubs);
    try {
      // Zonder de module Youth officials heeft niemand iets aan de lijst.
      if ((await modulesUit(env.DB)).has('officials')) return;
      const raw = await new Response(message.raw).text();
      await ontvangMail({ db: env.DB, env }, raw, { naar: message.to });
    } catch (e) {
      await logBegrensd(env.DB, {
        soort: 'fout',
        wat: 'woensdaglijst: mail niet verwerkt',
        details: `${message.from}: ${String(e?.message || e)}`,
      });
    }
  },

  // Eén cron per uur; de planner beslist wat er op dit Brusselse uur moet
  // gebeuren. Zie klok.js voor waarom het zo en niet met zeven cron-expressies.
  async scheduled(event, omgeving, ctx) {
    const club = clubVoorCron(event.cron, clubs);
    if (!club) return;
    const env = omgevingVan(omgeving, club, clubs);
    const nu = new Date(event.scheduledTime);
    const uur = brusselUur(nu);
    const dag = brusselWeekdag(nu);
    const taken = takenVoorUur(uur, dag);

    ctx.waitUntil(voerHartslagUit(env.DB));
    // De demo doet enkel dit: geen enkele taak die iets ophaalt of verstuurt (S110).
    if (club.demo) return void ctx.waitUntil(demoNacht(env.DB, uur));
    if (taken.length) ctx.waitUntil(voerGeplandeTakenUit(taken, env.DB, env));
  },
});

export default maakWorker();
