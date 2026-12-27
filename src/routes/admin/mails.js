// Hoeveel mails er vandaag vertrokken, en welke wachten (0.69.0).

import { json } from '../../lib/http.js';
import { mailstand } from '../../lib/maildienst.js';

/** GET /api/admin/mails — zonder namen: per onderwerp hoeveel er wachten. */
export async function mailsTonen({ db }) {
  const { results = [] } = await db
    .prepare(
      `SELECT onderwerp, count(*) AS aantal, max(dringend) AS dringend, min(geldig_tot) AS geldig_tot
         FROM mail_wachtrij GROUP BY onderwerp ORDER BY dringend DESC, geldig_tot LIMIT 50`
    )
    .all();
  const wacht = await db.prepare(`SELECT count(*) AS n FROM mail_wachtrij`).first('n');
  return json({ ...(await mailstand(db)), wacht, onderwerpen: results.map((r) => ({ ...r, dringend: r.dringend === 1 })) });
}
