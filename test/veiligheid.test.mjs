// De verstevigingen uit de veiligheidscontrole van 0.93.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { csvSchrijven } from '../src/lib/csv.js';
import { pushAbonneer } from '../src/routes/push.js';
import { aanmeldlink } from '../src/routes/aanmeldlink.js';
import { maakWorker } from '../src/index.js';

test('een bestand voert in Excel geen formule uit; een nummer blijft een nummer', () => {
  const kolommen = [{ sleutel: 'x', label: 'x' }];
  const gevaar = ['=HYPERLINK("https://x")', '@SUM(1)', '+cmd|x', '-2+cmd|x'];
  const gewoon = ['+32 479 12 34 56', '-5', '-', "'s Gravenweg 1", '12,50', 'Kerkstraat'];
  const tekst = csvSchrijven([...gevaar, ...gewoon].map((x) => ({ x })), kolommen, ';');
  assert.deepEqual(tekst.split('\r\n').slice(1, 5).map((r) => r.replace(/^"/, '')[0]), ["'", "'", "'", "'"]);
  assert.match(tekst, /\r\n\+32 479 12 34 56\r\n-5\r\n-\r\n's Gravenweg 1\r\n/);
});

test('de server stuurt een melding enkel naar wie ze bezorgt: Google, Apple, Mozilla of Microsoft', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam) VALUES ('p1', 'A', 'B')`);
  const doe = (endpoint) => pushAbonneer({
    db, persoon: { id: 'p1' }, request: new Request('https://app.example/api/push/abonneer', { method: 'POST', body: JSON.stringify({ endpoint, p256dh: 'a', auth: 'b' }) }),
  });
  for (const mis of ['https://127.0.0.1/x', 'https://[::1]/x', 'https://localhost/x', 'https://nas.local/x', 'https://fcm.googleapis.com:8443/x', 'https://app.example/api/x', `https://fcm.googleapis.com/${'x'.repeat(1000)}`, 'https://a.example/x', 'https://fcm.googleapis.com.kwaad.be/x', 'https://kwaadfcm.googleapis.com/x', 'https://push.apple.com.kwaad.be/x', 'https://a@fcm.googleapis.com/x', 'http://fcm.googleapis.com/x']) {
    assert.equal((await doe(mis)).status, 400, mis);
  }
  for (const goed of ['https://fcm.googleapis.com/fcm/send/a', 'https://web.push.apple.com/a', 'https://updates.push.services.mozilla.com/a', 'https://wns2-am3p.notify.windows.com/w/?token=a']) assert.equal((await doe(goed)).status, 200, goed);
});

test('het antwoord op een aanmeldlink wacht niet op het versturen: aan de tijd zie je niet wie lid is', async () => {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('p1', 'A', 'B', 'lid@x.be')`);
  const later = [];
  const echt = globalThis.fetch;
  let losgelaten;
  globalThis.fetch = () => new Promise((klaar) => { losgelaten = () => klaar(new Response('{"id":"1"}')); });
  try {
    const uit = await aanmeldlink({ db, env: { RESEND_API_KEY: 'x' }, later: (w) => later.push(w), request: new Request('https://x/', { method: 'POST', body: '{"email":"lid@x.be"}' }) });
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

test('een groot verzoek van wie niet aangemeld is, komt er niet in', async () => {
  const db = maakDb();
  const worker = maakWorker([{ code: 'a', adressen: ['a.example'], binding: 'DB' }]);
  const stuur = (n) => worker.fetch(
    new Request('https://a.example/api/aanmeldlink', { method: 'POST', headers: { 'content-length': String(n) }, body: '{}' }), { DB: db }, { waitUntil() {} }
  );
  assert.equal((await stuur(5_000_000)).status, 413);
  assert.equal((await stuur(50)).status, 200);
});
