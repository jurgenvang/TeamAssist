// Een vraag over de club, een probleem met de app of een idee (S37, 0.89.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import worker, { ROUTES } from '../src/index.js';
import { omgevingVan } from '../src/clubs.js';
import { bouwRechten } from '../src/lib/rechten.js';
import { kuisInvoerOp } from '../src/lib/opkuis.js';
import { appMeldingenExtern, appMeldingenTonen, appMeldingZetten, meldingenVanMij, meldingMaken, toestelVan, zonderGegevens } from '../src/routes/appmeldingen.js';
import { keuzeHtml, lijstHtml, vormHtml } from '../public/js/schermen/melden.js';
import { meldingHtml } from '../public/js/schermen/appmeldingen.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1';
const PROBLEEM = { over: 'app', soort: 'probleem', titel: 'De agenda blijft leeg', uitleg: 'Mijn agenda openen', gebeurd: 'Er kwam niets', belang: 2, scherm: 'Mijn agenda' };

function zetKlaar() {
  const db = maakDb();
  db._sqlite.exec(`
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('lies', 'Lies', 'Lid', 'lies@x.be'), ('baas', 'An', 'Baas', 'an@x.be'), ('ivo', 'Ivo', 'It', 'ivo@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN'), ('ivo', 'ITADM');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const mails = [];
  globalThis.fetch = async (url, opties) => { mails.push(JSON.parse(opties.body)); return new Response('{"id":"m"}'); };
  const roep = (fn, wie = 'lies', env = {}) => async (body, { pad = '/x', kop = {} } = {}) => {
    const persoon = db._sqlite.prepare('SELECT * FROM personen WHERE id = ?').get(wie);
    const res = await fn({
      db, env: { RESEND_API_KEY: 'x', ...env }, persoon, rechten: bouwRechten({ rollen: [{ rol: 'YO', team_guid: null }] }),
      request: new Request(`https://x${pad}`, { headers: { 'User-Agent': IPHONE, ...kop }, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) }),
    });
    return { status: res.status, body: await res.json() };
  };
  const alle = (sql) => db._sqlite.prepare(sql).all().map((x) => ({ ...x }));
  return { db, mails, roep, alle, maak: roep(meldingMaken) };
}

test('een vraag over de club gaat naar de clubbeheerder en nooit naar de lijst over de app', async () => {
  const k = zetKlaar();
  assert.equal((await k.maak({ over: 'club', uitleg: 'Wanneer betaal ik het lidgeld?' })).status, 200);
  assert.deepEqual(k.alle('SELECT * FROM app_meldingen'), []);
  assert.deepEqual(k.alle(`SELECT persoon_id, onderwerp FROM berichten`), [{ persoon_id: 'baas', onderwerp: 'Vraag van Lies Lid' }], 'niet naar de IT-beheerder');
  assert.match(k.mails[0].text, /Wanneer betaal ik het lidgeld\?[\s\S]*Antwoord in de app/);
  assert.deepEqual(k.alle(`SELECT soort, persoon_id, tekst, afgehandeld_op FROM clubvragen`), [{ soort: 'vraag', persoon_id: 'lies', tekst: 'Wanneer betaal ik het lidgeld?', afgehandeld_op: null }]);
  assert.equal((await k.maak({ over: 'club', uitleg: ' ' })).status, 400);
  for (let i = 0; i < 4; i += 1) await k.maak({ over: 'club', uitleg: 'nog iets' });
  assert.equal((await k.maak({ over: 'club', uitleg: 'te veel' })).status, 429);
});

test('over de app: vaste velden, en de app vult scherm, versie, toestel en rol zelf in', async () => {
  const k = zetKlaar();
  assert.equal((await k.maak({ ...PROBLEEM, beginscherm: true, rol: 'ADMIN', versie: '9', persoon_id: 'baas' })).status, 200);
  const [m] = k.alle('SELECT * FROM app_meldingen');
  assert.equal(m.persoon_id, 'lies');
  assert.equal(m.rol, 'YO');
  assert.match(m.versie, /^\d+\.\d+\.\d+$/);
  assert.equal(m.toestel, 'iPhone, Safari, op het beginscherm');
  assert.equal(m.scherm, 'Mijn agenda');
  assert.equal(k.mails.length, 0, 'een gewone melding stoort niemand');
  for (const fout of [{ soort: 'vraag' }, { titel: '' }, { uitleg: ' ' }, { belang: 4 }, { belang: '2' }, { titel: 'x'.repeat(101) }, { over: 'x' }]) {
    assert.equal((await k.maak({ ...PROBLEEM, ...fout })).status, 400, JSON.stringify(fout));
  }
  for (let i = 0; i < 9; i += 1) await k.maak(PROBLEEM);
  assert.equal((await k.maak(PROBLEEM)).status, 429);
});

