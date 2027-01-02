// Face ID of vingerafdruk: instellen, bekijken en weghalen (C61, 0.98.0). Zie src/lib/passkeys.js.
//
// Enkel voor jezelf: de routes zijn `enkelZelf`. Aanmelden ermee staat in sessie.js.

import { fout, json, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { ALGORITMES, HOOGSTENS, keurNieuweSleutel, maakUitdaging, naarB64 } from '../lib/passkeys.js';
import { gsmTekst } from '../lib/gsm.js';
import { VIA_GSM, toestelnaam } from '../lib/sessies.js';
import { verwittig } from '../lib/verwittigen.js';

const vanMij = async (db, persoonId) =>
  (await db.prepare(`SELECT id, toestel, gemaakt AS sinds, laatst_gebruikt AS laatst FROM passkeys WHERE persoon_id = ? ORDER BY gemaakt DESC, rowid DESC`).bind(persoonId).all()).results ?? [];

/** GET /api/mij/sleutels */
export const sleutelsTonen = async ({ db, persoon }) => json({ sleutels: await vanMij(db, persoon.id) });

/** POST /api/mij/sleutels/begin — wat het toestel nodig heeft om een sleutel te maken. */
export async function sleutelBegin({ db, persoon, request, met }) {
  // Bij wat hij bewees hoort ook zijn sleutel: zijn adres, of zijn nummer als hij met een sms binnenkwam (0.108.0).
  if (!(met ?? persoon.email)) return fout(400, 'je hebt geen e-mailadres in de app');
  const uitdaging = await maakUitdaging(db, persoon.id);
  if (!uitdaging) return fout(429, 'dat waren te veel pogingen; probeer het over vijf minuten opnieuw');
  return json({
    uitdaging,
    plaats: new URL(request.url).hostname,
    // Het nummer dat het toestel erbij bewaart, mag volgens de afspraken niets over iemand zeggen; onze id's zijn willekeurig.
    gebruiker: { id: naarB64(new TextEncoder().encode(persoon.id).slice(0, 64)), adres: met?.startsWith(VIA_GSM) ? gsmTekst(met.slice(VIA_GSM.length)) : persoon.email, naam: `${persoon.voornaam} ${persoon.achternaam}`.trim() },
    algoritmes: ALGORITMES,
    al: (await vanMij(db, persoon.id)).map((s) => s.id),
  });
}

/** POST /api/mij/sleutels  { client, auth, sleutel, alg } */
export async function sleutelBewaren(ctx) {
  const { db, persoon, sessie, request, met } = ctx;
  const nieuw = await keurNieuweSleutel(db, request, (await leesJson(request)) ?? {}, persoon.id);
  if (!nieuw) return fout(400, 'dat lukte niet; probeer het opnieuw');
  const toestel = toestelnaam(request.headers.get('user-agent'));
  const uit = await db
    .prepare(
      `INSERT INTO passkeys (id, persoon_id, email, sleutel, alg, teller, toestel, sessie_id)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT count(*) FROM passkeys WHERE persoon_id = ?2) < ${HOOGSTENS} ON CONFLICT (id) DO NOTHING`
    )
    .bind(nieuw.id, persoon.id, (met ?? persoon.email).toLowerCase(), nieuw.sleutel, nieuw.alg, nieuw.teller, toestel, sessie ?? null)
    .run();
  if (!uit.meta.changes) return fout(409, `dat kan niet: je hebt er al ${HOOGSTENS}, of deze bestaat al. Haal er eerst een weg`);
  await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: 'Face ID of vingerafdruk ingesteld', details: toestel });
  try {
    // Wie aan een open toestel van een ander kon, mag er zo geen blijvende toegang van maken.
    await verwittig(ctx, {
      persoon_id: persoon.id, soort: 'systeem', onderwerp: 'Aanmelden met Face ID of vingerafdruk', kort: 'Aanmelden met Face ID of vingerafdruk staat aan',
      inhoud: `Vanaf nu kan je je aanmelden met Face ID of een vingerafdruk${toestel ? ` (${toestel})` : ''}.\n\nWas jij dit niet? Haal het dan weg in de app, bij Mijn voorkeuren, en laat het weten aan de club.`,
    });
  } catch {
    // De sleutel staat er; een mislukt bericht verandert daar niets aan.
  }
  return json({ sleutels: await vanMij(db, persoon.id) });
}

/** POST /api/mij/sleutels/weg  { id } */
export async function sleutelWeg({ db, persoon, request }) {
  const { id } = (await leesJson(request)) ?? {};
  if (typeof id !== 'string') return fout(400, 'welke?');
  const uit = await db.prepare(`DELETE FROM passkeys WHERE id = ? AND persoon_id = ?`).bind(id, persoon.id).run();
  if (uit.meta.changes) await logSchrijf(db, { soort: 'aanmelding', wie: persoon.id, wat: 'Face ID of vingerafdruk weggehaald' });
  return json({ sleutels: await vanMij(db, persoon.id) });
}
