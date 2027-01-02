// De demo leegmaken en opnieuw vullen (S110, 0.114.0), elke nacht en op vraag.
//
// In één bundel: alles of niets. Mislukt er iets, dan blijft staan wat er stond. Een bundel telt
// voor Cloudflare als één opdracht aan de databank.
//
// Dit wist elke tabel. Daarom is er maar één weg naartoe: met de databank die omgevingVan() aan
// een club met `demo: true` geeft. Ter controle moet ze ook zelf zeggen dat ze de demo is, of leeg zijn.

import { STRUCTUUR } from '../platform/structuur.js';
import { brusselDatum } from '../lib/klok.js';
import { logBegrensd } from '../lib/logboek.js';
import { demoGegevens } from './gegevens.js';

/** Het uur in België waarop de demo opnieuw begint. */
export const UUR = 4;

/**
 * Een opdracht per vorm van rij, hoeveel rijen het er ook zijn: D1 laat maar honderd waarden per
 * opdracht toe. Een veld dat ontbreekt, krijgt zo de standaard van het schema en niet NULL.
 */
function voegToe(db, tabel, rijen) {
  const vormen = new Map();
  for (const r of rijen) {
    const vorm = Object.keys(r).join(', ');
    if (!vormen.has(vorm)) vormen.set(vorm, []);
    vormen.get(vorm).push(Object.values(r));
  }
  return [...vormen].map(([vorm, waarden]) =>
    db
      .prepare(`INSERT INTO ${tabel} (${vorm}) SELECT ${waarden[0].map((_, i) => `json_extract(value, '$[${i}]')`).join(', ')} FROM json_each(?)`)
      .bind(JSON.stringify(waarden))
  );
}

/** Staan hier leden van een echte club, dan nooit. */
async function magWissen(db) {
  const r = await db
    .prepare(`SELECT (SELECT count(*) FROM personen) AS personen, (SELECT count(*) FROM instellingen WHERE sleutel = 'demo_gevuld') AS demo`)
    .first();
  return r.demo === 1 || r.personen === 0;
}

export async function vul(db, nu = new Date()) {
  if (!(await magWissen(db))) throw new Error('deze databank is niet die van de demo: er staan al personen in');
  const { tabellen } = demoGegevens(nu);
  const alles = { ...STRUCTUUR.begin };
  for (const [t, rijen] of Object.entries(tabellen)) alles[t] = [...(alles[t] ?? []), ...rijen];
  const sleutels = new Set(tabellen.instellingen.map((i) => i.sleutel));
  alles.instellingen = [...STRUCTUUR.begin.instellingen.filter((i) => !sleutels.has(i.sleutel)), ...tabellen.instellingen];

  await db.batch([
    // Wie kijkt, blijft binnen. Zijn persoon komt straks terug met hetzelfde adres.
    db.prepare(`UPDATE sessies SET persoon_id = NULL`),
    db.prepare(`DELETE FROM sessies WHERE laatst_gezien < datetime('now', '-30 days')`),
    ...[...STRUCTUUR.volgorde].reverse().filter((t) => t !== 'sessies').map((t) => db.prepare(`DELETE FROM ${t}`)),
    ...STRUCTUUR.volgorde.filter((t) => alles[t]?.length).flatMap((t) => voegToe(db, t, alles[t])),
    db.prepare(`UPDATE sessies SET persoon_id = (SELECT id FROM personen p WHERE p.email = sessies.email)`),
  ]);
}

/** Lukte de nacht niet, dan zou alles een dag ouder zijn: dan eerst vullen. */
export async function vulAlsOud(db, nu = new Date()) {
  const vers = await db.prepare(`SELECT 1 AS ja FROM instellingen WHERE sleutel = 'demo_gevuld' AND gewijzigd > datetime(?, '-26 hours')`).bind(nu.toISOString().slice(0, 19).replace('T', ' ')).first('ja');
  if (!vers) await vul(db, nu);
}

/**
 * Elk uur geroepen: vult op het uur hierboven, en later op de dag enkel als dat niet gelukt is.
 * Cloudflare breekt op het gratis plan een taak af die te veel rekent, zonder fout die we kunnen
 * vangen: een uur later opnieuw proberen is dan het enige dat helpt.
 */
export async function demoNacht(db, uur, nu = new Date()) {
  if (uur < UUR) return;
  try {
    if (uur > UUR && (await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'demo_gevuld'`).first('waarde')) === brusselDatum(nu)) return;
    await vul(db, nu);
  } catch (e) {
    await logBegrensd(db, { soort: 'taak', wat: 'de demo opnieuw vullen mislukte', details: String(e?.message ?? e) });
  }
}
