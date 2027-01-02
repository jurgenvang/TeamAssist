// De demo (S110, 0.114.0): een club met verzonnen gegevens achter één wachtwoord.
//
// Het zwaartepunt: er gaat nooit iets naar buiten, ook niet langs een route die er later bij komt,
// en van de demo kom je nooit bij een echte club of bij het platform.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { ROUTES, maakWorker } from '../src/index.js';
import { CLUBS, DEMO, omgevingVan } from '../src/clubs.js';
import { ENKEL_LEZEN, GEWEIGERD, PER_ADRES, SAMEN, isGeweigerd } from '../src/demo/poort.js';
import { ROLLEN, demoGegevens } from '../src/demo/gegevens.js';
import { UUR, demoNacht, vul } from '../src/demo/vullen.js';
import { maakDemoSql } from '../tools/nieuwe-club.mjs';
import { STRUCTUUR } from '../src/platform/structuur.js';
import { brusselDatum, brusselMoment, plusDagen } from '../src/lib/klok.js';
import { keurAccentkleurGoed } from '../src/lib/kleur.js';
import { ibanKlopt } from '../src/lib/lidgeld.js';
import { botst } from '../src/officials/regels.js';
import { taakRegel } from '../src/lib/taakregels.js';

const LIJST = [...CLUBS.filter((c) => c.code !== 'demo'), DEMO];
const plusUren = (nu, n) => new Date(+nu + n * 3600000);
const HOST = 'demo.clubassist.org';
const WACHTWOORD = 'een-verzonnen-woord';

