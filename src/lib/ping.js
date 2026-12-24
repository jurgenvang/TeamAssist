// Houdt het Supabase-project wakker.
//
// Een gratis project dat een week lang te weinig databankactiviteit krijgt,
// wordt gepauzeerd. Een gepauzeerd project accepteert geen verbindingen, en dan
// raakt niemand nog binnen. Voor een clubapp is dat geen randgeval maar een
// zekerheid: in juli ligt alles stil.
//
// Vandaar elk uur een schrijfactie op een tabel `ping` in het Supabase-project,
// via de functie `ping_schrijf` (README, *De ping-tabel*). Tot 0.47.0 was het
// één leesoproep per dag; het project werd op 29 november 2026 toch
// gepauzeerd. Hoeveel activiteit volstaat, zegt Supabase niet: ook dit is dus
// geen garantie, enkel een betalend plan is dat.
//
// Deze taak mag niet stil falen. Een week lang niets merken betekent dat de app
// dichtgaat op een moment dat niemand verwacht.

import { logSchrijf } from './logboek.js';
import { alarmeerBijHerhaling, mislukkingenNaElkaar } from './taakalarm.js';

export const PING_TAAK = 'supabase-ping';

// Status 530 of een time-out: het project is zo goed als zeker gepauzeerd, en
// dan raakt niemand nog binnen — ook de beheerder niet. Vandaar de uitleg in
// het bericht zelf: in de app kijken gaat dan niet.
export const UITLEG_GEPAUZEERD =
  'Zolang dit faalt, kan niemand aanmelden. Meestal is het Supabase-project ' +
  'gepauzeerd: open het in het Supabase-dashboard en kies Restore project.';

export async function pingSupabase(env, fetcher = fetch) {
  const basis = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  if (!basis || !env.SUPABASE_PUBLISHABLE_KEY) {
    return { ok: false, melding: 'SUPABASE_URL of SUPABASE_PUBLISHABLE_KEY ontbreekt' };
  }

  try {
    const headers = { apikey: env.SUPABASE_PUBLISHABLE_KEY };
    // Enkel de apikey-header, geen Authorization. Een publishable-sleutel
    // (sb_publishable_...) hoort daar niet in en levert dan een 401 op; de
    // oudere anon-sleutel werkt met de apikey-header alleen ook.
    const antwoord = await fetcher(`${basis}/rest/v1/rpc/ping_schrijf`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: '{}',
    });
    if (antwoord.ok) return { ok: true, melding: 'wakker, geschreven' };
    if (antwoord.status !== 404) return { ok: false, melding: `status ${antwoord.status}` };

    // De functie bestaat (nog) niet in het project: dan lezen zoals vroeger.
    // Het project is wakker, dus geen alarm — maar de melding zegt wat er
    // ontbreekt.
    const gelezen = await fetcher(`${basis}/rest/v1/ping?select=id&limit=1`, { headers });
    if (!gelezen.ok) return { ok: false, melding: `status ${gelezen.status}` };
    return { ok: true, melding: 'wakker, enkel gelezen: de functie ping_schrijf ontbreekt in Supabase (zie README)' };
  } catch (e) {
    return { ok: false, melding: String(e.message || e) };
  }
}

/**
 * Voert de ping uit en houdt bij hoe het ging. Bij twee opeenvolgende
 * mislukkingen een onafgehandelde regel in het logboek én, sinds 0.30.1, een
 * bericht aan de beheerders (taakalarm.js). Tot dan bleef het bij het logboek,
 * en faalde de ping een maand lang zonder dat iemand het zag.
 */
export async function voerPingUit(db, env, fetcher = fetch) {
  const uitslag = await pingSupabase(env, fetcher);

  await db
    .prepare(
      `INSERT INTO taak_runs (taak, geeindigd, status, melding)
            VALUES (?, datetime('now'), ?, ?)`
    )
    .bind(PING_TAAK, uitslag.ok ? 'ok' : 'fout', uitslag.melding)
    .run();

  if (!uitslag.ok) {
    const reeks = await mislukkingenNaElkaar(db, PING_TAAK);
    // Enkel de eerste twee: elk uur een regel erbij zou het logboek
    // onleesbaar maken. De volgende staan in taak_runs, en het alarm
    // hieronder houdt zelf bij wanneer het opnieuw moet.
    if (reeks <= 2) {
      await logSchrijf(db, {
        soort: 'taak',
        wat: reeks === 2
          ? 'supabase-ping twee keer na elkaar mislukt — het project is mogelijk gepauzeerd'
          : 'supabase-ping mislukt',
        details: uitslag.melding,
        afgehandeld: reeks === 2 ? 0 : 1,
      });
    }
    // `altijd`: ook als bericht_modus op 'uit' of 'omleiden' staat. In
    // november 2026 kreeg geen enkele beheerder het alarm.
    await alarmeerBijHerhaling({ db, env }, PING_TAAK, uitslag.melding, UITLEG_GEPAUZEERD, { altijd: true });
  }

  return uitslag;
}
