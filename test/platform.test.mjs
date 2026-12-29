// De platformbeheerder (S32, 0.86.0).
//
// Het zwaartepunt: hij ziet geen leden. Niet op zijn eigen pagina, niet in een club, en
// met toestemming enkel kijkend en voor even. En alle clubs tellen hun mails samen.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { ROUTES, maakWorker } from '../src/index.js';
import { PLATFORMROUTES, watOntbreekt } from '../src/platform/routes.js';
import { STRUCTUUR } from '../src/platform/structuur.js';
import { bouwStructuur } from '../tools/genereer-controle.mjs';
import { mailOfWacht, mailstand } from '../src/lib/maildienst.js';
import { modulesUit } from '../src/lib/modules.js';
import { aandacht, clubHtml } from '../public/js/platform-tekst.js';
import { meekijkHtml } from '../public/js/schermen/meekijken.js';
import { modulesHtml } from '../public/js/schermen/modules.js';

const lees = (pad) => readFileSync(new URL(`../${pad}`, import.meta.url), 'utf8');
const CLUBS = [
  { code: 'leuvenbears', binding: 'DB', cron: '0 * * * *', adressen: ['leuven.clubassist.org'] },
  { code: 'gent', binding: 'DB_GENT', cron: '1 * * * *', adressen: ['gent.clubassist.org'] },
];

function zetKlaar({ platform = true } = {}) {
  const club = (naam, wie) => {
    const db = maakDb();
    db._sqlite.exec(`UPDATE instellingen SET waarde = '${naam}' WHERE sleutel = 'clubnaam';
      INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1);
      INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('baas', '${wie}', 'Baas', '${wie.toLowerCase()}@x.be'), ('kind', 'Kim', 'Geheim', 'kim@x.be'), ('it', 'Ivo', 'It', 'ivo@x.be');
      INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('it', 'ITADM');
      INSERT INTO taak_runs (taak, geeindigd, status, melding) VALUES ('leden-sync', datetime('now'), 'fout', 'Kim Geheim heeft geen geboortedatum');
      INSERT INTO logboek (soort, wat, details, afgehandeld) VALUES ('fout', 'bericht versturen mislukt', 'kim@x.be', 0);`);
    return db;
  };
  const leuven = club('Leuven', 'Ann');
  const gent = club('Gent', 'Bob');
  gent._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('app_adres', 'https://gent.clubassist.org')`);
  const env = { DB: leuven, DB_GENT: gent, RESEND_API_KEY: 'x' };
  let centraal = null;
  if (platform) {
    centraal = maakDb({ metSchema: false });
    centraal._sqlite.exec(lees('platform-schema.sql').replace('VUL-HIER-JE-ADRES-IN', 'plat@x.be'));
    env.PLATFORM = centraal;
  }
  const worker = maakWorker(CLUBS);
  const vraag = async (pad, wie, { host = 'gent.clubassist.org', methode = null, body = null, kop = {} } = {}) => {
    const r = await worker.fetch(new Request(`https://${host}${pad}`, {
      method: methode ?? (body ? 'POST' : 'GET'),
      headers: { ...(wie ? { cookie: koekje(host.startsWith('gent') ? gent : leuven, `${wie}@x.be`) } : {}), ...kop },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env, {});
    const tekst = await r.text();
    let json = null;
    try { json = JSON.parse(tekst); } catch { /* geen JSON */ }
    return { status: r.status, tekst, body: json };
  };
  return { leuven, gent, centraal, env, vraag };
}

test('de deur: enkel een platformbeheerder, op elke route', async () => {
  const { vraag } = zetKlaar();
  for (const r of PLATFORMROUTES) {
    const o = { methode: r.methode, body: r.methode === 'POST' ? {} : null };
    assert.equal((await vraag(r.pad, null, o)).status, 401, r.pad);
    // Ook een beheerder van een club niet, en die hoort niet te weten dat het bestaat.
    assert.equal((await vraag(r.pad, 'bob', o)).status, 404, r.pad);
  }
  assert.equal((await vraag('/api/platform', 'plat')).status, 200);
  assert.equal((await vraag('/api/platform/iets', 'plat')).status, 404);
  assert.equal((await zetKlaar({ platform: false }).vraag('/api/platform', 'plat')).status, 404, 'zonder centrale databank is er geen platform');
  assert.ok(ROUTES.every((r) => !r.pad.startsWith('/api/platform')), 'een route van een club kent de andere clubs niet');
});