const naarBuiten = [];
const echteFetch = globalThis.fetch;
before(() => {
  globalThis.fetch = async (u) => {
    naarBuiten.push(String(u?.url ?? u));
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
});
after(() => { globalThis.fetch = echteFetch; });

/** Een omgeving zoals bij Cloudflare, met elke sleutel die een club kan hebben. */
function zetKlaar(anders = {}) {
  const demo = maakDb();
  const club = maakDb();
  const platform = maakDb({ metSchema: false });
  const env = {
    DB: club, DB_DEMO: demo, PLATFORM: platform, DEMO_WACHTWOORD: WACHTWOORD, ASSETS: { fetch: async () => new Response('de app') },
    RESEND_API_KEY: 'r', RESEND_WEBHOOK_SECRET: 'w', BREVO_API_KEY: 'b', VAPID_PUBLIEK: 'v', VAPID_PRIVE: 'p', SMS_SLEUTEL: 's', DELIJN_SLEUTEL: 'd', REISTIJD_SLEUTEL: 'o', BOND_SLEUTEL: 'x', MELDINGEN_SLEUTEL: 'm',
    EXTERN_API_SLEUTEL: 'e', SUPABASE_URL: 'https://db.example', SUPABASE_SECRET_KEY: 'k', PLATFORM_BEHEERDERS: 'demo@demo.example', ...anders,
  };
  const worker = maakWorker(LIJST);
  const wacht = [];
  const ctx = { waitUntil: (p) => wacht.push(p) };
  let koek = '';
  const vraag = async (methode, pad, body = null, { host = HOST, cookie = koek, kop = {} } = {}) => {
    const r = await worker.fetch(
      new Request(`https://${host}${pad}`, {
        method: methode, body: methode === 'GET' ? undefined : JSON.stringify(body ?? {}),
        headers: { cookie, ...(methode === 'GET' ? {} : { origin: `https://${host}`, 'content-type': 'application/json' }), ...kop },
      }), env, ctx
    );
    const zet = r.headers.get('set-cookie');
    if (zet && cookie === koek) koek = zet.split(';')[0];
    const tekst = await r.text();
    let uit = null;
    try { uit = JSON.parse(tekst); } catch { /* geen JSON */ }
    return { status: r.status, body: uit, tekst, koppen: r.headers };
  };
  const binnen = async (rol = null) => {
    assert.equal((await vraag('POST', '/api/demo/start', { wachtwoord: WACHTWOORD })).status, 200);
    if (rol) assert.equal((await vraag('POST', '/api/demo/rol', { rol })).status, 200);
  };
  return { demo, club, platform, env, worker, vraag, binnen, ctx, klaar: () => Promise.all(wacht), koek: () => koek, een: (sql, ...w) => demo._sqlite.prepare(sql).get(...w) };
}

test('zonder wachtwoord in Cloudflare is de demo dicht, ook voor wie al binnen was', async () => {
  const o = zetKlaar();
  await o.binnen('ouder');
  assert.equal((await o.vraag('GET', '/api/mij')).status, 200);
  for (const leeg of [undefined, '', '  ']) {
    o.env.DEMO_WACHTWOORD = leeg;
    assert.equal((await o.vraag('POST', '/api/demo/start', { wachtwoord: '' })).status, 503);
    assert.equal((await o.vraag('GET', '/api/mij')).status, 503);
  }
  const config = await o.vraag('GET', '/api/config');
  assert.equal(config.status, 200, 'het scherm moet kunnen zeggen dat de demo gesloten is');
  assert.equal(config.body.demo, true);
  assert.equal((await o.vraag('GET', '/api/config', null, { host: 'teamassist.clubassist.org' })).body.demo, undefined);
});

test('eerst het wachtwoord, dan een rol; en elke rol opent de app', async () => {
  const o = zetKlaar();
  assert.deepEqual([(await o.vraag('GET', '/api/mij')).status, (await o.vraag('GET', '/api/mij')).body.reden], [401, 'demo']);
  assert.equal((await o.vraag('POST', '/api/demo/rol', { rol: 'beheerder' })).status, 401, 'geen rol zonder wachtwoord');
  for (const fout of ['fout', '', null, 5, WACHTWOORD.toUpperCase()]) assert.equal((await o.vraag('POST', '/api/demo/start', { wachtwoord: fout })).status, 401);
  assert.equal((await o.vraag('GET', '/api/mij')).body.reden, 'demo');
  await o.binnen();
  assert.deepEqual([(await o.vraag('GET', '/api/mij')).status, (await o.vraag('GET', '/api/mij')).body.reden], [401, 'rol']);
  const namen = new Set();
  for (const [rol, wie] of Object.entries(ROLLEN)) {
    assert.equal((await o.vraag('POST', '/api/demo/rol', { rol })).status, 200);
    const mij = await o.vraag('GET', '/api/mij');
    assert.equal(mij.status, 200, rol);
    assert.equal(mij.body.persoon.id, wie.id);
    namen.add(mij.body.persoon.voornaam);
    assert.equal((await o.vraag('GET', '/api/mij/agenda')).status, 200);
  }
  assert.equal(namen.size, 4);
  for (const rol of ['constructor', '__proto__', 'speler', 7]) assert.equal((await o.vraag('POST', '/api/demo/rol', { rol })).status, 400);
  await o.vraag('POST', '/api/demo/rol', { rol: null });
  assert.equal((await o.vraag('GET', '/api/mij')).body.reden, 'rol');
  assert.equal(o.een('SELECT count(*) AS n FROM sessies').n, 1, 'een andere rol is dezelfde sessie');
});

test('een rol kiezen zet de taal van wie kijkt, en niet die van de vorige bezoeker', async () => {
  const o = zetKlaar();
  await o.binnen();
  await o.vraag('POST', '/api/demo/rol', { rol: 'ouder', taal: 'fr' });
  assert.equal(o.een('SELECT taal FROM personen WHERE id = ?', ROLLEN.ouder.id).taal, 'fr');
  await o.vraag('POST', '/api/demo/rol', { rol: 'ouder', taal: 'xx' });
  assert.equal(o.een('SELECT taal FROM personen WHERE id = ?', ROLLEN.ouder.id).taal, 'nl');
});

test('raden gaat niet: per adres en voor iedereen samen', async () => {
  const o = zetKlaar();
  const probeer = (ip, wachtwoord = 'fout') => o.vraag('POST', '/api/demo/start', { wachtwoord }, { kop: { 'cf-connecting-ip': ip } });
  for (let i = 0; i < PER_ADRES; i += 1) assert.equal((await probeer('1.1.1.1')).status, 401);
  assert.equal((await probeer('1.1.1.1')).status, 429);
  assert.equal((await probeer('1.1.1.1', WACHTWOORD)).status, 429, 'ook het juiste: anders zie je dat je geraden hebt');
  assert.equal((await probeer('2.2.2.2')).status, 401, 'een ander heeft daar geen last van');
  assert.doesNotMatch(JSON.stringify(o.demo._sqlite.prepare('SELECT * FROM instellingen').all()), /1\.1\.1\.1/, 'het adres staat nergens');
  o.demo._sqlite.exec(`UPDATE instellingen SET gewijzigd = datetime('now', '-16 minutes') WHERE sleutel LIKE 'demo_poging%'`);
  assert.equal((await probeer('1.1.1.1', WACHTWOORD)).status, 200, 'na een kwartier opnieuw');
  o.demo._sqlite.exec(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('demo_poging', '${SAMEN}')`);
  assert.equal((await probeer('3.3.3.3')).status, 429);
});

test('een ander wachtwoord zet iedereen buiten, en een gewone sessie telt niet', async () => {
  const o = zetKlaar();
  await o.binnen('coach');
  o.env.DEMO_WACHTWOORD = 'nieuw';
  assert.equal((await o.vraag('GET', '/api/mij')).body.reden, 'demo');
  o.env.DEMO_WACHTWOORD = WACHTWOORD;
  assert.equal((await o.vraag('GET', '/api/mij')).status, 200);
  const gewoon = koekje(o.demo, ROLLEN.beheerder.email);
  assert.equal((await o.vraag('GET', '/api/mij', null, { cookie: gewoon })).status, 401);
  // Verlopen, en een andere persoon op hetzelfde adres.
  o.demo._sqlite.exec(`UPDATE sessies SET geldig_tot = datetime('now', '-1 minute')`);
  assert.equal((await o.vraag('GET', '/api/mij')).status, 401);
});

test('een ander web kan niets in gang zetten', async () => {
  const o = zetKlaar();
  const elders = { kop: { origin: 'https://kwaad.example', 'sec-fetch-site': 'cross-site' } };
  assert.equal((await o.vraag('POST', '/api/demo/start', { wachtwoord: WACHTWOORD }, elders)).status, 403);
  await o.binnen('ouder');
  assert.equal((await o.vraag('POST', '/api/demo/rol', { rol: 'beheerder' }, elders)).status, 403);
  assert.equal((await o.vraag('POST', '/api/demo/terugzetten', {}, elders)).status, 403);
});

test('de omgeving van de demo kent geen enkele sleutel, en die van een club niet het wachtwoord', () => {
  const o = zetKlaar({ EEN_SLEUTEL_VAN_LATER: 'zzz' });
  const demo = omgevingVan(o.env, DEMO, LIJST);
  assert.deepEqual(Object.keys(demo).sort(), ['ASSETS', 'CLUB', 'DB', 'DEMO_WACHTWOORD', 'ELDERS']);
  assert.equal(demo.DB, o.demo);
  const club = omgevingVan(o.env, LIJST[0], LIJST);
  assert.equal(club.DEMO_WACHTWOORD, undefined);
  assert.equal(club.DB_DEMO, undefined);
  assert.equal(club.EEN_SLEUTEL_VAN_LATER, 'zzz');
});

test('het platform is vanaf het adres van de demo niet te bereiken', async () => {
  const o = zetKlaar();
  await o.binnen('beheerder');
  o.demo._sqlite.prepare('UPDATE personen SET email = ? WHERE id = ?').run('demo@demo.example', ROLLEN.beheerder.id);
  o.demo._sqlite.exec(`UPDATE sessies SET email = 'demo@demo.example'`);
  o.platform._sqlite.exec(readFileSync(new URL('../platform-schema.sql', import.meta.url), 'utf8').replace('VUL-HIER-JE-ADRES-IN', 'demo@demo.example'));
  for (const [methode, pad] of [['GET', '/api/platform'], ['POST', '/api/platform/beheerder'], ['POST', '/api/platform/module'], ['POST', '/api/platform/daggrens']]) {
    const uit = await o.vraag(methode, pad, { email: 'kwaad@demo.example', aantal: 5, club: 'leuvenbears', code: 'officials' });
    assert.equal(uit.status, 404, `${methode} ${pad}`);
  }
  // Langs het adres van een club komt diezelfde beheerder er wel: de test hierboven kijkt dus echt iets na.
  o.club._sqlite.exec(`INSERT INTO personen (id, email) VALUES ('x', 'demo@demo.example')`);
  assert.equal((await o.vraag('GET', '/api/platform', null, { host: 'teamassist.clubassist.org', cookie: koekje(o.club, 'demo@demo.example') })).status, 200);
});

// --- Naar buiten -------------------------------------------------------------

const wortel = new URL('..', import.meta.url).pathname;
const bestanden = (map) => readdirSync(join(wortel, map)).flatMap((f) => (statSync(join(wortel, map, f)).isDirectory() ? bestanden(`${map}/${f}`) : f.endsWith('.js') ? [`${map}/${f}`] : []));

/** Elke functie van src/, met wat ze bij naam noemt. Ruw, en liever te veel dan te weinig. */
function kaart() {
  const uit = new Map();
  for (const pad of bestanden('src')) {
    const tekst = readFileSync(join(wortel, pad), 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
    const van = new Map();
    for (const m of tekst.matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g)) {
      for (const stuk of m[1].split(',').map((x) => x.trim()).filter(Boolean)) {
        const [echt, hier] = stuk.split(/\s+as\s+/);
        van.set(hier ?? echt, `${join(dirname(pad), m[2])}#${echt}`);
      }
    }
    const kop = [...tekst.matchAll(/^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\*?\s+(\w+)|(?:const|let)\s+(\w+)\s*=)/gm)];
    const namen = new Set(kop.map((m) => m[1] ?? m[2]));
    for (const [i, m] of kop.entries()) {
      const naam = m[1] ?? m[2];
      const lijf = tekst.slice(m.index, kop[i + 1]?.index);
      const noemt = [...new Set(lijf.match(/\b[A-Za-z_]\w*\b/g))].filter((x) => x !== naam).map((x) => van.get(x) ?? (namen.has(x) ? `${pad}#${x}` : null)).filter(Boolean);
      // Wie `fetch` enkel doorgeeft aan de mailer, belt niet zelf.
      uit.set(`${pad}#${naam}`, { noemt, belt: /(?<![-.\w])fetch\b(?!-)/.test(lijf.replace(/verstuurMail(Batch)?\([^;]*;/g, '')) });
    }
    for (const [hier, echt] of van) if (!uit.has(`${pad}#${hier}`)) uit.set(`${pad}#${hier}`, { noemt: [echt], belt: false });
  }
  return uit;
}
/** Deze doen niets zonder sleutel of in de demo; dat staat hieronder elk apart nagekeken. */
const STIL_IN_DE_DEMO = ['src/lib/mailer.js#verstuurMail', 'src/lib/mailer.js#verstuurMailBatch', 'src/lib/push.js#stuurPush'];

