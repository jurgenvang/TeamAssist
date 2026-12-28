// De ploegen van volgend seizoen (C45, 0.93.0): wie plaatst wie, wie ziet wat, en wanneer.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { agenda } from '../src/routes/agenda.js';
import { indelingBekend, indelingPlaats, indelingPloegen, indelingTonen } from '../src/routes/admin/indeling.js';
import { ROUTES } from '../src/index.js';
import { volgendHtml } from '../public/js/schermen/agenda.js';
import { bekendTekst, gefilterd, ploegenHtml, spelersHtml } from '../public/js/schermen/indeling.js';

const JAAR = new Date().getUTCFullYear();
const NU = `${JAAR}-${String((JAAR + 1) % 100).padStart(2, '0')}`;
const STRAKS = `${JAAR + 1}-${String((JAAR + 2) % 100).padStart(2, '0')}`;

/** T1 (Kim van Mia, Bo) met coördinator Cora; T2 (Zoe) met coördinator Dirk; Wes zit in geen ploeg; proef is de testpersoon. */
function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('${NU}', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd) VALUES ('T1', '${NU}', 'Club U12', 'U12 A', 'G12', 1), ('T2', '${NU}', 'Club U14', 'U14 A', 'G14', 1), ('T3', '${NU}', 'Club X', 'X', 'G16', 0);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES ('baas', 'Bea', 'Baas', 'b@x.be', '1980-01-01'), ('cora', 'Cora', 'C', 'c@x.be', '1980-01-01'), ('dirk', 'Dirk', 'D', 'd@x.be', '1980-01-01'),
      ('coach', 'Cas', 'C', 'cas@x.be', '1980-01-01'), ('mia', 'Mia', 'M', 'mia@x.be', '1980-01-01'), ('bo', 'Bo', 'B', 'bo@x.be', '1990-01-01'), ('zoe', 'Zoe', 'Z', 'zoe@x.be', '1990-01-01'), ('wes', 'Wes', 'W', 'wes@x.be', '1990-01-01'),
      ('kim', 'Kim', 'K', NULL, '${JAAR - 9}-01-01');
    INSERT INTO personen (id, voornaam, is_testpersoon) VALUES ('proef', 'Test', 1);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('baas', 'ADMIN', NULL, NULL), ('cora', 'COORD', 'T1', '${NU}'), ('dirk', 'COORD', 'T2', '${NU}'), ('coach', 'COACH', 'T1', '${NU}');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', '${NU}'), ('bo', 'T1', '${NU}'), ('proef', 'T1', '${NU}'), ('zoe', 'T2', '${NU}');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  const mails = [];
  const doe = async (fn, wie, body = null) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => { mails.push(...[JSON.parse(o.body)].flat()); return Response.json({ id: 'm', data: [] }); };
    try {
      const r = await fn({
        db, env: { RESEND_API_KEY: 'x' }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, NU), seizoen: { code: NU, naam: 'Nu' },
        request: new Request('https://x/', body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      });
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = echt; }
  };
  const naar = (naam) => s.prepare('SELECT id FROM indeling_ploegen WHERE naam = ?').get(naam)?.id;
  const zet = (wie, personen, naam) => doe(indelingPlaats, wie, { personen, ploeg_id: naam === null ? null : naar(naam) });
  const straks = async (wie) => (await doe(agenda, wie)).body.volgend_seizoen;
  return { db, s, doe, mails, naar, zet, straks, waar: () => Object.fromEntries(s.prepare('SELECT i.persoon_id, p.naam FROM indeling_spelers i JOIN indeling_ploegen p ON p.id = i.ploeg_id').all().map((r) => [r.persoon_id, r.naam])) };
}