test('het overzicht toont elke club, en geen enkel lid', async () => {
  const { vraag } = zetKlaar();
  const r = await vraag('/api/platform', 'plat');
  assert.deepEqual(r.body.clubs.map((c) => [c.naam, c.personen, c.open, c.mislukt]), [['Leuven', 3, 1, ['leden-sync']], ['Gent', 3, 1, ['leden-sync']]]);
  assert.doesNotMatch(r.tekst, /Kim|Geheim|kim@|bob@|ann@/i);
  // Leuven heeft geen eigen adres ingesteld: haar mails verwijzen naar de standaard.
  assert.deepEqual(r.body.clubs.map((c) => c.adres_onbekend), [true, false]);
});

test('een club zonder databank of met een oude structuur: gezegd, en de rest blijft leesbaar', async () => {
  const { vraag, gent, env } = zetKlaar();
  gent._sqlite.exec('ALTER TABLE personen DROP COLUMN aanmelden_als; DROP TABLE reistijden');
  const oud = (await vraag('/api/platform', 'plat')).body.clubs[1];
  assert.match(oud.mis, /SQL/);
  assert.deepEqual(oud.ontbreekt.sort(), ['personen.aanmelden_als', 'reistijden']);
  assert.match(clubHtml(oud), /personen\.aanmelden_als/);
  delete env.DB_GENT;
  const r = await vraag('/api/platform', 'plat', { host: 'leuven.clubassist.org' });
  assert.match(r.body.clubs[1].mis, /niet gekoppeld/);
  assert.equal(r.body.clubs[0].naam, 'Leuven');
});

test('de lijst voor de controle volgt schema.sql', async () => {
  assert.equal(lees('src/platform/structuur.js'), bouwStructuur(lees('schema.sql')), 'draai node tools/genereer-controle.mjs');
  assert.ok(STRUCTUUR.tabellen.personen.includes('email'));
  assert.deepEqual(await watOntbreekt(maakDb()), []);
});

test('een module die het platform niet aanbiedt, kan de club niet aanzetten', async () => {
  const { vraag, gent, leuven, centraal } = zetKlaar();
  const r = await vraag('/api/platform/module', 'plat', { body: { club: 'gent', code: 'officials', beschikbaar: false } });
  assert.equal(r.status, 200);
  assert.deepEqual([...(await modulesUit(gent))].sort(), ['officials', 'vergoedingen'], 'en wat ervan afhangt');
  assert.equal((await modulesUit(leuven)).size, 0);
  assert.equal((await vraag('/api/admin/officials/overzicht', 'bob')).status, 404);

  const lijst = (await vraag('/api/admin/modules', 'ivo')).body.modules;
  const yo = lijst.find((m) => m.code === 'officials');
  assert.deepEqual([yo.aan, yo.geblokkeerd], [false, true]);
  assert.match(modulesHtml([yo]), /disabled.*Niet beschikbaar voor deze club/s);
  const poging = await vraag('/api/admin/modules', 'ivo', { body: { code: 'officials', aan: true } });
  assert.equal(poging.status, 400);
  assert.match(poging.body.fout, /platformbeheerder/);
  assert.equal((await vraag('/api/admin/modules', 'ivo', { body: { code: 'vergoedingen', aan: true } })).status, 400);

  // Wat de club zelf uitzette, blijft haar keuze als het platform de module teruggeeft.
  assert.equal((await vraag('/api/admin/modules', 'ivo', { body: { code: 'kalender', aan: false } })).status, 200);
  await vraag('/api/platform/module', 'plat', { body: { club: 'gent', code: 'officials', beschikbaar: true } });
  assert.deepEqual([...(await modulesUit(gent))], ['kalender']);

  assert.equal(centraal._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE club = 'gent' AND wie = 'plat@x.be'`).get().n, 2);
  assert.equal(gent._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE details LIKE '%platformbeheerder%'`).get().n, 2, 'de club ziet het ook');
  for (const body of [{ club: 'x', code: 'officials', beschikbaar: true }, { club: 'gent', code: 'x', beschikbaar: true }, { club: 'gent', code: 'officials' }]) {
    assert.equal((await vraag('/api/platform/module', 'plat', { body })).status, 400);
  }
});

