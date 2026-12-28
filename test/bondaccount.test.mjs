// Het eigen account bij Basketbal Vlaanderen (0.73.0): testen, versleuteld
// bewaren en wissen. Door de Worker, met een nagebootste bond die de echte
// stappen volgt (nagekeken op 27 december 2026).

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { maakDb } from './d1.mjs';
import worker from '../src/index.js';
import { POGINGEN_PER_DAG } from '../src/routes/bondaccount.js';
import { BondFout, bondPagina, meldAanBijBond } from '../src/lib/bondlogin.js';
import { kluisKlaar, ontgrendel, vergrendel } from '../src/lib/kluis.js';
import { kuisBondaccountsOp, verwijderInactievePersonenOp } from '../src/lib/opkuis.js';
import { alleTabellen, structuur } from '../src/lib/backup.js';
import { standHtml } from '../public/js/schermen/bondaccount.js';

const GEHEIM = 'een-geheim-voor-de-tests-van-lengte-32';
const SLEUTEL = Buffer.alloc(32, 7).toString('base64url');
const WACHTWOORD = ' Gehéim & 100% + ';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(email) {
  const kop = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: `sub-${email}`, email, exp: 9e9 })}`;
  return `${kop}.${createHmac('sha256', GEHEIM).update(kop).digest('base64url')}`;
}

const PAGINA = (o = {}) => `<html><script>var SA_FIELDS = {"AttributeFields":[{"ID":"signInName"},{"ID":"password"}]};
var SETTINGS = ${JSON.stringify({ csrf: 'cs+rf=', transId: 'StateProperties=ab', api: 'Combined', hosts: { tenant: '/huurder.be/B2C_1A_X', policy: 'B2C_1A_X' }, ...o })};</script></html>`;

/** De bond: `o` wijzigt één stap. `gezien` houdt bij wat er gevraagd werd. */
function bond(o = {}, gezien = []) {
  return async (url, opties = {}) => {
    const u = new URL(url);
    gezien.push({ url: String(url), stap: u.pathname.split('/').pop(), ...opties });
    if (o.weg) throw new TypeError('geen net');
    const koek = { 'set-cookie': 'x-ms-cpim-csrf=een=twee; path=/; HttpOnly' };
    if (u.pathname.endsWith('/authorize')) return new Response(o.pagina ?? PAGINA(o.settings), { status: o.paginastatus ?? 200, headers: koek });
    if (u.pathname.endsWith('/SelfAsserted')) {
      const b = new URLSearchParams(opties.body);
      if (o.uitslag !== undefined) return new Response(o.uitslag);
      const goed = b.get('signInName') === 'mia' && b.get('password') === WACHTWOORD;
      return new Response(JSON.stringify(goed ? { status: '200' } : { status: '400', errorCode: 'AADB2C90053', message: 'mia bestaat niet' }));
    }
    if (u.pathname.endsWith('/confirmed')) {
      if (o.extra) return new Response('<html>voorwaarden</html>');
      return new Response(null, { status: 302, headers: { location: o.naar ?? 'https://vblweb.wisseq.eu/Home/login?state=x&code=de-code' } });
    }
    if (u.pathname.endsWith('/token')) return new Response(JSON.stringify(o.bewijs ?? { access_token: 'toegang', id_token: `a.${b64({ memberId: '0012345' })}.c` }), { status: o.tokenstatus ?? 200 });
    throw new Error(`onverwacht adres ${url}`);
  };
}

function zetKlaar({ wie = 'iedereen', sleutel = SLEUTEL } = {}) {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', 'S', 'U14 A');
    INSERT INTO personen (id, voornaam, achternaam, email, lid_nr) VALUES
      ('baas', 'Bea', 'Baas', 'baas@x.be', NULL), ('mama', 'Mia', 'Mama', 'mama@x.be', '12345'), ('coach', 'Cas', 'Coach', 'coach@x.be', '777');
    INSERT INTO rollen (persoon_id, rol) VALUES ('baas', 'ADMIN');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('coach', 'COACH', 'T1', 'S');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  if (wie) s.prepare(`INSERT INTO instellingen (sleutel, waarde) VALUES ('bond_account', ?)`).run(wie);
  const env = { DB: db, SUPABASE_JWT_SECRET: GEHEIM, RESEND_API_KEY: 'x', ...(sleutel ? { BOND_SLEUTEL: sleutel } : {}) };
  const mails = [];
  const gezien = [];
  const vraag = async (pad, body, { wie: p = 'mama', o = {}, als } = {}) => {
    const oud = globalThis.fetch;
    const bij = bond(o, gezien);
    globalThis.fetch = async (url, opties) => {
      if (!String(url).includes('resend')) return bij(url, opties);
      mails.push(...[JSON.parse(opties.body)].flat());
      return new Response('{"id":"1"}');
    };
    try {
      const r = await worker.fetch(new Request(`https://x${pad}`, {
        method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token(`${p}@x.be`)}`, ...(als ? { 'x-teamassist-als': als } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }), env, {});
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = oud; }
  };
  const bewaar = (extra = {}, opties) => vraag('/api/mij/bond', { gebruiker: ' mia ', wachtwoord: WACHTWOORD, ...extra }, opties);
  const rij = (id = 'mama') => s.prepare('SELECT * FROM bond_accounts WHERE persoon_id = ?').get(id);
  return { db, s, env, vraag, bewaar, rij, mails, gezien };
}

test('aanmelden bij de bond volgt de stappen van de echte pagina', async () => {
  const gezien = [];
  const uit = await meldAanBijBond({ gebruiker: 'mia', wachtwoord: WACHTWOORD }, bond({}, gezien));
  assert.deepEqual(uit, { toegang: 'toegang', lid_nr: '0012345', wie: { gebruiker: null, lid_nr: '0012345', sub: null } });
  assert.deepEqual(gezien.map((g) => g.stap), ['authorize', 'SelfAsserted', 'confirmed', 'token']);
  const [open, in_, , ruil] = gezien;
  assert.equal(new URL(open.url).searchParams.get('code_challenge_method'), 'S256');
  assert.equal(in_.headers['x-csrf-token'], 'cs+rf=');
  assert.equal(in_.headers.cookie, 'x-ms-cpim-csrf=een=twee');
  assert.ok(!in_.url.includes('Geh'), 'het wachtwoord staat nooit in een adres');
  assert.equal(ruil.headers.origin, 'https://vblweb.wisseq.eu');
  const bewijs = new URLSearchParams(ruil.body);
  assert.equal(bewijs.get('code'), 'de-code');
  const { createHash } = await import('node:crypto');
  assert.equal(createHash('sha256').update(bewijs.get('code_verifier')).digest('base64url'), new URL(open.url).searchParams.get('code_challenge'));
  assert.ok(gezien.every((g) => g.redirect === 'manual' && g.signal), 'geen doorverwijzing volgen, en nooit eeuwig wachten');
});

test('elke mislukking heeft een eigen soort, en verklapt niets', async () => {
  const soort = async (o, wachtwoord = WACHTWOORD) => {
    try { await meldAanBijBond({ gebruiker: 'mia', wachtwoord }, bond(o)); } catch (e) {
      assert.ok(e instanceof BondFout);
      assert.doesNotMatch(e.message, /mia|Geh|fout-ww/);
      return e.soort;
    }
    return 'gelukt';
  };
  assert.equal(await soort({}, 'fout-ww'), 'verkeerd');
  assert.equal(await soort({ uitslag: '{"status":"400","errorCode":"AADB2C90114","message":"mia"}' }), 'geweigerd');
  assert.equal(await soort({ uitslag: '{"status":"400","errorCode":"mia"}' }), 'geweigerd');
  assert.equal(await soort({ uitslag: '<html>' }), 'onverwacht');
  assert.equal(await soort({ extra: true }), 'extra');
  assert.equal(await soort({ naar: 'https://elders.be/?code=x' }), 'onverwacht');
  assert.equal(await soort({ naar: 'https://vblweb.wisseq.eu/Home/login?error=x' }), 'onverwacht');
  assert.equal(await soort({ pagina: '<html>nieuw</html>' }), 'onverwacht');
  assert.equal(await soort({ settings: { hosts: { tenant: '.dief.be/x', policy: 'p' } } }), 'onverwacht', 'het wachtwoord gaat nergens anders heen');
  assert.equal(await soort({ paginastatus: 404 }), 'onverwacht');
  assert.equal(await soort({ paginastatus: 503 }), 'onbereikbaar');
  assert.equal(await soort({ weg: true }), 'onbereikbaar');
  // Het wachtwoord is dan al aanvaard.
  assert.equal(await soort({ tokenstatus: 400 }), 'gelukt');
  assert.deepEqual(await meldAanBijBond({ gebruiker: 'mia', wachtwoord: WACHTWOORD }, bond({ tokenstatus: 400 })), { toegang: null, lid_nr: null, wie: { gebruiker: null, lid_nr: null, sub: null } });
  assert.deepEqual(await bondPagina(bond()), ['password', 'signInName']);
});

test('de kluis: elke keer anders, enkel open met de juiste sleutel en voor de juiste persoon', async () => {
  const env = { BOND_SLEUTEL: SLEUTEL };
  const a = await vergrendel(env, 'mama', { w: 'é' });
  assert.notEqual(a, await vergrendel(env, 'mama', { w: 'é' }));
  assert.deepEqual(await ontgrendel(env, 'mama', a), { w: 'é' });
  assert.equal(await ontgrendel(env, 'baas', a), null);
  assert.equal(await ontgrendel({ BOND_SLEUTEL: Buffer.alloc(32, 8).toString('base64') }, 'mama', a), null);
  // Eén teken wijzigen in het begin van de inhoud, altijd in een ander: vast 'AAA' op het einde was in één op 65.536 keer gewoon het origineel (0.91.0).
  const plek = a.lastIndexOf('.') + 1;
  assert.equal(await ontgrendel(env, 'mama', `${a.slice(0, plek)}${a[plek] === 'A' ? 'B' : 'A'}${a.slice(plek + 1)}`), null);
  for (const v of [null, '', 'v2.a.b', 'v1.%.%']) assert.equal(await ontgrendel(env, 'mama', v), null);
  assert.ok(kluisKlaar({ BOND_SLEUTEL: ` ${Buffer.alloc(32, 255).toString('base64')}\n` }), 'gewone base64 met een enter erachter mag ook');
  for (const v of [undefined, '', 'kort', Buffer.alloc(31).toString('base64'), '%%%']) assert.equal(kluisKlaar({ BOND_SLEUTEL: v }), false);
  await assert.rejects(vergrendel({}, 'mama', {}));
});

test('bewaren: eerst getest, dan versleuteld, met een bericht', async () => {
  const { s, env, vraag, bewaar, rij, mails } = zetKlaar();
  assert.deepEqual((await vraag('/api/mij/bond')).body, { tonen: true, kan: true, account: null });
  assert.deepEqual((await bewaar()).body, { ok: true, ander_lid: false }, 'voorloopnullen in het lidnummer tellen niet');
  assert.deepEqual(await ontgrendel(env, 'mama', rij().versleuteld), { gebruiker: 'mia', wachtwoord: WACHTWOORD });
  assert.equal(mails.length, 1);
  assert.deepEqual([mails[0].to].flat(), ['mama@x.be']);
  const toon = await vraag('/api/mij/bond');
  assert.equal(toon.body.account.gebruiker, 'mia');
  // Drie letters zoeken kan niet: ze komen bij toeval ook in versleutelde tekst voor.
  // Nergens leesbaar: niet in de databank, een mail of een antwoord.
  const alles = JSON.stringify([s.prepare('SELECT * FROM logboek').all(), s.prepare('SELECT * FROM berichten').all(), rij(), mails, toon.body]);
  assert.ok(!alles.includes('Gehéim') && !alles.includes(WACHTWOORD.trim()));
  assert.ok(!/\bmia\b/.test(JSON.stringify([s.prepare('SELECT * FROM logboek').all(), rij(), mails])), 'de gebruikersnaam ook niet');
});

test('een fout wachtwoord bewaart niets en laat het vorige staan', async () => {
  const { s, bewaar, rij, mails } = zetKlaar();
  const r = await bewaar({ wachtwoord: WACHTWOORD.trim() });
  assert.equal(r.status, 400);
  assert.match(r.body.fout, /aanvaardt/);
  assert.equal(rij(), undefined);
  assert.equal(mails.length, 0);
  assert.equal(s.prepare(`SELECT count(*) AS n FROM logboek WHERE soort = 'fout'`).get().n, 0, 'een tikfout is geen storing');
  await bewaar();
  const voor = rij().versleuteld;
  assert.equal((await bewaar({ wachtwoord: 'x' })).status, 400);
  assert.equal(rij().versleuteld, voor);
  assert.equal((await bewaar()).status, 200);
  assert.notEqual(rij().versleuteld, voor, 'opnieuw bewaren vervangt het vorige');
  s.exec(`DELETE FROM logboek`); // de grens van een dag telt hier niet mee
  assert.equal((await bewaar({}, { o: { paginastatus: 503 } })).status, 503);
  assert.equal((await bewaar({}, { o: { pagina: 'nieuw' } })).status, 502);
  assert.deepEqual(s.prepare(`SELECT afgehandeld FROM logboek WHERE soort = 'fout' ORDER BY id`).all().map((x) => x.afgehandeld), [1, 0], 'enkel een gewijzigde pagina vraagt actie');
});

test('hoogstens zoveel pogingen per dag, per persoon, en ook voor opnieuw testen', async () => {
  const { s, vraag, bewaar, gezien } = zetKlaar();
  await bewaar();
  for (let i = 1; i < POGINGEN_PER_DAG; i++) assert.equal((await bewaar({ wachtwoord: 'x' })).status, 400);
  const al = gezien.length;
  assert.equal((await bewaar()).status, 429);
  assert.equal((await vraag('/api/mij/bond/test', {})).status, 429);
  assert.equal(gezien.length, al, 'de bond krijgt niets meer te horen');
  assert.equal((await bewaar({}, { wie: 'coach' })).status, 200);
  s.exec(`UPDATE logboek SET tijdstip = datetime('now', '-25 hours')`);
  assert.equal((await bewaar()).status, 200);
});

test('lege of te lange invoer gaat niet naar de bond', async () => {
  const { bewaar, gezien } = zetKlaar();
  for (const b of [{ gebruiker: ' ' }, { wachtwoord: '' }, { wachtwoord: 5 }, { gebruiker: ['a'] }, { wachtwoord: 'x'.repeat(201) }, { gebruiker: 'x'.repeat(201) }]) assert.equal((await bewaar(b)).status, 400);
  assert.equal(gezien.length, 0);
});

test('opnieuw testen: geweigerd wordt onthouden, een storing niet', async () => {
  const { s, vraag, bewaar, rij } = zetKlaar();
  assert.equal((await vraag('/api/mij/bond/test', {})).status, 404);
  await bewaar();
  s.exec(`UPDATE bond_accounts SET getest_op = '2026-01-01 00:00:00'`);
  assert.equal((await vraag('/api/mij/bond/test', {}, { o: { weg: true } })).status, 503);
  assert.equal(rij().geweigerd_op, null);
  assert.equal((await vraag('/api/mij/bond/test', {}, { o: { uitslag: '{"status":"400","errorCode":"AADB2C90053"}' } })).status, 400);
  assert.ok(rij().geweigerd_op);
  assert.equal((await vraag('/api/mij/bond/test', {})).status, 200);
  assert.equal(rij().geweigerd_op, null);
  assert.notEqual(rij().getest_op, '2026-01-01 00:00:00');
  s.exec(`UPDATE bond_accounts SET versleuteld = 'v1.a.b'`);
  assert.equal((await vraag('/api/mij/bond/test', {})).status, 409);
  assert.equal((await vraag('/api/mij/bond')).body.account.gebruiker, null);
});

test('de instelling zegt wie het mag; wissen kan altijd', async () => {
  const { s, vraag, bewaar, rij } = zetKlaar({ wie: null });
  assert.deepEqual((await vraag('/api/mij/bond')).body, { tonen: false }, 'standaard enkel de begeleiding');
  assert.equal((await bewaar()).status, 403);
  for (const p of ['coach', 'baas']) assert.equal((await vraag('/api/mij/bond', null, { wie: p })).body.kan, true, p);
  assert.equal((await bewaar({}, { wie: 'coach' })).body.ander_lid, true, 'een ander lidnummer: waarschuwen');
  s.exec(`INSERT INTO instellingen (sleutel, waarde) VALUES ('bond_account', 'niemand')`);
  assert.equal((await bewaar({}, { wie: 'baas' })).status, 403);
  assert.equal((await vraag('/api/mij/bond/test', {}, { wie: 'coach' })).status, 403);
  const toon = (await vraag('/api/mij/bond', null, { wie: 'coach' })).body;
  assert.equal(toon.tonen, true);
  assert.equal(toon.kan, false);
  assert.equal((await vraag('/api/mij/bond/wissen', {}, { wie: 'mama' })).status, 200);
  assert.ok(rij('coach'), 'een ander wist het niet');
  assert.equal((await vraag('/api/mij/bond/wissen', { persoon_id: 'mama' }, { wie: 'coach' })).status, 200);
  assert.equal(rij('coach'), undefined);
});

test('een beheerder ziet of wijzigt het niet via Aanmelden als', async () => {
  const { s, vraag, bewaar, gezien } = zetKlaar();
  await bewaar();
  const al = gezien.length;
  s.exec(`INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('testrol_toegelaten', '1');
    UPDATE personen SET aanmelden_als = 1 WHERE id = 'baas'`);
  assert.equal((await vraag('/api/mij/als', { persoon_id: 'mama' }, { wie: 'baas' })).status, 200);
  assert.equal((await vraag('/api/mij', null, { wie: 'baas', als: 'mama' })).body.persoon.id, 'mama');
  for (const [pad, body] of [['/api/mij/bond', null], ['/api/mij/bond', { gebruiker: 'a', wachtwoord: 'b' }], ['/api/mij/bond/test', {}], ['/api/mij/bond/wissen', {}]]) {
    const r = await vraag(pad, body, { wie: 'baas', als: 'mama' });
    assert.equal(r.status, 403, pad);
    assert.ok(!JSON.stringify(r.body).includes('mia'));
  }
  assert.equal(gezien.length, al);
});

test('zonder sleutel op de server kan er niets bewaard worden', async () => {
  const { vraag, bewaar, gezien } = zetKlaar({ sleutel: null });
  assert.equal((await vraag('/api/mij/bond')).body.kan, false);
  assert.equal((await bewaar()).status, 503);
  assert.equal(gezien.length, 0, 'het wachtwoord vertrekt dan ook niet');
});

test('nooit in een backup, en weg zodra iemand geen lid meer is', async () => {
  const { db, s, bewaar, rij } = zetKlaar();
  await bewaar();
  assert.ok(!(await alleTabellen(db)).includes('bond_accounts'));
  assert.ok(!(await structuur(db, 'volledig')).some((t) => t.naam === 'bond_accounts'));
  assert.equal(await kuisBondaccountsOp(db), 0);
  assert.ok(rij());
  s.exec(`UPDATE personen SET actief = 0 WHERE id = 'mama'`);
  assert.equal(await kuisBondaccountsOp(db), 1);
  assert.equal(rij(), undefined);
  // Ook als de dagelijkse opkuis het niet eerst deed.
  s.exec(`INSERT INTO bond_accounts (persoon_id, versleuteld) VALUES ('mama', 'x'); UPDATE personen SET gewijzigd = '2020-01-01 00:00:00', inactief_sinds = '2020-01-01 00:00:00' WHERE id = 'mama'`);
  assert.equal(await verwijderInactievePersonenOp(db), 1);
  assert.equal(rij(), undefined);
});

test('het scherm: stand, weigering en ontsmetten', () => {
  assert.match(standHtml({ account: null, kan: false }), /nog niet ingesteld/);
  assert.equal(standHtml({ account: null, kan: true }), '');
  const html = standHtml({ kan: true, account: { gebruiker: '<i>', getest_op: '2026-12-27 10:00:00', geweigerd_op: null } });
  assert.match(html, /&lt;i&gt;/);
  assert.match(html, /zo 27 december 11:00/);
  assert.match(standHtml({ kan: true, account: { gebruiker: 'a', getest_op: '2026-12-27 10:00:00', geweigerd_op: '2026-12-28 10:00:00' } }), /niet meer op ma 28 december/);
});
