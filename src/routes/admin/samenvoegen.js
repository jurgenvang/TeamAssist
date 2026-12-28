// Twee fiches van dezelfde persoon tot één maken (S24, 0.88.0). De regels: lib/samenvoegen.js.

import { fout, json, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { KEUZEVELDEN, magNiet, opdrachtenSamenvoegen, vergelijk } from '../../lib/samenvoegen.js';

const naam = (p) => `${p.voornaam} ${p.achternaam}`.trim();

async function haal(db, houdId, wegId) {
  const een = (id) => db.prepare(`SELECT * FROM personen WHERE id = ?`).bind(id ?? '').first();
  const [houd, weg] = await Promise.all([een(houdId), een(wegId)]);
  // Een ouder heeft zelf geen ouder in de app: samen zou er zo een keten ontstaan.
  const familie = await db.prepare(
    `SELECT 1 AS ja FROM ouder_kind o WHERE o.ouder_id IN (?1, ?2) AND EXISTS (SELECT 1 FROM ouder_kind k WHERE k.kind_id IN (?1, ?2)) LIMIT 1`
  ).bind(houdId ?? '', wegId ?? '').first();
  return { houd, weg, mis: magNiet(houd, weg, { familie: Boolean(familie) }) };
}

/** GET /api/admin/persoon/samenvoegen?houd=&weg= */
export async function samenvoegenBekijken({ db, request }) {
  const vraag = new URL(request.url).searchParams;
  const { houd, weg, mis } = await haal(db, vraag.get('houd'), vraag.get('weg'));
  if (mis) return fout(400, mis);
  const wat = await db.prepare(
    `SELECT (SELECT count(DISTINCT team_guid) FROM team_spelers WHERE persoon_id = ?1) AS ploegen, (SELECT count(*) FROM rollen WHERE persoon_id = ?1) AS rollen,
            (SELECT count(*) FROM ouder_kind WHERE ouder_id = ?1 OR kind_id = ?1) AS familie, (SELECT count(*) FROM aanwezigheden WHERE persoon_id = ?1) AS aanwezigheden,
            (SELECT count(*) FROM accounts WHERE persoon_id = ?1) AS account`
  ).bind(weg.id).first();
  return json({ houd: { id: houd.id, naam: naam(houd) }, weg: { id: weg.id, naam: naam(weg) }, velden: vergelijk(houd, weg), verhuist: wat });
}

/** POST /api/admin/persoon/samenvoegen  { houd, weg, uit_weg: ['email', …] } */
export async function samenvoegen({ db, persoon, request }) {
  const body = (await leesJson(request)) ?? {};
  const uitWeg = Array.isArray(body.uit_weg) ? body.uit_weg : [];
  if (uitWeg.some((v) => !Object.hasOwn(KEUZEVELDEN, v))) return fout(400, 'dat veld bestaat niet');
  const { houd, weg, mis } = await haal(db, body.houd, body.weg);
  if (mis) return fout(400, mis);
  if (weg.id === persoon.id) return fout(400, 'laat je eigen fiche bestaan en kies de andere als dubbele');
  const account = (id) => db.prepare(`SELECT sub, email FROM accounts WHERE persoon_id = ?`).bind(id).first();
  const accounts = { houd: await account(houd.id), weg: await account(weg.id) };
  await db.batch(opdrachtenSamenvoegen(db, houd, weg, uitWeg, accounts));
  await logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat: 'twee fiches samengevoegd', details: `${weg.id} ging op in ${houd.id}${uitWeg.length ? `, met ${uitWeg.join(', ')}` : ''}` });
  return json({ id: houd.id });
}
