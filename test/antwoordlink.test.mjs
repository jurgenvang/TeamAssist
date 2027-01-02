// Antwoorden vanuit een mail, zonder aan te melden (0.66.0).

import test from 'node:test';
import assert from 'node:assert/strict';
import { maakDb } from './d1.mjs';
import worker from '../src/index.js';
import { maakLink, leesLink, antwoordSleutel, SLEUTELNAAM } from '../src/lib/antwoordlink.js';
import { herinnerOpgave } from '../src/lib/opgaveherinnering.js';
import { mailHtml } from '../src/lib/mailhtml.js';
import { volledigBlad, clubBlad } from '../src/routes/admin/backup.js';
import { instellingenTonen } from '../src/routes/admin/instellingen.js';
import { brusselDatum, brusselMoment, plusDagen } from '../src/lib/klok.js';
import { leesAdres, titel, watHtml, klaarTekst } from '../public/js/antwoord-tekst.js';

const MORGEN = plusDagen(brusselDatum(), 2);

async function zetKlaar(modus = 'normaal') {
  const db = maakDb();
  const sql = (q) => db._sqlite.exec(q);
  sql(`
    INSERT INTO seizoenen (code, naam, actief) VALUES ('S', 'Seizoen', 1);
    INSERT INTO teams (guid, seizoen, naam, naam_kort, herinnering_opgave) VALUES ('T1', 'S', 'Club G14 A', 'U14 A', 1);
    INSERT INTO personen (id, voornaam, achternaam, email, geboortedatum) VALUES ('ada', 'Ada', 'A', 'ada@x.be', '1990-01-01'), ('mama', 'Mia', 'M', 'mia@x.be', '1980-01-01'),
      ('kim', 'Kim', 'K', NULL, '2015-01-01'), ('ander', 'Bo', 'B', 'bo@x.be', '1990-01-01');
    INSERT INTO ouder_kind (ouder_id, kind_id) VALUES ('mama', 'kim');
    INSERT INTO team_spelers (persoon_id, team_guid, seizoen) VALUES ('ada', 'T1', 'S'), ('kim', 'T1', 'S');
    INSERT INTO zalen (id, naam) VALUES ('A', 'Zaal <A>');
    INSERT INTO trainingen (id, team_guid, seizoen, datum, begin, einde, zaal_id) VALUES (1, 'T1', 'S', '${MORGEN}', '18:30', '20:00', 'A'), (2, 'T1', 'S', '${MORGEN}', '20:30', '21:00', 'A');
    INSERT INTO wedstrijden (id, wedstrijd_guid, team_guid, seizoen, datum, begin, thuis, tegenstander) VALUES (1, 'W1', 'T1', 'S', '${MORGEN}', '14:00', 1, 'Lier');
    UPDATE instellingen SET waarde = '${modus}' WHERE sleutel = 'bericht_modus';
    INSERT OR REPLACE INTO instellingen (sleutel, waarde) VALUES ('bericht_omleidadres', 'test@x.be');
  `);
  const sleutel = await antwoordSleutel(db, { maken: true });
  const link = (extra = {}) => maakLink(sleutel, { soort: 'training', id: 1, persoon: 'kim', door: 'mama', email: 'mia@x.be', ...extra });
  const post = async (pad, body) => {
    const r = await worker.fetch(new Request(`https://localhost${pad}`, { method: 'POST', body: JSON.stringify(body) }), { DB: db });
    return { status: r.status, body: await r.json() };
  };
  const rijen = () => db._sqlite.prepare(`SELECT soort, activiteit_id AS id, persoon_id, hoedanigheid, opgave_status AS s, opgave_reden AS r, opgave_toelichting AS t, opgave_door AS door FROM aanwezigheden ORDER BY soort, id`).all().map((x) => ({ ...x }));
  return { db, sql, sleutel, link, post, rijen, bekijk: (l) => post('/api/antwoord/bekijken', { link: l }), geef: (l, x) => post('/api/antwoord', { link: l, ...x }) };
}