test('elke route die naar buiten kan, staat op de lijst van de demo', () => {
  const functies = kaart();
  const belt = (begin) => {
    const gezien = new Set();
    const rij = [[begin, []]];
    while (rij.length) {
      const [f, weg] = rij.pop();
      if (gezien.has(f) || STIL_IN_DE_DEMO.includes(f)) continue;
      gezien.add(f);
      const d = functies.get(f);
      if (!d) continue;
      if (d.belt) return [...weg, f].map((x) => x.split('#')[1]).join(' > ');
      for (const n of d.noemt) rij.push([n, [...weg, f]]);
    }
    return null;
  };
  // De lijst zelf werkt: van een paar weten we het zeker.
  assert.ok(belt('src/index.js#teamsSync'));
  assert.ok(belt('src/index.js#busHaltes'));
  assert.equal(belt('src/index.js#berichtGelezen'), null);
  const open = ROUTES.filter((r) => functies.has(`src/index.js#${r.doe.name}`) && !isGeweigerd(r.methode, r.pad) && r.pad !== '/api/sessie/vernieuw').map((r) => [`${r.methode} ${r.pad}`, belt(`src/index.js#${r.doe.name}`)]).filter(([, weg]) => weg);
  assert.deepEqual(open, [], 'zet deze route bij GEWEIGERD in src/demo/poort.js');
});

