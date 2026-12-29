// Aanmelden met Face ID of een vingerafdruk (C61, 0.98.0), door de echte Worker. Het toestel is
// nagemaakt: het ondertekent echt, met een eigen sleutel. Elke test verdraait één ding.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { maakDb } from './d1.mjs';
import { koekje } from './aanmelden.mjs';
import { ROUTES, maakWorker } from '../src/index.js';
import { HOOGSTENS, OPEN_HOOGSTENS, uitB64, uitDer } from '../src/lib/passkeys.js';
import { COOKIE } from '../src/lib/sessies.js';
import { kuisSessiesOp } from '../src/lib/opkuis.js';
import { sleutelsHtml } from '../public/js/schermen/sleutels.js';

const APP = 'https://teamassist.clubassist.org';
const PLAATS = 'teamassist.clubassist.org';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const sha = (x) => createHash('sha256').update(x).digest();
const b64 = (x) => Buffer.from(x).toString('base64url');

function maakToestel(soort = 'ec') {
  const { publicKey, privateKey } = soort === 'ec' ? generateKeyPairSync('ec', { namedCurve: 'P-256' }) : generateKeyPairSync('rsa', { modulusLength: 2048 });
  const id = randomBytes(20);
  const client = (type, uitdaging, w = {}) => Buffer.from(JSON.stringify({ type, challenge: uitdaging, origin: APP, crossOrigin: false, ...w }));
  const auth = (vlaggen, teller, plaats, rest = Buffer.alloc(0)) => {
    const kop = Buffer.alloc(5);
    kop[0] = vlaggen;
    kop.writeUInt32BE(teller, 1);
    return Buffer.concat([sha(plaats), kop, rest]);
  };
  return {
    id: b64(id),
    maak: (uitdaging, { type = 'webauthn.create', vlaggen = 0x45, plaats = PLAATS, c = {}, alg = soort === 'ec' ? -7 : -257 } = {}) => ({
      client: b64(client(type, uitdaging, c)),
      auth: b64(auth(vlaggen, 0, plaats, Buffer.concat([Buffer.alloc(16), Buffer.from([0, id.length]), id, Buffer.from('a0', 'hex')]))),
      sleutel: b64(publicKey.export({ type: 'spki', format: 'der' })), alg,
    }),
    teken: (uitdaging, { type = 'webauthn.get', vlaggen = 0x05, plaats = PLAATS, c = {}, teller = 0, sleutel = privateKey } = {}) => {
      const cl = client(type, uitdaging, c);
      const a = auth(vlaggen, teller, plaats);
      return { id: b64(id), client: b64(cl), auth: b64(a), handtekening: b64(sign('sha256', Buffer.concat([a, sha(cl)]), sleutel)) };
    },
  };
}

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('mia', 'Mia', 'Mama', 'mia@x.be'), ('fay', 'Fay', 'F', 'fay@x.be');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  const mails = [];
  const worker = maakWorker();
  const vraag = async (pad, { wie = null, cookie = wie ? koekje(db, `${wie}@x.be`) : null, body = null, kop = {} } = {}) => {
    const oud = globalThis.fetch;
    globalThis.fetch = async (url, o) => { mails.push(JSON.parse(o.body)); return new Response('{"id":"1"}'); };
    try {
      const r = await worker.fetch(new Request(`${APP}${pad}`, { method: body ? 'POST' : 'GET', headers: { 'user-agent': IPHONE, ...(cookie ? { cookie } : {}), ...kop }, ...(body ? { body: JSON.stringify(body) } : {}) }), { DB: db, RESEND_API_KEY: 'x' }, {});
      return { status: r.status, koekjes: r.headers.getSetCookie(), body: await r.json().catch(() => null) };
    } finally { globalThis.fetch = oud; }
  };
  const stelIn = async (toestel, wie = 'mia', verdraai = {}) => {
    const cookie = koekje(db, `${wie}@x.be`);
    const { uitdaging } = (await vraag('/api/mij/sleutels/begin', { cookie, body: {} })).body;
    return { cookie, ...(await vraag('/api/mij/sleutels', { cookie, body: toestel.maak(uitdaging, verdraai) })) };
  };
  const uitdaging = async () => (await vraag('/api/sessie/uitdaging', { body: {} })).body.uitdaging;
  const binnen = async (toestel, verdraai = {}) => vraag('/api/sessie/sleutel', { body: toestel.teken(await uitdaging(), verdraai) });
  const rijen = (t) => s.prepare(`SELECT * FROM ${t}`).all().map((x) => ({ ...x }));
  return { db, s, mails, vraag, stelIn, uitdaging, binnen, rijen };
}

