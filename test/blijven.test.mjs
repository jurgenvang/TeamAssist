// Blijf je volgend seizoen (S77, 0.99.0)? Wie krijgt de vraag, wie mag antwoorden, wie ziet het, en de ene herinnering.

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { agenda } from '../src/routes/agenda.js';
import { blijfAntwoord } from '../src/routes/blijven.js';
import { blijfVraag } from '../src/routes/admin/blijfvraag.js';
import { gevraagden, herinnerBlijven, herinnertijd } from '../src/lib/blijven.js';
import { indelingBekend, indelingPlaats, indelingPloegen, indelingTonen } from '../src/routes/admin/indeling.js';
import { kuisRedenenOp, verwijderInactievePersonenOp } from '../src/lib/opkuis.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { takenVoorUur } from '../src/lib/planner.js';
import { ROUTES } from '../src/index.js';
import { blijfHtml, blijfKlaarHtml } from '../public/js/schermen/blijven.js';
import { blijfBeheerHtml, blijfVan } from '../public/js/schermen/blijven-beheer.js';
import { gefilterd, spelersHtml, teZetten } from '../public/js/schermen/indeling.js';

const VANDAAG = brusselDatum();
const JAAR = new Date().getUTCFullYear();
const code = (j) => `${j}-${String((j + 1) % 100).padStart(2, '0')}`;
const [TOEN, NU, STRAKS] = [code(JAAR - 1), code(JAAR), code(JAAR + 1)];
const TOT = plusDagen(VANDAAG, 21);

/** T1: Kim (9, kind van Mia) en Bo, coach Cas die ook zelf bij T2 speelt, coördinator Cora. T2: Zoe. T3 volgt de club niet. */
function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('${NU}', 'Nu', 1), ('${TOEN}', 'Toen', 0);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, categorie, gevolgd) VALUES ('T1', '${NU}', 'Club U12', 'U12 A', 'G12', 1), ('T2', '${NU}', 'Club U14', 'U14 A', 'G14', 1), ('T3', '${NU}', 'Club X', 'X', 'G16', 0), ('T1', '${TOEN}', 'Oud', 'Oud', 'G12', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES ('baas', 'Bea', 'Baas', 'b@x.be', '1980-01-01'), ('cora', 'Cora', 'C', 'c@x.be', '1980-01-01'),
      ('cas', 'Cas', 'C', 'cas@x.be', '1980-01-01'), ('mia', 'Mia', 'M', 'mia@x.be', '1980-01-01'), ('bo', 'Bo', 'B', 'bo@x.be', '1990-01-01'), ('zoe', 'Zoe', 'Z', 'zoe@x.be', '1990-01-01'),
      ('xan', 'Xan', 'X', 'xan@x.be', '1990-01-01'), ('oud', 'Oud', 'O', 'oud@x.be', '1990-01-01'), ('kim', 'Kim', 'K', NULL, '${JAAR - 9}-01-01');
    INSERT INTO personen (id, voornaam, is_testpersoon) VALUES ('proef', 'Test', 1);
    INSERT INTO personen (id, voornaam, actief) VALUES ('weg', 'Weg', 0);
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('baas', 'ADMIN', NULL, NULL), ('cora', 'COORD', 'T1', '${NU}'), ('cas', 'COACH', 'T1', '${NU}'), ('oud', 'COACH', 'T1', '${TOEN}');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', '${NU}'), ('bo', 'T1', '${NU}'), ('cas', 'T2', '${NU}'), ('proef', 'T1', '${NU}'), ('weg', 'T1', '${NU}'), ('zoe', 'T2', '${NU}'), ('xan', 'T3', '${NU}'), ('oud', 'T1', '${TOEN}');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  const mails = [];
  const metMail = async (fn) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => { mails.push(...[JSON.parse(o.body)].flat()); return Response.json({ id: 'm', data: [] }); };
    try { return await fn(); } finally { globalThis.fetch = echt; }
  };
  const doe = (fn, wie, body = null, seizoen = NU) => metMail(async () => {
    const r = await fn({
      db, env: { RESEND_API_KEY: 'x' }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, seizoen), seizoen: { code: seizoen, naam: 'Nu' },
      request: new Request('https://x/', body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, body: await r.json() };
  });
  const stel = (tot = TOT) => doe(blijfVraag, 'baas', { doe: 'stellen', tot, uitvoeren: true });
  const zeg = (wie, persoon_id, antwoord, als = 'speler') => doe(blijfAntwoord, wie, { persoon_id, als, antwoord });
  const vraag = async (wie) => (await doe(agenda, wie)).body.blijf;
  const herinner = (dag) => metMail(() => herinnerBlijven({ db, env: { RESEND_API_KEY: 'x' }, persoon: { id: null } }, { nu: new Date(`${dag}T12:00:00Z`) }));
  const aan = () => mails.splice(0).map((m) => [m.to].flat()[0]).sort();
  return { db, s, doe, mails, stel, zeg, vraag, herinner, aan, rijen: (sql) => s.prepare(sql).all().map((r) => ({ ...r })) };
}