test('een ouder antwoordt voor zijn kind; openen alleen bewaart niets', async () => {
  const { db, link, bekijk, geef, rijen } = await zetKlaar();
  const l = await link();
  const b = await bekijk(l);
  assert.equal(b.status, 200);
  assert.deepEqual([b.body.voornaam, b.body.zelf, b.body.naam, b.body.plaats, b.body.antwoord, b.body.kan, b.body.test], ['Kim', false, 'Training U14 A', 'Zaal <A>', null, true, false]);
  assert.match(b.body.tot, /om 17:30$/);
  assert.deepEqual(rijen(), [], 'een mailscanner die de link opent, antwoordt niet');

  assert.equal((await geef(l, { status: 'afwezig' })).status, 400, 'afwezig vraagt een reden');
  assert.equal((await geef(l, { status: 'afwezig', reden: 'ander', toelichting: 'x'.repeat(900) })).status, 200);
  assert.deepEqual(rijen(), [{ soort: 'training', id: 1, persoon_id: 'kim', hoedanigheid: 'OUVO', s: 'afwezig', r: 'ander', t: 'x'.repeat(300), door: 'mama' }]);
  const na = (await bekijk(l)).body;
  assert.equal(na.antwoord, 'afwezig');
  assert.doesNotMatch(JSON.stringify(na), /xxx|ander/, 'de reden staat enkel in de app');
  assert.equal((await geef(l, { status: 'aanwezig' })).status, 200);
  assert.equal(rijen()[0].s, 'aanwezig');
  const log = db._sqlite.prepare(`SELECT wie, details FROM logboek WHERE wat = 'aanwezigheid opgegeven'`).all();
  assert.equal(log.length, 2);
  assert.equal(log[0].wie, 'mama');
  assert.match(log[0].details, /vanuit een mail/);
});

test('de speler zelf, voor een wedstrijd met hetzelfde nummer', async () => {
  const { link, bekijk, geef, rijen } = await zetKlaar();
  const l = await link({ soort: 'wedstrijd', persoon: 'ada', door: 'ada', email: 'ada@x.be' });
  const b = (await bekijk(l)).body;
  assert.deepEqual([b.naam, b.zelf], ['U14 A tegen Lier', true]);
  await geef(l, { status: 'aanwezig' });
  assert.deepEqual(rijen().map((r) => [r.soort, r.persoon_id, r.hoedanigheid]), [['wedstrijd', 'ada', 'SPELER']]);
});

test('een nagemaakte of gewijzigde link geldt niet', async () => {
  const { db, sql, link, bekijk, geef, rijen } = await zetKlaar();
  const goed = await link();
  const [inhoud, teken] = goed.split('.');
  const anders = (await link({ id: 2 })).split('.')[0];
  const vreemd = await maakLink('een andere sleutel', { soort: 'training', id: 1, persoon: 'kim', door: 'mama', email: 'mia@x.be' });
  for (const l of [undefined, null, 5, '', 'x', 'x.y', `${inhoud}.`, `${inhoud}.${teken}.x`, `${anders}.${teken}`, vreemd,
    // Een echte handtekening voor wie geen ouder is, helpt ook niet.
    await link({ door: 'ander', email: 'bo@x.be' })]) {
    assert.equal((await bekijk(l)).status, 404, String(l).slice(0, 40));
    assert.equal((await geef(l, { status: 'aanwezig' })).status, 404);
  }
  assert.deepEqual(rijen(), []);
  sql(`DELETE FROM instellingen WHERE sleutel = '${SLEUTELNAAM}'`);
  assert.equal(await leesLink(db, goed), null, 'sleutel gewist: geen enkele link geldt nog');
  assert.equal(await antwoordSleutel(db), null, 'lezen maakt geen sleutel');
});