test('elk geweigerd pad bestaat, en antwoordt met dezelfde zin', async () => {
  for (const g of [...GEWEIGERD, ...ENKEL_LEZEN]) assert.ok(ROUTES.some((r) => (g.endsWith('/') ? r.pad.startsWith(g) : r.pad === g)), g);
  const o = zetKlaar();
  await o.binnen('beheerder');
  for (const r of ROUTES.filter((x) => isGeweigerd(x.methode, x.pad))) {
    const uit = await o.vraag(r.methode, r.pad);
    assert.deepEqual([uit.status, uit.body?.fout], [403, 'dat kan niet in de demo'], `${r.methode} ${r.pad}`);
  }
});

test('elke andere route draait voor elke rol zonder één oproep naar buiten', async () => {
  const o = zetKlaar();
  await o.binnen('beheerder');
  await o.klaar();
  naarBuiten.length = 0;
  const stuk = [];
  for (const rol of Object.keys(ROLLEN)) {
    await o.vraag('POST', '/api/demo/rol', { rol });
    for (const r of ROUTES.filter((x) => x.methode === 'GET' && !x.prefix && !isGeweigerd('GET', x.pad))) {
      const uit = await o.vraag('GET', r.pad);
      if (uit.status >= 500) stuk.push(`${rol} ${r.pad} ${uit.status}`);
    }
  }
  assert.deepEqual(stuk, []);
  // En wat iemand in de demo het eerst probeert: berichten en beslissingen die in een club een mail of melding geven.
  await o.vraag('POST', '/api/demo/rol', { rol: 'beheerder' });
  const u14 = o.een(`SELECT guid FROM teams WHERE naam_kort = 'U14 A'`).guid;
  const training = o.een(`SELECT id FROM trainingen WHERE team_guid = ? AND datum > ? AND status = 'gepland' ORDER BY datum LIMIT 1`, u14, brusselDatum()).id;
  const voor = o.een('SELECT count(*) AS n FROM berichten').n;
  o.demo._sqlite.prepare(`INSERT INTO push_abonnementen (persoon_id, endpoint, p256dh, auth) VALUES (?, 'https://push.example/x', 'p', 'a')`).run(ROLLEN.ouder.id);
  for (const [pad, body] of [
    ['/api/admin/trainingen/wijzigen', { id: training, actie: 'afgelasten', uitvoeren: true, reden: 'te koud' }],
    ['/api/admin/ploeg/bericht', { team: u14, groep: 'iedereen', onderwerp: 'Test', tekst: 'Dag allemaal', uitvoeren: true }],
    ['/api/admin/welkom', { groep: 'iedereen', uitvoeren: true }],
    ['/api/mij/testbericht', {}],
  ]) {
    const uit = await o.vraag('POST', pad, body);
    assert.equal(uit.status, 200, `${pad} ${uit.status} ${uit.tekst}`);
  }
  await o.klaar();
  assert.ok(o.een('SELECT count(*) AS n FROM berichten').n > voor + 20, 'de berichten staan wel in de app');
  assert.equal(o.een('SELECT count(*) AS n FROM mail_wachtrij').n, 0);
  assert.deepEqual(naarBuiten, []);
});

