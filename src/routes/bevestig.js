// Je e-mailadres of je gsm-nummer bevestigen (S104, 0.108.0). Zie src/lib/contactbewijs.js.
//
// Het adres: met de link uit de mail, zonder aan te melden. De link meldt niemand aan. Hij komt in de
// body en nooit in het adres, en bekijken en antwoorden zijn twee stappen: een mailscanner die elke
// link opent, antwoordt dus nooit in iemands plaats.
//
// Het nummer: aangemeld, met een code per sms, bij Mijn gegevens.

import { fout, json, leesJson } from '../lib/http.js';
import { bevestigd, standVan } from '../lib/contactbewijs.js';
import { gsmNummer, gsmTekst } from '../lib/gsm.js';
import { keurGsmcode, neemGsmcode } from '../lib/gsmcodes.js';
import { logSchrijf } from '../lib/logboek.js';
import { enigeBeheerder } from '../lib/persoonwijzigen.js';
import { afdruk, nieuwGeheim, sluitSessies } from '../lib/sessies.js';
import { smsInstelling } from '../lib/smsdienst.js';
import { TAAL_GEKEND } from '../lib/taal.js';
import { stuurSmscode } from './aanmeldsms.js';

const WEG = 'Deze link werkt niet meer, of je antwoordde al. Je hoeft niets te doen.';
/** De link in een mail naar het testadres: toont de pagina, en bewaart niets. */
export const PROEF = 'proef';

async function leesVraag(db, link) {
  const club = (await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'clubnaam'`).first('waarde')) ?? '';
  if (link === PROEF) return { proef: true, club, voornaam: '', taal: null };
  if (typeof link !== 'string' || !link || link.length > 200) return null;
  const rij = await db
    .prepare(
      `SELECT p.id, p.voornaam, p.taal, ${TAAL_GEKEND} AS taal_gekend, c.waarde, c.link_hash FROM contactbewijzen c
         JOIN personen p ON p.id = c.persoon_id AND p.actief = 1 AND lower(p.email) = c.waarde
        WHERE c.link_hash = ? AND c.soort = 'email' AND c.stand = 'gevraagd' AND c.geldig_tot > datetime('now')`
    )
    .bind(await afdruk(link))
    .first();
  return rij && { ...rij, club };
}

/** POST /api/bevestig/bekijken  { link } — enkel de club en de voornaam: misschien leest een ander dit. */
export async function bevestigBekijken({ db, request }) {
  const v = await leesVraag(db, (await leesJson(request))?.link);
  if (!v) return fout(404, WEG);
  return json({ voornaam: v.voornaam, club: v.club, taal: v.taal_gekend ? v.taal : null, proef: Boolean(v.proef) });
}

/** POST /api/bevestig  { link, antwoord: 'ja' | 'nee' } */
export async function bevestigAntwoord({ db, request }) {
  const body = (await leesJson(request)) ?? {};
  if (!['ja', 'nee'].includes(body.antwoord)) return fout(400, 'kies een antwoord');
  const v = await leesVraag(db, body.link);
  if (!v) return fout(404, WEG);
  if (v.proef) return json({ antwoord: body.antwoord, proef: true });

  // Zonder adres raakt de enige beheerder niet meer binnen, en kan niemand het nog rechtzetten.
  if (body.antwoord === 'nee' && (await enigeBeheerder(db)) === v.id) return fout(409, 'dat kan hier niet. Laat het weten aan de club');

  const uit = await db
    .prepare(`UPDATE contactbewijzen SET stand = ?1, beantwoord_op = datetime('now'), link_hash = NULL, geldig_tot = NULL WHERE link_hash = ?2 AND stand = 'gevraagd'`)
    .bind(body.antwoord, v.link_hash)
    .run();
  if (!uit.meta.changes) return fout(404, WEG);
  if (body.antwoord === 'nee') {
    // Van wie het wel is, weten we niet. Dus gaat er vanaf nu niets meer naartoe, en opent het niets meer.
    await db.batch([
      db.prepare(`UPDATE personen SET email = NULL, gewijzigd = datetime('now') WHERE id = ? AND lower(email) = ?`).bind(v.id, v.waarde),
      db.prepare(`DELETE FROM aanmeldcodes WHERE email = ?`).bind(v.waarde),
      db.prepare(`DELETE FROM mail_wachtrij WHERE persoon_id = ? OR email = ?`).bind(v.id, v.waarde),
      db.prepare(`DELETE FROM passkeys WHERE persoon_id = ? AND email = ?`).bind(v.id, v.waarde),
    ]);
    await sluitSessies(db, 'persoon_id = ? AND email = ?', v.id, v.waarde);
  }
  await logSchrijf(db, { soort: 'aanmelding', wie: v.id, wat: body.antwoord === 'ja' ? 'e-mailadres bevestigd' : 'e-mailadres is niet van deze persoon', afgehandeld: body.antwoord === 'ja' ? 1 : 0 });
  return json({ antwoord: body.antwoord });
}

const WAAROM = {
  net: [429, 'er vertrok net al een sms; wacht een minuut'],
  'te veel': [429, 'dat waren al veel sms\'en; probeer het morgen opnieuw'],
  vol: [429, 'vandaag vertrekken er geen sms\'en meer; probeer het morgen opnieuw'],
  mislukt: [502, 'de sms kon niet vertrekken; probeer het straks opnieuw'],
};

/** POST /api/mij/gsm/code — een code naar het nummer dat op je fiche staat. */
export async function gsmCode(ctx) {
  const { db, env, persoon } = ctx;
  const instelling = await smsInstelling(db, env);
  if (!instelling) return fout(404, 'een nummer bevestigen staat niet aan');
  const gsm = gsmNummer(persoon.tel_gsm);
  if (!gsm) return fout(400, 'vul eerst je gsm-nummer in');
  if ((await standVan(db, persoon)).gsm?.stand === 'ja') return fout(409, 'je nummer is al bevestigd');
  const poging = nieuwGeheim(16);
  const mis = await stuurSmscode(ctx, instelling, { gsm, wie: persoon.id, taal: persoon.taal, doel: 'bevestigen', persoonId: persoon.id, poging });
  return mis ? fout(...WAAROM[mis]) : json({ ok: true, poging });
}

/** POST /api/mij/gsm  { code, pogingen } */
export async function gsmBevestigen({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const code = await keurGsmcode(db, { code: body.code, pogingen: body.pogingen, doel: 'bevestigen', persoonId: persoon.id });
  // Wijzigde hij intussen zijn nummer, dan zegt deze code niets over het nieuwe.
  if (!code || code.gsm !== gsmNummer(persoon.tel_gsm) || !(await neemGsmcode(db, code.id))) return fout(400, 'die code klopt niet, of ze is niet meer geldig');
  await db.batch([bevestigd(db, persoon.id, 'gsm', code.gsm), db.prepare(`UPDATE personen SET tel_gsm = ? WHERE id = ?`).bind(gsmTekst(code.gsm), persoon.id)]);
  await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: 'gsm-nummer bevestigd' });
  return json({ ok: true });
}