test('een oude mail vervalt bij een ander adres, een vertrek of een verbroken band', async () => {
  for (const q of [`UPDATE personen SET email = 'nieuw@x.be' WHERE id = 'mama'`, `UPDATE personen SET email = NULL WHERE id = 'mama'`, `UPDATE personen SET actief = 0 WHERE id = 'mama'`,
    `UPDATE personen SET actief = 0 WHERE id = 'kim'`, `DELETE FROM ouder_kind`, `DELETE FROM team_spelers`, `DELETE FROM trainingen`]) {
    const { sql, link, bekijk, geef, rijen } = await zetKlaar();
    const l = await link();
    sql(q);
    assert.equal((await bekijk(l)).status, 404, q);
    assert.ok((await geef(l, { status: 'aanwezig' })).status >= 403, q);
    assert.deepEqual(rijen(), [], q);
  }
});

test('dezelfde regels als in de app: termijn, uitgesloten, afgelast', async () => {
  for (const [q, waarom] of [[`UPDATE trainingen SET datum = '${plusDagen(brusselDatum(), -1)}'`, /termijn/], [`UPDATE trainingen SET status = 'afgelast'`, /niet door/],
    [`UPDATE teams SET opgave_toegelaten_training = 0`, /staat uit/],
    [`INSERT INTO aanwezigheden (soort, activiteit_id, team_guid, seizoen, persoon_id, hoedanigheid, uitgesloten, uitgesloten_reden) VALUES ('training', 1, 'T1', 'S', 'kim', 'SPELER', 1, 'x')`, /uitgesloten/]]) {
    const { sql, link, bekijk, geef, rijen } = await zetKlaar();
    sql(q);
    const l = await link();
    const b = await bekijk(l);
    assert.equal(b.body.kan, false, q);
    assert.match(b.body.waarom, waarom);
    assert.equal((await geef(l, { status: 'aanwezig' })).status, 403, q);
    assert.ok(rijen().every((r) => r.s === null));
  }
});

