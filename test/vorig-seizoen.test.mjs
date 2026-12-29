// Wie vorig seizoen bij een ploeg hoorde, houdt zijn rechten van toen, en de GUID van een ploeg
// blijft elk seizoen dezelfde. Met `?seizoen=` achter een adres kwam zo iemand bij de ploeg van nu:
// een oude coach kon een activiteit maken en de ploeg mailen, een oude speler zag gsm-nummers.
// Sinds 0.95.1 kan enkel een beheerder een ander seizoen vragen, op elke route.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { maakDb } from './d1.mjs';
import worker, { ROUTES } from '../src/index.js';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { brusselDatum, plusDagen } from '../src/lib/klok.js';
import { activiteitAfgelasten, activiteitBewaren } from '../src/routes/activiteiten.js';
import { ploeggenoten } from '../src/routes/ploeggenoten.js';

const GEHEIM = 'een-geheim-voor-de-tests-van-lengte-32';
const dag = (n) => plusDagen(brusselDatum(), n);

function token(email) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const kop = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: `sub-${email}`, email, exp: 9e9 })}`;
  return `${kop}.${createHmac('sha256', GEHEIM).update(kop).digest('base64url')}`;
}

/** Oscar was coach en Zoe speelde mee, vorig seizoen. Kim (van Mia) speelt er nog. */
function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('OUD', 'Vorig', 0), ('NU', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, gevolgd) VALUES ('T1', 'OUD', 'U14 A', 1), ('T1', 'NU', 'U14 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum, tel_gsm, gsm_delen) VALUES
      ('oscar', 'Oscar', 'Oud', 'oscar@x.be', '1980-01-01', '+32 470 00 00 01', 'team'),
      ('zoe', 'Zoe', 'Zus', 'zoe@x.be', '1990-01-01', '+32 470 00 00 02', 'team'),
      ('mia', 'Mia', 'Mama', 'mia@x.be', '1980-01-01', '+32 470 00 00 03', 'team'),
      ('kim', 'Kim', 'Kind', NULL, '${new Date().getUTCFullYear() - 13}-01-01', NULL, 'begeleiding'),
      ('baas', 'Bea', 'Baas', 'baas@x.be', '1980-01-01', NULL, 'begeleiding');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('oscar', 'COACH', 'T1', 'OUD'), ('baas', 'ADMIN', NULL, NULL);
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('kim', 'T1', 'OUD'), ('zoe', 'T1', 'OUD'), ('kim', 'T1', 'NU');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mia', 'kim');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const mails = [];
  const metMail = async (werk) => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => { mails.push(...[JSON.parse(o.body)].flat()); return Response.json({ id: 'm', data: [] }); };
    try {
      const r = await werk();
      return { status: r.status, body: await r.json().catch(() => null) };
    } finally { globalThis.fetch = echt; }
  };
  const vraag = (wie, pad, body = null, methode = body ? 'POST' : 'GET') => metMail(() => worker.fetch(new Request(`https://x${pad}`, {
    method: methode, headers: { authorization: `Bearer ${token(`${wie}@x.be`)}` }, ...(body ? { body: JSON.stringify(body) } : {}),
  }), { DB: db, SUPABASE_JWT_SECRET: GEHEIM, RESEND_API_KEY: 'x' }, {}));
  // Rechtstreeks, zonder de controle aan de voordeur: de route zelf moet het ook weigeren.
  const route = (fn, wie, seizoen, body = null, zoek = '') => metMail(async () => fn({
    db, env: { RESEND_API_KEY: 'x' }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) },
    rechten: await rechtenVoor(db, wie, seizoen), seizoen: { code: seizoen },
    request: new Request(`https://x/${zoek}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  }));
  return { s, vraag, route, mails };
}

const FEEST = { naam: 'Feest', datum: dag(5), begin: '19:00', doelgroep: 'ploegen', ploegen: ['T1'], uitvoeren: true };

test('geen enkele route geeft een ander seizoen aan wie geen beheerder is', async () => {
  const { vraag, mails } = zetKlaar();
  const routes = ROUTES.filter((r) => !r.publiek);
  assert.ok(routes.length > 100);
  for (const r of routes) {
    for (const wie of ['oscar', 'zoe']) {
      const uit = await vraag(wie, `${r.pad}?seizoen=OUD&team=T1`, r.methode === 'GET' ? null : {}, r.methode);
      assert.deepEqual([uit.status, uit.body.fout], [403, 'een ander seizoen kan enkel een beheerder openen'], `${wie}: ${r.methode} ${r.pad}`);
    }
  }
  assert.equal(mails.length, 0);
  // Het lopende seizoen met naam noemen mag wel, en een beheerder kan terugkijken.
  assert.equal((await vraag('oscar', '/api/mij?seizoen=NU')).status, 200);
  assert.equal((await vraag('baas', '/api/mij?seizoen=OUD')).body.seizoen.code, 'OUD');
  assert.equal((await vraag('oscar', '/api/mij?seizoen=BESTAATNIET')).status, 409);
});

test('een coach van vorig seizoen maakt of annuleert niets voor de ploeg van nu', async () => {
  const { s, route, mails } = zetKlaar();
  assert.equal((await route(activiteitBewaren, 'oscar', 'OUD', FEEST)).status, 403);
  s.exec(`INSERT INTO activiteiten (id, seizoen, naam, datum, begin, doelgroep) VALUES (7, 'OUD', 'Kamp', '${dag(5)}', '10:00', 'ploegen'); INSERT INTO activiteit_ploegen VALUES (7, 'T1')`);
  assert.equal((await route(activiteitAfgelasten, 'oscar', 'OUD', { id: 7, uitvoeren: true })).status, 403);
  assert.deepEqual([s.prepare('SELECT count(*) AS n FROM activiteiten').get().n, s.prepare('SELECT status FROM activiteiten').get().status, mails.length], [1, 'gepland', 0]);
  assert.equal((await route(activiteitBewaren, 'baas', 'NU', FEEST)).status, 200, 'een beheerder wel');
  assert.ok(mails.length > 0);
});

test('wat voorbij is, zeg je niet meer af', async () => {
  const { s, route, mails } = zetKlaar();
  s.exec(`INSERT INTO activiteiten (id, seizoen, naam, datum, tot, begin, doelgroep) VALUES (8, 'NU', 'Kamp', '${dag(-3)}', '${dag(-1)}', '10:00', 'iedereen'), (9, 'NU', 'Lang kamp', '${dag(-3)}', '${dag(0)}', '10:00', 'iedereen')`);
  assert.equal((await route(activiteitAfgelasten, 'baas', 'NU', { id: 8, uitvoeren: true })).status, 409);
  assert.equal(mails.length, 0);
  assert.equal((await route(activiteitAfgelasten, 'baas', 'NU', { id: 9, uitvoeren: true })).status, 200, 'de laatste dag nog wel');
});

test('een gsm-nummer zie je enkel van je ploeg van nu', async () => {
  const { route } = zetKlaar();
  const vroeger = await route(ploeggenoten, 'zoe', 'OUD', null, '?team=T1');
  assert.deepEqual(vroeger.body.spelers.map((p) => p.naam), ['Kim Kind', 'Zoe Zus'], 'met wie je speelde, mag je blijven zien');
  assert.doesNotMatch(JSON.stringify(vroeger.body), /\+32/);
  assert.match(JSON.stringify((await route(ploeggenoten, 'mia', 'NU', null, '?team=T1')).body), /\+32 470 00 00 03/);
});
