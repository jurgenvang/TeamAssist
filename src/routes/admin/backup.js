// Een backup maken en terugzetten (T14, herbouwd in 0.64.0).
//
// Tot 0.63.0 gaf één oproep de hele databank, met alle persoonsgegevens, aan
// elke beheerder. Nu zijn er twee soorten (src/lib/backup.js), en leest de
// browser tabel per tabel, blad per blad: een Worker heeft op het gratis plan te
// weinig rekentijd om alles in één keer om te zetten.
//
// De browser vergelijkt de backup met wat er nu staat (public/js/backup.js) en
// stuurt enkel wat moet veranderen. Hier wordt opnieuw nagekeken wat mag: welke
// tabel, welke kolom, en of iemand gewist is.
//
// De volledige routes vragen het recht van de rol BACKUP én dat van een
// beheerder, en kunnen niet terwijl je als iemand anders werkt (enkelZelf).

import { SLEUTELNAAM } from '../../lib/antwoordlink.js';
import { json, fout, leesJson } from '../../lib/http.js';
import { logSchrijf } from '../../lib/logboek.js';
import { alleTabellen, structuur, CLUBTABELLEN, CLUBINSTELLINGEN, INSTELLING_BLIJFT } from '../../lib/backup.js';
import { VERSIE } from '../../versie.js';

export const PER_BLAD = 2000;
export const PER_KEER = 100;

// Wat er nog van iemand rest nadat hij gewist is: zijn nummer, meer niet.
const gewist = async (db) => ((await db.prepare(`SELECT id FROM gewiste_personen`).all()).results ?? []).map((r) => r.id);

/** Beide soorten delen de code; het recht staat in de routetabel. */
const voor = (soort, doe) => async (ctx) => {
  if (soort === 'volledig' && !ctx.rechten.mag('systeem.beheren')) return fout(403, 'dat kan enkel een beheerder met de rol BACKUP');
  return doe(ctx, soort);
};

/** GET — de vorm van de backup: welke tabellen, in welke volgorde. */
async function inhoud({ db, persoon, request }, soort) {
  // De app vraagt dit ook op om te vergelijken voor een herstel. Dat leest
  // evenveel, dus komt het even goed in het logboek.
  const vergelijken = new URL(request.url).searchParams.get('doel') === 'terugzetten';
  const bewaard = await logSchrijf(db, {
    soort: 'beheer',
    wie: persoon.id,
    wat: `${soort === 'volledig' ? 'volledige backup, met persoonsgegevens' : 'backup zonder persoonsgegevens'}: ${vergelijken ? 'vergeleken' : 'gedownload'}`,
  });
  // Zonder spoor geen persoonsgegevens.
  if (!bewaard && soort === 'volledig') return fout(503, 'dat lukt nu even niet');
  return json({
    formaat: 2, versie: VERSIE, soort, gemaakt: new Date().toISOString(),
    tabellen: await structuur(db, soort),
    blijft: INSTELLING_BLIJFT,
    gewist: soort === 'volledig' ? await gewist(db) : [],
  });
}

/**
 * De testpersoon hoort niet in een backup (T12). Wat van hem is, valt weg; waar
 * hij enkel iets wijzigde aan andermans rij, blijft die rij staan zonder hem.
 */
function zonderTestpersoon(rijen, test) {
  if (!test.size) return rijen;
  return rijen
    .filter((r) => !r.is_testpersoon && !['persoon_id', 'kind_id', 'ouder_id'].some((k) => test.has(r[k])))
    .map((r) => Object.fromEntries(Object.entries(r).map(([k, w]) => [k, k.endsWith('_door') && test.has(w) ? null : w])));
}

/** Een spoor per kwartier, want een backup gaat in veel stukken. Onwaar: het lukte niet. */
async function spoor(db, persoon, wat, zelfde = wat) {
  const al = await db.prepare(`SELECT 1 AS ja FROM logboek WHERE wie = ? AND wat LIKE ? AND tijdstip > datetime('now', '-15 minutes') LIMIT 1`).bind(persoon.id, zelfde).first();
  return Boolean(al) || logSchrijf(db, { soort: 'beheer', wie: persoon.id, wat });
}

/** GET ?tabel=&na= — één blad van één tabel. */
async function blad({ db, persoon, request }, soort) {
  // De app vraagt eerst de inhoud op, en dat staat in het logboek. Wie de bladen rechtstreeks
  // opvroeg, las tot 0.95.0 alle personen zonder spoor.
  if (soort === 'volledig' && !(await spoor(db, persoon, 'volledige backup, met persoonsgegevens: gelezen', 'volledige backup, met persoonsgegevens: %'))) return fout(503, 'dat lukt nu even niet');
  const vraag = new URL(request.url).searchParams;
  const naam = vraag.get('tabel');
  if (!(await alleTabellen(db)).includes(naam)) return fout(404, 'die tabel bestaat niet');
  if (soort === 'club' && !Object.hasOwn(CLUBTABELLEN, naam)) return fout(403, 'die tabel bevat persoonsgegevens');

  const r = await db
    .prepare(`SELECT rowid AS _blad, * FROM "${naam}" WHERE rowid > ? ORDER BY rowid LIMIT ${PER_BLAD}`)
    .bind(Number(vraag.get('na')) || 0)
    .all();
  let rijen = r.results ?? [];
  const volgende = rijen.length === PER_BLAD ? rijen.at(-1)._blad : null;
  const weg = ['_blad', ...(soort === 'club' ? Object.keys(CLUBTABELLEN[naam]) : [])];
  rijen = rijen.map((rij) => Object.fromEntries(Object.entries(rij).filter(([k]) => !weg.includes(k))));
  if (soort === 'club' && naam === 'instellingen') rijen = rijen.filter((x) => CLUBINSTELLINGEN.includes(x.sleutel));
  // Wie die sleutel heeft, kan antwoordlinks namaken. Na een herstel maakt de app een nieuwe.
  if (naam === 'instellingen') rijen = rijen.filter((x) => x.sleutel !== SLEUTELNAAM);
  if (soort === 'volledig') {
    const test = await db.prepare(`SELECT id FROM personen WHERE is_testpersoon = 1`).all();
    rijen = zonderTestpersoon(rijen, new Set((test.results ?? []).map((x) => x.id)));
  }
  return json({ rijen, volgende });
}

