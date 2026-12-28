// Wie is deze club? Uit haar eigen databank, nooit met een club uit de code als
// terugval: die zou de ploegen of de naam van een andere club tonen (S32, 0.85.0).

const lees = (db, sleutel) => db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(sleutel).first('waarde');

/** Het clubnummer bij de bond. Gooit als het er niet is: zonder kan er niets opgehaald worden. */
export async function clubGuid(db) {
  const waarde = String((await lees(db, 'club_guid')) ?? '').trim();
  if (!waarde) throw new Error('het clubnummer bij de bond is niet ingevuld (Configuratie, Instellingen)');
  return waarde;
}

const POSTBUS = 'noreply@clubassist.org';

/** De afzender van de mails: wat ingesteld is, en anders de naam van de club. */
export async function mailAfzender(db) {
  const gekozen = await lees(db, 'mail_afzender');
  if (gekozen) return gekozen;
  // Tekens die in een afzender iets betekenen, zouden de mail doen weigeren.
  const naam = String((await lees(db, 'clubnaam')) ?? '').replace(/[<>"@,;:\\\r\n]/g, ' ').replace(/\s+/g, ' ').trim();
  return `${naam || 'TeamAssist'} <${POSTBUS}>`;
}