test('wie niet verder kan, krijgt meteen aandacht van de IT-beheerder, zonder naam', async () => {
  const k = zetKlaar();
  await k.maak({ ...PROBLEEM, belang: 3 });
  await k.maak({ ...PROBLEEM, soort: 'idee', belang: 3 });
  assert.deepEqual(k.alle('SELECT persoon_id, onderwerp FROM berichten'), [{ persoon_id: 'ivo', onderwerp: 'Probleem met de app gemeld' }]);
  assert.doesNotMatch(JSON.stringify(k.mails), /Lies|lies@/);
});

test('de opvolging: zonder naam, en de melder ziet en krijgt het antwoord', async () => {
  const k = zetKlaar();
  await k.maak(PROBLEEM);
  const zet = k.roep(appMeldingZetten, 'ivo');
  const toon = await k.roep(appMeldingenTonen, 'ivo')();
  assert.doesNotMatch(JSON.stringify(toon.body), /persoon_id|lies/i);
  assert.equal((await zet({ id: 1, status: 'gepland', prioriteit: 'must' })).body.verwittigd, false, 'inplannen alleen geeft geen bericht');
  assert.equal((await zet({ id: 1, antwoord: 'Herstart de app even.' })).body.verwittigd, true);
  assert.match(k.mails.at(-1).text, /Je gaf door: De agenda blijft leeg[\s\S]*Dit staat op de planning\.[\s\S]*Herstart de app even\./);
  assert.equal((await zet({ id: 1, antwoord: 'Herstart de app even.' })).body.verwittigd, false, 'hetzelfde antwoord gaat geen twee keer');
  await zet({ id: 1, status: 'klaar' });
  assert.match(k.mails.at(-1).text, /Dit is opgelost\./);
  for (const fout of [{ status: 'x' }, { prioriteit: 'x' }]) assert.equal((await zet({ id: 1, ...fout })).status, 400);
  assert.equal((await zet({ id: 9 })).status, 404);
  const mijn = await k.roep(meldingenVanMij)();
  assert.deepEqual(mijn.body.meldingen.map((m) => [m.titel, m.status, m.antwoord]), [['De agenda blijft leeg', 'klaar', 'Herstart de app even.']]);
  assert.deepEqual((await k.roep(meldingenVanMij, 'baas')()).body.meldingen, [], 'enkel je eigen meldingen');
  assert.deepEqual((await k.roep(appMeldingenTonen, 'ivo')()).body.meldingen, [], 'wat klaar is, staat niet meer bij open');
  assert.equal((await k.roep(appMeldingenTonen, 'ivo')(null, { pad: '/x?alles=1' })).body.meldingen.length, 1);
  assert.deepEqual(ROUTES.filter((r) => r.pad === '/api/admin/meldingen').map((r) => r.recht), ['techniek.beheren', 'techniek.beheren']);
});

test('van buitenaf: enkel met de juiste sleutel, en nooit wie het was', async () => {
  const k = zetKlaar();
  await k.maak({ ...PROBLEEM, uitleg: 'Bel me op 0470 12 34 56 of mail lies@x.be, het was op 28-12-2026 om 18:30' });
  const lees = async (env, sleutel) => k.roep(appMeldingenExtern, 'lies', env)(null, { kop: sleutel ? { Authorization: `Bearer ${sleutel}` } : {} });
  assert.equal((await lees({}, 'undefined')).status, 401, 'zonder ingestelde sleutel is ze dicht');
  assert.equal((await lees({}, '')).status, 401);
  assert.equal((await lees({ MELDINGEN_SLEUTEL: 'abc' }, 'abd')).status, 401);
  assert.equal((await lees({ MELDINGEN_SLEUTEL: 'abc', EXTERN_API_SLEUTEL: 'def' }, 'def')).status, 401, 'de sleutel van de aanduidingen opent dit niet');
  const goed = await lees({ MELDINGEN_SLEUTEL: 'abc' }, 'abc');
  assert.equal(goed.body.aantal, 1);
  assert.equal(goed.body.meldingen[0].uitleg, 'Bel me op (nummer) of mail (adres) het was op 28-12-2026 om 18:30'.replace('(adres) het', '(adres), het'));
  assert.doesNotMatch(JSON.stringify(goed.body), /persoon_id|lies/i);
  assert.equal(zonderGegevens('+32 470/12.34.56 en 0.88.1 en 2026-12-28'), '(nummer) en 0.88.1 en 2026-12-28');
  assert.equal(zonderGegevens(null), null);
});