test('de vraag stellen is eerst een droogloop, en gaat één keer naar elke speler en coach', async () => {
  const z = zetKlaar();
  assert.equal(await z.vraag('mia'), null);
  const plan = await z.doe(blijfVraag, 'baas', { doe: 'stellen', tot: TOT });
  assert.deepEqual(plan.body, { droogloop: true, mensen: 4, spelers: 4, coaches: 1 }, 'niet: testpersoon, wie weg is, een ploeg die de club niet volgt, vorig seizoen');
  assert.deepEqual([z.rijen('SELECT * FROM blijfvragen').length, z.mails.length], [0, 0]);
  assert.equal((await z.stel()).body.berichten.verstuurd, 4);
  assert.match(z.mails.find((m) => [m.to].flat()[0] === 'mia@x.be').subject, /Blijft Kim volgend seizoen/, 'de ouder leest over wie het gaat');
  assert.deepEqual(z.aan(), ['bo@x.be', 'cas@x.be', 'mia@x.be', 'zoe@x.be'], 'wie speelt en coacht, krijgt één bericht');
  assert.equal((await z.stel()).status, 409);
  assert.equal(z.mails.length, 0);
});

test('de laatste dag: minstens een week, en voor het nieuwe seizoen', async () => {
  const z = zetKlaar();
  for (const tot of [null, 'morgen', plusDagen(VANDAAG, 6), `${JAAR + 1}-07-01`]) assert.equal((await z.stel(tot)).status, 400, String(tot));
  assert.equal((await z.stel(plusDagen(VANDAAG, 7))).status, 200);
  assert.equal((await z.doe(blijfVraag, 'baas', { doe: 'datum', tot: plusDagen(VANDAAG, -1) })).status, 400);
  assert.equal((await z.doe(blijfVraag, 'baas', { doe: 'datum', tot: VANDAAG })).body.tot, VANDAAG);
  assert.equal(ROUTES.find((r) => r.pad === '/api/admin/indeling/vraag').recht, 'systeem.beheren');
  assert.equal((await z.doe(blijfVraag, 'baas', { doe: 'sluiten' }, TOEN)).status, 409, 'enkel vanuit het seizoen van nu');
});

test('een lid antwoordt voor zichzelf of zijn kind, en wijzigt tot de laatste dag', async () => {
  const z = zetKlaar();
  assert.equal((await z.zeg('bo', 'bo', 'ja')).status, 409, 'er is nog geen vraag');
  await z.stel();
  assert.deepEqual((await z.vraag('mia')).wie, [{ id: 'kim', als: 'speler', antwoord: null, ik: false, naam: 'Kim' }]);
  assert.deepEqual((await z.vraag('cas')).wie.map((w) => [w.als, w.ik]), [['speler', true], ['coach', true]]);
  assert.equal(await z.vraag('cora'), null, 'wie niet speelt of coacht, krijgt geen vraag');
  assert.equal((await z.zeg('mia', 'kim', 'twijfel')).status, 200);
  assert.equal((await z.zeg('mia', 'kim', 'ja')).status, 200);
  assert.deepEqual(z.rijen('SELECT seizoen, persoon_id, als, antwoord, door FROM blijfantwoorden'), [{ seizoen: STRAKS, persoon_id: 'kim', als: 'speler', antwoord: 'ja', door: 'mia' }]);
  assert.equal((await z.vraag('mia')).wie[0].antwoord, 'ja');
  assert.equal((await z.zeg('mia', 'bo', 'nee')).status, 403, 'niet voor een ander');
  assert.equal((await z.zeg('bo', 'bo', 'misschien')).status, 400);
  assert.equal((await z.zeg('bo', 'bo', 'ja', 'coach')).status, 404, 'Bo is geen coach');
  assert.equal((await z.zeg('cas', 'cas', 'nee', 'coach')).status, 200);
  assert.deepEqual((await z.vraag('cas')).wie.map((w) => w.antwoord), [null, 'nee'], 'stoppen als coach is niet stoppen als speler');
  await z.doe(blijfVraag, 'baas', { doe: 'sluiten' });
  assert.equal((await z.zeg('mia', 'kim', 'nee')).status, 409);
  assert.equal(await z.vraag('mia'), null);
});