test('instellen en aanmelden, met elk soort sleutel; het lid krijgt bericht dat het aanstaat', async () => {
  for (const soort of ['ec', 'rsa']) {
    const z = zetKlaar();
    const t = maakToestel(soort);
    const uit = await z.stelIn(t);
    assert.equal(uit.status, 200, JSON.stringify(uit.body));
    assert.deepEqual(uit.body.sleutels.map((x) => [x.id, x.toestel]), [[t.id, 'iPhone, Safari']]);
    assert.deepEqual(z.mails.map((m) => [[m.to].flat()[0], m.subject]), [['mia@x.be', 'Aanmelden met Face ID of vingerafdruk']]);
    const b = await z.binnen(t);
    assert.equal(b.status, 200, JSON.stringify(b.body));
    const cookie = b.koekjes.find((c) => c.startsWith(COOKIE)).split(';')[0];
    assert.equal((await z.vraag('/api/mij', { cookie })).body.persoon.id, 'mia');
    assert.equal(z.rijen('passkeys')[0].sessie_id, z.rijen('sessies').at(-1).id);
    assert.deepEqual(z.rijen('passkey_uitdagingen'), [], 'elk getal is op');
  }
});

test('instellen: alles wat niet klopt, wordt geweigerd', async () => {
  const z = zetKlaar();
  for (const [wat, v] of Object.entries({
    'een andere site': { c: { origin: 'https://nep.clubassist.org' } }, 'in een kader': { c: { crossOrigin: true } }, 'een ander soort': { type: 'webauthn.get' },
    'een ander adres': { plaats: 'nep.be' }, 'zonder Face ID': { vlaggen: 0x41 }, 'zonder aanraken': { vlaggen: 0x44 }, 'zonder sleutel': { vlaggen: 0x05 }, 'een zwak algoritme': { alg: -65535 }, 'het verkeerde algoritme': { alg: -257 },
    'een verzonnen getal': { c: { challenge: b64(randomBytes(32)) } },
  })) assert.equal((await z.stelIn(maakToestel(), 'mia', v)).status, 400, wat);
  // Een getal van het aanmeldscherm, of van iemand anders, dient hier niet.
  const los = await z.uitdaging();
  assert.equal((await z.vraag('/api/mij/sleutels', { wie: 'mia', body: maakToestel().maak(los) })).status, 400);
  const { uitdaging } = (await z.vraag('/api/mij/sleutels/begin', { wie: 'fay', body: {} })).body;
  assert.equal((await z.vraag('/api/mij/sleutels', { wie: 'mia', body: maakToestel().maak(uitdaging) })).status, 400);
  for (const body of [{}, { client: 'x', auth: '!', sleutel: 1 }]) assert.equal((await z.vraag('/api/mij/sleutels', { wie: 'mia', body })).status, 400);
  assert.deepEqual(z.rijen('passkeys'), []);
});