test('de weg van buitenaf staat open als de module Officials uit staat, en een andere club heeft haar eigen sleutel', async () => {
  const { db } = zetKlaar();
  db._sqlite.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('modules_uit', 'officials') ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde`);
  const res = await worker.fetch(new Request('https://teamassist.clubassist.org/api/extern/meldingen', { headers: { Authorization: 'Bearer abc' } }), { DB: db, MELDINGEN_SLEUTEL: 'abc' }, { waitUntil() {} });
  assert.equal(res.status, 200);
  const clubs = [{ code: 'een', binding: 'DB' }, { code: 'gent', binding: 'DB_GENT' }];
  assert.equal(omgevingVan({ MELDINGEN_SLEUTEL: 'abc' }, clubs[1], clubs).MELDINGEN_SLEUTEL, undefined);
  assert.equal(omgevingVan({ MELDINGEN_SLEUTEL_GENT: 'xyz' }, clubs[1], clubs).MELDINGEN_SLEUTEL, 'xyz');
});

test('een jaar na het afsluiten weet de app niet meer van wie een melding kwam', async () => {
  const { db, alle } = zetKlaar();
  db._sqlite.exec(`INSERT INTO app_meldingen (soort, titel, uitleg, belang, persoon_id, status, gewijzigd) VALUES
    ('idee', 'oud klaar', 'x', 1, 'lies', 'klaar', datetime('now', '-366 days')), ('idee', 'oud open', 'x', 1, 'lies', 'gepland', datetime('now', '-366 days')), ('idee', 'pas klaar', 'x', 1, 'lies', 'niet', datetime('now', '-10 days'))`);
  await kuisInvoerOp(db);
  assert.deepEqual(alle('SELECT persoon_id FROM app_meldingen ORDER BY id').map((m) => m.persoon_id), [null, 'lies', 'lies']);
});

test('het toestel: genoeg om het na te doen', () => {
  assert.equal(toestelVan(IPHONE), 'iPhone, Safari');
  assert.equal(toestelVan('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36 Edg/143.0'), 'Windows, Edge');
  assert.equal(toestelVan('Mozilla/5.0 (Linux; Android 16; SM-S921B) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36'), 'Android, Chrome');
  assert.equal(toestelVan(null), 'onbekend toestel');
});

test('het scherm: eerst kiezen, dan enkel de velden die erbij horen, en alles ontsmet', () => {
  assert.equal(vormHtml(null), '');
  assert.match(keuzeHtml(null), /Over de club[\s\S]*data-soort="club"[\s\S]*Over de app[\s\S]*data-soort="probleem"[\s\S]*data-soort="idee"/);
  assert.match(vormHtml('club'), /De beheerders zien je naam/);
  assert.doesNotMatch(vormHtml('club'), /data-veld="titel"|meldbelang/);
  assert.match(vormHtml('probleem', '<b>'), /ziet je naam niet[\s\S]*&lt;b&gt;/);
  const m = { id: 1, soort: 'probleem', titel: '<i>', uitleg: '<i>', gebeurd: '<i>', antwoord: '<i>', status: 'nieuw', belang: 3, rol: 'YO', aangemaakt: '2026-12-28 10:00:00' };
  for (const uit of [lijstHtml([m]), meldingHtml(m)]) assert.doesNotMatch(uit, /<i>/);
  assert.match(meldingHtml(m), /kan niet verder[\s\S]*Youth Official/);
});
