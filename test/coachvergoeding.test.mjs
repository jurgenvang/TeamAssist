// De vergoeding van de coaches (S34, 0.88.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { rechtenVoor } from '../src/lib/rechten-db.js';
import { berekenCoaches, geldig } from '../src/lib/coachvergoeding.js';
import {
  coachAfsluiten, coachBewaren, coachHeropenen, coachMaand, coachOntvangers, coachOverzicht, coachTarieven, mijnCoachvergoeding, schuifMaand,
} from '../src/routes/admin/coachvergoeding.js';
import { brusselDatum } from '../src/lib/klok.js';
import { seizoenVanMaand } from '../src/lib/seizoensgrens.js';
import { coachFormHtml, coachHtml, maandKeuzes, mijnCoachHtml, tarievenHtml } from '../public/js/schermen/vergoeding-coaches.js';

const NU = brusselDatum().slice(0, 7);
const VORIGE = schuifMaand(NU, -1);
const S = seizoenVanMaand(VORIGE);

test('schuiven over een jaargrens, en het tarief dat in een maand geldt', () => {
  assert.equal(schuifMaand('2027-01', -1), '2026-12');
  assert.equal(schuifMaand('2026-12', 1), '2027-01');
  const t = [{ vanaf: '2026-08', bedrag_cent: 1 }, { vanaf: '2027-01', bedrag_cent: 2 }];
  assert.deepEqual(['2026-07', '2026-12', '2027-01'].map((m) => geldig(t, m)?.bedrag_cent ?? null), [null, 1, 2]);
});

test('rekenen: per ploeg volgens functie en diploma, en een vast bedrag gaat voor', () => {
  const rol = (persoon_id, ploeg, functie, diploma = 'trainer_b') => ({ persoon_id, naam: persoon_id, diploma, team_guid: ploeg, ploeg, functie });
  const tarieven = [
    { functie: 'hoofd', diploma: 'trainer_b', vanaf: '2026-08', bedrag_cent: 10000 }, { functie: 'assistent', diploma: 'trainer_b', vanaf: '2026-08', bedrag_cent: 5000 },
  ];
  const vast = [{ persoon_id: 'vic', vanaf: '2026-08', bedrag_cent: 20000 }, { persoon_id: 'vic', vanaf: '2027-01', bedrag_cent: null }];
  const rollen = [rol('ann', 'U14', 'hoofd'), rol('ann', 'U16', 'assistent'), rol('ann', 'U18', 'geen'), rol('vic', 'U12', 'hoofd'), rol('vic', 'U10', null),
    rol('zoe', 'U8', 'hoofd', null), rol('jan', 'U21', 'hoofd', 'trainer_a')];
  const uit = berekenCoaches('2026-10', { rollen, tarieven, vast });
  const van = (w, u = uit) => u.coaches.find((c) => c.naam === w);
  assert.deepEqual(van('ann').regels.map((r) => [r.ploeg, r.cent]), [['U14', 10000], ['U16', 5000]]);
  assert.deepEqual([van('vic').totaal_cent, van('vic').ontbreekt], [20000, []], 'vast is voor alle ploegen samen, ook zonder functie');
  assert.deepEqual(van('zoe').ontbreekt, ['diploma']);
  assert.deepEqual(van('jan').ontbreekt, ['tarief voor hoofdcoach met trainer a']);
  assert.deepEqual([uit.totaalCent, uit.onvolledig], [35000, 2]);
  // Vanaf januari weer volgens diploma.
  assert.deepEqual([van('vic', berekenCoaches('2027-01', { rollen, tarieven, vast })).totaal_cent, van('vic', berekenCoaches('2027-01', { rollen, tarieven, vast })).ontbreekt], [10000, ['functie bij U10']]);
});

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('${S}', 'Nu', 1);
    INSERT INTO teams (guid, seizoen, naam, gevolgd) VALUES ('T1', '${S}', 'G14 A', 1), ('T2', '${S}', 'G16 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('ann', 'Ann', 'Coach', 'ann@x.be'), ('bob', 'Bob', 'Coach', 'bob@x.be'), ('fin', 'Fie', 'Geld', 'fin@x.be'), ('spe', 'Sam', 'Speler', 'sam@x.be');
    INSERT INTO rollen (persoon_id, rol, team_guid, seizoen) VALUES ('ann', 'COACH', 'T1', '${S}'), ('bob', 'COACH', 'T1', '${S}'), ('bob', 'COACH', 'T2', '${S}'), ('fin', 'FINADM', NULL, NULL);
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';
  `);
  const mails = [];
  const doe = async (fn, wie, body = null, vraag = '') => {
    const echt = globalThis.fetch;
    globalThis.fetch = async (u, o) => { mails.push(...[JSON.parse(o.body)].flat()); return Response.json({ id: 'm', data: [] }); };
    try {
      const r = await fn({
        db, env: { RESEND_API_KEY: 'x' }, persoon: { ...s.prepare('SELECT * FROM personen WHERE id = ?').get(wie) }, rechten: await rechtenVoor(db, wie, S), seizoen: { code: S },
        request: new Request(`https://x/${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      });
      return { status: r.status, body: await r.json() };
    } finally { globalThis.fetch = echt; }
  };
  return { db, s, doe, mails, een: (q) => ({ ...s.prepare(q).get() }) };
}

