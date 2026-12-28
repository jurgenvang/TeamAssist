// Elke nacht een volledige backup buiten de databank (S25, 0.88.0), in R2.
//
// Versleuteld met de publieke sleutel van de club: de app kan ze maken, maar niet lezen.
// De geheime helft staat in een bestand bij de club (public/js/nachtbackup.js).
//
// Een Worker heeft op het gratis plan tien milliseconden rekentijd. Daarom maakt SQLite
// zelf de JSON, en gaat het in stukken: per keer hoogstens BUDGET tekens, het volgende uur
// verder waar het stopte. De stand staat in `instellingen`.
//
// Een object is één leesbare regel (de kop) en daarna de versleutelde inhoud, zoals het
// bestand van public/js/backup.js. De kop zelf is mee beschermd.

import { SLEUTELNAAM } from './antwoordlink.js';
import { alleTabellen } from './backup.js';
import { brusselDatum, brusselUur, plusDagen } from './klok.js';
import { VERSIE } from '../versie.js';

export const PUBLIEK = 'nachtbackup_sleutel';
export const STAND = 'nachtbackup_stand';
export const DAGEN = 30;
export const UREN = [1, 2, 4, 5];
export const BUDGET = 1_000_000;
// D1 geeft hoogstens 2 MB per antwoord: past een blad niet, dan een kleiner.
const BLADEN = [500, 50, 5];

const naarBase64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const naarBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const rsa = { name: 'RSA-OAEP', hash: 'SHA-256' };

/** De publieke sleutel als sleutel, of null als het er geen goede is. */
export async function leesPubliek(spki) {
  try {
    const k = await crypto.subtle.importKey('spki', naarBytes(spki), rsa, true, ['encrypt']);
    return k.algorithm.modulusLength >= 3072 ? k : null;
  } catch {
    return null;
  }
}

/** Een kort kenmerk, om te zien welk sleutelbestand erbij hoort. */
export async function vinger(spki) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', naarBytes(spki)))].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function versleutelStuk(publiek, kenmerk, wat, tekst) {
  const sleutel = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const omslag = await crypto.subtle.encrypt(rsa, publiek, await crypto.subtle.exportKey('raw', sleutel));
  const kop = new TextEncoder().encode(`${JSON.stringify({ 'teamassist-nacht': 1, ...wat, kenmerk, sleutel: naarBase64(omslag), iv: naarBase64(iv) })}\n`);
  const geheim = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: kop }, sleutel, new TextEncoder().encode(tekst)));
  const uit = new Uint8Array(kop.length + geheim.length);
  uit.set(kop);
  uit.set(geheim, kop.length);
  return uit;
}

// D1 laat per functie 32 argumenten toe, en personen heeft er meer: per dertig in een groep.
const alsRij = (kolommen) => {
  const groepen = [];
  for (let i = 0; i < kolommen.length; i += 30) groepen.push(`json_array(${kolommen.slice(i, i + 30).map((k) => `"${k}"`).join(', ')})`);
  return `json_array(${groepen.join(', ')})`;
};

/** Eén blad van een tabel, als tekst. SQLite maakt de JSON. */
async function blad(db, tabel, kolommen, na) {
  const zonder = tabel === 'instellingen' ? `AND sleutel NOT IN ('${SLEUTELNAAM}', '${STAND}')` : '';
  for (const per of BLADEN) {
    try {
      const r = await db.prepare(
        `SELECT count(*) AS n, max(_r) AS laatste, json_group_array(json(rij)) AS rijen
           FROM (SELECT rowid AS _r, ${alsRij(kolommen)} AS rij FROM "${tabel}" WHERE rowid > ?1 ${zonder} ORDER BY rowid LIMIT ${per})`
      ).bind(na).first();
      return { ...r, volgende: r.n === per ? r.laatste : null };
    } catch (e) {
      if (per === BLADEN.at(-1)) throw e;
    }
  }
  return null;
}

