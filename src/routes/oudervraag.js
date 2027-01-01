// Een ouder vraagt om de andere ouder toe te voegen (C29, 0.88.0).
//
// Wie ouder is, ziet het kind en antwoordt in zijn naam. Daarom beslist een
// beheerder, en niet de ouder die het vraagt: die kan zich vergissen, of mag het
// misschien niet alleen beslissen.

import { TAAL_VAN_DE_CLUB } from '../lib/taal.js';
import { json, fout, leesJson } from '../lib/http.js';
import { logSchrijf } from '../lib/logboek.js';
import { appAdres } from '../lib/adres.js';
import { isMinderjarig, kinderenVan, koppelOuder } from '../lib/namens.js';
import { klaarmaken, schoon } from '../lib/persoonwijzigen.js';
import { verwittig } from '../lib/verwittigen.js';
import { clubbeheerders } from '../officials/ontvangers.js';

const PER_DAG = 5;
const naam = (p) => `${p.voornaam ?? ''} ${p.achternaam ?? ''}`.trim();

/** Een bericht mag missen: wat beslist is, staat er al. */
async function stuur(ctx, bericht) {
  try { await verwittig(ctx, { soort: 'systeem', ...bericht }); } catch { /* zie hierboven */ }
}

/** POST /api/mij/oudervraag  { voor, voornaam, achternaam, email, tel_gsm? } */
export async function ouderVragen(ctx) {
  const { db, persoon, request } = ctx;
  const body = (await leesJson(request)) ?? {};
  const kind = (await kinderenVan(db, persoon.id)).find((k) => k.id === body.voor);
  if (!kind || !isMinderjarig(kind.geboortedatum)) return fout(403, 'dat mag enkel voor je minderjarig kind');
  const ruw = Object.fromEntries(['voornaam', 'achternaam', 'email', 'tel_gsm'].map((v) => [v, schoon(body[v])]));
  if (!ruw.voornaam || !ruw.achternaam || !ruw.email) return fout(400, 'vul de voornaam, de achternaam en het e-mailadres in');
  if (Object.values(ruw).some((v) => v && v.length > 100)) return fout(400, 'hoogstens 100 tekens per veld');
  const { velden, fouten } = klaarmaken(ruw);
  if (fouten.length) return fout(400, fouten.join('; '));
  if (velden.email === String(persoon.email ?? '').toLowerCase()) return fout(400, 'dat is je eigen adres');
  const vandaag = await db.prepare(`SELECT count(*) AS n FROM ouder_vragen WHERE aanvrager_id = ? AND gevraagd_op > datetime('now', '-1 day')`).bind(persoon.id).first('n');
  if (vandaag >= PER_DAG) return fout(429, 'je vroeg er vandaag al genoeg; probeer het morgen opnieuw');

  const uit = await db
    .prepare(`INSERT INTO ouder_vragen (kind_id, aanvrager_id, voornaam, achternaam, email, gsm) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (kind_id, email) DO NOTHING`)
    .bind(kind.id, persoon.id, velden.voornaam, velden.achternaam, velden.email, velden.tel_gsm ?? null)
    .run();
  if (!uit.meta?.changes) return fout(409, 'dat is al gevraagd; de club bekijkt het');
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'tweede ouder gevraagd', details: `voor ${naam(kind)}` });
  for (const id of await clubbeheerders(db)) {
    await stuur(ctx, {
      persoon_id: id, onderwerp: `Tweede ouder voor ${naam(kind)}`, kort: `${naam(persoon)} vraagt een tweede ouder voor ${naam(kind)}`,
      inhoud: `${naam(persoon)} vraagt om ${naam(velden)} toe te voegen als ouder van ${naam(kind)}.\n\nKeur het goed of weiger het bij Beheer, Personen.`,
    });
  }
  return json({ ok: true });
}

