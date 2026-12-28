// Hoeveel mails er vandaag vertrokken, en welke wachten (0.69.0).

import { json } from '../../lib/http.js';
import { mailstand } from '../../lib/maildienst.js';

/** GET /api/admin/mails — per onderwerp hoeveel er wachten. */
export async function mailsTonen({ db, env, rechten }) {
  const { results = [] } = await db
    .prepare(
      `SELECT onderwerp, count(*) AS aantal, max(dringend) AS dringend, min(geldig_tot) AS geldig_tot
         FROM mail_wachtrij GROUP BY onderwerp ORDER BY dringend DESC, geldig_tot LIMIT 50`
    )
    .all();
  const wacht = await db.prepare(`SELECT count(*) AS n FROM mail_wachtrij`).first('n');
  // Niet aangekomen (S26, 0.88.0). Wie, dat staat bij Personen: een IT-beheerder ziet enkel het aantal.
  const mis = await db
    .prepare(`SELECT count(*) AS mails, count(DISTINCT email) AS adressen FROM mail_problemen WHERE soort <> 'vertraagd' AND tijdstip >= datetime('now', '-30 days')`)
    .first();
  return json({ ...(await mailstand(db, env)), wacht, niet_aangekomen: { ...mis, gevolgd: Boolean(env?.RESEND_WEBHOOK_SECRET) }, // Een onderwerp kan een naam noemen ('Voor Max: …'). Een IT-beheerder ziet enkel hoeveel er wachten.
    onderwerpen: !rechten.mag('personen.beheren') ? [] : results.map((r) => ({ ...r, dringend: r.dringend === 1 })) });
}