test('het uurwerk van de demo doet enkel de hartslag, en vult op één uur opnieuw', async () => {
  const o = zetKlaar();
  await o.binnen('beheerder');
  o.demo._sqlite.exec(`UPDATE personen SET voornaam = 'Gewijzigd'; DELETE FROM taak_runs`);
  naarBuiten.length = 0;
  const dag = brusselDatum();
  for (let uur = 0; uur < 24; uur += 1) {
    await o.worker.scheduled({ cron: DEMO.cron, scheduledTime: +brusselMoment(dag, `${String(uur).padStart(2, '0')}:01`) }, o.env, o.ctx);
    await o.klaar();
    if (uur === UUR - 1) assert.deepEqual([o.een(`SELECT count(*) AS n FROM personen WHERE voornaam = 'Gewijzigd'`).n > 0, o.een(`SELECT count(DISTINCT taak) AS n FROM taak_runs`).n], [true, 1]);
    if (uur === UUR) assert.equal(o.een(`SELECT count(*) AS n FROM personen WHERE voornaam = 'Gewijzigd'`).n, 0);
  }
  assert.deepEqual(naarBuiten, []);
  assert.equal((await o.vraag('GET', '/api/mij')).status, 200, 'wie keek, blijft binnen in zijn rol');
  await o.worker.email({ to: 'vbl-demo@clubassist.org', from: 'x@x.be', raw: new Response('x').body, rawSize: 1, headers: new Headers() }, o.env, o.ctx);
});

