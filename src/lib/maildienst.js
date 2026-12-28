// De daggrens van de mails (0.69.0).
//
// Het gratis plan van Resend laat honderd mails per dag toe, voor alles samen:
// ook de aanmeldcodes, die Supabase langs dezelfde weg verstuurt. Zonder grens in
// de app kan één avond herinneringen de afgelasting van morgen tegenhouden, en
// iedereen buitensluiten die zich wil aanmelden.
//
// Drie delen: gewone berichten tot 60 % van de grens, dringende tot 90 %, en de
// laatste 10 % blijft voor aanmeldcodes. Wat er niet meer bij kan, gaat in
// `mail_wachtrij` en vertrekt later (verstuurWachtrij, elk uur overdag), tenzij het
// dan geen zin meer heeft.
//
// Geteld over de laatste 24 uur. De documentatie van Resend zegt nu eens dat de
// teller om middernacht UTC herbegint, dan weer dat hij over 24 uur loopt; 24 uur is
// in beide gevallen veilig.
//
// Enkel verwittigen.js en geplandetaken.js roepen dit aan.

import { mailAfzender } from './club.js';
import { techniekbeheerders } from './techniek.js';
import { verstuurMail, verstuurMailBatch } from './mailer.js';
import { logSchrijf } from './logboek.js';

export const DAGGRENS_STANDAARD = 100;
export const DEEL_GEWOON = 0.6;
export const DEEL_DRINGEND = 0.9;
const GELDIG_DAGEN = 3;
const LOS_PER_RONDE = 10;
export const GRENS_LOGREGEL = 'daggrens van de mails bereikt: gewone berichten wachten';

/** Wat niet kan wachten. De rest zijn herinneringen, overzichten, nieuws en de welkomstmail. */
export const DRINGEND = ['training', 'wedstrijd', 'selectie', 'taak', 'systeem'];

const UUR = `strftime('%Y-%m-%dT%H', 'now')`;
const GEBRUIKT = `(SELECT coalesce(sum(aantal), 0) FROM mail_teller WHERE uur >= strftime('%Y-%m-%dT%H', 'now', '-24 hours'))`;
const GRENS = `coalesce((SELECT CAST(waarde AS INTEGER) FROM instellingen WHERE sleutel = 'mail_daggrens' AND waarde <> ''), ${DAGGRENS_STANDAARD})`;

/**
 * Waar geteld wordt. Alle clubs versturen langs hetzelfde account bij Resend, dus met
 * een platform tellen ze samen, met de grens die daar staat (0.86.0). De wachtrij blijft
 * bij de club: daar staan adressen in.
 */
const teller = (db, env) => env?.PLATFORM ?? db;

/** Een moment zoals SQLite het schrijft. */
export const alsTijd = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

/**
 * Tot wanneer een bericht over een activiteit zin heeft: tot ze begint, en
 * hoogstens drie dagen. Brussel loopt één of twee uur voor op UTC; twee uur
 * aftrekken is dus nooit te laat.
 */
export function totActiviteit(datum, begin) {
  const start = new Date(new Date(`${datum}T${begin || '12:00'}:00Z`).getTime() - 2 * 3600000);
  const drieDagen = new Date(Date.now() + GELDIG_DAGEN * 86400000);
  return alsTijd(start < drieDagen ? start : drieDagen);
}

export async function mailstand(db, env = null) {
  const r = await teller(db, env).prepare(`SELECT ${GRENS} AS grens, ${GEBRUIKT} AS gebruikt`).first();
  return { ...r, gewoon: Math.floor(r.grens * DEEL_GEWOON), dringend: Math.floor(r.grens * DEEL_DRINGEND) };
}

/** Neemt `n` plaatsen in, of geen enkele. In één opdracht: twee verzoeken tegelijk gaan er dus niet samen over. */
async function neemPlaats(db, n, deel) {
  const uit = await db
    .prepare(
      `INSERT INTO mail_teller (uur, aantal) SELECT ${UUR}, ?1 WHERE ${GEBRUIKT} + ?1 <= ${GRENS} * ?2
       ON CONFLICT (uur) DO UPDATE SET aantal = aantal + excluded.aantal`
    )
    .bind(n, deel)
    .run();
  return (uit.meta?.changes ?? 0) > 0;
}