const leesStand = async (db) => { try { return JSON.parse((await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(STAND).first('waarde')) ?? 'null'); } catch { return null; } };
const bewaar = (db, sleutel, waarde) => db
  .prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`).bind(sleutel, waarde).run();

const map = (env) => `${env.CLUB?.code ?? 'club'}/`;

/** De nachten die er staan, nieuwste eerst. */
export async function nachten(env) {
  const uit = [];
  let cursor;
  do {
    const l = await env.NACHTBACKUP.list({ prefix: map(env), delimiter: '/', cursor });
    uit.push(...(l.delimitedPrefixes ?? []));
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
  return uit.map((p) => p.slice(map(env).length, -1)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse();
}

async function wis(env, dag) {
  let l;
  do {
    l = await env.NACHTBACKUP.list({ prefix: `${map(env)}${dag}/` });
    if (l.objects.length) await env.NACHTBACKUP.delete(l.objects.map((o) => o.key));
  } while (l.truncated);
}

export const stukLezen = (env, dag, deel) => env.NACHTBACKUP.get(`${map(env)}${dag}/${deel}`);

/** Wat ouder is dan dertig dagen, gaat weg: dat staat zo in de privacyverklaring. */
export async function ruimOp(env, vandaag = brusselDatum()) {
  const grens = plusDagen(vandaag, -DAGEN);
  const oud = (await nachten(env)).filter((d) => d < grens);
  for (const d of oud) await wis(env, d);
  return oud.length;
}

/**
 * Een stuk verder met de backup van vandaag.
 * @param {boolean} opnieuw  begin van voren, ook als die van vandaag al klaar is
 * @returns {{klaar: boolean, delen: number, gewist?: number}|{wacht: string}}
 */
export async function maakVerder({ db, env }, { opnieuw = false, budget = BUDGET, nu = new Date() } = {}) {
  if (!env.NACHTBACKUP) return { wacht: 'er is geen opslag gekoppeld (NACHTBACKUP)' };
  const dag = brusselDatum(nu);
  // Opruimen hangt niet af van een sleutel of van een backup die lukt.
  const gewist = await ruimOp(env, dag);
  const spki = await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(PUBLIEK).first('waarde');
  const publiek = spki && (await leesPubliek(spki));
  if (!publiek) return { wacht: 'er is nog geen sleutelbestand gemaakt', gewist };
  const kenmerk = await vinger(spki);

  let stand = await leesStand(db);
  if (opnieuw || stand?.dag !== dag || stand.kenmerk !== kenmerk) {
    await wis(env, dag);
    stand = { dag, kenmerk, tabellen: (await alleTabellen(db)).sort(), i: 0, na: 0, delen: [], klaar: false };
  }
  if (stand.klaar) return { klaar: true, delen: stand.delen.length, gewist };

  let gedaan = 0;
  while (stand.i < stand.tabellen.length && gedaan < budget) {
    const tabel = stand.tabellen[stand.i];
    const kolommen = ((await db.prepare(`PRAGMA table_info("${tabel}")`).all()).results ?? []).map((k) => k.name);
    const b = await blad(db, tabel, kolommen, stand.na);
    if (b.n) {
      const deel = `${String(stand.delen.length).padStart(4, '0')}-${tabel}`;
      await env.NACHTBACKUP.put(`${map(env)}${dag}/${deel}`, await versleutelStuk(publiek, kenmerk, { tabel, kolommen, dag }, b.rijen));
      stand.delen.push(deel);
      gedaan += b.rijen.length;
    }
    stand.na = b.volgende ?? 0;
    if (!b.volgende) stand.i += 1;
    // Na elk stuk: valt de Worker stil op zijn rekentijd, dan gaat het volgende uur verder.
    if (b.n) await bewaar(db, STAND, JSON.stringify(stand));
  }
  if (stand.i >= stand.tabellen.length) {
    const weg = ((await db.prepare(`SELECT id FROM gewiste_personen`).all()).results ?? []).map((r) => r.id);
    // Als laatste: staat dit stuk er, dan is de backup volledig.
    await env.NACHTBACKUP.put(`${map(env)}${dag}/inhoud`, await versleutelStuk(publiek, kenmerk, { tabel: null, dag }, JSON.stringify({ versie: VERSIE, gemaakt: nu.toISOString(), delen: stand.delen, gewist: weg })));
    stand.klaar = true;
  }
  await bewaar(db, STAND, JSON.stringify(stand));
  return { klaar: stand.klaar, delen: stand.delen.length, gewist };
}

/** De geplande taak. Is de nacht om en is hij niet klaar, dan is dat een fout. */
export async function nachtbackup(ctx, nu = new Date()) {
  const uit = await maakVerder(ctx, { nu });
  if (uit.klaar === false && brusselUur(nu) >= UREN.at(-1)) throw new Error(`de backup van deze nacht is niet volledig (${uit.delen} stukken)`);
  return uit;
}

export const standVan = leesStand;
export const bewaarSleutel = (db, spki) => bewaar(db, PUBLIEK, spki);