test('mislukt het vullen om vier uur, dan een uur later opnieuw; gelukt is gelukt', async () => {
  const db = maakDb();
  const nu = new Date();
  await vul(db, plusUren(nu, -24));
  const gevuld = () => db._sqlite.prepare(`SELECT waarde FROM instellingen WHERE sleutel = 'demo_gevuld'`).get().waarde;
  await demoNacht(db, UUR - 1, nu);
  assert.notEqual(gevuld(), brusselDatum(nu), 'voor vier uur gebeurt er niets');
  await demoNacht(db, UUR + 1, nu);
  assert.equal(gevuld(), brusselDatum(nu));
  db._sqlite.exec(`UPDATE personen SET voornaam = 'Gewijzigd'`);
  await demoNacht(db, UUR + 2, nu);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM personen WHERE voornaam <> 'Gewijzigd'`).get().n, 0, 'overdag wist het niet wat een bezoeker deed');
});

// --- Vullen -------------------------------------------------------------------

test('vullen wist nooit een databank met echte leden', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam) VALUES ('echt', 'Echt')`);
  await assert.rejects(vul(db), /niet die van de demo/);
  assert.equal(db._sqlite.prepare('SELECT count(*) AS n FROM personen').get().n, 1);
});

test('terugzetten: alles zoals het was, en niet twee keer na elkaar', async () => {
  const o = zetKlaar();
  await o.binnen('coach');
  const tel = () => JSON.stringify(Object.keys(STRUCTUUR.tabellen).filter((t) => !['sessies', 'instellingen', 'logboek'].includes(t)).map((t) => o.een(`SELECT count(*) AS n FROM ${t}`).n));
  const voor = tel();
  o.demo._sqlite.exec(`DELETE FROM wedstrijdtaken; DELETE FROM berichten; INSERT INTO gewiste_personen (id) VALUES ('x')`);
  assert.equal((await o.vraag('POST', '/api/demo/terugzetten')).status, 200);
  assert.notEqual(tel(), voor, 'net gevuld: twee minuten niet nog eens');
  o.demo._sqlite.exec(`UPDATE instellingen SET gewijzigd = datetime('now', '-3 minutes') WHERE sleutel = 'demo_gevuld'`);
  assert.equal((await o.vraag('POST', '/api/demo/terugzetten')).status, 200);
  assert.equal(tel(), voor);
  assert.equal((await o.vraag('GET', '/api/mij')).body.persoon.id, ROLLEN.coach.id);
  assert.equal(o.een(`SELECT count(*) AS n FROM officials_categorieen`).n, STRUCTUUR.begin.officials_categorieen.length);
});

test('wie zijn persoon wiste of een ander adres gaf, kan gewoon opnieuw kiezen', async () => {
  const o = zetKlaar();
  await o.binnen('ouder');
  o.demo._sqlite.prepare(`UPDATE personen SET email = 'anders@demo.example' WHERE id = ?`).run(ROLLEN.ouder.id);
  assert.equal((await o.vraag('GET', '/api/mij')).body.reden, 'rol');
  await o.vraag('POST', '/api/demo/rol', { rol: 'ouder' });
  assert.equal((await o.vraag('GET', '/api/mij')).status, 200);
});

