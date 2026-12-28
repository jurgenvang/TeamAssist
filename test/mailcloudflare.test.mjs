// Mails via Cloudflare, met Resend als reserve (S63, 0.93.0), en het antwoordadres (S51).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { alsAdres, verstuurMail, verstuurMailBatch } from '../src/lib/mailer.js';
import { mailsOfWacht, verstuurWachtrij } from '../src/lib/maildienst.js';
import { verwittigBundel, verwittigVelen } from '../src/lib/verwittigen.js';
import { instellingBewaren } from '../src/routes/admin/instellingen.js';

const mail = (naar, meer = {}) => ({ van: 'Club <club@voorbeeld.be>', naar, onderwerp: 'T', tekst: 'H', ...meer });
const fout = (code) => Object.assign(new Error(code), { code });

/** `stuk`: per adres de code waarmee Cloudflare weigert. */
function omgeving(t, stuk = {}, resendStatus = 200) {
  const cf = [];
  const resend = [];
  const env = { RESEND_API_KEY: 'k', MAIL: { send: async (m) => { cf.push(m); if (stuk[m.to]) throw fout(stuk[m.to]); return { messageId: 'x' }; } } };
  const fetcher = async (url, o) => { resend.push({ url, body: JSON.parse(o.body) }); return new Response('{}', { status: resendStatus }); };
  t.mock.method(globalThis, 'fetch', fetcher);
  return { env, cf, resend, fetcher };
}

function club() {
  const db = maakDb();
  db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1);
    INSERT INTO instellingen (sleutel, waarde) VALUES ('mail_dienst', 'cloudflare');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  for (const p of ['a', 'b', 'c']) db._sqlite.exec(`INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('${p}', '${p}', 'x', '${p}@voorbeeld.be')`);
  return db;
}

test('zonder keuze of zonder binding vertrekt alles via Resend', async (t) => {
  const { env, cf, resend, fetcher } = omgeving(t);
  await verstuurMail(mail('a@b.c'), env, fetcher);
  await verstuurMail(mail('a@b.c'), { RESEND_API_KEY: 'k' }, fetcher, 'cloudflare');
  assert.equal(cf.length, 0);
  assert.equal(resend.length, 2);
  await verstuurMail(mail('a@b.c', { antwoordAan: 'coach@b.c' }), env, fetcher, 'cloudflare');
  assert.deepEqual(cf[0], { from: { name: 'Club', email: 'club@voorbeeld.be' }, to: 'a@b.c', subject: 'T', text: 'H', replyTo: 'coach@b.c' });
  assert.equal(resend.length, 2);
});

test('het adres van de afzender, met en zonder naam', () => {
  assert.deepEqual(alsAdres('"Club, U12" <a@b.c>'), { name: 'Club, U12', email: 'a@b.c' });
  assert.equal(alsAdres('<a@b.c>'), 'a@b.c');
  assert.equal(alsAdres(' a@b.c '), 'a@b.c');
});

test('een storing gaat naar Resend, een slecht adres niet', async (t) => {
  const { env, resend, fetcher } = omgeving(t, { 'stuk@x.y': 'E_INTERNAL_SERVER_ERROR', 'fout@x.y': 'E_VALIDATION_ERROR' });
  await verstuurMail(mail('stuk@x.y'), env, fetcher, 'cloudflare');
  assert.equal(resend.length, 1);
  await assert.rejects(() => verstuurMail(mail('fout@x.y'), env, fetcher, 'cloudflare'), (e) => e.status === 400);
  assert.equal(resend.length, 1);
});

test('een bundel: enkel wat niet lukte gaat naar Resend, niemand krijgt hem twee keer', async (t) => {
  const { env, cf, resend, fetcher } = omgeving(t, { 'c@x.y': 'E_DELIVERY_FAILED', 'd@x.y': 'E_VALIDATION_ERROR' });
  const uit = await verstuurMailBatch(['a@x.y', 'b@x.y', 'c@x.y', 'd@x.y'].map((a) => mail(a)), env, fetcher, 'cloudflare');
  assert.equal(cf.length, 4);
  assert.deepEqual(resend.map((r) => r.body.map((m) => m.to)), [['c@x.y']]);
  assert.deepEqual(uit.geweigerd.map((x) => x.plaats), [3]);
});

