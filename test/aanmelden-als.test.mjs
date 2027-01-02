// Aanmelden als iemand anders (T12, 0.51.0).
//
// Alles loopt door de Worker zelf: de grens zit
// in de contextopbouw, en een route los testen zou ze net overslaan.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import worker, { ROUTES } from '../src/index.js';
import { verwittig, verwittigVelen, verwittigExtern } from '../src/lib/verwittigen.js';


function zetKlaar({ aan = 1 } = {}) {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', 'S', 'U14 A');
    INSERT INTO personen (id, voornaam, achternaam, email, aanmelden_als) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be', ${aan}), ('coach', 'Cas', 'Coach', 'coach@x.be', 1),
      ('kind', 'Kim', 'Kind', 'kind@x.be', 0), ('mama', 'Mia', 'Mama', 'mama@x.be', 0);
    INSERT INTO personen (id, voornaam, achternaam, actief) VALUES ('weg', 'Wim', 'Weg', 0);
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('kind', 'YO');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kind', 'T1', 'S');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kind');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const env = { DB: db, RESEND_API_KEY: 'x' };
  const vraag = async (pad, { wie = 'baas', als = null, body = null, kop = {} } = {}) => {
    const r = await worker.fetch(new Request(`https://localhost${pad}`, {
      method: body ? 'POST' : 'GET',
      headers: { cookie: koekje(db, `${wie}@x.be`), ...(als ? { 'x-teamassist-als': als } : {}), ...kop },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env, {});
    return { status: r.status, body: await r.json() };
  };
  const log = (wat) => db._sqlite.prepare(`SELECT wie, wat, details FROM logboek WHERE wat LIKE ? ORDER BY id`).all(wat).map((r) => ({ ...r }));
  return { db, env, vraag, log };
}

const kies = (vraag, id, wie = 'baas') => vraag('/api/mij/als', { wie, body: { persoon_id: id } });

async function metMails(doe) {
  const mails = [];
  const oud = globalThis.fetch;
  globalThis.fetch = async (url, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response('{"id":"1"}'); };
  try { await doe(); } finally { globalThis.fetch = oud; }
  return mails;
}

test('na de keuze is hij die persoon, met diens rechten en niet de zijne', async () => {
  const { vraag, log } = zetKlaar();
  assert.deepEqual((await vraag('/api/mij')).body.aanmelden_als, { mogelijk: true, aan: true, bezig: false });
  assert.deepEqual((await kies(vraag, 'coach')).body, { id: 'coach', naam: 'Cas Coach' });
  const mij = (await vraag('/api/mij', { als: 'coach' })).body;
  assert.equal(mij.persoon.id, 'coach');
  assert.deepEqual(mij.rollen, ['COACH']);
  assert.deepEqual(mij.aanmelden_als, { mogelijk: false, aan: false, bezig: true });
  assert.equal((await vraag('/api/admin/instellingen', { als: 'coach' })).status, 403, 'een coach beheert het systeem niet');
  assert.equal((await vraag('/api/admin/instellingen')).status, 200, 'hij zelf wel');
  assert.deepEqual(log('aangemeld als%'), [{ wie: 'baas', wat: 'aangemeld als iemand anders', details: 'Cas Coach (coach)' }]);
});

test('elke voorwaarde telt: anders weigeren, en nooit stil verdergaan als zichzelf', async () => {
  const { db, vraag, log } = zetKlaar();
  const geweigerd = async (als, wie, waarom) => {
    const r = await vraag('/api/mij', { als, wie });
    assert.deepEqual([r.status, r.body.reden], [403, 'als'], waarom);
  };
  await geweigerd('kind', 'baas', 'niet gekozen, dus niet in het logboek');
  // Een coach met de schakelaar aan, en zelfs met een logregel, blijft coach.
  assert.equal((await kies(vraag, 'kind', 'coach')).status, 403);
  db._sqlite.exec(`INSERT INTO logboek (soort, wie, wat, details) VALUES ('aanmelding', 'coach', 'aangemeld als iemand anders', 'Kim Kind (kind)')`);
  await geweigerd('kind', 'coach', 'geen beheerder');
  await geweigerd('kind', 'baas', 'de keuze van een ander telt niet');

  await kies(vraag, 'kind');
  await geweigerd('mama', 'baas', 'voor een andere persoon gekozen');
  assert.equal((await vraag('/api/mij', { als: 'kind' })).status, 200);
  db._sqlite.exec(`UPDATE logboek SET tijdstip = datetime('now', '-13 hours')`);
  await geweigerd('kind', 'baas', 'na twaalf uur opnieuw kiezen');

  await kies(vraag, 'kind');
  db._sqlite.exec(`UPDATE personen SET aanmelden_als = 0 WHERE id = 'baas'`);
  await geweigerd('kind', 'baas', 'uitgezet');
  assert.equal((await kies(vraag, 'mama')).status, 403);
  db._sqlite.exec(`UPDATE personen SET aanmelden_als = 1 WHERE id = 'baas'; UPDATE personen SET actief = 0 WHERE id = 'kind'`);
  await geweigerd('kind', 'baas', 'niet meer actief');
  for (const id of ['weg', 'onbekend', 'baas', '']) assert.equal((await kies(vraag, id)).status, 404, id);
  assert.equal(log('aangemeld als%').length, 3, 'een geweigerde keuze komt er niet in');
});

test('zonder logregel geen sessie', async () => {
  const { db, vraag } = zetKlaar();
  db._sqlite.exec(`CREATE TRIGGER vol BEFORE INSERT ON logboek BEGIN SELECT RAISE(ABORT, 'vol'); END`);
  assert.equal((await kies(vraag, 'coach')).status, 404);
});

test('elke wijziging staat in het logboek op naam van de beheerder', async () => {
  const { vraag, log } = zetKlaar();
  await kies(vraag, 'coach');
  await vraag('/api/mij', { als: 'coach' });
  assert.deepEqual(log('gewijzigd als%'), [], 'kijken is geen wijziging');
  assert.equal((await vraag('/api/mij/voorkeuren', { als: 'coach', body: { donkere_modus: 'donker' } })).status, 200);
  assert.deepEqual(log('gewijzigd als%'), [{ wie: 'baas', wat: 'gewijzigd als Cas Coach', details: '/api/mij/voorkeuren' }]);
  await vraag('/api/mij/voorkeuren', { body: { donkere_modus: 'donker' } });
  assert.equal(log('gewijzigd als%').length, 1, 'als zichzelf niet');
});

test('wat van de persoon zelf moet komen, of wat anderen moeten weten, kan niet', async () => {
  const { db, vraag, log } = zetKlaar();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas2', 'Bo', 'Baas'); INSERT INTO rollen (persoon_id, rol) VALUES ('baas2', 'ADMIN'), ('baas2', 'BACKUP')`);
  await kies(vraag, 'baas2');
  const verwacht = [
    '/api/mij/als', '/api/mij/als/schakelaar', '/api/mij/als/testpersoon', '/api/meelezen', '/api/meelezen/antwoord',
    '/api/officials/agenda', '/api/mij/agendalink', '/api/berichten/gelezen', '/api/berichten/verwijderen', '/api/mededeling/wegklikken',
    '/api/push/abonneer', '/api/push/afmelden', '/api/mij/testbericht', '/api/mij/toestellen/afmelden', '/api/mij/sleutels', '/api/mij/sleutels/begin', '/api/mij/sleutels/weg', '/api/admin/vragen', '/api/admin/mededeling', '/api/admin/mededeling/push', '/api/admin/officials/vrijgeven-periode', '/api/admin/welkom', '/api/admin/bevestiging', '/api/admin/sms/test', '/api/mij/gsm', '/api/mij/gsm/code',
    '/api/admin/officials/facturatie/afsluiten', '/api/admin/coachvergoeding/afsluiten', '/api/admin/coachvergoeding/heropenen', '/api/admin/wedstrijden/sync', '/api/admin/officials/sync',
    '/api/admin/eigen-wedstrijden/wijzigen', '/api/admin/eigen-wedstrijden/verwijderen', '/api/admin/trainingen/wijzigen', '/api/admin/trainingen/toevoegen',
    '/api/admin/backup/terugzetten', '/api/admin/backup/nacht/nu', '/api/admin/backup/nacht/sleutel', '/api/admin/backup/volledig/terugzetten',
    '/api/admin/seizoen/start', '/api/admin/seizoen/terug',
    '/api/mij/gegevens/vraag', '/api/mij/meldingen', '/api/mij/email/code', '/api/mij/email', '/api/mij/bond', '/api/mij/bond/test', '/api/mij/bond/wissen',
    '/api/admin/ploeg/bericht', '/api/admin/ploeg/nota', '/api/admin/activiteiten', '/api/admin/activiteiten/afgelasten', '/api/admin/indeling/plaats', '/api/admin/indeling/ploegen', '/api/admin/indeling/bekend', '/api/admin/indeling/vraag', '/api/admin/testgegevens',
    // Een rekening wijzigen of iemand op betaald zetten, doe je in eigen naam (0.104.0).
    '/api/admin/lidgeld/instellen', '/api/admin/lidgeld/betaald', '/api/admin/lidgeld/betaling-weg',
    // Binnen het gezin, en je lidnummer bij een andere club (0.105.0).
    '/api/vervoer/gezin', '/api/vervoer/gewoonte', '/api/vervoer/standaard', '/api/vervoer/bus', '/api/mij/andere-club', '/api/mij/andere-club/zoeken',
    '/api/admin/aanwezigheid/herinneren', '/api/admin/meekijken', '/api/mij/oudervraag', '/api/admin/oudervragen',
  ];
  assert.deepEqual(ROUTES.filter((r) => r.enkelZelf && r.methode === 'POST').map((r) => r.pad).sort(), [...verwacht].sort());
  for (const pad of verwacht) {
    const r = await vraag(pad, { als: 'baas2', body: {} });
    assert.equal(r.status, 403, pad);
    assert.match(r.body.fout, /onder je eigen naam/, pad);
  }
  assert.deepEqual(log('gewijzigd als%'), [], 'er is niets gewijzigd');
});

test('de testrol doet niets tijdens zo een sessie', async () => {
  const { db, vraag } = zetKlaar();
  db._sqlite.exec(`UPDATE instellingen SET waarde = '1' WHERE sleutel = 'testrol_toegelaten';
    INSERT INTO personen (id, voornaam, achternaam) VALUES ('baas2', 'Bo', 'Baas'); INSERT INTO rollen (persoon_id, rol) VALUES ('baas2', 'ADMIN')`);
  await kies(vraag, 'baas2');
  const mij = (await vraag('/api/mij', { als: 'baas2', kop: { 'x-teamassist-rol': 'YO' } })).body;
  assert.deepEqual(mij.rollen, ['ADMIN']);
  assert.equal(mij.testrol_mogelijk, false);
  assert.deepEqual(mij.aanmelden_als, { mogelijk: false, aan: false, bezig: true }, 'ook niet als hij een beheerder koos');
});

test('een bericht gaat enkel naar de gekozen persoon, als test', async () => {
  const { db, env, log } = zetKlaar();
  const ctx = { db, env: { ...env, ALS_PERSOON: 'kind' } };
  const mails = await metMails(async () => {
    assert.equal((await verwittig(ctx, { persoon_id: 'kind', onderwerp: 'Selectie', inhoud: 'Je bent erbij.', kort: 'Erbij' })).verstuurd, true);
    for (const altijd of [false, true]) {
      assert.deepEqual(await verwittig(ctx, { persoon_id: 'coach', onderwerp: 'Selectie', inhoud: 'x', altijd }), { verstuurd: false, reden: 'aangemeld als iemand anders' });
    }
    assert.equal((await verwittigVelen(ctx, [{ id: 'kind', email: 'kind@x.be' }], { onderwerp: 'Feest', inhoud: 'x' })).verstuurd, 0);
    assert.equal((await verwittigExtern(ctx, ['geld@x.be'], { onderwerp: 'Staat', inhoud: 'x' })).verstuurd, 0);
  });
  // De mama van Kim (minderjarig) krijgt geen kopie.
  assert.deepEqual(mails.map((m) => [m.to].flat()), [['kind@x.be']]);
  assert.equal(mails[0].subject, '[TEST] Selectie');
  assert.match(mails[0].text, /^Dit is een test: [\s\S]*Je bent erbij\.$/);
  assert.deepEqual(db._sqlite.prepare(`SELECT persoon_id, onderwerp, kort, is_test FROM berichten`).all().map((r) => ({ ...r })),
    [{ persoon_id: 'kind', onderwerp: '[TEST] Selectie', kort: '[TEST] Erbij', is_test: 1 }]);
  assert.deepEqual(log('bericht niet verstuurd%').map((r) => r.details), ['coach: Selectie', 'coach: Selectie', '1 ontvangers: Feest', 'geld@x.be: Staat']);

  // Buiten zo'n sessie verandert er niets.
  const gewoon = await metMails(() => verwittig({ db, env }, { persoon_id: 'kind', onderwerp: 'Selectie', inhoud: 'Je bent erbij.' }));
  assert.deepEqual(gewoon.map((m) => m.subject), ['Selectie', 'Voor Kim: Selectie']);
  assert.equal(db._sqlite.prepare(`SELECT is_test FROM berichten ORDER BY id DESC LIMIT 1`).get().is_test, 0);

  // bericht_modus blijft de baas.
  db._sqlite.exec(`UPDATE instellingen SET waarde = 'uit' WHERE sleutel = 'bericht_modus'`);
  assert.deepEqual(await metMails(() => verwittig(ctx, { persoon_id: 'kind', onderwerp: 'x', inhoud: 'x' })), []);
});

test('de Worker geeft de grens mee: wat de coach doet, mailt niemand anders', async () => {
  const { db, vraag, log } = zetKlaar();
  db._sqlite.exec(`
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W', 'T1', 'S', date('now', '+3 days'), '10:00', 1, 'Diest');
    UPDATE personen SET lid_nr = '900001' WHERE id = 'mama';
    INSERT INTO wedstrijdtaken (id, wedstrijd_id, taak) VALUES (1, 1, 'klok');`);
  await kies(vraag, 'coach');
  const mails = await metMails(async () => {
    const r = await vraag('/api/admin/wedstrijdtaken/toewijzen', { als: 'coach', body: { wedstrijdtaak_id: 1, persoon_id: 'mama' } });
    assert.equal(r.status, 200);
  });
  assert.deepEqual(mails, []);
  assert.equal(log('bericht niet verstuurd%').length, 1);
});

test('de schakelaar: enkel een beheerder, enkel voor zichzelf', async () => {
  const { db, vraag, log } = zetKlaar({ aan: 0 });
  const stand = () => db._sqlite.prepare(`SELECT id FROM personen WHERE aanmelden_als = 1`).all().map((r) => r.id);
  assert.equal((await vraag('/api/mij/als/schakelaar', { wie: 'coach', body: { aan: false } })).status, 403);
  assert.equal((await vraag('/api/mij/als/schakelaar', { body: { aan: 'ja' } })).status, 400);
  assert.deepEqual((await vraag('/api/mij/als/schakelaar', { body: { aan: true, persoon_id: 'mama' } })).body, { aan: true });
  assert.deepEqual(stand().sort(), ['baas', 'coach']);
  await vraag('/api/mij/als/schakelaar', { body: { aan: false } });
  assert.deepEqual(stand(), ['coach']);
  assert.deepEqual(log('aanmelden als%').map((r) => r.wat), ['aanmelden als aangezet', 'aanmelden als uitgezet']);
  assert.deepEqual((await vraag('/api/mij', { wie: 'coach' })).body.aanmelden_als.mogelijk, false);
});

test('het keuzescherm: zoeken op naam, de testpersoon apart en maar één keer', async () => {
  const { db, vraag } = zetKlaar();
  assert.deepEqual((await vraag('/api/mij/als')).body, { testpersoon: null, personen: [] });
  assert.deepEqual((await vraag('/api/mij/als?zoek=KIM k')).body.personen, [{ id: 'kind', naam: 'Kim Kind', rollen: ['YO', 'SPELER'] }]);
  assert.deepEqual((await vraag('/api/mij/als?zoek=mama')).body.personen, [{ id: 'mama', naam: 'Mia Mama', rollen: ['OUVO'] }]);
  for (const zoek of ['k', 'baas', 'weg']) assert.deepEqual((await vraag(`/api/mij/als?zoek=${zoek}`)).body.personen, [], zoek);
  assert.equal((await vraag('/api/mij/als?zoek=kim', { wie: 'coach' })).status, 403);

  for (let i = 0; i < 2; i += 1) assert.deepEqual((await vraag('/api/mij/als/testpersoon', { body: {} })).body, { id: 'testpersoon' });
  db._sqlite.exec(`UPDATE personen SET actief = 0, inactief_sinds = datetime('now') WHERE id = 'testpersoon'`);
  assert.equal((await vraag('/api/mij/als')).body.testpersoon, null);
  await vraag('/api/mij/als/testpersoon', { body: {} });
  const r = (await vraag('/api/mij/als?zoek=test')).body;
  assert.deepEqual(r, { testpersoon: { id: 'testpersoon', naam: 'Test Persoon', rollen: [] }, personen: [] });
  assert.equal((await kies(vraag, 'testpersoon')).status, 200);
  assert.equal((await vraag('/api/mij', { als: 'testpersoon' })).body.persoon.id, 'testpersoon');
});

test('de browser: de keuze gaat mee, wint van de testrol, en verdwijnt bij afmelden', async () => {
  const winkel = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
  globalThis.localStorage = winkel();
  globalThis.sessionStorage = winkel();
  const oud = globalThis.fetch;
  let koppen;
  globalThis.fetch = async (pad, o) => {
    if (pad.startsWith('/api/sessie/')) return new Response('{"access_token":"t"}');
    koppen = o.headers;
    return new Response('{}');
  };
  try {
    const { api, bewaarAls, bewaarTestrol, alsKeuze } = await import('../public/js/api.js');
    const { moetKiezen } = await import('../public/js/schermen/aanmelden-als.js');
    const rijp = { aanmelden_als: { aan: true } };
    assert.equal(moetKiezen(rijp), true);
    assert.equal(moetKiezen({ aanmelden_als: { aan: false } }), false);
    bewaarTestrol({ rol: 'YO' });
    assert.equal(moetKiezen(rijp), false, 'niet tijdens Kijken als');
    await api('/api/mij');
    assert.deepEqual([koppen['x-teamassist-als'], koppen['x-teamassist-rol']], [undefined, 'YO']);
    bewaarAls({ id: 'kind' });
    await api('/api/mij');
    assert.deepEqual([koppen['x-teamassist-als'], koppen['x-teamassist-rol']], ['kind', undefined]);
    bewaarTestrol(null);
    bewaarAls({ zelf: true });
    assert.equal(moetKiezen(rijp), false);
    await api('/api/mij');
    assert.equal(koppen['x-teamassist-als'], undefined);
    await (await import('../public/js/api.js')).afmelden();
    assert.equal(alsKeuze(), null);
  } finally {
    globalThis.fetch = oud;
    delete globalThis.localStorage;
    delete globalThis.sessionStorage;
  }
});