test('instellen, nakijken, afsluiten: daarna ligt de maand vast', async () => {
  const z = zetKlaar();
  const maand = async (m = VORIGE) => (await z.doe(coachMaand, 'fin', null, `?maand=${m}`)).body;
  assert.deepEqual([(await maand()).onvolledig, (await maand()).kan_afsluiten], [2, false]);
  assert.equal((await z.doe(coachAfsluiten, 'fin', { maand: VORIGE })).status, 409, 'niet zolang er iets ontbreekt');

  assert.equal((await z.doe(coachTarieven, 'fin', { vanaf: VORIGE, tarieven: [{ functie: 'hoofd', diploma: 'trainer_a', cent: 12050 }, { functie: 'assistent', diploma: 'geen', cent: 4000 }] })).status, 200);
  assert.equal((await z.doe(coachTarieven, 'fin', { vanaf: VORIGE, tarieven: [{ functie: 'hoofd', diploma: 'trainer_a', cent: -1 }] })).status, 400);
  const ann = { persoon_id: 'ann', diploma: 'trainer_a', vast_cent: null, vanaf: VORIGE, functies: [{ team_guid: 'T1', functie: 'hoofd' }] };
  assert.equal((await z.doe(coachBewaren, 'fin', ann)).status, 200);
  assert.equal(z.een(`SELECT count(*) AS n FROM coach_vast`).n, 0, 'zonder vast bedrag geen regel');
  assert.equal((await z.doe(coachBewaren, 'fin', { ...ann, functies: [{ team_guid: 'T2', functie: 'hoofd' }] })).status, 400, 'enkel zijn eigen ploegen');
  assert.equal((await z.doe(coachBewaren, 'fin', { ...ann, persoon_id: 'spe', functies: [] })).status, 404);
  const half = await z.doe(coachAfsluiten, 'fin', { maand: VORIGE });
  assert.deepEqual([half.status, half.body.fout], [409, 'bij 1 coach ontbreekt nog iets'], 'Ann is in orde, Bob niet');
  assert.equal((await z.doe(coachBewaren, 'fin', { persoon_id: 'bob', diploma: null, vast_cent: 25000, vanaf: VORIGE, functies: [] })).status, 200);
  assert.equal((await z.doe(coachOntvangers, 'fin', { ontvangers: 'geen adres' })).status, 400);
  assert.equal((await z.doe(coachOntvangers, 'fin', { ontvangers: 'kas@x.be' })).status, 200);

  assert.deepEqual([(await maand()).totaal, (await maand()).kan_afsluiten], ['€ 370,50', true]);
  assert.equal((await maand(NU)).kan_afsluiten, false, 'de lopende maand niet');
  assert.equal((await z.doe(coachAfsluiten, 'fin', { maand: NU })).status, 409);
  assert.equal((await z.doe(coachAfsluiten, 'fin', { maand: VORIGE })).status, 200);
  assert.equal((await z.doe(coachAfsluiten, 'fin', { maand: VORIGE })).status, 409, 'geen tweede keer');
  assert.deepEqual(z.mails.map((m) => m.to).flat().sort(), ['ann@x.be', 'bob@x.be', 'kas@x.be']);
  assert.ok(!z.mails.find((m) => [m.to].flat()[0] === 'ann@x.be').text.includes('250'), 'een coach ziet het bedrag van een ander niet');

  // Een nieuw tarief en een ander diploma raken de afgesloten maand niet.
  await z.doe(coachTarieven, 'fin', { vanaf: VORIGE, tarieven: [{ functie: 'hoofd', diploma: 'trainer_a', cent: 99900 }] });
  assert.deepEqual([(await maand()).afgesloten, (await maand()).totaal], [true, '€ 370,50']);
  const mijn = (await z.doe(mijnCoachvergoeding, 'ann')).body;
  assert.deepEqual(mijn.maanden.map((m) => [m.maand, m.naam, m.totaal]), [[VORIGE, 'Ann Coach', '€ 120,50']]);
  assert.deepEqual((await z.doe(mijnCoachvergoeding, 'spe')).body, { maand: NU, nu: null, maanden: [] });

  assert.equal((await z.doe(coachHeropenen, 'fin', { maand: VORIGE })).status, 200);
  assert.equal(z.een(`SELECT count(*) AS n FROM coach_vergoeding_regels`).n, 0);
  assert.equal((await maand()).totaal, '€ 1249,00');
  const o = (await z.doe(coachOverzicht, 'fin')).body;
  assert.ok(o.open.some((m) => m.maand === VORIGE && m.mag) && o.open.some((m) => m.maand === NU && !m.mag));
});