test('een coördinator ziet enkel zijn eigen ploegen, en gewone leden zien niets', async () => {
  const z = zetKlaar();
  assert.equal((await z.doe(indelingTonen, 'cora')).body.blijf.gesteld, false);
  await z.stel();
  await z.zeg('mia', 'kim', 'ja');
  const wie = async (id) => (await z.doe(indelingTonen, id)).body.blijf?.mensen?.map((m) => `${m.id} ${m.als} ${m.antwoord}`);
  assert.deepEqual(await wie('cora'), ['bo speler null', 'cas coach null', 'kim speler ja']);
  assert.equal((await wie('baas')).length, 5);
  for (const id of ['cas', 'mia', 'bo']) assert.equal((await z.doe(indelingTonen, id)).status, 403, id);
});

test('wie stopt, telt niet mee als "staat nog nergens"', async () => {
  const z = zetKlaar();
  await z.doe(indelingPloegen, 'baas', { doe: 'overnemen' });
  const id = z.rijen(`SELECT id FROM indeling_ploegen WHERE naam = 'U14 A'`)[0].id;
  await z.doe(indelingPlaats, 'baas', { personen: ['kim'], ploeg_id: id });
  const zonder = async () => (await z.doe(indelingBekend, 'baas', { id, bekend: true })).body.zonder;
  assert.equal(await zonder(), 3);
  await z.stel();
  await z.zeg('bo', 'bo', 'nee');
  await z.zeg('cas', 'cas', 'nee', 'coach');
  assert.equal(await zonder(), 2, 'een coach die stopt, speelt misschien nog');
});

test('één herinnering, een week vooraf, enkel naar wie niet antwoordde', async () => {
  const z = zetKlaar();
  assert.deepEqual(await z.herinner(VANDAAG), { herinnerd: 0 });
  await z.stel();
  z.aan();
  await z.zeg('mia', 'kim', 'twijfel');
  await z.zeg('cas', 'cas', 'ja');
  await z.herinner(plusDagen(TOT, -8));
  assert.deepEqual(z.aan(), [], 'nog te vroeg');
  await z.herinner(plusDagen(TOT, -7));
  assert.match(z.mails[0].subject, /Nog geen antwoord/);
  assert.deepEqual(z.aan(), ['bo@x.be', 'cas@x.be', 'zoe@x.be'], 'Cas antwoordde enkel als speler; wie twijfelt, antwoordde');
  await z.herinner(plusDagen(TOT, -6));
  assert.deepEqual(z.aan(), []);
  // Zelf nog eens, maar niet twee keer op een dag.
  assert.deepEqual((await z.doe(blijfVraag, 'baas', { doe: 'herinneren' })).body, { droogloop: true, mensen: 3 });
  assert.equal((await z.doe(blijfVraag, 'baas', { doe: 'herinneren', uitvoeren: true })).body.berichten.verstuurd, 3);
  assert.equal((await z.doe(blijfVraag, 'baas', { doe: 'herinneren', uitvoeren: true })).status, 409);
});

test('de herinnering valt nooit meteen na de vraag, en niet meer na de laatste dag', () => {
  const v = (gesteld, tot, herinnerd_op = null) => ({ gesteld, tot, herinnerd_op });
  assert.deepEqual(['2027-04-01', '2027-04-03', '2027-04-04', '2027-04-08', '2027-04-09'].map((d) => herinnertijd(v('2027-04-01', '2027-04-08'), d)), [false, false, true, true, false]);
  assert.equal(herinnertijd(v('2027-04-01', '2027-04-08', '2027-04-04'), '2027-04-05'), false);
  assert.equal(herinnertijd(null, '2027-04-05'), false);
  for (let u = 0; u < 24; u += 1) assert.equal(takenVoorUur(u, 2).includes('herinnering-blijven'), u === 17);
});