const isWaarde = (w) => w === null || typeof w === 'string' || (typeof w === 'number' && Number.isFinite(w));

/** POST { tabel, nieuw: [rij], gewijzigd: [rij] } — hoogstens honderd rijen. */
async function terugzetten({ db, persoon, request }, soort) {
  const body = (await leesJson(request)) ?? {};
  const nieuw = Array.isArray(body.nieuw) ? body.nieuw : [];
  const gewijzigd = Array.isArray(body.gewijzigd) ? body.gewijzigd : [];
  const alle = [...nieuw, ...gewijzigd];
  if (!alle.length || alle.length > PER_KEER) return fout(400, `stuur 1 tot ${PER_KEER} rijen`);

  const t = (await structuur(db, soort)).find((x) => x.naam === body.tabel);
  if (!t || !t.terug) return fout(400, 'die tabel kan je hiermee niet terugzetten');
  if (gewijzigd.length && !t.bijwerken) return fout(400, 'in die tabel wordt niets overschreven');
  for (const rij of alle) {
    if (!rij || typeof rij !== 'object' || !t.sleutel.every((k) => rij[k] !== null && rij[k] !== undefined)) return fout(400, 'een rij zonder sleutel');
    if (!Object.entries(rij).every(([k, w]) => t.kolommen.includes(k) && isWaarde(w))) return fout(400, 'een rij met een kolom die er niet in hoort');
  }
  if (t.naam === 'instellingen') {
    if (soort === 'club' && alle.some((r) => !CLUBINSTELLINGEN.includes(r.sleutel))) return fout(400, 'die instelling zit niet in een backup zonder persoonsgegevens');
    if (gewijzigd.some((r) => INSTELLING_BLIJFT.includes(r.sleutel))) return fout(400, 'die instelling verander je enkel zelf');
  }
  // Wie gewist is, blijft gewist, ook als de vergelijking iets miste.
  if (t.naam === 'personen') {
    const weg = new Set(await gewist(db));
    if (alle.some((r) => weg.has(r.id))) return fout(409, 'iemand in deze backup is intussen gewist');
  }

  // Een spoor vóór er iets verandert.
  if (!(await spoor(db, persoon, soort === 'volledig' ? 'volledige backup teruggezet' : 'backup zonder persoonsgegevens teruggezet'))) return fout(503, 'dat lukt nu even niet');

  const opdrachten = nieuw.map((rij) => {
    // Wie een club volgde, staat niet in een clubbackup, maar de kolom is
    // verplicht: dan is het wie ze terugzet.
    const vol = soort === 'club' && t.naam === 'officials_volg_clubs' ? { ...rij, toegevoegd_door: persoon.id } : rij;
    const k = Object.keys(vol);
    return db.prepare(`INSERT INTO "${t.naam}" (${k.map((x) => `"${x}"`).join(', ')}) VALUES (${k.map(() => '?').join(', ')}) ON CONFLICT DO NOTHING`).bind(...Object.values(vol));
  });
  for (const rij of gewijzigd) {
    const k = Object.keys(rij).filter((x) => !t.sleutel.includes(x));
    if (!k.length) continue;
    opdrachten.push(
      db.prepare(`UPDATE "${t.naam}" SET ${k.map((x) => `"${x}" = ?`).join(', ')} WHERE ${t.sleutel.map((x) => `"${x}" = ?`).join(' AND ')}`)
        .bind(...k.map((x) => rij[x]), ...t.sleutel.map((x) => rij[x]))
    );
  }
  try {
    const uit = await db.batch(opdrachten);
    return json({ gedaan: uit.reduce((n, r) => n + (r.meta?.changes ?? 0), 0) });
  } catch (e) {
    // Een bundel is alles of niets: van dit stuk staat er dus niets in.
    return fout(409, `${t.naam}: ${String(e?.message ?? e).slice(0, 200)}`);
  }
}

export const clubInhoud = voor('club', inhoud);
export const clubBlad = voor('club', blad);
export const clubTerugzetten = voor('club', terugzetten);
export const volledigInhoud = voor('volledig', inhoud);
export const volledigBlad = voor('volledig', blad);
export const volledigTerugzetten = voor('volledig', terugzetten);
