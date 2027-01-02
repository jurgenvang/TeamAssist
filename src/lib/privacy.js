// De privacyverklaring (0.65.0).
//
// De tekst staat hier en niet in een vaste pagina: wie wat ziet en hoelang het
// blijft, komt uit inzage.js, dezelfde bron als *Wat bewaren we?*. Zo zegt de
// verklaring nooit iets anders dan de app doet.
//
// Ze is pas te lezen als een beheerder ze publiceert, en dat kan niet zonder
// contactadres. De tekst is een ontwerp tot het bestuur ze nalas.

import { instellingLezen } from '../routes/admin/instellingen.js';
import { GROEPEN } from './inzage.js';
import { WACHTRIJ_DAGEN } from './opkuis.js';
import { smsInstelling } from './smsdienst.js';
import { dagMaandTekst, OPKUIS_STANDAARD } from './seizoensgrens.js';

/** Wat elke groep van inzage.js inhoudt, en waarvoor ze dient. */
export const WAT_EN_WAAROM = {
  'Wie je bent': ['Naam, geboortedatum, lidnummer, e-mailadres, telefoon, adres en taal, of we foto\'s mogen gebruiken, en van een coach het trainersdiploma.', 'Weten wie lid is en je kunnen bereiken.'],
  Aanmelden: ['Je e-mailadres of gsm-nummer, en wanneer je je aanmeldde.', 'Je veilig laten aanmelden zonder wachtwoord.'],
  Bevestigd: ['Of je e-mailadres en je gsm-nummer bevestigd zijn, en wanneer.', 'Weten of we de juiste persoon bereiken.'],
  'Waar je aangemeld bent': ['Op welke toestellen je aangemeld bent, en wanneer je de app daar laatst gebruikte.', 'Je aangemeld houden, en je laten nakijken of het jouw toestellen zijn.'],
  Voorkeuren: ['Hoe je de app en je berichten wil.', 'De app laten werken zoals jij kiest.'],
  'Toestellen voor meldingen': ['Het soort toestel en het adres waar meldingen heen gaan.', 'Meldingen sturen, als je dat aanzet.'],
  Ploegen: ['In welke ploeg je speelt, per seizoen.', 'Trainingen en wedstrijden regelen.'],
  Rollen: ['Wat je in de club doet, zoals coach of beheerder. Ben je een aanspreekpunt van de club, dan ook hoe leden je bereiken.', 'Bepalen wat je in de app mag.'],
  Familie: ['Wie ouder is van wie, en de toestemming om mee te lezen.', 'Ouders laten antwoorden voor hun kind en berichten laten meelezen.'],
  Aanwezigheden: ['Of je komt, de reden als je niet komt, en of je er was.', 'De ploeg en de zaal regelen.'],
  'Langere afwezigheden': ['Van wanneer tot wanneer je er niet bent, met de reden.', 'Je trainingen en wedstrijden in één keer afzeggen.'],
  Selecties: ['Voor welke wedstrijden je geselecteerd bent.', 'De ploeg samenstellen.'],
  'Taken bij een wedstrijd': ['Of je tijdopnemer, 24 seconden, aantekenaar of ploegafgevaardigde bent. Je ploeg ziet je naam.', 'Wedstrijden laten doorgaan.'],
  Vervoer: ['Of je naar een uitwedstrijd rijdt, met hoeveel plaatsen, en wie er meerijdt.', 'Ouders samen laten rijden.'],
  'Vervoer in het gezin': ['Hoe je naar een training of wedstrijd gaat en terugkomt, en welke ouder rijdt. Koos je een bus: ook je halte en het uur.', 'Binnen het gezin afspreken hoe je gaat en wie rijdt.'],
  Activiteiten: ['Of je naar een activiteit van de club of je ploeg komt.', 'Weten voor hoeveel mensen we iets organiseren.'],
  Berichten: ['De berichten die de app je stuurde.', 'Je op de hoogte houden, en ze later kunnen nalezen.'],
  'Wat je aan je ploeg schreef': ['Berichten en nota\'s die je als begeleider schreef.', 'Ze nalezen en opnieuw gebruiken.'],
  'Ploeg van volgend seizoen': ['In welke ploeg je volgend seizoen zou spelen.', 'Het nieuwe seizoen voorbereiden.'],
  'Blijf je volgend seizoen?': ['Of je volgend seizoen blijft, stopt of het nog niet weet, als speler of als coach.', 'Weten hoeveel ploegen we kunnen maken.'],
  'Vragen aan de club': ['Wat je aan de club vroeg, en het antwoord.', 'Je antwoorden, en weten dat het gebeurd is.'],
  'Face ID of vingerafdruk': ['Een sleutel waarmee je toestel bewijst dat jij het bent. Je gezicht of vingerafdruk zelf komt nooit bij ons.', 'Je laten aanmelden zonder mail.'],
  'Meldingen over de app': ['Wat niet werkt of beter kan volgens jou, met het scherm, je toestel en je rol.', 'De app verbeteren en je laten weten wat ermee gebeurt.'],
  'Mijn club': ['Welke andere ploegen je volgt.', 'Je hun kalender tonen.'],
  'Fluiten: beschikbaar': ['Wanneer je kan fluiten.', 'Scheidsrechters vinden.'],
  'Fluiten: aangeduid': ['Welke wedstrijden je fluit.', 'Scheidsrechters aanduiden.'],
  'Begeleiden als mentor': ['Waar je een official kan begeleiden, en waar je dat doet.', 'Mentors aanduiden.'],
  Vergoedingen: ['Wat je als scheidsrechter kreeg.', 'Je uitbetalen en de boekhouding.'],
  'Vergoeding als coach': ['Wat je als coach krijgt, volgens je functie en je diploma.', 'Je uitbetalen en de boekhouding.'],
  Lidgeld: ['Hoeveel lidgeld je moet betalen, en wat je wanneer betaalde. Nooit je rekeningnummer, en ook niet waarom een bedrag anders is.', 'Weten wie betaalde, en je tonen hoe je betaalt.'],
  'Account van Basketbal Vlaanderen': ['Je gebruikersnaam en wachtwoord bij de bond, versleuteld. Enkel als je ze zelf invult.', 'In jouw naam opvragen wat de bond aan jou toont.'],
  Logboek: ['Wat je in de app wijzigde, en wanneer.', 'Fouten en misbruik kunnen nagaan.'],
};

