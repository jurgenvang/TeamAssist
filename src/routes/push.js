// Meldingen op dit toestel: inschrijven, uitschrijven, testen (0.29.0).
//
// Over jezelf: de persoon komt uit het token, nooit uit de body. Uitschrijven
// filtert altijd mee op die persoon — niemand kan andermans toestel afmelden
// door een endpoint te raden.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { verwittigTest } from '../lib/verwittigen.js';
import { koppelMeldingen } from '../lib/sessies.js';

// Wie een melding bij een toestel kan bezorgen: Google (ook Samsung, Brave en Opera), Apple,
// Mozilla en Microsoft. De server stuurt naar dit adres, dus nergens anders heen (0.96.0).
const BEZORGERS = /^((fcm|android)\.googleapis\.com|jmt17\.google\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
export const TOESTELLEN = 10;

/**
 * POST /api/push/abonneer  { endpoint, p256dh, auth, toestel?, vorige?, stil? }
 *
 * Eén rij per toestel; hetzelfde endpoint opnieuw inschrijven vervangt de
 * rij (ook als het toestel intussen van iemand anders is: dan hoort het nu
 * bij wie zich aanmeldde). Wie enkel mail had, krijgt 'beide': een toestel
 * inschrijven zonder dat er ooit iets naartoe gaat, heeft geen zin — en de
 * mail blijft, want push is niet op elk toestel betrouwbaar.
 * `stil`: dit toestel was al ingeschreven en meldt zich na het aanmelden opnieuw. Dan blijft de
 * voorkeur zoals ze is.
 * `vorige`: de inschrijving die dit toestel net wegdeed, anders krijgt ze nog berichten.
 */
export async function pushAbonneer(ctx) {
  const { db, persoon, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const endpoint = String(body.endpoint ?? '').trim();
  const p256dh = String(body.p256dh ?? '').trim();
  const auth = String(body.auth ?? '').trim();
  if (!endpoint || !p256dh || !auth) return fout(400, 'endpoint, p256dh en auth zijn alle drie nodig');
  let adres;
  try {
    adres = new URL(endpoint);
  } catch {
    return fout(400, 'ongeldig endpoint');
  }
  if (adres.protocol !== 'https:') return fout(400, 'een push-endpoint moet https zijn');
  if (adres.port || adres.username || !BEZORGERS.test(adres.hostname)) return fout(400, `meldingen via ${adres.hostname} kennen we niet`);
  if (endpoint.length > 1000 || p256dh.length > 200 || auth.length > 100) return fout(400, 'ongeldig endpoint');

  await db
    .prepare(
      `INSERT INTO push_abonnementen (persoon_id, endpoint, p256dh, auth, toestel)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE
         SET persoon_id = excluded.persoon_id, p256dh = excluded.p256dh,
             auth = excluded.auth, toestel = excluded.toestel, mislukt = 0`
    )
    .bind(persoon.id, endpoint, p256dh, auth, String(body.toestel ?? '').slice(0, 100) || null)
    .run();
  await koppelMeldingen(db, ctx.sessie, endpoint);
  // Een oud toestel blijft soms staan. Meer dan tien heeft niemand, en elk bericht gaat naar allemaal.
  await db
    .prepare(`DELETE FROM push_abonnementen WHERE persoon_id = ?1 AND id NOT IN (SELECT id FROM push_abonnementen WHERE persoon_id = ?1 ORDER BY endpoint = ?2 DESC, coalesce(laatst_ok, aangemaakt) DESC, id DESC LIMIT ${TOESTELLEN})`)
    .bind(persoon.id, endpoint)
    .run();
  if (typeof body.vorige === 'string' && body.vorige !== endpoint) {
    await db.prepare(`DELETE FROM push_abonnementen WHERE endpoint = ? AND persoon_id = ?`).bind(body.vorige, persoon.id).run();
  }

  if (!body.stil) await db
    .prepare(`UPDATE personen SET kanaal_voorkeur = 'beide', gewijzigd = datetime('now') WHERE id = ? AND kanaal_voorkeur = 'mail'`)
    .bind(persoon.id)
    .run();
  const rij = await db.prepare(`SELECT kanaal_voorkeur FROM personen WHERE id = ?`).bind(persoon.id).first();
  return json({ ingeschreven: true, kanaal_voorkeur: rij?.kanaal_voorkeur });
}

/**
 * POST /api/push/afmelden  { endpoint }
 *
 * Was dit het laatste toestel van iemand die enkel push wilde, dan gaat de
 * voorkeur terug naar mail. Anders zou elk bericht via de terugval toch mail
 * worden, met telkens een logregel 'voorkeur push, geen toestel'.
 */
export async function pushAfmelden(ctx) {
  const { db, persoon, request } = ctx;
  const endpoint = String((await leesJson(request))?.endpoint ?? '').trim();
  if (!endpoint) return fout(400, 'endpoint ontbreekt');
  const res = await db
    .prepare(`DELETE FROM push_abonnementen WHERE endpoint = ? AND persoon_id = ?`)
    .bind(endpoint, persoon.id)
    .run();
  await db.prepare(`UPDATE sessies SET push_endpoint = NULL WHERE push_endpoint = ? AND persoon_id = ?`).bind(endpoint, persoon.id).run();

  const over = await db.prepare(`SELECT count(*) AS n FROM push_abonnementen WHERE persoon_id = ?`).bind(persoon.id).first('n');
  if (!over) {
    await db
      .prepare(`UPDATE personen SET kanaal_voorkeur = 'mail', gewijzigd = datetime('now') WHERE id = ? AND kanaal_voorkeur = 'push'`)
      .bind(persoon.id)
      .run();
  }
  const rij = await db.prepare(`SELECT kanaal_voorkeur FROM personen WHERE id = ?`).bind(persoon.id).first();
  return json({ verwijderd: res.meta?.changes ?? 0, toestellen: over ?? 0, kanaal_voorkeur: rij?.kanaal_voorkeur });
}

// Waar het op het toestel kan stoppen; de namen van de browser horen er zo bij.
const STAPPEN = ['toestemming', 'installeren', 'inschrijven', 'bewaren'];

/**
 * POST /api/push/mislukt  { stap, fout }
 *
 * Aanzetten gebeurt op het toestel van iemand anders, en wat Apple of Google daar
 * antwoordt, zag tot 0.76.2 niemand. Zonder naam, zodat ook een IT-beheerder het leest.
 */
export async function pushMislukt({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  if (!STAPPEN.includes(body.stap)) return fout(400, 'onbekende stap');
  await noteer(db, persoon.id, MISLUKT, `bij ${body.stap}: ${String(body.fout ?? '').slice(0, 200)}`);
  return json({ genoteerd: true });
}

/** Hoogstens vijf per uur per persoon. */
async function noteer(db, wie, wat, details) {
  const n = await db.prepare(`SELECT count(*) AS n FROM logboek WHERE wie = ? AND wat = ? AND tijdstip > datetime('now', '-1 hour')`).bind(wie, wat).first('n');
  if (n < 5) await logSchrijf(db, { soort: 'fout', wie, wat, details });
}
const MISLUKT = 'meldingen aanzetten mislukt';

const TOESTELFOUTEN = { traag: 'openen duurde lang', sleutel: 'Face ID instellen mislukt' };

/** POST /api/mij/toestelfout  { wat, uitleg } — ook dit ziet anders niemand (0.98.2). */
export async function toestelFout({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  if (!Object.hasOwn(TOESTELFOUTEN, body.wat)) return fout(400, 'onbekende fout');
  await noteer(db, persoon.id, TOESTELFOUTEN[body.wat], String(body.uitleg ?? '').slice(0, 250));
  return json({ genoteerd: true });
}

/** GET /api/push/toestellen — mijn ingeschreven toestellen. */
export async function pushToestellen(ctx) {
  const { db, persoon } = ctx;
  const rijen = await db
    .prepare(`SELECT id, endpoint, toestel, aangemaakt, laatst_ok, mislukt FROM push_abonnementen WHERE persoon_id = ? ORDER BY id`)
    .bind(persoon.id)
    .all();
  return json({ toestellen: rijen.results ?? [] });
}

/** POST /api/mij/testbericht — een testbericht aan mezelf, per mail en op mijn toestellen (0.54.0). */
export async function testBericht(ctx) {
  return json(await verwittigTest(ctx, ctx.persoon.id));
}