async function stuur(db, uit = {}) {
  const mails = [];
  const oud = globalThis.fetch;
  globalThis.fetch = async (url, o) => { mails.push(...[JSON.parse(o.body)].flat()); return new Response('{"id":"1"}'); };
  try {
    Object.assign(uit, await herinnerOpgave({ db, env: { RESEND_API_KEY: 'x' }, seizoen: { code: 'S' } }, { nu: brusselMoment(plusDagen(MORGEN, -1), '19:00') }));
  } finally { globalThis.fetch = oud; }
  return mails;
}
const links = (tekst) => [...tekst.matchAll(/#[jn]\.([\w.-]+)/g)].map((m) => m[1]);

test('de herinnering: elke ontvanger zijn eigen links, en die staan enkel in de mail', async () => {
  const { db, sql } = await zetKlaar();
  sql(`UPDATE wedstrijden SET status = 'afgelast'; UPDATE personen SET email = 'kim@x.be' WHERE id = 'kim'`);
  const mails = await stuur(db);
  assert.deepEqual(mails.map((m) => m.to).sort(), ['ada@x.be', 'kim@x.be', 'mia@x.be']);
  for (const [aan, door, persoon] of [['ada@x.be', 'ada', 'ada'], ['kim@x.be', 'kim', 'kim'], ['mia@x.be', 'mama', 'kim']]) {
    const m = mails.find((x) => x.to === aan);
    const l = links(m.text);
    assert.equal(l.length, 4, 'twee trainingen, telkens twee knoppen');
    const gelezen = await Promise.all(l.map((x) => leesLink(db, x)));
    assert.deepEqual(gelezen.map((g) => [g.id, g.door, g.persoon, g.test]), [1, 1, 2, 2].map((id) => [id, door, persoon, false]));
    assert.equal(m.html.match(/<a href="https:\/\/teamassist\.clubassist\.org\/antwoord\.html#[jn]\./g).length, 4);
    assert.match(m.html, /Zaal &#60;A&#62;/);
    assert.match(m.text, /niet door/);
  }
  assert.match(mails.find((x) => x.to === 'mia@x.be').text, /^Dit bericht is voor Kim K\./);
  // Mijn berichten en het logboek: nooit een link die voor iemand anders werkt.
  const bewaard = JSON.stringify([db._sqlite.prepare('SELECT * FROM berichten').all(), db._sqlite.prepare('SELECT * FROM logboek').all()]);
  assert.match(bewaard, /Training U14 A/);
  assert.doesNotMatch(bewaard, /antwoord\.html/);
});

test('omgeleid naar het testadres: de link toont alles en bewaart niets', async () => {
  const { db, sql, bekijk, geef, rijen } = await zetKlaar('omleiden');
  sql(`DELETE FROM trainingen WHERE id = 2; UPDATE wedstrijden SET status = 'afgelast'; DELETE FROM team_spelers WHERE persoon_id = 'ada'`);
  const uit = {};
  const mails = await stuur(db, uit);
  assert.deepEqual(mails.map((m) => m.to), ['test@x.be']);
  assert.equal(uit.verstuurd, 1, 'de taak noteert dat er iets vertrok');
  const [l] = links(mails[0].text);
  assert.equal((await bekijk(l)).body.test, true);
  assert.deepEqual((await geef(l, { status: 'aanwezig' })).body, { status: 'aanwezig', test: true });
  assert.equal((await geef(l, { status: 'afwezig' })).status, 400);
  assert.deepEqual(rijen(), []);
});

test('de sleutel verlaat de databank niet', async () => {
  const { db, sleutel } = await zetKlaar();
  assert.equal(await antwoordSleutel(db, { maken: true }), sleutel, 'een tweede keer maakt geen nieuwe');
  assert.ok(sleutel.length >= 32);
  const persoon = { id: 'ada' };
  const ctx = { db, persoon, rechten: { mag: () => true }, request: new Request('https://localhost/?tabel=instellingen') };
  for (const f of [volledigBlad, clubBlad, instellingenTonen]) {
    const tekst = await (await f(ctx)).text();
    assert.match(tekst, /bericht_modus/);
    assert.ok(!tekst.includes(sleutel) && !tekst.includes(SLEUTELNAAM));
  }
});

test('de mail en de pagina ontsmetten, en de pagina zegt waar het op staat', () => {
  const html = mailHtml('Dag <b>\nAanwezig: https://x/a#j.1"\nAfwezig: https://x/b\nZie https://x/c?a=1&b=2');
  assert.doesNotMatch(html, /<b>/);
  assert.match(html, /<a href="https:\/\/x\/a#j\.1&#34;" style="[^"]*">Aanwezig<\/a>/);
  assert.equal(html.match(/<a /g).length, 3);
  assert.deepEqual(leesAdres('#j.ab_-.cd'), { keuze: 'aanwezig', link: 'ab_-.cd' });
  assert.equal(leesAdres('#n.ab.cd').keuze, 'afwezig');
  for (const h of ['', '#x.ab.cd', '#j.ab', '#j.a<b.c']) assert.equal(leesAdres(h), null);
  const a = { voornaam: 'Kim', zelf: false, naam: '<i>', wanneer: '<i>', plaats: '<i>', tot: '<i>', waarom: '<i>', antwoord: 'afwezig', kan: true, verplaatst: true, test: true };
  for (const kan of [true, false]) assert.doesNotMatch(watHtml({ ...a, kan }), /<i>/);
  assert.match(watHtml(a), /verplaatst[\s\S]*Nu staat er: <b>afwezig<\/b>[\s\S]*testmail/);
  assert.match(watHtml({ ...a, kan: false }), /kan niet meer/);
  assert.equal(titel(a), 'Komt Kim?');
  assert.equal(titel({ ...a, zelf: true }), 'Kom je, Kim?');
  assert.match(klaarTekst(a, 'aanwezig', false), /^Bewaard\. Kim staat op aanwezig/);
  assert.match(klaarTekst(a, 'aanwezig', true), /niets bewaard/);
});
