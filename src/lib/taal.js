// De standaardtaal van de club (S99, 0.102.0): een instelling, en Nederlands zolang niemand iets koos.
//
// Ze geldt voor het aanmeldscherm, voor wie er nieuw bij komt en voor wie zich nog nooit
// aanmeldde. Wie de app al gebruikt, houdt zijn taal: die kan hij zelf gekozen hebben, en of
// dat zo is, staat nergens.

/** In een INSERT INTO personen: de taal die een nieuwe persoon krijgt. */
export const TAAL_VAN_DE_CLUB = `coalesce((SELECT waarde FROM instellingen WHERE sleutel = 'standaardtaal'), 'nl')`;

/** Wie nog op de vorige standaard staat en nooit aanmeldde, gaat mee. Een andere taal zette een beheerder op de fiche. */
export const taalMeenemen = async (db, van, naar) =>
  (await db
    .prepare(`UPDATE personen SET taal = ?2, gewijzigd = datetime('now') WHERE taal = ?1 AND ?1 <> ?2 AND is_testpersoon = 0
                AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.persoon_id = personen.id)`)
    .bind(van, naar)
    .run()).meta?.changes ?? 0;