const LIJST = `SELECT v.id, v.kind_id, v.aanvrager_id, v.voornaam, v.achternaam, v.email, v.gsm, v.gevraagd_op,
    trim(k.voornaam || ' ' || k.achternaam) AS kind, trim(a.voornaam || ' ' || a.achternaam) AS aanvrager,
    b.id AS bestaat_id, trim(b.voornaam || ' ' || b.achternaam) AS bestaat, b.actief AS bestaat_actief
  FROM ouder_vragen v
  JOIN personen k ON k.id = v.kind_id AND k.is_testpersoon = 0
  JOIN personen a ON a.id = v.aanvrager_id
  LEFT JOIN personen b ON lower(b.email) = v.email`;

/** GET /api/admin/oudervragen */
export async function ouderVragenTonen({ db }) {
  const { results = [] } = await db.prepare(`${LIJST} ORDER BY v.id`).all();
  return json({ vragen: results.map(({ kind_id, aanvrager_id, bestaat_id, bestaat_actief, ...v }) => v) });
}

/**
 * POST /api/admin/oudervragen  { id, goed: ja/nee }
 *
 * Staat het adres al bij iemand, dan koppelen we die persoon; het scherm zegt vooraf
 * wie dat is. Anders komt er een nieuwe fiche.
 */
export async function ouderVraagBeslissen(ctx) {
  const { db, persoon: beheerder, request } = ctx;
  const { id, goed } = (await leesJson(request)) ?? {};
  if (typeof goed !== 'boolean') return fout(400, 'goedkeuren of weigeren?');
  const v = await db.prepare(`${LIJST} WHERE v.id = ?`).bind(Number(id) || 0).first();
  if (!v) return fout(404, 'die vraag staat er niet meer');
  const wie = naam(v);
  const klaar = () => db.prepare(`DELETE FROM ouder_vragen WHERE id = ?`).bind(v.id).run();

  if (!goed) {
    await klaar();
    await logSchrijf(db, { soort: 'beheer', wie: beheerder.id, wat: 'tweede ouder geweigerd', details: `${wie}, voor ${v.kind}` });
    await stuur(ctx, {
      persoon_id: v.aanvrager_id, onderwerp: `Tweede ouder voor ${v.kind}`, kort: `De club voegde ${wie} niet toe`,
      inhoud: `De club voegde ${wie} niet toe als ouder van ${v.kind}. Heb je daar vragen over, neem dan contact op met de club.`,
    });
    return json({ ok: true });
  }

  if (v.bestaat_id && v.bestaat_actief !== 1) return fout(409, `dat adres hoort bij ${v.bestaat}, en die staat op te verwijderen`);
  const ouder = v.bestaat_id ?? `p-${crypto.randomUUID()}`;
  if (!v.bestaat_id) {
    await db.prepare(`INSERT INTO personen (id, voornaam, achternaam, email, tel_gsm, taal) VALUES (?, ?, ?, ?, ?, ${TAAL_VAN_DE_CLUB})`).bind(ouder, v.voornaam, v.achternaam, v.email, v.gsm).run();
  }
  const mis = await koppelOuder(db, ouder, v.kind_id);
  if (mis) {
    if (!v.bestaat_id) await db.prepare(`DELETE FROM personen WHERE id = ?`).bind(ouder).run();
    return fout(400, mis);
  }
  await klaar();
  await logSchrijf(db, { soort: 'beheer', wie: beheerder.id, wat: 'ouder gekoppeld', details: `${ouder} is ouder van ${v.kind_id}, op vraag van ${v.aanvrager_id}` });
  await stuur(ctx, {
    persoon_id: ouder, onderwerp: `Je staat nu bij ${v.kind}`, kort: `Je bent toegevoegd als ouder van ${v.kind}`,
    inhoud: `De club voegde je toe als ouder van ${v.kind}. Je ziet nu de agenda en kan antwoorden in naam van je kind.\n\nMeld je aan met ${v.email}:\n${await appAdres(db, new URL(request.url).origin)}`,
  });
  await stuur(ctx, {
    persoon_id: v.aanvrager_id, onderwerp: `Tweede ouder voor ${v.kind}`, kort: `${wie} is toegevoegd als ouder van ${v.kind}`,
    inhoud: `${wie} is toegevoegd als ouder van ${v.kind} en kreeg een bericht om zich aan te melden.`,
  });
  return json({ ok: true });
}