/** De hele verklaring, als titels en tekst. `gegevens` is de tabel. */
export function verklaring({ club, zetel, contact, opkuisdag, externVoluit = false, platform = false, supabase = false, nacht = false, delijn = false, sms = '' }) {
  const naam = club || 'De club';
  const adres = contact || '(nog in te vullen)';
  return {
    delen: [
      {
        titel: 'Kort',
        lijst: [
          'We gebruiken je gegevens enkel om de club te laten werken: trainingen, wedstrijden en scheidsrechters.',
          'We verkopen niets, tonen geen reclame en volgen je niet op andere websites.',
          'In de app zie je bij „Mijn gegevens” alles wat we over je bewaren, en kan je het downloaden.',
        ],
      },
      {
        titel: 'Wie is verantwoordelijk',
        tekst: [
          `${naam}${zetel ? `, ${zetel},` : ''} beslist wat er met je gegevens in TeamAssist gebeurt en is daarvoor verantwoordelijk.`,
          `Vragen? Mail naar ${adres}.`,
        ],
      },
      {
        titel: 'Waar we je gegevens halen',
        lijst: [
          'Van jezelf, of van je ouder of voogd.',
          'Van de club, bij je inschrijving.',
          'Van Basketbal Vlaanderen: je naam, lidnummer, geboortedatum, ploeg, en de wedstrijden die je speelt of fluit.',
        ],
      },
      { titel: 'Wat we bewaren, waarom, wie het ziet en hoelang', gegevens: true, tekst: [
        `Meldt iemand zich aan met een e-mailadres dat we niet kennen, of vraagt iemand hulp bij het aanmelden, dan bewaren we dat adres, en de naam als die ingevuld is, tot ${WACHTRIJ_DAGEN} dagen na de laatste poging. ` +
          'Van scheidsrechters die geen lid zijn, bewaren we enkel de naam bij hun wedstrijd, zoals de bond die doorgeeft.',
        'De beheerders van de app kunnen ook rechtstreeks aan de databank, om problemen op te lossen.',
        'In een herinnering per mail staan knoppen om te antwoorden zonder aan te melden. Wie die mail heeft, kan ze gebruiken tot de antwoordtermijn voorbij is.',
        'Moeten we iets herstellen, dan gebruiken we een reservekopie. Wie intussen gewist is, zetten we daarbij niet terug. Daarvoor houden we enkel een intern nummer bij, zonder naam. In een oude reservekopie zelf kunnen nog gegevens staan die in de app al weg zijn.',
        ...(nacht ? ['Elke nacht maakt de app een versleutelde reservekopie, bij Cloudflare. Enkel de club kan ze openen. Na dertig dagen wordt ze gewist.'] : []),
        `De website van de club kan bij de app opvragen wie welke wedstrijd fluit, met ${externVoluit ? 'de volledige naam' : 'enkel de initialen'}.`,
      ] },
      {
        titel: 'Waarom we dat mogen',
        lijst: [
          'Omdat je lid bent, of voor de club werkt: zonder je naam, ploeg en aanwezigheid kunnen we geen training of wedstrijd regelen.',
          'Omdat de club er een gerechtvaardigd belang bij heeft: het logboek, de beveiliging en de planning van scheidsrechters.',
          'Omdat de wet het vraagt: de boekhouding van de vergoedingen.',
          'Omdat je het zelf kiest: meldingen op je toestel, en laten weten dat je ziek of gekwetst bent.',
        ],
      },
      {
        titel: 'Ziek of gekwetst',
        tekst: [
          'Dat zijn gegevens over je gezondheid. Je hoeft ze niet te geven: kies „andere reden”, en laat de toelichting leeg.',
          `Geef je ze wel, dan zien enkel de begeleiding van je ploeg en de beheerders ze. We wissen ze op ${opkuisdag} na het seizoen. Wil je ze vroeger weg, vraag het ons.`,
        ],
      },
      {
        titel: 'Kinderen',
        tekst: [
          'Ouders of voogden kunnen de gegevens van hun minderjarig kind bekijken en aanpassen, en antwoorden in zijn plaats.',
          'Of ouders de berichten van hun kind meelezen, hangt af van zijn leeftijd en van wat jullie samen in de app kiezen.',
        ],
      },
      {
        titel: 'Wie ons helpt',
        tekst: ['Deze bedrijven verwerken gegevens in onze opdracht:'],
        lijst: [
          'Cloudflare: de app en de databank.',
          ...(supabase ? ['Supabase: daar liep het aanmelden vroeger. Er staat enkel nog je e-mailadres en wanneer je je aanmeldde, tot we dat project sluiten.'] : []),
          'Resend: het versturen van mails, ook die met je aanmeldcode.',
          ...(sms ? [`${sms}: het versturen van een code per sms. Ze krijgt enkel je nummer en de code.`] : []),
          ...(platform ? ['De beheerder van het platform TeamAssist, dat meerdere clubs delen. Die ziet geen leden, tenzij de club dat tijdelijk toelaat om te helpen.'] : []),
        ],
        slot: [...(delijn ? ['Kiest een gezin een bus naar de training, dan vraagt de app aan De Lijn de uren van die halte. Je naam gaat daar niet bij.'] : []), 'Zet je meldingen aan, dan gaan die via de maker van je toestel of browser, zoals Apple, Google of Mozilla. De inhoud is versleuteld.', 'Een deel van deze bedrijven is Amerikaans. Gaan er gegevens buiten de Europese Unie, dan enkel met de waarborgen die de wet vraagt.'],
      },
      {
        titel: 'Cookies',
        tekst: ['De app zet één cookie, om je aangemeld te houden. Je keuzes, zoals de donkere modus, blijven op je toestel. Ook je agenda en, als coach, de aanwezigheden van je ploeg blijven daar hoogstens zeven dagen staan, zodat de app zonder internet werkt. Afmelden wist dat. Het e-mailadres waarmee je je aanmeldt, blijft op dat toestel als suggestie tot je het op het aanmeldscherm weghaalt. Er zijn geen cookies voor reclame of statistieken, en dus ook geen melding daarover. Het logo van de club haalt je toestel op bij Basketbal Vlaanderen.'],
      },
      {
        titel: 'Je rechten',
        tekst: ['Je mag je gegevens inkijken, verbeteren, laten wissen en meenemen. Je mag ook vragen om ze minder te gebruiken, je verzetten tegen het gebruik, en een toestemming weer intrekken.'],
        lijst: [
          'In de app, onder je naam bij „Mijn gegevens”: aanpassen, alles zien, downloaden, of vragen om iets te verbeteren of te wissen.',
          `Per mail: ${adres}. Je krijgt binnen een maand antwoord.`,
        ],
        slot: ['Niet tevreden met ons antwoord? Dan kan je een klacht indienen bij de Gegevensbeschermingsautoriteit, Drukpersstraat 35, 1000 Brussel, gegevensbeschermingsautoriteit.be.'],
      },
    ],
    gegevens: GROEPEN.map((g) => {
      const [wat, waarom] = WAT_EN_WAAROM[g.naam];
      return { naam: g.naam, wat, waarom, wie: g.wie, hoelang: g.hoelang.replace('{opkuis}', opkuisdag) };
    }),
  };
}

