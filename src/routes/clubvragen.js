// Vragen aan de club, met het antwoord erbij (S81, 0.98.0).
//
// Tot 0.97.0 was een vraag een mail naar elke clubbeheerder. Wie antwoordde, deed dat met een
// gewone mail, en de anderen wisten niet dat het al gebeurd was. Nu staat ze hier open tot één van
// hen antwoordt, en ziet het lid het antwoord bij zijn vraag.
//
// Ook een vraag over bewaarde gegevens (Mijn gegevens) komt hier: daar heeft de club een maand voor.

import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { verwittig } from '../lib/verwittigen.js';
import { clubbeheerders } from '../officials/ontvangers.js';

export const PER_DAG = { vraag: 5, gegevens: 3 };
const TE_VEEL = { vraag: 'je stelde vandaag al vijf vragen; de club antwoordt je', gegevens: 'je stelde vandaag al drie vragen; de club antwoordt je' };
const LANGST = { vraag: 1500, gegevens: 1000 };
export const ANTWOORD_LANGST = 2000;

const naam = (p) => `${p.voornaam} ${p.achternaam}`.trim();
const schoon = (t) => String(t ?? '').trim();

/** Zet een vraag klaar en verwittigt de clubbeheerders. `over` is een kind, bij een vraag over zijn gegevens. */
export async function stelVraag(ctx, { soort, tekst: ruw, over = null }) {
  const { db, persoon } = ctx;
  const tekst = schoon(ruw);
  if (!tekst) return fout(400, soort === 'gegevens' ? 'schrijf eerst wat je wil laten verbeteren of wissen' : 'schrijf eerst je vraag');
  if (tekst.length > LANGST[soort]) return fout(400, `hoogstens ${LANGST[soort]} tekens`);
  // Tellen en bewaren in één keer: van tien verzoeken tegelijk raakt er niet meer dan de grens door.
  const uit = await db
    .prepare(
      `INSERT INTO clubvragen (soort, persoon_id, over_id, tekst) SELECT ?1, ?2, ?3, ?4
        WHERE (SELECT count(*) FROM clubvragen WHERE persoon_id = ?2 AND soort = ?1 AND aangemaakt > datetime('now', '-1 day')) < ?5`
    )
    .bind(soort, persoon.id, over?.id ?? null, tekst, PER_DAG[soort])
    .run();
  if (!uit.meta.changes) return fout(429, TE_VEEL[soort]);

  const wie = over ? `${naam(persoon)}, over ${naam(over)}` : naam(persoon);
  const [onderwerp, kop, slot] = soort === 'gegevens'
    ? ['Vraag over bewaarde gegevens', `${wie}, vraagt:`, 'Antwoord binnen een maand']
    : [`Vraag van ${wie}`, `${wie} vraagt:`, 'Antwoord'];
  for (const id of await clubbeheerders(db)) {
    try {
      await verwittig(ctx, {
        persoon_id: id, soort: 'systeem', onderwerp, kort: soort === 'gegevens' ? `${onderwerp} van ${wie}` : onderwerp,
        inhoud: `${kop}\n\n${tekst}\n\n${slot} in de app, bij Beheer, Dagelijks beheer, onder 'Vragen aan de club'. Dan zien de andere beheerders dat het gebeurd is.`,
        vrij: tekst,
      });
    } catch {
      // De vraag staat in de lijst; een mislukt bericht verandert daar niets aan.
    }
  }
  return json({ ok: true, over: 'club' });
}

/** Wat iemand zelf vroeg, met het antwoord. */
export async function eigenVragen(db, persoonId) {
  const { results = [] } = await db
    .prepare(
      `SELECT v.id, v.soort, v.tekst, v.aangemaakt, v.antwoord, v.afgehandeld_op, trim(d.voornaam || ' ' || d.achternaam) AS door
         FROM clubvragen v LEFT JOIN personen d ON d.id = v.afgehandeld_door WHERE v.persoon_id = ? ORDER BY v.id DESC LIMIT 20`
    )
    .bind(persoonId)
    .all();
  return results;
}

