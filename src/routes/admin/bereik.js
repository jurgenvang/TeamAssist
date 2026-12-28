// Wie krijgt zijn berichten, en wie mist er? (S11 en S26, 0.88.0)
//
// Per persoon met een account of een adres: zijn kanaal, zijn toestellen en of de
// laatste mail aankwam. Enkel wat de app weet; of iemand ze leest, weet ze niet.

import { json } from '../../lib/http.js';

/** Vanaf zoveel mislukte meldingen na elkaar is een toestel niet meer te bereiken. */
const MISLUKT = 3;

/** Wat er scheelt, van erg naar minder erg. Leeg: alles in orde. */
export function wanbereik(p) {
  const goed = p.toestellen.filter((t) => t.mislukt < MISLUKT).length;
  const uit = [];
  if (p.mail_fout === 'geweigerd') uit.push('De laatste mail werd geweigerd.');
  if (p.mail_fout === 'spam') uit.push('De laatste mail werd als spam aangeduid.');
  if (p.mail_fout === 'vertraagd') uit.push('De laatste mail is vertraagd en misschien niet aangekomen.');
  if (!p.email) uit.push(goed ? 'Heeft geen e-mailadres, enkel meldingen.' : 'Heeft geen e-mailadres en geen toestel.');
  if (p.kanaal !== 'mail' && !p.toestellen.length) uit.push('Wil meldingen, maar geen enkel toestel is ingeschreven.');
  else if (p.kanaal !== 'mail' && !goed) uit.push('Wil meldingen, maar ze komen op geen enkel toestel aan.');
  return uit;
}

/** GET /api/admin/personen/bereik */
export async function bereikTonen({ db, seizoen }) {
  const rijen = (await db.prepare(
    `SELECT p.id, trim(p.voornaam || ' ' || p.achternaam) AS naam, p.email, p.kanaal_voorkeur AS kanaal,
            EXISTS (SELECT 1 FROM ouder_kind ok WHERE ok.kind_id = p.id) AS heeft_ouder,
            (SELECT json_group_array(json_object('toestel', x.toestel, 'laatst_ok', x.laatst_ok, 'mislukt', x.mislukt)) FROM push_abonnementen x WHERE x.persoon_id = p.id) AS toestellen,
            (SELECT json_object('soort', m.soort, 'onderwerp', m.onderwerp, 'uitleg', m.uitleg, 'tijdstip', m.tijdstip) FROM mail_problemen m
              WHERE m.email = lower(p.email) ORDER BY m.tijdstip DESC LIMIT 1) AS mail
       FROM personen p
      WHERE p.actief = 1 AND p.is_testpersoon = 0
        AND (EXISTS (SELECT 1 FROM accounts a WHERE a.persoon_id = p.id)
          OR EXISTS (SELECT 1 FROM team_spelers ts WHERE ts.persoon_id = p.id AND ts.seizoen = ?1)
          OR EXISTS (SELECT 1 FROM rollen r WHERE r.persoon_id = p.id AND (r.seizoen IS NULL OR r.seizoen = ?1))
          OR EXISTS (SELECT 1 FROM ouder_kind o WHERE o.ouder_id = p.id))
      ORDER BY lower(p.achternaam), lower(p.voornaam)`
  ).bind(seizoen.code).all()).results ?? [];
  const personen = rijen.map((r) => {
    const mail = r.mail ? JSON.parse(r.mail) : null;
    const p = { id: r.id, naam: r.naam, email: r.email, kanaal: r.kanaal, toestellen: JSON.parse(r.toestellen), mail_fout: mail?.soort ?? null, mail };
    // Een kind zonder eigen adres: de ouders krijgen het. Dat is in orde.
    return { ...p, mist: !r.email && r.heeft_ouder ? [] : wanbereik(p) };
  });
  return json({ personen });
}