test('lukt ook Resend niet, dan wacht enkel wat op de grens botste; de teller klopt', async (t) => {
  const db = club();
  const { env } = omgeving(t, { 'b@voorbeeld.be': 'E_INTERNAL_SERVER_ERROR', 'c@voorbeeld.be': 'E_VALIDATION_ERROR' }, 429);
  const uit = await mailsOfWacht({ db, env }, ['a', 'b', 'c'].map((id) => ({ id, email: `${id}@voorbeeld.be`, tekst: 'H' })), { van: 'x@y.z', onderwerp: 'T', antwoordAan: 'coach@y.z' });
  assert.deepEqual([uit.verstuurd, uit.uitgesteld, uit.geweigerd.map((g) => g.o.id), uit.wacht.map((o) => o.id)], [1, 1, ['c'], ['b']]);
  assert.equal(db._sqlite.prepare(`SELECT sum(aantal) AS n FROM mail_teller`).get().n, 1);
  assert.equal(db._sqlite.prepare(`SELECT antwoord_aan AS a FROM mail_wachtrij`).get().a, 'coach@y.z', 'het antwoordadres wacht mee');
  const later = omgeving(t);
  assert.equal((await verstuurWachtrij({ db, env: later.env })).verstuurd, 1);
  assert.equal(later.cf[0].replyTo, 'coach@y.z');
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM mail_wachtrij`).get().n, 0);
});

test('de wachtrij: een storing blijft wachten, een slecht adres gaat eruit met een regel in het logboek', async (t) => {
  const db = club();
  for (const p of ['a', 'b', 'c']) db._sqlite.exec(`INSERT INTO mail_wachtrij (persoon_id, onderwerp, tekst, geldig_tot) VALUES ('${p}', 'T', 'H', datetime('now', '+1 day'))`);
  const { env } = omgeving(t, { 'b@voorbeeld.be': 'E_INTERNAL_SERVER_ERROR', 'c@voorbeeld.be': 'E_VALIDATION_ERROR' }, 500);
  assert.equal((await verstuurWachtrij({ db, env })).verstuurd, 1);
  assert.deepEqual(db._sqlite.prepare(`SELECT persoon_id FROM mail_wachtrij`).all().map((r) => r.persoon_id), ['b']);
  assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = 'bericht versturen mislukt'`).get().n, 1);
});

test('bundel en mededeling: wie geweigerd werd, heeft niets in Mijn berichten en telt als mislukt', async (t) => {
  for (const hoe of ['bundel', 'velen']) {
    const db = club();
    const { env } = omgeving(t, { 'c@voorbeeld.be': 'E_VALIDATION_ERROR' });
    const ids = ['a', 'b', 'c'];
    const uit = hoe === 'bundel'
      ? await verwittigBundel({ db, env }, ids.map((persoon_id) => ({ persoon_id, onderwerp: 'T', inhoud: 'H' })), { soort: 'ploeg' })
      : await verwittigVelen({ db, env }, ids.map((id) => ({ id, email: `${id}@voorbeeld.be` })), { onderwerp: 'T', inhoud: 'H' });
    assert.equal(uit.verstuurd, 2, hoe);
    assert.equal(uit.niet ?? uit.mislukt, 1, hoe);
    assert.deepEqual(db._sqlite.prepare(`SELECT persoon_id FROM berichten ORDER BY 1`).all().map((r) => r.persoon_id), ['a', 'b'], hoe);
    assert.equal(db._sqlite.prepare(`SELECT count(*) AS n FROM logboek WHERE wat = 'bericht versturen mislukt'`).get().n, 1, hoe);
  }
});

test('aanzetten kan pas als de binding er is', async () => {
  const db = club();
  const zet = async (env) => (await instellingBewaren({ db, env, persoon: { id: 'a' }, rechten: { mag: () => true }, request: new Request('https://x', { method: 'POST', body: JSON.stringify({ sleutel: 'mail_dienst', waarde: 'cloudflare' }) }) })).status;
  assert.equal(await zet({}), 400);
  assert.equal(await zet({ MAIL: {} }), 200);
});