/** GET /api/admin/vragen?alles=1 — wat openstaat, het oudste eerst; met alles=1 ook wat afgehandeld is. */
export async function vragenTonen({ db, seizoen, request }) {
  const alles = new URL(request.url).searchParams.get('alles') === '1';
  const { results = [] } = await db
    .prepare(
      `SELECT v.id, v.soort, v.persoon_id, trim(p.voornaam || ' ' || p.achternaam) AS naam, trim(k.voornaam || ' ' || k.achternaam) AS over, v.tekst, v.aangemaakt,
              CASE v.soort WHEN 'gegevens' THEN date(v.aangemaakt, '+1 month') END AS voor, v.antwoord, v.afgehandeld_op, trim(d.voornaam || ' ' || d.achternaam) AS door,
              (SELECT group_concat(coalesce(t.naam_kort, t.naam), ', ') FROM team_spelers ts JOIN teams t ON t.guid = ts.team_guid AND t.seizoen = ts.seizoen
                WHERE ts.persoon_id = v.persoon_id AND ts.seizoen = ?) AS ploegen
         FROM clubvragen v JOIN personen p ON p.id = v.persoon_id LEFT JOIN personen k ON k.id = v.over_id LEFT JOIN personen d ON d.id = v.afgehandeld_door
        WHERE ${alles ? '1 = 1' : 'v.afgehandeld_op IS NULL'}
        ORDER BY v.afgehandeld_op IS NOT NULL, CASE WHEN v.afgehandeld_op IS NULL THEN v.id END, v.id DESC LIMIT 200`
    )
    .bind(seizoen.code)
    .all();
  return json({ vragen: results });
}

/**
 * POST /api/admin/vragen  { id, antwoord } of { id, klaar: true }
 *
 * Met `klaar` is het afgehandeld zonder antwoord, bijvoorbeeld omdat je belde. Van twee beheerders
 * tegelijk wint de eerste: de tweede hoort wie er al antwoordde, en het lid krijgt één antwoord.
 */
export async function vraagBeantwoorden(ctx) {
  const { db, persoon, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const antwoord = body.klaar === true ? null : schoon(body.antwoord);
  if (antwoord === '') return fout(400, 'schrijf eerst een antwoord');
  if ((antwoord ?? '').length > ANTWOORD_LANGST) return fout(400, `hoogstens ${ANTWOORD_LANGST} tekens`);
  const v = await db
    .prepare(`SELECT v.*, trim(d.voornaam || ' ' || d.achternaam) AS door FROM clubvragen v LEFT JOIN personen d ON d.id = v.afgehandeld_door WHERE v.id = ?`)
    .bind(Number(body.id) || 0)
    .first();
  if (!v) return fout(404, 'die vraag bestaat niet');
  const uit = v.afgehandeld_op
    ? null
    : await db.prepare(`UPDATE clubvragen SET antwoord = ?, afgehandeld_door = ?, afgehandeld_op = datetime('now') WHERE id = ? AND afgehandeld_op IS NULL`).bind(antwoord, persoon.id, v.id).run();
  if (!uit?.meta.changes) return fout(409, `${v.door || 'iemand anders'} handelde deze vraag al af`);
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: antwoord ? 'vraag aan de club beantwoord' : 'vraag aan de club afgehandeld zonder antwoord', details: `vraag ${v.id}` });
  if (!antwoord) return json({ ok: true, verwittigd: false });

  let verwittigd = false;
  try {
    // De vraag zelf staat er niet in: ouders lezen de berichten van hun kind mee, en wat een kind
    // aan de club vroeg, hoort het zelf te vertellen.
    verwittigd = Boolean((await verwittig(ctx, {
      persoon_id: v.persoon_id, soort: 'systeem', onderwerp: 'Antwoord op je vraag aan de club', kort: 'De club antwoordde op je vraag',
      inhoud: `${antwoord}\n\n${naam(persoon)}\n\nJe vraag en dit antwoord staan in de app, onder je naam bij 'Vraag, probleem of idee'.`,
      vrij: `${antwoord}\n${naam(persoon)}`,
    }))?.verstuurd);
  } catch {
    // Het antwoord staat ook bij de vraag zelf.
  }
  return json({ ok: true, verwittigd });
}