test('geen maanden van voor de club ermee begon (S75)', async () => {
  const z = zetKlaar();
  z.db._sqlite.exec(`DELETE FROM coach_tarieven; DELETE FROM coach_vast`);
  const open = async () => (await z.doe(coachOverzicht, 'fin')).body.open.map((m) => m.maand);
  assert.deepEqual(await open(), [NU]);
  await z.doe(coachTarieven, 'fin', { vanaf: VORIGE, tarieven: [{ functie: 'hoofd', diploma: 'trainer_a', cent: 1000 }] });
  assert.deepEqual(await open(), [NU, VORIGE]);
});

test('de schermen: wat ontbreekt staat er, en namen worden ontsmet', () => {
  const c = { persoon_id: 'a', naam: '<b>X</b>', diploma: null, vast_cent: 1750, totaal: '€ 0', regels: [], ontbreekt: ['diploma'], ploegen: [{ team_guid: 'T1', naam: 'G14 A', functie: 'assistent' }] };
  const staat = { maand: '2026-10', diplomas: { geen: 'Geen diploma', trainer_b: 'Trainer B' }, functies: { hoofd: 'Hoofdcoach', assistent: 'Assistent-coach' }, tarieven: [
    { functie: 'hoofd', diploma: 'geen', vanaf: '2026-08', bedrag_cent: 5000 }, { functie: 'hoofd', diploma: 'geen', vanaf: '2027-01', bedrag_cent: 6050 }] };
  assert.match(coachHtml(c), /&lt;b&gt;X.*Nog in te vullen: diploma/s);
  assert.match(coachFormHtml(c, staat), /value="assistent" selected.*value="17,50"/s);
  assert.match(tarievenHtml(staat), /data-was="50" value="50".*Al ingesteld voor later: Hoofdcoach, Geen diploma: € 60,50 vanaf januari 2027/s);
  assert.match(maandKeuzes('2026-12'), /^<option value="2026-10">.*value="2026-12" selected.*value="2027-12"/s);
  assert.equal(mijnCoachHtml({ nu: null, maand: '2026-10', maanden: [] }), '');
});