/** De verklaring met de instellingen van de club, en of ze te lezen mag zijn. */
export async function privacyVan(db, env = null) {
  const lees = (sleutel) => instellingLezen(db, sleutel, '');
  const [club, zetel, contact, aan, dag, extern] = await Promise.all([
    lees('clubnaam'), lees('privacy_zetel'), lees('privacy_contact'), lees('privacy_gepubliceerd'),
    instellingLezen(db, 'opkuis_vorig_seizoen', OPKUIS_STANDAARD), lees('extern_namen'),
  ]);
  const sinds = aan === '1'
    ? await db.prepare(`SELECT date(gewijzigd) AS dag FROM instellingen WHERE sleutel = 'privacy_gepubliceerd'`).first('dag')
    : null;
  return { gepubliceerd: aan === '1' && contact !== '', contact, sinds, ...verklaring({ club, zetel, contact, opkuisdag: dagMaandTekst(dag), externVoluit: extern === 'volledig', platform: Boolean(env?.PLATFORM), delijn: Boolean(env?.DELIJN_SLEUTEL), supabase: Boolean(env?.SUPABASE_URL), nacht: Boolean(env?.NACHTBACKUP), sms: { spryng: 'Spryng', brevo: 'Brevo' }[(await smsInstelling(db, env))?.dienst] ?? '' }) };
}