test('in een club is hij niemand, tot een clubbeheerder hem laat meekijken', async () => {
  const { vraag, gent, centraal } = zetKlaar();
  const dicht = await vraag('/api/mij', 'plat');
  assert.deepEqual([dicht.status, dicht.body.platform], [403, true]);
  assert.deepEqual((await vraag('/api/mij', 'vreemd')).status, 401);
  assert.equal(gent._sqlite.prepare('SELECT count(*) AS n FROM aanmeldingen_wachtrij').get().n, 0, 'geen lid dat wacht op toegang');

  // Een IT-beheerder ziet zelf geen leden, en kan er dus ook niemand bij laten.
  assert.equal((await vraag('/api/admin/meekijken', 'ivo', { body: { dagen: 1 } })).status, 403);
  assert.equal((await vraag('/api/admin/meekijken', 'bob', { body: { dagen: 30 } })).status, 400);
  assert.equal((await vraag('/api/mij', 'plat')).status, 403);
  const open = await vraag('/api/admin/meekijken', 'bob', { body: { dagen: 1 } });
  assert.equal(open.body.door, 'Bob Baas');

  const mij = await vraag('/api/mij', 'plat');
  assert.equal(mij.status, 200);
  assert.equal(mij.body.meekijken_tot, open.body.tot);
  assert.equal(mij.body.aanmelden_als.bezig, true);
  assert.match((await vraag('/api/admin/personen?zoek=Geheim', 'plat')).tekst, /Kim/);
  assert.equal((await vraag('/api/mij', 'plat', { host: 'leuven.clubassist.org' })).status, 403, 'enkel bij deze club');
  assert.equal(gent._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = 'de platformbeheerder kijkt mee' AND details = 'plat@x.be'`).get().n, 1);
  assert.equal(centraal._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = 'meegekeken' AND club = 'gent'`).get().n, 1);

  // Stoppen werkt meteen.
  await vraag('/api/admin/meekijken', 'bob', { body: { dagen: 0 } });
  assert.equal((await vraag('/api/mij', 'plat')).status, 403);
});

test('wie meekijkt, wijzigt niets, neemt niets mee en leest geen persoonlijke post', async () => {
  const { vraag, gent } = zetKlaar();
  await vraag('/api/admin/meekijken', 'bob', { body: { dagen: 7 } });
  const voor = gent._sqlite.prepare('SELECT (SELECT count(*) FROM instellingen) + (SELECT count(*) FROM personen) + (SELECT count(*) FROM rollen) AS n').get().n;
  for (const r of ROUTES.filter((x) => x.methode === 'POST' && !x.publiek)) {
    assert.equal((await vraag(r.pad, 'plat', { body: { dagen: 7, zelf: true } })).status, 403, r.pad);
  }
  assert.equal(gent._sqlite.prepare('SELECT (SELECT count(*) FROM instellingen) + (SELECT count(*) FROM personen) + (SELECT count(*) FROM rollen) AS n').get().n, voor);
  for (const pad of ['/api/admin/ledenbestand', '/api/admin/sjabloon', '/api/admin/backup', '/api/admin/backup/tabel?tabel=teams', '/api/admin/backup/volledig', '/api/berichten', '/api/mij/gegevens', '/api/mij/bond', '/api/officials/vergoeding']) {
    assert.equal((await vraag(pad, 'plat')).status, 403, pad);
    assert.notEqual((await vraag(pad, 'bob')).status, 404, `${pad} bestaat`);
  }
  // Met de kop van 'aanmelden als' wordt hij niemand anders.
  const als = await vraag('/api/mij', 'plat', { kop: { 'x-teamassist-als': 'kind' } });
  assert.equal(als.body.persoon.id, 'baas');
});

test('meekijken vervalt vanzelf: na de termijn, en met wie het toestond', async () => {
  for (const sql of [
    `UPDATE instellingen SET waarde = datetime('now', '-1 minutes') WHERE sleutel = 'meekijken_tot'`,
    `DELETE FROM rollen WHERE persoon_id = 'baas'`,
    `UPDATE rollen SET rol = 'YOADM' WHERE persoon_id = 'baas'`,
    `UPDATE personen SET actief = 0 WHERE id = 'baas'`,
  ]) {
    const { vraag, gent } = zetKlaar();
    await vraag('/api/admin/meekijken', 'bob', { body: { dagen: 3 } });
    assert.equal((await vraag('/api/mij', 'plat')).status, 200);
    gent._sqlite.exec(sql);
    assert.equal((await vraag('/api/mij', 'plat')).status, 403, sql);
  }
  const { vraag, centraal } = zetKlaar();
  await vraag('/api/admin/meekijken', 'bob', { body: { dagen: 3 } });
  centraal._sqlite.exec(`DELETE FROM beheerders`);
  assert.equal((await vraag('/api/mij', 'plat')).status, 401, 'geen platformbeheerder meer');
});