test('de clubbeheerder neemt de ploegen over, en maakt, hernoemt en schrapt er', async () => {
  const z = zetKlaar();
  const namen = (r) => r.body.ploegen.map((p) => p.naam);
  assert.deepEqual(namen(await z.doe(indelingPloegen, 'baas', { doe: 'overnemen' })), ['U12 A', 'U14 A'], 'enkel wat de club volgt');
  assert.deepEqual(namen(await z.doe(indelingPloegen, 'baas', { doe: 'overnemen' })), ['U12 A', 'U14 A'], 'twee keer kan geen kwaad');
  assert.equal(z.s.prepare('SELECT DISTINCT seizoen FROM indeling_ploegen').get().seizoen, STRAKS);
  assert.deepEqual(namen(await z.doe(indelingPloegen, 'baas', { doe: 'nieuw', naam: ' U16 A ' })), ['U12 A', 'U14 A', 'U16 A']);
  assert.equal((await z.doe(indelingPloegen, 'baas', { doe: 'nieuw', naam: 'u16 a' })).status, 409);
  assert.equal((await z.doe(indelingPloegen, 'baas', { doe: 'naam', id: z.naar('U16 A'), naam: 'U14 A' })).status, 409);
  assert.deepEqual(namen(await z.doe(indelingPloegen, 'baas', { doe: 'naam', id: z.naar('U16 A'), naam: 'U16 B' })), ['U12 A', 'U14 A', 'U16 B']);
  await z.zet('baas', ['kim'], 'U16 B');
  assert.equal((await z.doe(indelingPloegen, 'baas', { doe: 'weg', id: z.naar('U16 B') })).status, 409, 'er staat nog iemand in');
  await z.zet('baas', ['kim'], null);
  assert.deepEqual(namen(await z.doe(indelingPloegen, 'baas', { doe: 'weg', id: z.naar('U16 B') })), ['U12 A', 'U14 A']);
  for (const body of [{ doe: 'nieuw', naam: ' ' }, { doe: 'iets' , id: z.naar('U12 A') }]) assert.equal((await z.doe(indelingPloegen, 'baas', body)).status, 400);
  assert.equal((await z.doe(indelingPloegen, 'baas', { doe: 'weg', id: 999 })).status, 404);
});

test('een coördinator plaatst enkel wie nu bij zijn ploegen speelt, en ziet ook enkel die namen', async () => {
  const z = zetKlaar();
  await z.doe(indelingPloegen, 'baas', { doe: 'overnemen' });
  const cora = (await z.doe(indelingTonen, 'cora')).body;
  assert.deepEqual([cora.alles, cora.beheren, cora.spelers.map((s) => s.id), cora.nu.map((t) => t.guid)], [false, false, ['bo', 'kim'], ['T1']]);
  assert.deepEqual((await z.doe(indelingTonen, 'baas')).body.spelers.map((s) => s.id).filter((id) => ['kim', 'zoe', 'wes', 'proef'].includes(id)), ['kim', 'wes', 'zoe'], 'ook wie nog geen ploeg heeft, nooit de testpersoon');
  assert.equal((await z.zet('cora', ['kim', 'bo'], 'U14 A')).body.gezet, 2);
  assert.equal((await z.zet('cora', ['kim', 'zoe'], 'U12 A')).status, 403);
  assert.deepEqual(z.waar(), { kim: 'U14 A', bo: 'U14 A' }, 'alles of niets');
  assert.equal((await z.zet('dirk', ['kim'], 'U12 A')).status, 403);
  assert.equal((await z.zet('cora', ['proef'], 'U12 A')).status, 403);
  assert.equal((await z.doe(indelingPlaats, 'cora', { personen: ['kim'], ploeg_id: 999 })).status, 404);
  assert.equal((await z.doe(indelingPlaats, 'cora', { personen: [] })).status, 400);
  assert.equal((await z.zet('baas', ['wes'], 'U12 A')).body.gezet, 1);
  assert.equal(z.mails.length, 0, 'er is nog niets bekend');
});