const tel = (db, n) =>
  db.prepare(`INSERT INTO mail_teller (uur, aantal) VALUES (${UUR}, ?) ON CONFLICT (uur) DO UPDATE SET aantal = aantal + excluded.aantal`).bind(n).run();

/** Resend zegt op het gratis plan hoeveel er al weg zijn, ook de aanmeldcodes. Is dat meer dan wij telden, dan telt dat. */
async function stelBij(db, antwoord) {
  if (!antwoord?.gebruikt) return;
  await db
    .prepare(
      `INSERT INTO mail_teller (uur, aantal) SELECT ${UUR}, ?1 - ${GEBRUIKT} WHERE ?1 > ${GEBRUIKT}
       ON CONFLICT (uur) DO UPDATE SET aantal = aantal + excluded.aantal`
    )
    .bind(antwoord.gebruikt)
    .run();
}

/** Langs waar de mails vertrekken (S63, 0.93.0): Resend, of Cloudflare als de club dat koos. */
const dienstVan = async (db, env) => (env?.MAIL && (await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'mail_dienst'`).first('waarde'))) || 'resend';

/** 429: te veel, per dag, per maand of per seconde. Dan is de mail niet slecht, enkel te vroeg. */
const teVeel = (e) => e?.status === 429;

async function inWachtrij(db, mails, { onderwerp, dringend, geldigTot }) {
  await db
    .prepare(
      `INSERT INTO mail_wachtrij (persoon_id, email, onderwerp, tekst, html, antwoord_aan, dringend, geldig_tot)
       SELECT json_extract(value, '$.persoon_id'), json_extract(value, '$.email'), coalesce(json_extract(value, '$.onderwerp'), ?2), json_extract(value, '$.tekst'), json_extract(value, '$.html'), json_extract(value, '$.antwoordAan'),
              ?3, coalesce(json_extract(value, '$.geldigTot'), ?4, datetime('now', '+${GELDIG_DAGEN} days')) FROM json_each(?1)`
    )
    .bind(JSON.stringify(mails), onderwerp, dringend ? 1 : 0, geldigTot)
    .run();
  await meldGrens(db);
}

/**
 * De beheerders weten het, hoogstens één keer per 24 uur. Enkel in Mijn berichten:
 * een mail over te veel mails zou zelf plaats innemen.
 */
async function meldGrens(db) {
  if (await db.prepare(`SELECT 1 AS ja FROM logboek WHERE wat = ? AND tijdstip > datetime('now', '-24 hours') LIMIT 1`).bind(GRENS_LOGREGEL).first()) return;
  await logSchrijf(db, { soort: 'beheer', wat: GRENS_LOGREGEL });
  await db
    .prepare(
      `INSERT INTO berichten (persoon_id, kanaal, onderwerp, inhoud, soort, kort)
       SELECT value, 'mail', ?1, ?2, 'systeem', ?1 FROM json_each(?3)`
    )
    .bind(
      'Een deel van de mails vertrekt later',
      'De app verstuurt bijna zoveel mails als er per dag kunnen. Wat er niet bij kan, vertrekt vanzelf zodra er plaats is. Dringende berichten, zoals een afgelasting, gaan voor.\n\n' +
        'Hoeveel er wachten, zie je bij Beheer, Dagelijks beheer, onder Mails. Gebeurt dit vaak, dan is een betalend plan bij Resend de oplossing.',
      JSON.stringify(await techniekbeheerders(db))
    )
    .run();
}

/**
 * Eén mail versturen, of laten wachten.
 *
 * @param {object} mail  { van, naar, onderwerp, tekst, html, antwoordAan? }
 * @param {object} opties
 * @param {string} [opties.persoon_id]  van wie `naar` het adres is. Een wachtende mail volgt dan een nieuw
 *   adres, en vertrekt niet als de berichten intussen niet meer naar de leden gaan.
 * @param {boolean} [opties.altijd]     geen grens: het alarm dat niemand kan aanmelden
 * @param {string}  [opties.geldigTot]  daarna heeft de mail geen zin meer (UTC, zoals SQLite)
 * @returns {Promise<'verstuurd'|'uitgesteld'|'te laat'>}  gooit als Resend de mail weigert
 */
export async function mailOfWacht({ db, env }, mail, { persoon_id = null, dringend = false, altijd = false, geldigTot = null } = {}) {
  if (altijd) await tel(teller(db, env), 1);
  if (altijd || (await neemPlaats(teller(db, env), 1, dringend ? DEEL_DRINGEND : DEEL_GEWOON))) {
    try {
      await stelBij(teller(db, env), await verstuurMail(mail, env, fetch, await dienstVan(db, env)));
      return 'verstuurd';
    } catch (e) {
      await tel(teller(db, env), -1);
      if (altijd || !teVeel(e)) throw e;
    }
  }
  if (geldigTot && geldigTot <= alsTijd(new Date())) return 'te laat';
  await inWachtrij(db, [{ persoon_id, email: persoon_id ? null : mail.naar, tekst: mail.tekst, html: mail.html ?? null, antwoordAan: mail.antwoordAan ?? null }], { onderwerp: mail.onderwerp, dringend, geldigTot });
  return 'uitgesteld';
}

/**
 * Veel mails, hoogstens honderd: zoveel als er nog bij kunnen, de rest wacht.
 * @param {Array<{id, email, tekst, onderwerp?, html?, geldigTot?}>} groep  een eigen onderwerp of termijn gaat voor.
 *   Zonder `id` is `email` geen adres van een lid (het testadres).
 * @returns {Promise<{verstuurd: number, uitgesteld: number, geprobeerd: Array, wacht: Array, teLaat: Array, mislukt: Error|null}>}
 *   `geweigerd`: enkele mails lukten niet, met hun fout, en staan niet in `geprobeerd` (via Cloudflare).
 *   `mislukt`: Resend weigerde `geprobeerd`; de rest wacht wel. `teLaat`: geen plaats, en wachten heeft geen zin
 */
export async function mailsOfWacht({ db, env }, groep, { van, onderwerp, dringend = false, geldigTot = null, antwoordAan = null }) {
  const deel = dringend ? DEEL_DRINGEND : DEEL_GEWOON;
  const stand = await mailstand(db, env);
  let n = Math.max(0, Math.min(groep.length, (dringend ? stand.dringend : stand.gewoon) - stand.gebruikt));
  if (n && !(await neemPlaats(teller(db, env), n, deel))) n = 0;
  let mislukt = null;
  let geweigerd = [];
  if (n) {
    try {
      const uit = await verstuurMailBatch(
        groep.slice(0, n).map((o) => ({ van, naar: o.email, onderwerp: o.onderwerp ?? onderwerp, tekst: o.tekst, html: o.html, antwoordAan: o.antwoordAan ?? antwoordAan })), env, fetch, await dienstVan(db, env)
      );
      geweigerd = (uit?.geweigerd ?? []).map((x) => ({ o: groep[x.plaats], fout: x.fout }));
      if (geweigerd.length) await tel(teller(db, env), -geweigerd.length);
      await stelBij(teller(db, env), uit);
    } catch (e) {
      await tel(teller(db, env), -n);
      if (!teVeel(e)) mislukt = e;
      else n = 0;
    }
  }
  // Te veel voor vandaag is geen slecht adres: dat wacht, zoals bij Resend.
  const vol = new Set(geweigerd.filter((x) => teVeel(x.fout)).map((x) => x.o));
  const weg = new Set(geweigerd.map((x) => x.o));
  geweigerd = geweigerd.filter((x) => !vol.has(x.o));
  const rest = [...groep.slice(0, n).filter((o) => vol.has(o)), ...groep.slice(n)];
  const nu = alsTijd(new Date());
  const heeftZin = (o) => !((o.geldigTot ?? geldigTot) <= nu && (o.geldigTot ?? geldigTot));
  const wacht = rest.filter(heeftZin);
  if (wacht.length) {
    await inWachtrij(db, wacht.map((o) => ({ persoon_id: o.id, email: o.id ? null : o.email, onderwerp: o.onderwerp, tekst: o.tekst, html: o.html, geldigTot: o.geldigTot, antwoordAan: o.antwoordAan ?? antwoordAan })), { onderwerp: onderwerp ?? '', dringend, geldigTot });
  }
  const geprobeerd = groep.slice(0, n).filter((o) => !weg.has(o));
  return { verstuurd: mislukt ? 0 : geprobeerd.length, uitgesteld: wacht.length, mislukt, geweigerd, geprobeerd, wacht, teLaat: rest.filter((o) => !heeftZin(o)) };
}

const wis = (db, ids) => db.prepare(`DELETE FROM mail_wachtrij WHERE id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(ids)).run();

/**
 * Elk uur overdag (planner.js): wat wacht, vertrekt voor zover er plaats is.
 * Dringend eerst, dan wat het eerst vervalt.
 */
export async function verstuurWachtrij({ db, env }) {
  await teller(db, env).prepare(`DELETE FROM mail_teller WHERE uur < strftime('%Y-%m-%dT%H', 'now', '-3 days')`).run();
  const verlopen = (await db.prepare(`DELETE FROM mail_wachtrij WHERE geldig_tot <= datetime('now') RETURNING onderwerp`).all()).results ?? [];
  if (verlopen.length) {
    await logSchrijf(db, {
      soort: 'fout', wat: `${verlopen.length} mail(s) niet vertrokken: te laat door de daggrens`,
      details: [...new Set(verlopen.map((r) => r.onderwerp))].join('; ').slice(0, 500), afgehandeld: 0,
    });
  }

  const instelling = async (s) => (await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(s).first('waarde')) || null;
  const modus = (await instelling('bericht_modus')) || 'omleiden';
  const klaar = { verstuurd: 0, vervallen: verlopen.length };
  if (modus === 'uit') return klaar;
  // Staat de app intussen op het testadres, dan mag niets meer naar een lid.
  const rijen = (
    await db
      .prepare(
        `SELECT m.id, m.onderwerp, m.tekst, m.html, m.antwoord_aan, m.dringend, coalesce(p.email, m.email) AS naar
           FROM mail_wachtrij m LEFT JOIN personen p ON p.id = m.persoon_id
          WHERE (m.persoon_id IS NULL AND m.email IS NOT NULL) OR (?1 = 'normaal' AND p.actief = 1 AND p.email IS NOT NULL)
          ORDER BY m.dringend DESC, m.geldig_tot, m.id LIMIT 100`
      )
      .bind(modus)
      .all()
  ).results ?? [];
  const stand = await mailstand(db, env);
  const kies = rijen.filter((r, i) => stand.gebruikt + i < (r.dringend ? stand.dringend : stand.gewoon));
  if (!kies.length || !(await neemPlaats(teller(db, env), kies.length, DEEL_DRINGEND))) return klaar;

  const van = await mailAfzender(db);
  const mails = kies.map((r) => ({ van, naar: r.naar, onderwerp: r.onderwerp, tekst: r.tekst, html: r.html, antwoordAan: r.antwoord_aan }));
  const dienst = await dienstVan(db, env);
  try {
    const uit = await verstuurMailBatch(mails, env, fetch, dienst);
    const mis = uit?.geweigerd ?? [];
    // Een storing of een volle dag: straks opnieuw. Een slecht adres: weg, met een regel in het logboek.
    const slecht = mis.filter((x) => x.fout.status === 400);
    const blijft = new Set(mis.filter((x) => x.fout.status !== 400).map((x) => x.plaats));
    if (mis.length) await tel(teller(db, env), -mis.length);
    await stelBij(teller(db, env), uit);
    for (const x of slecht) await logSchrijf(db, { soort: 'fout', wat: 'bericht versturen mislukt', details: `${mails[x.plaats].naar}: ${mails[x.plaats].onderwerp} — ${x.fout.message}`, afgehandeld: 0 });
    await wis(db, kies.filter((_, i) => !blijft.has(i)).map((r) => r.id));
    return { ...klaar, verstuurd: kies.length - mis.length };
  } catch (e) {
    await tel(teller(db, env), -kies.length);
    if (teVeel(e)) return klaar;
    // Eén onmogelijk adres laat bij Resend de hele batch mislukken. Dan enkele
    // apart, en wat geweigerd wordt gaat eruit: anders houdt het de rest tegen.
    if (![400, 422].includes(e.status)) throw e;
  }
  for (const [i, mail] of mails.slice(0, LOS_PER_RONDE).entries()) {
    if (!(await neemPlaats(teller(db, env), 1, DEEL_DRINGEND))) break;
    try {
      await stelBij(teller(db, env), await verstuurMail(mail, env, fetch, dienst));
      klaar.verstuurd += 1;
    } catch (e) {
      await tel(teller(db, env), -1);
      if (![400, 422].includes(e.status)) break;
      await logSchrijf(db, { soort: 'fout', wat: 'bericht versturen mislukt', details: `${mail.naar}: ${mail.onderwerp} — ${e.message}`, afgehandeld: 0 });
    }
    await wis(db, [kies[i].id]);
  }
  return klaar;
}
