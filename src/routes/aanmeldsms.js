// Een code per sms vragen, om je aan te melden (S123, 0.108.0).
//
// Bedoeld voor de eerste keer, voor wie geen e-mailadres bij de club heeft of er niet aan kan. Wie er
// een sms krijgt, staat in lib/gsmcodes.js.
//
// Zoals bij de mail (aanmeldlink.js) is het antwoord altijd hetzelfde, en wacht het nergens op:
// anders zoekt iemand hier uit welk nummer bij welke club hoort.

import { fout, json, leesJson } from '../lib/http.js';
import { smsTekst } from '../lib/drietalig.js';
import { gsmNummer } from '../lib/gsm.js';
import { maakGsmcode, vergeetGsmcode, wieMetGsm } from '../lib/gsmcodes.js';
import { logBegrensd, logSchrijf } from '../lib/logboek.js';
import { eigenHerkomst, nieuwGeheim } from '../lib/sessies.js';
import { SMSREGEL, smsInstelling, stuurSms } from '../lib/smsdienst.js';

// Elke sms kost geld, en een ander kan ze vragen voor jouw nummer.
export const SMS_PER_UUR = 3;
export const SMS_PER_DAG = 5;

/**
 * Verstuurt een code naar `gsm`. Geeft null, of waarom niet: 'net', 'te veel', 'vol' of 'mislukt'.
 * `wie`: bij wie ze in het logboek komt, want daar tellen we.
 */
export async function stuurSmscode(ctx, instelling, { gsm, wie, taal, doel, persoonId = null, poging }) {
  const { db, env } = ctx;
  const al = await db
    .prepare(
      `SELECT count(*) AS club, coalesce(sum(wie = ?1), 0) AS dag, coalesce(sum(wie = ?1 AND tijdstip > datetime('now', '-1 hour')), 0) AS uur
         FROM logboek WHERE wat = ?2 AND tijdstip > datetime('now', '-1 day')`
    )
    .bind(wie, SMSREGEL)
    .first();
  if (al.club >= instelling.per_dag) {
    await logBegrensd(db, { soort: 'fout', wat: "het aantal sms'en voor vandaag is op", details: `${instelling.per_dag} per dag, bij de technische instellingen te wijzigen` });
    return 'vol';
  }
  if (al.uur >= SMS_PER_UUR || al.dag >= SMS_PER_DAG) return 'te veel';
  const code = await maakGsmcode(db, { gsm, doel, persoonId, poging });
  if (!code) return 'net';
  // Eerst noteren: zonder regel telt de grens niet, en dan vertrekt er niets.
  if (!(await logSchrijf(db, { soort: 'aanmelding', wie, wat: SMSREGEL }))) {
    await vergeetGsmcode(db, poging);
    return 'mislukt';
  }
  try {
    const club = await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'clubnaam'`).first('waarde');
    await stuurSms(env, instelling, { naar: gsm, tekst: smsTekst(code, club, taal) });
    return null;
  } catch (e) {
    await vergeetGsmcode(db, poging);
    await logSchrijf(db, { soort: 'fout', wie, wat: 'sms niet verstuurd', details: String(e?.message ?? e), afgehandeld: 0 });
    return 'mislukt';
  }
}

/** POST /api/aanmeldsms  { gsm } */
export async function aanmeldsms(ctx) {
  const { db, env, request, later } = ctx;
  if (!eigenHerkomst(request)) return fout(403, 'dat kan enkel vanuit de app zelf');
  const instelling = await smsInstelling(db, env);
  if (!instelling) return fout(404, 'aanmelden met een sms staat niet aan');
  const gsm = gsmNummer((await leesJson(request))?.gsm);
  if (!gsm) return fout(400, 'dat is geen gsm-nummer');
  const poging = nieuwGeheim(16);
  const werk = async () => {
    const { mensen } = await wieMetGsm(db, gsm);
    if (!mensen.length) return logBegrensd(db, { soort: 'aanmelding', wat: 'sms gevraagd voor een nummer dat er geen krijgt' });
    // Delen ze een nummer, dan telt de grens voor het nummer: bij de eerste van hen, altijd dezelfde.
    const wie = mensen.map((m) => m.id).sort()[0];
    const taal = mensen.every((m) => m.taal_gekend && m.taal === mensen[0].taal) ? mensen[0].taal : null;
    return stuurSmscode(ctx, instelling, { gsm, wie, taal, doel: 'aanmelden', poging });
  };
  if (later) later(werk().catch((e) => logBegrensd(db, { soort: 'fout', wat: 'sms niet verstuurd', details: String(e?.message ?? e) })));
  else await werk();
  return json({ boodschap: 'Hoort dat nummer bij iemand van de club, dan is er een code onderweg.', poging });
}
