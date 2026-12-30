// Welke automatische taak op welk Brussels uur moet lopen.
//
// Zuivere functie, geen databank- of netwerktoegang — dat maakt haar zonder
// mocks te testen. Dezelfde reden als bij brusselUur() zelf: één taak per uur
// die zelf beslist, in plaats van cron-expressies die tweemaal per jaar een
// uur zouden verschuiven met de zomertijd.

/**
 * @param {number} uur   Brussels uur, 0-23 (zie klok.js, brusselUur())
 * @param {number} dag   ISO-weekdag, 1 (maandag) - 7 (zondag) (brusselWeekdag())
 * @returns {string[]}   namen van de taken die dit uur moeten lopen, kan leeg zijn
 */
export function takenVoorUur(uur, dag) {
  const taken = [];

  // Opruiming (T15): elke dag, op het rustigste uur — vóór ploegen/leden (3
  // uur). Geen enkele van de vier onderdelen (logboek,
  // taak_runs, berichten, inactieve personen) is tijdsgevoelig genoeg om
  // vaker te moeten lopen.
  if (uur === 2) taken.push('opkuis');

  // De nachtelijke backup (0.88.0), in stukken: wat om 1 uur niet klaar raakt, gaat om 2,
  // 4 en 5 uur verder. Oproepen naar R2 tellen niet mee bij de vijftig naar buiten.
  if ([1, 2, 4, 5].includes(uur)) taken.push('nachtbackup');
  // Accounts bij Supabase van wie gewist is (0.88.0), in een uur met weinig oproepen.
  if (uur === 14) taken.push('accounts');

  // Wedstrijden: het meest tijdsgevoelig, want een wijziging triggert een
  // echte mail (verwittig(), sinds 0.18.0). Vier keer per dag, zoals YOAssist.
  if ([0, 6, 12, 18].includes(uur)) taken.push('wedstrijden');
  // Meteen erna, in dezelfde ronde: de rijen van de gevolgde ploegen staan er
  // dan al (0.33.0, module Officials).
  if ([0, 6, 12, 18].includes(uur)) taken.push('officials');

  // Langere afwezigheden (0.72.0): elk uur, want er komen altijd trainingen en
  // wedstrijden bij. Na de wedstrijden van deze ronde en voor de herinnering van
  // 19 uur, zodat wie met vakantie is geen vraag krijgt.
  taken.push('afwezigheden');

  // Ploegen en leden wijzigen veel trager dan de kalender — één keer per dag
  // volstaat. Op een rustig uur.
  if (uur === 3) taken.push('teams', 'leden');

  // Vakanties, examens en feestdagen wijzigen zelden binnen een schooljaar.
  // Wekelijks, maandagochtend, ruim vóór de woensdagse trainingen.
  if (uur === 5 && dag === 1) taken.push('periodes');

  // De woensdagregel van de officials (0.34.0, uit YOAssist): woensdag om 14
  // uur de lijst van de bond verwerken, om 20 uur terugvallen op de API als
  // ze er dan nog niet is. Elke avond om 20 uur daarna de avondcontrole.
  if (uur === 14 && dag === 3) taken.push('woensdagregel');
  if (uur === 20 && dag === 3) taken.push('woensdag-terugval');
  if (uur === 20) taken.push('avondcontrole');

  // Herinneringen aan wie aangeduid is (0.35.0): 's avonds voor morgen, 's
  // ochtends voor vandaag. Maandag 8 uur het overzicht voor de beheerders.
  if (uur === 19) taken.push('herinnering-avond');
  // Wie nog niet zei of hij komt (0.56.0), voor ploegen die dat aanzetten.
  if (uur === 19) taken.push('herinnering-opgave');
  if (uur === 7) taken.push('herinnering-ochtend');
  if (uur === 8 && dag === 1) taken.push('weekoverzicht');

  // Mails die op de daggrens wachten (0.69.0). Niet 's nachts: dan maakt een
  // melding van je mailprogramma je wakker. En niet om 21 uur: dan gebruikt de
  // bond bijna alle oproepen die een Worker mag doen.
  if (uur >= 7 && uur <= 20) taken.push('mails');

  // De rangschikkingen (0.88.0), in uren met weinig andere oproepen, en in het
  // weekend ook 's avonds: dan staan de meeste uitslagen er.
  if (uur === 9 || uur === 16 || (uur === 20 && dag >= 6)) taken.push('standen');

  // Een thuiswedstrijd op het uur van een training (0.88.0): na de wedstrijden van 6
  // uur, en niet 's nachts, want er volgt een bericht.
  if (uur === 8) taken.push('botsingen');

  // Is het seizoen voorbij en het nieuwe niet gestart (0.67.0)?
  if (uur === 9 && dag === 1) taken.push('seizoen');

  // Antwoordt de bond nog zoals verwacht (0.73.0)? Overdag: er volgt soms een mail.
  if (uur === 10) taken.push('bondcontrole');

  // De rijtijd naar nieuwe zalen (0.82.0). Verspreid over de dag, telkens een
  // tiental: een Worker mag maar vijftig oproepen doen, en een verse installatie
  // heeft er meer dan zestig nodig.
  if ([11, 13, 15, 17].includes(uur)) taken.push('reistijden');

  // Wie nog niet zei of hij volgend seizoen blijft (S77, 0.99.0). Niet samen met de
  // herinneringen van 19 uur: elk verstuurt tot 25 meldingen, en een Worker mag maar 50 oproepen doen.
  if (uur === 17) taken.push('herinnering-blijven');

  // Regio (0.37.0): elke ochtend om 5 uur, los van de hoofdcyclus.
  if (uur === 5) taken.push('regio');
  // De eigen aanduidingen van de bond (0.50.0): 45 clubs per keer, in de uren
  // waarin verder enkel de opkuis loopt. Samen 270 per nacht, voor
  // ongeveer 250 clubs.
  if ([21, 22, 23, 1, 2, 4].includes(uur)) taken.push('bond');
  // PV's en coaches bij te weinig scheidsrechters: woensdag na de terugval van
  // de woensdagregel, en donderdag opnieuw als het dan nog niet gelukt is.
  if (uur === 20 && dag === 3) taken.push('ploegen-woensdag');
  if (uur === 20 && dag === 4) taken.push('ploegen-donderdag');

  return taken;
}
