// Het account bij Supabase mee wissen (S14, 0.88.0).
//
// Wie gewist wordt, heeft nog een account bij Supabase, met zijn e-mailadres. De opkuis
// en het samenvoegen zetten dat nummer in te_wissen_accounts; dit ruimt het op. Daarvoor
// is SUPABASE_SECRET_KEY nodig. Die sleutel omzeilt elke beveiliging van het project en
// staat dus enkel hier, voor deze ene oproep, en nergens anders in de code.
//
// Een account is van een adres, niet van een club: is iemand ook lid van een andere club
// op hetzelfde platform, dan blijft het staan.

import { logSchrijf } from './logboek.js';

export const PER_KEER = 10;

export async function wisAccounts({ db, env }, fetcher = fetch) {
  const sleutel = env.SUPABASE_SECRET_KEY;
  const basis = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  if (!sleutel || !basis) return { wacht: 'SUPABASE_SECRET_KEY is niet ingesteld' };
  const rijen = (await db.prepare(`SELECT sub, EXISTS (SELECT 1 FROM accounts a WHERE a.sub = t.sub) AS weer FROM te_wissen_accounts t ORDER BY pogingen, sinds LIMIT ${PER_KEER}`).all()).results ?? [];
  let gewist = 0;
  let mislukt = 0;
  let melding = '';
  for (const { sub, weer } of rijen) {
    // Intussen opnieuw aangemeld, of lid van een andere club: dan is het account nog van iemand.
    let klaar = weer || (env.ELDERS ? await env.ELDERS(sub) : false);
    if (!klaar) {
      try {
        const r = await fetcher(`${basis}/auth/v1/admin/users/${encodeURIComponent(sub)}`, { method: 'DELETE', headers: { apikey: sleutel, Authorization: `Bearer ${sleutel}` } });
        klaar = r.ok || r.status === 404;
        if (klaar) gewist += 1;
        else melding = `Supabase antwoordt ${r.status}`;
      } catch (e) {
        melding = String(e?.message || e);
      }
    }
    if (klaar) await db.prepare(`DELETE FROM te_wissen_accounts WHERE sub = ?`).bind(sub).run();
    else {
      mislukt += 1;
      await db.prepare(`UPDATE te_wissen_accounts SET pogingen = pogingen + 1 WHERE sub = ?`).bind(sub).run();
    }
  }
  if (gewist) await logSchrijf(db, { soort: 'beheer', wat: 'accounts bij Supabase gewist', details: `${gewist}` });
  if (mislukt) throw new Error(`${mislukt} ${mislukt === 1 ? 'account' : 'accounts'} bij Supabase niet gewist: ${melding}`);
  return { gewist };
}
