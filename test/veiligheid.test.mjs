// De verstevigingen uit de veiligheidscontrole van 0.93.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { verifieerToken } from '../src/lib/supabase.js';
import { csvSchrijven } from '../src/lib/csv.js';
import { pushAbonneer } from '../src/routes/push.js';
import { aanmeldlink } from '../src/routes/aanmeldlink.js';
import * as ping from '../src/lib/ping.js';
import { maakWorker } from '../src/index.js';

const GEHEIM = 'x'.repeat(40);
const ENV = { SUPABASE_JWT_SECRET: GEHEIM, SUPABASE_URL: 'https://p.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' };

async function token(inhoud) {
  const b = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
  const kop = `${b({ alg: 'HS256', typ: 'JWT' })}.${b(inhoud)}`;
  const sleutel = await crypto.subtle.importKey('raw', new TextEncoder().encode(GEHEIM), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return `${kop}.${Buffer.from(await crypto.subtle.sign('HMAC', sleutel, new TextEncoder().encode(kop))).toString('base64url')}`;
}

test('een token zonder einde, van een anonieme aanmelding of voor iets anders, telt niet', async () => {
  const goed = { sub: 's', email: 'a@x.be', exp: 9e9, aud: 'authenticated' };
  assert.equal((await verifieerToken(await token(goed), ENV)).email, 'a@x.be');
  const { exp, ...zonder } = goed;
  await assert.rejects(async () => verifieerToken(await token(zonder), ENV), /geen einde/);
  await assert.rejects(async () => verifieerToken(await token({ ...goed, is_anonymous: true }), ENV), /anonieme/);
  await assert.rejects(async () => verifieerToken(await token({ ...goed, aud: 'anon' }), ENV), /niet voor een aangemelde/);
});

test('een aanmelding met een wachtwoord telt niet, ook niet na het verversen (0.95.1)', async () => {
  const goed = { sub: 's', email: 'a@x.be', exp: 9e9, aud: 'authenticated' };
  // Zo zet Supabase het in het token: `otp` na de link of de code, en het blijft staan bij elke verversing.
  const via = (...namen) => ({ ...goed, amr: namen.map((method) => ({ method, timestamp: 1 })) });
  for (const mag of [via('otp'), via('magiclink'), via('otp', 'token_refresh'), { ...goed, amr: ['otp'] }, { ...goed, amr: null }]) {
    assert.equal((await verifieerToken(await token(mag), ENV)).email, 'a@x.be', JSON.stringify(mag.amr));
  }
  for (const mis of [via('password'), via('otp', 'password'), { ...goed, amr: ['password'] }]) {
    await assert.rejects(async () => verifieerToken(await token(mis), ENV), /wachtwoord/, JSON.stringify(mis.amr));
  }
});

test('een bestand voert in Excel geen formule uit; een nummer blijft een nummer', () => {
  const kolommen = [{ sleutel: 'x', label: 'x' }];
  const gevaar = ['=HYPERLINK("https://x")', '@SUM(1)', '+cmd|x', '-2+cmd|x'];
  const gewoon = ['+32 479 12 34 56', '-5', '-', "'s Gravenweg 1", '12,50', 'Kerkstraat'];
  const tekst = csvSchrijven([...gevaar, ...gewoon].map((x) => ({ x })), kolommen, ';');
  assert.deepEqual(tekst.split('\r\n').slice(1, 5).map((r) => r.replace(/^"/, '')[0]), ["'", "'", "'", "'"]);
  assert.match(tekst, /\r\n\+32 479 12 34 56\r\n-5\r\n-\r\n's Gravenweg 1\r\n/);
});

test('de server stuurt een melding enkel naar een gewoon adres op het internet', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('p1', 'A', 'B')`);
  const doe = (endpoint) => pushAbonneer({
    db, persoon: { id: 'p1' }, request: new Request('https://app.example/api/push/abonneer', { method: 'POST', body: JSON.stringify({ endpoint, p256dh: 'a', auth: 'b' }) }),
  });
  for (const mis of ['https://127.0.0.1/x', 'https://[::1]/x', 'https://localhost/x', 'https://nas.local/x', 'https://fcm.googleapis.com:8443/x', 'https://app.example/api/x', `https://a.example/${'x'.repeat(1000)}`]) {
    assert.equal((await doe(mis)).status, 400, mis);
  }
  for (const goed of ['https://fcm.googleapis.com/fcm/send/a', 'https://web.push.apple.com/a', 'https://updates.push.services.mozilla.com/a']) assert.equal((await doe(goed)).status, 200, goed);
});

test('het antwoord op een aanmeldlink wacht niet op het versturen: aan de tijd zie je niet wie lid is', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('p1', 'A', 'B', 'lid@x.be')`);
  const later = [];
  const echt = globalThis.fetch;
  let losgelaten;
  globalThis.fetch = () => new Promise((klaar) => { losgelaten = () => klaar(new Response('{}')); });
  try {
    const uit = await aanmeldlink({ db, env: ENV, later: (w) => later.push(w), request: new Request('https://x/', { method: 'POST', body: '{"email":"lid@x.be"}' }) });
    assert.equal(uit.status, 200);
    assert.equal(later.length, 1);
    while (!losgelaten) await new Promise((r) => setTimeout(r, 1));
    losgelaten();
    await later[0];
    assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = 'aanmeldlink verstuurd'`).get().n, 1);
  } finally {
    globalThis.fetch = echt;
  }
});

test('één keer per dag kijkt de app of Supabase e-mailadressen nog bevestigt', async () => {
  const db = maakDb();
  const instellingen = (s) => async (u) => (String(u).includes('/settings') ? Response.json(s) : new Response('[]'));
  const regels = () => db._sqlite.prepare(`SELECT details, afgehandeld FROM logboek WHERE wat = ?`).all(ping.ONVEILIG);
  const veilig = { mailer_autoconfirm: false, external: { email: true, anonymous_users: false } };
  await ping.voerPingUit(db, ENV, instellingen(veilig), new Date('2026-12-01T03:00:00Z'));
  assert.equal(regels().length, 0);
  await ping.voerPingUit(db, ENV, instellingen({ ...veilig, mailer_autoconfirm: true }), new Date('2026-12-01T04:00:00Z'));
  assert.equal(regels().length, 0);
  await ping.voerPingUit(db, ENV, instellingen({ ...veilig, mailer_autoconfirm: true }), new Date('2026-12-02T03:00:00Z'));
  assert.equal(regels().length, 1);
  assert.match(regels()[0].details, /Confirm email/);
  assert.equal(regels()[0].afgehandeld, 0);
});

test('een groot verzoek van wie niet aangemeld is, komt er niet in', async () => {
  const db = maakDb();
  const worker = maakWorker([{ code: 'a', adressen: ['a.example'], binding: 'DB' }]);
  const stuur = (n) => worker.fetch(
    new Request('https://a.example/api/aanmeldlink', { method: 'POST', headers: { 'content-length': String(n) }, body: '{}' }), { DB: db, ...ENV }, { waitUntil() {} }
  );
  assert.equal((await stuur(5_000_000)).status, 413);
  assert.equal((await stuur(50)).status, 200);
});