test('de antwoorden gaan weg zodra dat seizoen bezig is, en met de persoon', async () => {
  const z = zetKlaar();
  await z.stel();
  await z.zeg('mia', 'kim', 'ja');
  await z.zeg('bo', 'bo', 'ja');
  await kuisRedenenOp(z.db, `${JAAR + 1}-07-31`);
  assert.equal(z.rijen('SELECT * FROM blijfantwoorden').length, 2);
  z.s.exec(`UPDATE personen SET actief = 0, inactief_sinds = datetime('now', '-900 days') WHERE id = 'mia'`);
  await verwijderInactievePersonenOp(z.db);
  assert.deepEqual(z.rijen('SELECT persoon_id, door FROM blijfantwoorden ORDER BY 1'), [{ persoon_id: 'bo', door: 'bo' }, { persoon_id: 'kim', door: null }]);
  await kuisRedenenOp(z.db, `${JAAR + 1}-08-01`);
  assert.deepEqual([z.rijen('SELECT * FROM blijfantwoorden').length, z.rijen('SELECT * FROM blijfvragen').length], [0, 0]);
});

test('zonder open vraag leest het Overzicht geen spelers', async () => {
  const z = zetKlaar();
  const echt = z.db.prepare.bind(z.db);
  let zwaar = 0;
  z.db.prepare = (sql) => { if (sql.includes('blijfantwoorden')) zwaar += 1; return echt(sql); };
  await z.vraag('mia');
  assert.equal(zwaar, 0);
  z.db.prepare = echt;
  assert.equal((await gevraagden(z.db, NU, STRAKS, ['kim'])).length, 1);
});

test('het scherm: de vraag, het antwoord, de aantallen en veilige tekst', () => {
  const wie = [{ id: 'a', als: 'speler', antwoord: 'ja', ik: true, naam: null }, { id: 'b', als: 'coach', antwoord: 'nee', ik: false, naam: '<i>' }];
  const html = blijfHtml({ tot: '2027-04-30', wie });
  assert.match(html, /data-keuze="ja" data-blijf="a" data-als="speler" aria-pressed="true">Ik blijf</);
  assert.match(html, /&lt;i&gt;.*als coach.*aria-pressed="true">Stopt</s);
  assert.match(blijfKlaarHtml({ tot: '2027-04-30', wie }), /Je blijft .*&lt;i&gt;<\/b> <span>stopt</s);
  const nu = [{ guid: 'T1', naam: 'U12' }];
  const basis = { vandaag: '2027-04-01', vroegst: '2027-04-08', laatst: '2027-06-30' };
  assert.equal(blijfBeheerHtml({ gesteld: false, ...basis }, { beheren: false, nu }), '');
  assert.match(blijfBeheerHtml({ gesteld: false, ...basis }, { beheren: true, nu }), /min="2027-04-08" max="2027-06-30".*data-blijfdoe="stellen"/s);
  const blijf = { gesteld: true, open: true, tot: '2027-04-30', ...basis, mensen: [
    { id: 'a', naam: 'A', als: 'speler', ploegen: ['T1'], antwoord: 'ja' }, { id: 'b', naam: 'B', als: 'speler', ploegen: ['T1'], antwoord: 'nee' }, { id: 'c', naam: 'C', als: 'speler', ploegen: ['T1'], antwoord: null }, { id: 'c', naam: '<b>', als: 'coach', ploegen: ['T1'], antwoord: 'twijfel' }] };
  const beheer = blijfBeheerHtml(blijf, { beheren: true, nu });
  assert.match(beheer, /1 blijft, 1 stopt, 1 weet het nog niet, 1 antwoordde niet\./);
  assert.match(beheer, /U12<\/th><td>1<\/td><td>1<\/td><td><\/td><td>1<\/td>/);
  assert.match(beheer, /&lt;b&gt;/);
  assert.doesNotMatch(blijfBeheerHtml(blijf, { beheren: false, nu }), /data-blijfdoe/);
  assert.doesNotMatch(blijfBeheerHtml({ ...blijf, open: false }, { beheren: true, nu }), /herinneren|sluiten/);

  const m = blijfVan(blijf);
  const spelers = ['a', 'b', 'c', 'd'].map((id) => ({ id, naam: id, jaar: null, nu: id === 'd' ? [] : ['T1'], ploeg_id: null }));
  const ids = (blijft) => gefilterd(spelers, { nu: '', straks: '', zoek: '', blijft }, m).map((x) => x.id).join('');
  assert.deepEqual([ids(''), ids('ja'), ids('nee'), ids('open')], ['abcd', 'a', 'b', 'c']);
  assert.deepEqual(teZetten(spelers, m).map((x) => x.id), ['a', 'c', 'd'], 'wie stopt, gaat niet mee met de rest');
  const lijst = spelersHtml(spelers, { ploegen: [], nu, alles: true }, m);
  assert.equal((lijst.match(/class="blijfteken"/g) ?? []).length, 3, 'wie de vraag niet kreeg, heeft geen teken');
});