test('aanmelden: alles wat niet klopt, wordt geweigerd', async () => {
  const z = zetKlaar();
  const t = maakToestel();
  await z.stelIn(t);
  const { privateKey: vreemd } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  for (const [wat, v] of Object.entries({
    'een andere site': { c: { origin: 'https://nep.be' } }, 'een ander soort': { type: 'webauthn.create' }, 'een ander adres': { plaats: 'nep.be' },
    'zonder Face ID': { vlaggen: 0x01 }, 'zonder aanraken': { vlaggen: 0x04 }, 'een andere sleutel': { sleutel: vreemd }, 'een verzonnen getal': { c: { challenge: b64(randomBytes(32)) } },
  })) {
    const uit = await z.binnen(t, v);
    assert.deepEqual([uit.status, uit.body.onbekend, uit.koekjes.length], [401, undefined, 0], wat);
  }
  // Eén keer geldig, ook van twee verzoeken tegelijk; te oud is op; en een getal om in te stellen dient hier niet.
  const bewijs = t.teken(await z.uitdaging());
  const twee = await Promise.all([1, 2].map(() => z.vraag('/api/sessie/sleutel', { body: bewijs })));
  assert.deepEqual(twee.map((u) => u.status).sort(), [200, 401]);
  const oud = await z.uitdaging();
  z.s.exec(`UPDATE passkey_uitdagingen SET geldig_tot = datetime('now', '-1 minute')`);
  assert.equal((await z.vraag('/api/sessie/sleutel', { body: t.teken(oud) })).status, 401);
  const { uitdaging } = (await z.vraag('/api/mij/sleutels/begin', { wie: 'mia', body: {} })).body;
  assert.equal((await z.vraag('/api/sessie/sleutel', { body: t.teken(uitdaging) })).status, 401);
  // Geknoei aan wat ondertekend werd.
  const echt = t.teken(await z.uitdaging());
  const auth = Buffer.from(echt.auth, 'base64url');
  auth.writeUInt32BE(9, 33);
  assert.equal((await z.vraag('/api/sessie/sleutel', { body: { ...echt, auth: b64(auth) } })).status, 401);
  assert.equal((await z.vraag('/api/sessie/sleutel', { body: t.teken(await z.uitdaging()), kop: { 'sec-fetch-site': 'same-site' } })).status, 403);
  assert.equal((await z.vraag('/api/sessie/uitdaging', { body: {}, kop: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal((await z.binnen(t)).status, 200, 'en gewoon lukt het nog');
});

test('een teller die terugloopt, wijst op een kopie', async () => {
  const z = zetKlaar();
  const t = maakToestel();
  await z.stelIn(t);
  assert.deepEqual([(await z.binnen(t, { teller: 5 })).status, (await z.binnen(t, { teller: 5 })).status, (await z.binnen(t, { teller: 0 })).status, (await z.binnen(t, { teller: 6 })).status], [200, 401, 401, 200]);
});

test('geen lid meer, een ander adres of weggehaald: dan opent hij niets, en ’s nachts is hij weg', async () => {
  for (const wat of [`UPDATE personen SET actief = 0 WHERE id = 'mia'`, `UPDATE personen SET email = 'nieuw@x.be' WHERE id = 'mia'`, `DELETE FROM passkeys`]) {
    const z = zetKlaar();
    const t = maakToestel();
    await z.stelIn(t);
    await z.stelIn(maakToestel(), 'fay');
    z.s.exec(wat.replace('passkeys', `passkeys WHERE persoon_id = 'mia'`));
    const uit = await z.binnen(t);
    assert.deepEqual([uit.status, uit.body.onbekend], [401, true], wat);
    await z.uitdaging();
    z.s.exec(`UPDATE passkey_uitdagingen SET geldig_tot = datetime('now', '-1 minute')`);
    await kuisSessiesOp(z.db);
    assert.deepEqual([z.rijen('passkeys').map((r) => r.persoon_id), z.rijen('passkey_uitdagingen')], [['fay'], []], wat);
  }
});

test('weghalen kan enkel bij jezelf; een toestel afmelden neemt zijn sleutel mee', async () => {
  const z = zetKlaar();
  const [gsm, pc, fay] = [maakToestel(), maakToestel(), maakToestel()];
  await z.stelIn(gsm); await z.stelIn(pc); await z.stelIn(fay, 'fay');
  await z.vraag('/api/mij/sleutels/weg', { wie: 'mia', body: { id: fay.id } });
  assert.equal(z.rijen('passkeys').length, 3);
  assert.deepEqual((await z.vraag('/api/mij/sleutels/weg', { wie: 'mia', body: { id: pc.id } })).body.sleutels.map((x) => x.id), [gsm.id]);

  const b = await z.binnen(gsm);
  const cookie = b.koekjes.find((c) => c.startsWith(COOKIE)).split(';')[0];
  const sessie = z.rijen('passkeys').find((r) => r.id === gsm.id).sessie_id;
  await z.vraag('/api/mij/toestellen/afmelden', { wie: 'fay', body: { id: sessie } });
  assert.equal(z.rijen('passkeys').length, 2, 'niet door iemand anders');
  await z.stelIn(pc);
  await z.vraag('/api/mij/toestellen/afmelden', { cookie, body: { andere: true } });
  assert.deepEqual(z.rijen('passkeys').map((r) => r.id).sort(), [gsm.id, fay.id].sort(), 'die van dit toestel blijft');
  await z.vraag('/api/mij/toestellen/afmelden', { wie: 'mia', body: { id: sessie } });
  assert.deepEqual(z.rijen('passkeys').map((r) => r.id), [fay.id]);
});

test('na een nieuw e-mailadres dient enkel de sleutel van dit toestel nog', async () => {
  const z = zetKlaar();
  const [hier, elders] = [maakToestel(), maakToestel()];
  await z.stelIn(elders);
  z.s.exec(`UPDATE passkeys SET sessie_id = 'een-ander-toestel'`);
  const { cookie } = await z.stelIn(hier);
  const { poging } = (await z.vraag('/api/mij/email/code', { cookie, body: { email: 'nieuw@x.be' } })).body;
  const code = z.mails.at(-1).text.match(/^\d{6}$/m)[0];
  assert.equal((await z.vraag('/api/mij/email', { cookie, body: { code, pogingen: [poging] } })).status, 200);
  assert.deepEqual([(await z.binnen(hier)).status, (await z.binnen(elders)).status], [200, 401]);
});

test('grenzen: niet oneindig veel sleutels of open getallen', async () => {
  const z = zetKlaar();
  for (let i = 0; i < HOOGSTENS; i += 1) assert.equal((await z.stelIn(maakToestel())).status, 200);
  assert.equal((await z.stelIn(maakToestel())).status, 409);
  const t = maakToestel();
  await z.stelIn(t, 'fay');
  assert.equal((await z.stelIn(t, 'fay')).status, 409, 'dezelfde nog eens');
  z.s.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${OPEN_HOOGSTENS}) INSERT INTO passkey_uitdagingen (hash, geldig_tot) SELECT i, datetime('now', '+1 minute') FROM n`);
  assert.equal((await z.vraag('/api/sessie/uitdaging', { body: {} })).status, 429);
  assert.equal((await z.vraag('/api/mij/sleutels/begin', { wie: 'fay', body: {} })).status, 200, 'wie al binnen is, merkt er niets van');
});

test('wat er bewaard wordt, opent niets, en alles is enkel voor jezelf', async () => {
  const z = zetKlaar();
  const t = maakToestel();
  const getal = await z.uitdaging();
  await z.stelIn(t);
  assert.ok(!JSON.stringify(z.rijen('passkey_uitdagingen')).includes(getal));
  const vier = ROUTES.filter((r) => r.pad.startsWith('/api/mij/sleutels'));
  assert.deepEqual([vier.length, vier.every((r) => r.enkelZelf)], [4, true]);
  const { al } = (await z.vraag('/api/mij/sleutels/begin', { wie: 'mia', body: {} })).body;
  assert.deepEqual(al, [t.id]);
  assert.equal((await z.vraag('/api/mij/sleutels')).status, 401);
});

test('een handtekening in DER, ook met een nul vooraan of een kort getal', () => {
  const der = (r, s) => Uint8Array.from([0x30, r.length + s.length + 4, 2, r.length, ...r, 2, s.length, ...s]);
  const uit = uitDer(der([0, ...Array(32).fill(0xff)], [7]));
  assert.deepEqual([...uit], [...Array(32).fill(0xff), ...Array(31).fill(0), 7]);
  for (const x of [[], [0x30], [0x30, 1, 2], [0x31, 6, 2, 1, 1, 2, 1, 1], [0x30, 6, 2, 9, 1, 2, 1, 1], [0x30, 7, 2, 1, 1, 2, 1, 1, 0], [...der(Array(33).fill(1), [1])]]) assert.equal(uitDer(Uint8Array.from(x)), null, x.join());
  for (const x of ['', 'a b', '%', null, 7, 'a'.repeat(4001)]) assert.equal(uitB64(x), null);
});

test('de lijst is ontsmet', () => {
  const html = sleutelsHtml([{ id: '"x', toestel: '<b>', sinds: '2026-04-10 10:00:00', laatst: null }]);
  assert.doesNotMatch(html, /<b>|""x/);
  assert.equal(sleutelsHtml([]), '');
});