test('een demo die een dag niet gevuld werd, begint opnieuw bij de volgende bezoeker', async () => {
  const o = zetKlaar();
  await o.binnen('ouder');
  o.demo._sqlite.exec(`DELETE FROM berichten; UPDATE instellingen SET gewijzigd = datetime('now', '-20 hours') WHERE sleutel = 'demo_gevuld'`);
  await o.binnen('ouder');
  assert.equal(o.een('SELECT count(*) AS n FROM berichten').n, 0);
  o.demo._sqlite.exec(`UPDATE instellingen SET gewijzigd = datetime('now', '-27 hours') WHERE sleutel = 'demo_gevuld'`);
  await o.binnen('ouder');
  assert.ok(o.een('SELECT count(*) AS n FROM berichten').n > 0);
});

test('de verzonnen club past in het schema, op elke dag van het jaar', async () => {
  const db = maakDb();
  const nu = Date.now();
  for (let i = 0; i < 366; i += 1) {
    const dag = new Date(nu + i * 86400000);
    const { tabellen } = demoGegevens(dag);
    // Echt invoegen kost tijd: elke twee weken, en elke dag wel de vorm.
    if (i % 14 === 0) {
      await vul(db, dag);
      assert.deepEqual(db._sqlite.prepare('PRAGMA foreign_key_check').all(), [], String(dag));
    }
    const vandaag = brusselDatum(dag);
    const komt = (guid, thuis) => tabellen.wedstrijden.filter((w) => w.team_guid === guid && w.datum > vandaag && (thuis === undefined || w.thuis === thuis));
    for (const t of tabellen.teams) assert.ok(komt(t.guid, 1).length && komt(t.guid, 0).length, `${vandaag} ${t.naam_kort}: nog thuis en uit te spelen`);
    for (const w of tabellen.wedstrijden.filter((x) => x.bron === 'vbl')) assert.equal(Boolean(w.uitslag), w.datum < vandaag, `${vandaag}: een uitslag als ze gespeeld is`);
    const jonas = tabellen.officials_aanduidingen.filter((a) => a.persoon_id === ROLLEN.official.id);
    assert.ok(jonas.some((a) => tabellen.wedstrijden.find((w) => w.id === a.wedstrijd_id).datum > vandaag), `${vandaag}: de official moet nog ergens fluiten`);
  }
});

test('de verzonnen club klopt met de regels van de app', () => {
  const { tabellen: t } = demoGegevens();
  const vandaag = brusselDatum();
  const persoon = new Map(t.personen.map((p) => [p.id, p]));
  const wedstrijd = new Map(t.wedstrijden.map((w) => [w.id, w]));
  for (const p of t.personen) {
    if (p.email) assert.match(p.email, /@demo\.example$/);
    if (p.tel_gsm) assert.match(p.tel_gsm, /^\+3245000\d{4}$/);
  }
  assert.equal(t.instellingen.find((i) => i.sleutel === 'bericht_modus').waarde, 'normaal', 'anders staan er geen berichten in de app');
  assert.ok(keurAccentkleurGoed(t.instellingen.find((i) => i.sleutel === 'clubkleur_accent').waarde).ok);
  assert.ok(ibanKlopt(t.instellingen.find((i) => i.sleutel === 'lidgeld_rekening').waarde));
  assert.match(t.instellingen.find((i) => i.sleutel === 'lidgeld_begunstigde').waarde, /NIET BETALEN/);
  for (const x of t.wedstrijdtaken.filter((y) => y.persoon_id)) assert.equal(taakRegel(persoon.get(x.persoon_id), x.taak, wedstrijd.get(x.wedstrijd_id).datum).niet, null, `${x.persoon_id} ${x.taak}`);
  for (const w of t.wedstrijden) {
    const wie = t.officials_aanduidingen.filter((a) => a.wedstrijd_id === w.id).map((a) => a.persoon_id);
    assert.ok(wie.length <= 2 && new Set(wie).size === wie.length, 'hoogstens twee, en nooit twee keer dezelfde');
    const mentor = t.officials_mentors.find((m) => m.wedstrijd_id === w.id)?.persoon_id;
    assert.ok(!mentor || !wie.includes(mentor), 'wie fluit, is daar geen mentor');
  }
  for (const wie of new Set(t.officials_aanduidingen.map((a) => a.persoon_id))) {
    const fluit = t.officials_aanduidingen.filter((a) => a.persoon_id === wie).map((a) => wedstrijd.get(a.wedstrijd_id)).map((w) => ({ datum: w.datum, uur: w.begin, accGuid: w.vbl_acc_guid }));
    fluit.forEach((a, i) => fluit.slice(i + 1).forEach((b) => assert.ok(!botst(a, b), `${wie} fluit twee wedstrijden tegelijk`)));
  }
  // De stand volgt uit de uitslagen.
  for (const s of t.standen) {
    const rijen = JSON.parse(s.rijen);
    const eigen = rijen.find((r) => r.guid.startsWith('BVBL9999'));
    const gespeeld = t.wedstrijden.filter((w) => w.wedstrijd_guid.startsWith(s.poule_guid) && w.uitslag);
    const gewonnen = gespeeld.filter((w) => { const [a, b] = w.uitslag.split('-').map(Number); return w.thuis ? a > b : b > a; }).length;
    assert.deepEqual([eigen.gespeeld, eigen.gewonnen, eigen.punten], [gespeeld.length, gewonnen, gewonnen * 3 + (gespeeld.length - gewonnen)]);
    assert.deepEqual(rijen.map((r) => r.rang), rijen.map((_, i) => i + 1));
    assert.ok(rijen.every((r, i) => !i || rijen[i - 1].punten >= r.punten));
  }
  // Twee trainingen staan nooit tegelijk in een zaal met een terrein.
  const slot = new Set();
  for (const r of t.trainingsreeksen) for (const s of t.trainingsreeksen) if (r.id < s.id && r.zaal_id === s.zaal_id && r.weekdag === s.weekdag && r.begin < s.einde && s.begin < r.einde) slot.add(`${r.id}/${s.id}`);
  assert.equal(slot.size, 0, [...slot].join());
  assert.ok(t.afwezigheden.every((a) => a.van <= vandaag && a.tot >= plusDagen(vandaag, 1)));
});

