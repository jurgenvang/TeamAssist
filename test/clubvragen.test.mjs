// Vragen aan de club, met het antwoord in de app (S81, 0.98.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import { ROUTES } from '../src/index.js';
import { kuisInvoerOp } from '../src/lib/opkuis.js';
import { magMeekijken } from '../src/lib/meekijken.js';
import { meldingenVanMij } from '../src/routes/appmeldingen.js';
import { ANTWOORD_LANGST, PER_DAG, eigenVragen, stelVraag, vraagBeantwoorden, vragenTonen } from '../src/routes/clubvragen.js';
import { clubvraagHtml } from '../public/js/schermen/clubvragen.js';
import { vragenHtml } from '../public/js/schermen/melden.js';

function zetKlaar() {
  const db = maakDb();
  const s = db._sqlite;
  s.exec(`INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'S', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, gevolgd) VALUES ('T1', 'S', 'Club U12', 'U12', 1);
    INSERT INTO personen (id, voornaam, achternaam, email) VALUES ('lies', 'Lies', 'Lid', 'lies@x.be'), ('piet', 'Piet', 'Lid', 'piet@x.be'), ('an', 'An', 'Baas', 'an@x.be'), ('bo', 'Bo', 'Baas', 'bo@x.be');
    INSERT INTO rollen (persoon_id, rol) VALUES ('an', 'ADMIN'), ('bo', 'ADMIN');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('lies', 'T1', 'S');
    UPDATE instellingen SET waarde = 'normaal' WHERE sleutel = 'bericht_modus';`);
  const mails = [];
  globalThis.fetch = async (url, o) => { mails.push(JSON.parse(o.body)); return new Response('{"id":"m"}'); };
  const ctx = (wie, { body, vraag = '' } = {}) => ({
    db, env: { RESEND_API_KEY: 'x' }, persoon: s.prepare('SELECT * FROM personen WHERE id = ?').get(wie), seizoen: { code: 'S' },
    request: new Request(`https://x/a${vraag}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
  const uit = async (r) => ({ status: (await r).status, body: await (await r).json() });
  return {
    db, s, mails,
    stel: (wie, tekst, soort = 'vraag') => uit(stelVraag(ctx(wie), { soort, tekst })),
    lijst: (vraag = '') => uit(vragenTonen(ctx('an', { vraag }))),
    antwoord: (wie, body) => uit(vraagBeantwoorden(ctx(wie, { body }))),
  };
}

test('de vraag gaat naar elke beheerder en staat in de lijst tot één van hen antwoordt', async () => {
  const z = zetKlaar();
  assert.equal((await z.stel('lies', ' Hoe laat is de training? ')).status, 200);
  assert.deepEqual(z.mails.map((m) => [m.to].flat()[0]).sort(), ['an@x.be', 'bo@x.be']);
  const [v] = (await z.lijst()).body.vragen;
  assert.deepEqual([v.naam, v.ploegen, v.tekst, v.voor, v.over, v.afgehandeld_op], ['Lies Lid', 'U12', 'Hoe laat is de training?', null, null, null]);

  z.mails.length = 0;
  assert.deepEqual((await z.antwoord('bo', { id: v.id, antwoord: ' Om 18 uur. ' })).body, { ok: true, verwittigd: true });
  assert.deepEqual(z.mails.map((m) => [m.to].flat()[0]), ['lies@x.be']);
  assert.match(z.mails[0].text, /Om 18 uur\.[\s\S]*Bo Baas/);
  assert.doesNotMatch(z.mails[0].text, /Hoe laat/, 'een ouder leest de berichten van zijn kind mee');

  assert.deepEqual((await z.lijst()).body.vragen, []);
  const [klaar] = (await z.lijst('?alles=1')).body.vragen;
  assert.deepEqual([klaar.antwoord, klaar.door], ['Om 18 uur.', 'Bo Baas']);
});

test('van twee beheerders antwoordt er één, en de ander hoort wie', async () => {
  const z = zetKlaar();
  await z.stel('lies', 'Vraag');
  z.mails.length = 0;
  const uit = await Promise.all([z.antwoord('an', { id: 1, antwoord: 'A' }), z.antwoord('bo', { id: 1, antwoord: 'B' })]);
  assert.deepEqual(uit.map((u) => u.status).sort(), [200, 409]);
  assert.equal(z.mails.length, 1);
  const later = await z.antwoord('bo', { id: 1, antwoord: 'C' });
  assert.equal(later.status, 409);
  assert.match(later.body.fout, /^(An|Bo) Baas handelde/);
  assert.ok(['A', 'B'].includes(z.s.prepare('SELECT antwoord FROM clubvragen').get().antwoord));
});

test('afhandelen zonder antwoord stuurt niets; leeg, te lang of onbekend mag niet', async () => {
  const z = zetKlaar();
  await z.stel('lies', 'Vraag');
  z.mails.length = 0;
  for (const antwoord of ['', '  ', undefined, 'x'.repeat(ANTWOORD_LANGST + 1)]) assert.equal((await z.antwoord('an', { id: 1, antwoord })).status, 400);
  assert.equal((await z.antwoord('an', { id: 9, antwoord: 'x' })).status, 404);
  assert.deepEqual((await z.antwoord('an', { id: 1, klaar: true })).body, { ok: true, verwittigd: false });
  assert.deepEqual([z.mails.length, (await z.lijst()).body.vragen.length], [0, 0]);
});

test('per dag een grens, elk voor zijn eigen soort, ook van alles tegelijk', async () => {
  const z = zetKlaar();
  const uit = await Promise.all(Array.from({ length: PER_DAG.vraag + 3 }, () => z.stel('lies', 'x')));
  assert.equal(uit.filter((u) => u.status === 200).length, PER_DAG.vraag);
  assert.equal(uit.filter((u) => u.status === 429).length, 3);
  assert.equal((await z.stel('lies', 'x', 'gegevens')).status, 200);
  assert.equal((await z.stel('piet', 'x')).status, 200);
});

test('wat openstaat eerst, het oudste bovenaan; een vraag over gegevens heeft een datum', async () => {
  const z = zetKlaar();
  for (const t of ['een', 'twee', 'drie']) await z.stel('lies', t);
  await z.stel('piet', 'wis dit', 'gegevens');
  await z.antwoord('an', { id: 1, antwoord: 'ok' });
  assert.deepEqual((await z.lijst('?alles=1')).body.vragen.map((v) => v.id), [2, 3, 4, 1]);
  z.s.exec(`UPDATE clubvragen SET aangemaakt = '2026-04-10 10:00:00' WHERE id = 4`);
  assert.equal((await z.lijst()).body.vragen.at(-1).voor, '2026-05-10');
});

test('het lid ziet enkel zijn eigen vragen, met wie antwoordde', async () => {
  const z = zetKlaar();
  await z.stel('lies', 'van lies');
  await z.stel('piet', 'van piet');
  await z.antwoord('an', { id: 1, antwoord: 'dag Lies' });
  const uit = await (await meldingenVanMij({ db: z.db, persoon: { id: 'lies' } })).json();
  assert.deepEqual(uit.vragen.map((v) => [v.tekst, v.antwoord, v.door]), [['van lies', 'dag Lies', 'An Baas']]);
  assert.deepEqual((await eigenVragen(z.db, 'piet')).map((v) => v.antwoord), [null]);
});

test('een jaar na het antwoord weg, en een open vraag blijft', async () => {
  const z = zetKlaar();
  for (const t of ['oud', 'open', 'net']) await z.stel('lies', t);
  z.s.exec(`UPDATE clubvragen SET aangemaakt = datetime('now', '-800 days');
    UPDATE clubvragen SET antwoord = 'x', afgehandeld_op = datetime('now', '-366 days') WHERE id = 1;
    UPDATE clubvragen SET antwoord = 'x', afgehandeld_op = datetime('now', '-300 days') WHERE id = 3`);
  await kuisInvoerOp(z.db);
  assert.deepEqual(z.s.prepare('SELECT tekst FROM clubvragen ORDER BY id').all().map((r) => r.tekst), ['open', 'net']);
});

test('enkel voor een clubbeheerder zelf, en wie meekijkt ziet ze niet', () => {
  for (const r of ROUTES.filter((x) => x.pad === '/api/admin/vragen')) {
    assert.equal(r.recht, 'personen.beheren');
    if (r.methode === 'POST') assert.equal(r.enkelZelf, true, 'een antwoord draagt je naam');
  }
  assert.equal(magMeekijken('GET', '/api/admin/vragen'), false);
});

test('de schermen: alles ontsmet, en enkel een open vraag heeft een antwoordveld', () => {
  const v = { id: 3, soort: 'gegevens', naam: '<b>N', over: '<i>K', tekst: '<img src=x>', aangemaakt: '2026-04-10 10:00:00', voor: '2026-05-10', ploegen: 'U12' };
  const open = clubvraagHtml(v);
  assert.doesNotMatch(open, /<b>|<i>|<img/);
  assert.match(open, /data-clubvraag="3"[\s\S]*data-klaar/);
  assert.match(open, /wettelijk verplicht/);
  const klaar = clubvraagHtml({ ...v, antwoord: '<u>a', afgehandeld_op: '2026-04-11 10:00:00', door: '<u>D' });
  assert.doesNotMatch(klaar, /<u>|<form/);
  const mijn = vragenHtml([{ ...v, antwoord: '<u>a', afgehandeld_op: 'x', door: '<u>D' }, { ...v }, { ...v, afgehandeld_op: 'x' }]);
  assert.doesNotMatch(mijn, /<img|<u>/);
  assert.deepEqual([...mijn.matchAll(/class="chip">([^<]+)/g)].map((m) => m[1]), ['beantwoord', 'wacht op antwoord', 'afgehandeld']);
  assert.equal(vragenHtml([]), '');
});