test('zonder platform is er niets van te zien, en de grens van de mails blijft bij de club', async () => {
  const { vraag } = zetKlaar({ platform: false });
  assert.deepEqual((await vraag('/api/admin/meekijken', 'bob')).body, { platform: false });
  assert.equal((await vraag('/api/admin/meekijken', 'bob', { body: { dagen: 1 } })).status, 400);
  assert.equal((await vraag('/api/mij', 'bob')).body.platform, false);
  assert.ok((await vraag('/api/admin/instellingen', 'ivo')).body.instellingen.mail_daggrens);
  const met = zetKlaar();
  // De privacyverklaring noemt het platform enkel als het er is.
  for (const [z, moet] of [[met, true], [zetKlaar({ platform: false }), false]]) {
    z.gent._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('privacy_contact', 'p@x.be'), ('privacy_gepubliceerd', '1')`);
    assert.equal(/platform/.test((await z.vraag('/api/privacy', null)).tekst), moet);
  }
  assert.equal((await met.vraag('/api/admin/instellingen', 'ivo')).body.instellingen.mail_daggrens, undefined);
  assert.equal((await met.vraag('/api/admin/instellingen', 'ivo', { body: { sleutel: 'mail_daggrens', waarde: '5000' } })).status, 400);
});

test('alle clubs tellen hun mails samen, en de wachtrij blijft bij de club', async () => {
  const { leuven, gent, centraal, env, vraag } = zetKlaar();
  assert.equal((await vraag('/api/platform/daggrens', 'plat', { body: { aantal: 20 } })).body.mails.grens, 20);
  for (const aantal of [5, 60000, '30', 20.5, null]) assert.equal((await vraag('/api/platform/daggrens', 'plat', { body: { aantal } })).status, 400);
  const echt = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"id":"x"}');
  try {
    const mail = { van: 'a@b.c', naar: 'kim@x.be', onderwerp: 'o', tekst: 't' };
    const bij = (db) => ({ db, env: { ...env, DB: db } });
    // Gewone mails: 60 % van 20 is twaalf, over de twee clubs samen.
    for (let i = 0; i < 6; i += 1) for (const db of [leuven, gent]) assert.equal(await mailOfWacht(bij(db), mail), 'verstuurd');
    assert.equal(await mailOfWacht(bij(gent), mail), 'uitgesteld');
    assert.deepEqual([leuven, gent].map((d) => d._sqlite.prepare('SELECT count(*) AS n FROM mail_wachtrij').get().n), [0, 1]);
    assert.equal(centraal._sqlite.prepare('SELECT sum(aantal) AS n FROM mail_teller').get().n, 12);
    assert.equal((await mailstand(leuven, env)).gebruikt, 12);
    assert.equal((await mailstand(leuven)).gebruikt, 0, 'zonder platform telt de club zelf');
  } finally {
    globalThis.fetch = echt;
  }
});

test('platformbeheerders: toevoegen, wegnemen, en nooit jezelf', async () => {
  const { vraag, centraal } = zetKlaar();
  assert.equal((await vraag('/api/platform/beheerder', 'plat', { body: { email: ' Tweede@X.be ' } })).status, 200);
  assert.equal((await vraag('/api/platform', 'tweede')).status, 200);
  assert.equal((await vraag('/api/platform/beheerder', 'plat', { body: { email: 'geen adres' } })).status, 400);
  assert.equal((await vraag('/api/platform/beheerder/weg', 'plat', { body: { email: 'PLAT@x.be' } })).status, 400);
  assert.equal((await vraag('/api/platform/beheerder/weg', 'tweede', { body: { email: 'plat@x.be' } })).status, 200);
  assert.equal((await vraag('/api/platform', 'plat')).status, 404);
  assert.equal(centraal._sqlite.prepare('SELECT count(*) AS n FROM beheerders').get().n, 1);
  assert.throws(() => maakDb({ metSchema: false })._sqlite.exec(lees('platform-schema.sql')), /CHECK/, 'vergeten het adres in te vullen');
});

test('hij krijgt een aanmeldlink zonder ergens lid te zijn, hoogstens één per minuut', async () => {
  const { vraag, gent, leuven, centraal } = zetKlaar();
  const mails = [];
  const echt = globalThis.fetch;
  globalThis.fetch = async (u, o) => { mails.push(JSON.parse(o.body)); return new Response('{"id":"1"}'); };
  try {
    const link = (email) => vraag('/api/aanmeldlink', null, { body: { email } });
    const a = await link('plat@x.be');
    assert.equal(mails.length, 1);
    const [b, c] = [await link('plat@x.be'), await link('onbekend@x.be')];
    assert.equal(mails.length, 1);
    assert.equal(new Set([a, b, c].map((r) => `${r.status} ${r.body.boodschap} ${r.body.poging.length}`)).size, 1, 'het antwoord verklapt niets');
    // Met zijn code raakt hij op het platform, en enkel op het adres waar hij ze vroeg.
    const code = { code: mails[0].text.match(/^\d{6}$/m)[0], pogingen: [a.body.poging] };
    assert.equal((await vraag('/api/sessie/start', null, { body: code, host: 'leuven.clubassist.org' })).status, 401);
    assert.equal((await vraag('/api/sessie/start', null, { body: code })).status, 200);
    assert.deepEqual([gent, leuven].map((d) => d._sqlite.prepare(`SELECT count(*) AS n FROM sessies WHERE persoon_id IS NULL AND email = 'plat@x.be'`).get().n), [1, 0]);
    assert.equal((await vraag('/api/platform', 'plat')).status, 200);
    // Van een andere pagina, ook van een andere club, wijzigt er niets.
    assert.equal((await vraag('/api/platform/daggrens', 'plat', { body: { aantal: 50 }, kop: { 'sec-fetch-site': 'same-site' } })).status, 403);
    centraal._sqlite.exec('DELETE FROM beheerders');
    assert.equal((await vraag('/api/platform', 'plat')).status, 404);
  } finally {
    globalThis.fetch = echt;
  }
});

test('de schermen: wat aandacht vraagt staat bovenaan, en niets komt ongefilterd op de pagina', () => {
  const c = {
    code: 'gent', naam: '<b>Gent</b>', adres: 'https://gent.clubassist.org', adres_onbekend: false, berichten: 'normaal', personen: 1, accounts: 0, open: 1, wachtend: 2,
    laatste: '2026-12-28 10:00:00', stil: false, mislukt: [], meekijken_tot: null,
    modules: [{ code: 'leden', naam: 'Ledenbeheer', beschikbaar: true, uitgezet: true }, { code: 'zalen', naam: 'Zaalbeheer', beschikbaar: false, uitgezet: false }],
  };
  const html = clubHtml(c);
  assert.doesNotMatch(html, /<b>Gent/);
  assert.match(html, /1 persoon, 0 al aangemeld\. Berichten gaan naar de leden\./);
  assert.match(html, /1 open melding in het logboek, 2 mails wachten/);
  assert.match(html, /data-module="leden" checked/);
  assert.match(html, /Zette de club zelf uit/);
  assert.match(html, /data-module="zalen">/);
  assert.deepEqual(aandacht(c), []);
  assert.equal(aandacht({ ...c, stil: true, adres_onbekend: true, mislukt: ['ploegen'] }).length, 3);
  assert.match(meekijkHtml({ termijnen: [1, 3], tot: null }).knoppen, /1 dag toelaten.*3 dagen toelaten/);
  assert.match(meekijkHtml({ tot: '2026-12-29 10:00:00', door: 'Bob' }).stand, /dinsdag 29 december.*11:00.*Bob/);
});

test('de pagina en haar script passen bij elkaar', () => {
  const html = lees('public/platform.html');
  for (const [, id] of lees('public/js/platform.js').matchAll(/el\('([^']+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /<div id="platform" hidden>/, 'leeg tot de server zegt dat je er mag zijn');
  assert.match(lees('public/index.html'), /id="meekijkblok" data-recht="personen\.beheren" hidden/);
});
