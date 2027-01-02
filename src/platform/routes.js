// De routes van het platform (S32, 0.86.0). Ze horen bij geen club, dus index.js geeft
// ze de hele omgeving van Cloudflare in plaats van die van één club.
//
// Wat hier naar buiten gaat over een club, zijn aantallen en namen van taken. Geen
// persoon, geen adres van een lid, geen tekst van een foutmelding: die noemt er soms een.

import { json, fout, leesJson } from '../lib/http.js';
import { eigenHerkomst, leesSessie } from '../lib/sessies.js';
import { clubVoorAdres } from '../clubs.js';
import { MODULES, GEBLOKKEERD, leesGekozen } from '../lib/modules.js';
import { logSchrijf } from '../lib/logboek.js';
import { mailstand } from '../lib/maildienst.js';
import { VERSIE } from '../versie.js';
import { isPlatformbeheerder, platformLog } from './platform.js';
import { STRUCTUUR } from './structuur.js';

const alles = async (opdracht) => (await opdracht.all()).results ?? [];

/** Wat er in deze databank ontbreekt om met deze versie te werken. */
export async function watOntbreekt(db) {
  const tabellen = Object.keys(STRUCTUUR.tabellen);
  // De namen komen uit de code. Rechtstreeks door sqlite_master lopen kan niet: D1 heeft een eigen tabel die niemand mag lezen.
  const [kolommen, andere] = await Promise.all([
    alles(db.prepare(`SELECT j.value AS tabel, p.name AS kolom FROM json_each(?) j JOIN pragma_table_info(j.value) p`).bind(JSON.stringify(tabellen))),
    alles(db.prepare(`SELECT name FROM sqlite_master WHERE type <> 'table'`)),
  ]);
  const er = new Map();
  for (const k of kolommen) er.set(k.tabel, (er.get(k.tabel) ?? new Set()).add(k.kolom));
  const namen = new Set(andere.map((a) => a.name));
  return [
    ...tabellen.flatMap((t) => (er.has(t) ? STRUCTUUR.tabellen[t].filter((k) => !er.get(t).has(k)).map((k) => `${t}.${k}`) : [t])),
    ...STRUCTUUR.andere.filter((n) => !namen.has(n)),
  ];
}

async function clubstand(omgeving, club) {
  const basis = { code: club.code, adres: `https://${club.adressen[0]}` };
  const db = omgeving[club.binding];
  if (!db) return { ...basis, mis: 'De databank is niet gekoppeld (wrangler.toml).' };
  try {
    const ontbreekt = await watOntbreekt(db);
    if (ontbreekt.length) return { ...basis, mis: 'De SQL van deze versie is hier nog niet uitgevoerd.', ontbreekt };
    const [rijen, cijfers, mislukt] = await Promise.all([
      alles(db.prepare(`SELECT sleutel, waarde FROM instellingen WHERE sleutel IN ('clubnaam', 'app_adres', 'modules_uit', '${GEBLOKKEERD}', 'bericht_modus', 'meekijken_tot')`)),
      db.prepare(
        `SELECT (SELECT count(*) FROM personen WHERE actief = 1 AND is_testpersoon = 0) AS personen,
                (SELECT count(*) FROM accounts) AS accounts,
                (SELECT count(*) FROM logboek WHERE afgehandeld = 0) AS open,
                (SELECT count(*) FROM mail_wachtrij) AS wachtend,
                (SELECT max(geeindigd) FROM taak_runs) AS laatste,
                (SELECT max(geeindigd) < datetime('now', '-26 hours') FROM taak_runs) AS stil`
      ).first(),
      alles(db.prepare(`SELECT taak FROM taak_runs r WHERE status = 'fout' AND id = (SELECT max(id) FROM taak_runs WHERE taak = r.taak) ORDER BY taak`)),
    ]);
    const i = Object.fromEntries(rijen.map((r) => [r.sleutel, r.waarde]));
    const uit = leesGekozen(i.modules_uit);
    const geblokkeerd = leesGekozen(i[GEBLOKKEERD]);
    return {
      ...basis,
      naam: i.clubnaam || club.code,
      // Een nieuwe club zonder eigen adres verwijst in haar mails naar de eerste club.
      adres: i.app_adres || basis.adres,
      adres_onbekend: !club.adressen.some((a) => `https://${a}` === i.app_adres),
      berichten: i.bericht_modus,
      personen: cijfers.personen, accounts: cijfers.accounts, open: cijfers.open, wachtend: cijfers.wachtend,
      laatste: cijfers.laatste, stil: cijfers.laatste === null || cijfers.stil === 1,
      mislukt: mislukt.map((m) => m.taak),
      meekijken_tot: i.meekijken_tot > new Date().toISOString().slice(0, 19).replace('T', ' ') ? i.meekijken_tot : null,
      modules: MODULES.map((m) => ({ code: m.code, naam: m.naam, beschikbaar: !geblokkeerd.includes(m.code), uitgezet: uit.includes(m.code) })),
    };
  } catch (e) {
    // De melding van D1 gaat over tabellen, niet over personen.
    return { ...basis, mis: `De databank antwoordt niet: ${String(e?.message || e).slice(0, 200)}` };
  }
}

/** GET /api/platform */
async function overzicht({ omgeving, clubs, email }) {
  const db = omgeving.PLATFORM;
  const [standen, mails, beheerders, logboek] = await Promise.all([
    Promise.all(clubs.map((c) => clubstand(omgeving, c))),
    mailstand(db),
    alles(db.prepare(`SELECT email, toegevoegd FROM beheerders ORDER BY email`)),
    alles(db.prepare(`SELECT tijdstip, wie, club, wat, details FROM logboek ORDER BY id DESC LIMIT 50`)),
  ]);
  return json({ versie: VERSIE, ik: email, clubs: standen, mails: { grens: mails.grens, gebruikt: mails.gebruikt }, beheerders, logboek });
}

