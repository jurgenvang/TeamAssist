// Van een geverifieerd token naar een persoon in TeamAssist.
//
// De gebruiker komt altijd hieruit, nooit uit de request body. Een route die
// een persoon-id uit de body zou lezen, laat iemand handelen als een ander.
//
// Wie zich aanmeldt met een adres dat bij geen enkele persoon staat, komt in de
// wachtrij en ziet niets. Zo mag iedereen zich registreren zonder dat dat op
// zichzelf iets oplevert — veiliger dan uitnodigingscodes, die kunnen
// rondslingeren.

import { logSchrijf } from './logboek.js';

export const ONBEKEND = 'onbekend';

/**
 * @param {(email: string) => Promise<{platform: boolean, persoon: object|null}>} [opties.meekijker]
 *   de platformbeheerder (meekijken.js): geen lid dat wacht op toegang, dus niet in de wachtrij
 * @returns {Promise<{status: 'ok', persoon: object} | {status: 'meekijken', persoon: object, email: string} | {status: 'onbekend', email: string, platform?: true}>}
 */
export async function identiteitVoor(db, { sub, email }, { meekijker = null } = {}) {
  const bestaand = await db
    .prepare(
      `SELECT p.* FROM accounts a
         JOIN personen p ON p.id = a.persoon_id
        WHERE a.sub = ?`
    )
    .bind(sub)
    .first();

  // Het adres moet nog altijd dat van de persoon zijn. Tot 0.55.0 telde enkel
  // de koppeling: wijzigde de beheerder een adres, dan hield de oude mailbox
  // toegang en kreeg de nieuwe een fout. Klopt het niet meer, dan geldt het
  // verzoek als een eerste aanmelding.
  if (bestaand && String(bestaand.email ?? '').toLowerCase() === email) {
    if (bestaand.actief !== 1) return { status: ONBEKEND, email };
    // Bijhouden wanneer iemand voor het laatst binnen was; nuttig om te zien wie
    // de app nooit gebruikt zonder daarvoor iets extra te moeten bouwen.
    await db
      .prepare(`UPDATE accounts SET laatste_aanmelding = datetime('now') WHERE sub = ?`)
      .bind(sub)
      .run();
    return { status: 'ok', persoon: bestaand };
  }

  // Eerste aanmelding: het adres uit het token opzoeken bij de personen. Zo is
  // het inlezen van een ploeg meteen ook het klaarzetten van de toegang, zonder
  // dat iemand twee lijsten synchroon moet houden.
  const persoon = await db
    .prepare(`SELECT * FROM personen WHERE email = ? AND actief = 1`)
    .bind(email)
    .first();

  if (!persoon) {
    const mee = await meekijker?.(email);
    if (mee?.persoon) return { status: 'meekijken', persoon: mee.persoon, email };
    if (mee?.platform) return { status: ONBEKEND, email, platform: true };
    await zetInWachtrij(db, sub, email);
    return { status: ONBEKEND, email };
  }

  // Eén account per persoon en één persoon per account. Supabase bevestigde dit
  // adres en het staat nu bij deze persoon: wat er van vroeger aan de persoon of
  // aan het account hing, vervalt. In één batch, zodat er nooit een persoon
  // zonder account overblijft.
  await db.batch([
    db.prepare(`DELETE FROM accounts WHERE persoon_id = ? OR sub = ?`).bind(persoon.id, sub),
    db.prepare(`INSERT INTO accounts (sub, persoon_id, email) VALUES (?, ?, ?)`).bind(sub, persoon.id, email),
    // Binnen: dan hoeft een beheerder er niet meer naar te kijken (0.68.0).
    db.prepare(`DELETE FROM aanmeldingen_wachtrij WHERE sub = ? OR email = ?`).bind(sub, email),
  ]);

  await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: 'account gekoppeld',
    details: email,
  });

  return { status: 'ok', persoon };
}

async function zetInWachtrij(db, sub, email) {
  await db
    .prepare(
      `INSERT INTO aanmeldingen_wachtrij (sub, email)
            VALUES (?, ?)
       ON CONFLICT (sub) DO UPDATE
              SET laatste_poging = datetime('now'),
                  pogingen = pogingen + 1`
    )
    .bind(sub, email)
    .run();
}