test('de coördinator van vorig seizoen verdeelt met ?seizoen= de ploegen van dit seizoen niet', async () => {
  const z = zetKlaar();
  const TOEN = `${JAAR - 1}-${String(JAAR % 100).padStart(2, '0')}`;
  z.db._sqlite.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('${TOEN}', 'Toen', 0); INSERT INTO teams (guid, seizoen, naam) VALUES ('T1', '${TOEN}', 'Toen');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('wes', 'COORD', 'T1', '${TOEN}'); INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('bo', 'T1', '${TOEN}');
    INSERT INTO indeling_ploegen (id, seizoen, naam) VALUES (77, '${NU}', 'U12 A')`);
  const vraag = async (fn, body, wie = 'wes') => (await fn({ db: z.db, env: {}, persoon: { id: wie }, rechten: await rechtenVoor(z.db, wie, TOEN), seizoen: { code: TOEN, naam: 'Toen' }, request: new Request('https://x/', { method: 'POST', body: JSON.stringify(body) }) })).status;
  assert.equal(await vraag(indelingTonen, {}), 409);
  assert.equal(await vraag(indelingPlaats, { personen: ['bo'], ploeg_id: 77 }), 409);
  for (const [fn, body] of [[indelingPloegen, { doe: 'nieuw', naam: 'U18' }], [indelingBekend, { id: 77, uitvoeren: true }]]) assert.equal(await vraag(fn, body, 'baas'), 409);
});

test('een coach, een ouder en een speler komen er niet in', async () => {
  const z = zetKlaar();
  await z.doe(indelingPloegen, 'baas', { doe: 'overnemen' });
  for (const wie of ['coach', 'mia', 'bo']) {
    assert.equal((await z.doe(indelingTonen, wie)).status, 403, wie);
    assert.equal((await z.zet(wie, ['kim'], 'U12 A')).status, 403, wie);
  }
  for (const pad of ['/api/admin/indeling/ploegen', '/api/admin/indeling/bekend']) assert.equal(ROUTES.find((r) => r.pad === pad).recht, 'systeem.beheren', pad);
});

test('leden zien niets tot het bekend is, en dan enkel de eigen ploeg', async () => {
  const z = zetKlaar();
  await z.doe(indelingPloegen, 'baas', { doe: 'overnemen' });
  await z.zet('cora', ['kim'], 'U14 A');
  await z.zet('cora', ['bo'], 'U12 A');
  assert.equal(await z.straks('mia'), null);
  const plan = (await z.doe(indelingBekend, 'baas', { id: z.naar('U14 A'), bekend: true })).body;
  assert.deepEqual([plan.droogloop, plan.ploegen, plan.leeg, plan.mensen, plan.zonder], [true, ['U14 A'], [], 1, 1]);
  assert.deepEqual([z.mails.length, await z.straks('mia')], [0, null], 'een droogloop doet niets');
  const r = (await z.doe(indelingBekend, 'baas', { id: z.naar('U14 A'), bekend: true, uitvoeren: true })).body;
  assert.equal(r.berichten.verstuurd, 1);
  assert.deepEqual(z.mails.map((m) => m.to).flat(), ['mia@x.be']);
  assert.match(z.mails[0].text, /Kim speelt dan bij U14 A/);
  assert.deepEqual((await z.straks('mia')).wie, [{ ik: false, naam: 'Kim K', ploeg: 'U14 A' }]);
  assert.equal(await z.straks('bo'), null, 'de U12 is nog niet bekend');
  // Wie nu in geen enkele ploeg zit, ziet het ook.
  await z.zet('baas', ['wes'], 'U12 A');
  await z.doe(indelingPloegen, 'baas', { doe: 'nieuw', naam: 'U18' });
  const rest = (await z.doe(indelingBekend, 'baas', { alles: true, bekend: true, uitvoeren: true })).body;
  assert.deepEqual([rest.ploegen, rest.leeg], [['U12 A'], ['U18']], 'een lege ploeg gaat niet mee');
  assert.deepEqual((await z.straks('wes')).wie.map((w) => [w.ik, w.ploeg]), [[true, 'U12 A']]);
  assert.equal(z.mails.length, 3, 'wie het al wist, krijgt het niet nog eens');
  assert.equal((await z.doe(indelingBekend, 'baas', { alles: true, bekend: true })).status, 404);
  await z.doe(indelingBekend, 'baas', { id: z.naar('U14 A'), bekend: false, uitvoeren: true });
  assert.deepEqual([await z.straks('mia'), z.mails.length], [null, 3], 'weer verborgen, zonder bericht');
});

test('na het bekendmaken wijzigt enkel de clubbeheerder nog, en krijgt de speler bericht', async () => {
  const z = zetKlaar();
  await z.doe(indelingPloegen, 'baas', { doe: 'overnemen' });
  await z.zet('cora', ['kim'], 'U14 A');
  await z.doe(indelingBekend, 'baas', { id: z.naar('U14 A'), bekend: true, uitvoeren: true });
  z.mails.length = 0;
  assert.equal((await z.zet('cora', ['kim'], 'U12 A')).status, 409, 'eruit');
  assert.equal((await z.zet('cora', ['bo'], 'U14 A')).status, 409, 'erin');
  assert.equal((await z.zet('cora', ['kim'], 'U14 A')).body.gezet, 0, 'wat al zo staat, is geen wijziging');
  assert.equal((await z.zet('baas', ['bo', 'kim'], 'U14 A')).body.berichten.verstuurd, 1, 'enkel wie van ploeg verandert');
  assert.deepEqual(z.mails.map((m) => m.to).flat(), ['bo@x.be']);
  assert.match(z.mails[0].subject, /Andere ploeg voor volgend seizoen: Bo/);
});

test('het scherm: filteren, wie je niet meer verzet, en veilige tekst', () => {
  const spelers = [{ id: 'a', naam: 'Zoë <b>', jaar: '2014', nu: ['T1'], ploeg_id: null }, { id: 'b', naam: 'Bo', jaar: null, nu: [], ploeg_id: 2 }];
  const ids = (f) => gefilterd(spelers, { nu: '', straks: '', zoek: '', ...f }).map((s) => s.id).join('');
  assert.deepEqual([ids({}), ids({ nu: 'T1' }), ids({ nu: 'geen' }), ids({ straks: 'geen' }), ids({ straks: '2' }), ids({ zoek: 'zoe' })], ['ab', 'a', 'b', 'a', 'b', 'a']);
  const basis = { ploegen: [{ id: 1, naam: 'U12', aantal: 0, bekend_op: null }, { id: 2, naam: 'U14', aantal: 1, bekend_op: 'x' }], nu: [{ guid: 'T1', naam: 'U10' }] };
  const coord = spelersHtml(spelers, { ...basis, alles: false });
  assert.match(coord, /Zoë &lt;b&gt;.*2014 · nu U10/s);
  assert.match(coord, /U14, al bekend/);
  assert.doesNotMatch(coord, /<option value="2"/, 'een coördinator kiest niet uit wat al bekend is');
  assert.match(spelersHtml(spelers, { ...basis, alles: true }), /data-ind-plaats="b"[^>]*>.*<option value="2" selected/);
  assert.doesNotMatch(ploegenHtml({ ...basis, beheren: false }), /data-ind-bekend/);
  const beheer = ploegenHtml({ ...basis, beheren: true });
  assert.match(beheer, /data-ind-weg="1"/);
  assert.doesNotMatch(beheer, /data-ind-weg="2"/, 'een ploeg met spelers schrap je niet');
  assert.match(bekendTekst({ ploegen: ['U14'], mensen: 2, leeg: ['U16'], zonder: 3 }), /2 spelers zien.*Nog leeg, en dus niet mee: U16.*3 spelers van dit seizoen staan/s);
  assert.match(volgendHtml({ seizoen: '2027-2028', wie: [{ ik: false, naam: '<i>', ploeg: 'U14' }] }), /&lt;i&gt;/);
  assert.equal(volgendHtml(null), '');
});