/** POST /api/platform/module { club, code, beschikbaar } */
async function moduleBeschikbaar(ctx) {
  const { omgeving, clubs, body, email } = ctx;
  const club = clubs.find((c) => c.code === body.club);
  const m = MODULES.find((x) => x.code === body.code);
  if (!club || !omgeving[club.binding]) return fout(400, 'onbekende club');
  if (!m || typeof body.beschikbaar !== 'boolean') return fout(400, 'onbekende module');
  const db = omgeving[club.binding];
  const nu = leesGekozen(await db.prepare(`SELECT waarde FROM instellingen WHERE sleutel = ?`).bind(GEBLOKKEERD).first('waarde'));
  if (nu.includes(m.code) === body.beschikbaar) {
    const nieuw = body.beschikbaar ? nu.filter((c) => c !== m.code) : [...nu, m.code];
    await db
      .prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`)
      .bind(GEBLOKKEERD, nieuw.join(','))
      .run();
    const wat = `module ${body.beschikbaar ? 'beschikbaar gemaakt' : 'niet meer beschikbaar'}`;
    await logSchrijf(db, { soort: 'beheer', wat, details: `${m.naam}, door de platformbeheerder` });
    await platformLog(omgeving, { wie: email, club: club.code, wat, details: m.naam });
  }
  return overzicht(ctx);
}

/** POST /api/platform/daggrens { aantal } — de grens van Resend, voor alle clubs samen. */
async function daggrens(ctx) {
  const n = ctx.body.aantal;
  if (!Number.isInteger(n) || n < 20 || n > 50000) return fout(400, 'geef een getal van 20 tot 50000');
  await ctx.omgeving.PLATFORM
    .prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES ('mail_daggrens', ?) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`)
    .bind(String(n))
    .run();
  await platformLog(ctx.omgeving, { wie: ctx.email, wat: 'daggrens van de mails gewijzigd', details: String(n) });
  return overzicht(ctx);
}

/** POST /api/platform/beheerder { email } */
async function beheerderErbij(ctx) {
  const adres = String(ctx.body.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adres)) return fout(400, 'dat is geen e-mailadres');
  const uit = await ctx.omgeving.PLATFORM.prepare(`INSERT INTO beheerders (email) VALUES (?) ON CONFLICT DO NOTHING`).bind(adres).run();
  if (uit.meta.changes) await platformLog(ctx.omgeving, { wie: ctx.email, wat: 'platformbeheerder toegevoegd', details: adres });
  return overzicht(ctx);
}

/** POST /api/platform/beheerder/weg { email }  Niet jezelf: zo blijft er altijd iemand over. */
async function beheerderWeg(ctx) {
  const adres = String(ctx.body.email ?? '').trim().toLowerCase();
  if (adres === ctx.email) return fout(400, 'jezelf wegnemen kan niet; laat dat een andere platformbeheerder doen');
  const uit = await ctx.omgeving.PLATFORM.prepare(`DELETE FROM beheerders WHERE email = ?`).bind(adres).run();
  if (uit.meta.changes) await platformLog(ctx.omgeving, { wie: ctx.email, wat: 'platformbeheerder weggenomen', details: adres });
  return overzicht(ctx);
}

export const PLATFORMROUTES = [
  { methode: 'GET', pad: '/api/platform', doe: overzicht },
  { methode: 'POST', pad: '/api/platform/module', doe: moduleBeschikbaar },
  { methode: 'POST', pad: '/api/platform/daggrens', doe: daggrens },
  { methode: 'POST', pad: '/api/platform/beheerder', doe: beheerderErbij },
  { methode: 'POST', pad: '/api/platform/beheerder/weg', doe: beheerderWeg },
];

export const isPlatformpad = (pad) => pad === '/api/platform' || pad.startsWith('/api/platform/');

/**
 * Eén deur voor alle routes hierboven: aangemeld, en bij de platformbeheerders. Wie
 * aangemeld is maar er niet bij hoort, krijgt hetzelfde antwoord als bij een pad dat
 * niet bestaat.
 */
export async function platformVerzoek(request, omgeving, clubs) {
  const niets = () => fout(404, 'onbekende route');
  const pad = new URL(request.url).pathname;
  const route = PLATFORMROUTES.find((r) => r.methode === request.method && r.pad === pad);
  if (!route || !omgeving.PLATFORM) return niets();
  // Aanmelden doe je bij een club: die van het adres waarop deze pagina openstaat.
  const club = clubVoorAdres(new URL(request.url).hostname, clubs);
  // Niet vanuit de demo: wie daar de beheerder speelt, kan elk e-mailadres aan een verzonnen persoon geven (S110).
  if (club?.demo) return niets();
  const sessie = club && omgeving[club.binding] ? await leesSessie(omgeving[club.binding], request) : null;
  if (!sessie) return fout(401, 'aanmelden vereist');
  if (request.method !== 'GET' && !eigenHerkomst(request)) return fout(403, 'dat kan enkel vanuit de app zelf');
  const { email } = sessie;
  if (!(await isPlatformbeheerder(omgeving, email))) return niets();
  return route.doe({ omgeving, clubs, email, body: request.method === 'POST' ? ((await leesJson(request)) ?? {}) : {} });
}