test('club-demo.sql: een lege databank is genoeg, en de naam staat er al voor het aanmelden', async () => {
  const sql = maakDemoSql(readFileSync(new URL('../schema-kaal.sql', import.meta.url), 'utf8'));
  assert.doesNotMatch(sql, /^\s*DROP/im);
  const demo = maakDb({ metSchema: false });
  demo._sqlite.exec(sql);
  const o = zetKlaar({ DB_DEMO: demo });
  const begin = { ...(await o.vraag('GET', '/api/config')).body, ...(await o.vraag('GET', '/api/branding')).body };
  assert.equal(begin.clubnaam, 'BC Voorbeeldhove');
  assert.equal(begin.demo, true);
  assert.equal((await o.vraag('POST', '/api/demo/start', { wachtwoord: WACHTWOORD })).status, 200);
  assert.equal((await o.vraag('POST', '/api/demo/rol', { rol: 'coach' })).status, 200);
  assert.equal((await o.vraag('GET', '/api/mij')).status, 200);
  // Per ongeluk in de databank van een club geplakt: het stopt bij de eerste tabel.
  assert.throws(() => maakDb()._sqlite.exec(sql), /already exists/);
});

test('wat in wrangler.toml klaarstaat voor de demo, past bij src/clubs.js', () => {
  const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  const aan = toml.replace(/^# (?=\[\[d1_databases\]\]|binding = "DB_|database_|crons = )/gm, '');
  assert.match(aan, new RegExp(`^\\[\\[d1_databases\\]\\]\\nbinding = "${DEMO.binding}"\\ndatabase_name = "${DEMO.adressen[0].split('.')[0]}"\\ndatabase_id = "`, 'm'));
  assert.ok([...aan.matchAll(/^crons = (\[.*\])/gm)].some((m) => JSON.parse(m[1]).includes(DEMO.cron)));
  assert.ok(!CLUBS.some((c) => c !== DEMO && c.cron === DEMO.cron), 'een eigen minuut');
  // Zolang de databank er niet is, mag er niets aanstaan: anders mislukt elke deploy.
  if (!CLUBS.includes(DEMO)) assert.doesNotMatch(toml.replace(/^#.*$/gm, ''), /DB_DEMO/);
  assert.doesNotMatch(toml.replace(/^#.*$/gm, ''), /VUL-HIER/);
});
